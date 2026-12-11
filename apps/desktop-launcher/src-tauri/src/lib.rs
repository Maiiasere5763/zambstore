use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Instant;

use chrono::Utc;
use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter, State};

#[derive(Default)]
pub struct LauncherState {
    pub cancellations: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

struct CancellationGuard<'a> {
    state: &'a Mutex<HashMap<String, Arc<AtomicBool>>>,
    app_id: String,
}

impl<'a> Drop for CancellationGuard<'a> {
    fn drop(&mut self) {
        if let Ok(mut map) = self.state.lock() {
            map.remove(&self.app_id);
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct InstalledAppRecord {
    pub app_id: String,
    pub version: String,
    pub install_type: String,
    pub install_dir: String,
    pub executable_path: String,
    pub installed_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgressEvent {
    pub app_id: String,
    pub platform: String,
    pub bytes_downloaded: u64,
    pub total_bytes: u64,
    pub speed_bytes_per_sec: f64,
    pub percentage: f64,
    pub stage: String,
}

fn validate_safe_id(id: &str) -> Result<(), String> {
    if id.is_empty()
        || !id
            .chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
    {
        return Err(format!("ID de aplicativo inválido: '{id}'"));
    }
    Ok(())
}

fn resolve_safe_subpath(base: &Path, relative: &str) -> Result<PathBuf, String> {
    let rel_path = Path::new(relative);
    let mut clean = PathBuf::from(base);
    for comp in rel_path.components() {
        match comp {
            Component::Normal(part) => clean.push(part),
            Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(format!("Caminho relativo inseguro bloqueado: '{relative}'"));
            }
        }
    }
    Ok(clean)
}

fn ensure_file_in_dir(file_path: &str, allowed_dir: &Path) -> Result<PathBuf, String> {
    let canon_dir = fs::canonicalize(allowed_dir).map_err(|e| e.to_string())?;
    let canon_file = fs::canonicalize(file_path)
        .map_err(|_| "Arquivo não encontrado no diretório temporário gerenciado".to_string())?;
    if !canon_file.starts_with(&canon_dir) || !canon_file.is_file() {
        return Err("Acesso bloqueado: arquivo fora do diretório temporário gerenciado".to_string());
    }
    Ok(canon_file)
}

fn get_store_root() -> Result<PathBuf, String> {
    let local_app_data = dirs::data_local_dir()
        .ok_or_else(|| "Não foi possível localizar %LOCALAPPDATA%".to_string())?;
    let root = local_app_data.join("ZambStore");
    fs::create_dir_all(root.join("apps")).map_err(|e| e.to_string())?;
    fs::create_dir_all(root.join("tmp")).map_err(|e| e.to_string())?;
    Ok(root)
}

fn registry_path() -> Result<PathBuf, String> {
    Ok(get_store_root()?.join("installed.json"))
}

fn read_registry_from(path: &Path) -> Result<Vec<InstalledAppRecord>, String> {
    if !path.exists() {
        return Ok(Vec::new());
    }
    let content = fs::read_to_string(path).map_err(|e| e.to_string())?;
    if content.trim().is_empty() {
        return Ok(Vec::new());
    }
    serde_json::from_str(&content).map_err(|e| e.to_string())
}

fn write_registry_to(path: &Path, records: &[InstalledAppRecord]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(records).map_err(|e| e.to_string())?;
    fs::write(path, json).map_err(|e| e.to_string())
}

pub fn compute_file_sha256(path: &Path) -> Result<String, String> {
    let mut file = File::open(path).map_err(|e| format!("Falha ao abrir arquivo: {e}"))?;
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 65536];
    loop {
        let count = file.read(&mut buffer).map_err(|e| e.to_string())?;
        if count == 0 {
            break;
        }
        hasher.update(&buffer[..count]);
    }
    Ok(hex::encode(hasher.finalize()))
}

mod commands {
    use super::*;

    #[tauri::command]
    pub async fn download_app(
    app: AppHandle,
    state: State<'_, LauncherState>,
    app_id: String,
    url: String,
    file_name: String,
) -> Result<String, String> {
    validate_safe_id(&app_id)?;
    if !url.starts_with("https://") {
        return Err("URL bloqueada: apenas HTTPS é permitido".to_string());
    }

    let safe_name = Path::new(&file_name)
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| "Nome de arquivo inválido".to_string())?;

    let tmp_dir = get_store_root()?.join("tmp");
    let dest_path = tmp_dir.join(format!("{app_id}-{safe_name}"));

    let cancel_flag = Arc::new(AtomicBool::new(false));
    {
        let mut map = state.cancellations.lock().map_err(|e| e.to_string())?;
        map.insert(app_id.clone(), cancel_flag.clone());
    }
    let _guard = CancellationGuard {
        state: &state.cancellations,
        app_id: app_id.clone(),
    };

    let https_only_redirect = reqwest::redirect::Policy::custom(|attempt| {
        if attempt.url().scheme() != "https" {
            attempt.error("Redirect bloqueado: apenas HTTPS é permitido")
        } else if attempt.previous().len() > 5 {
            attempt.error("Muitos redirects")
        } else {
            attempt.follow()
        }
    });

    let client = reqwest::Client::builder()
        .redirect(https_only_redirect)
        .build()
        .map_err(|e| e.to_string())?;

    let response = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Erro na requisição HTTP: {e}"))?;

    if !response.status().is_success() {
        return Err(format!("Download falhou com status HTTP {}", response.status()));
    }

    let total_bytes = response.content_length().unwrap_or(0);
    let mut file = File::create(&dest_path).map_err(|e| e.to_string())?;
    let mut stream = response.bytes_stream();
    let mut downloaded: u64 = 0;
    let started_at = Instant::now();
    let mut last_emit = Instant::now();

    while let Some(chunk_res) = stream.next().await {
        if cancel_flag.load(Ordering::Relaxed) {
            drop(file);
            let _ = fs::remove_file(&dest_path);
            let _ = app.emit(
                "download-progress",
                DownloadProgressEvent {
                    app_id: app_id.clone(),
                    platform: "windows".to_string(),
                    bytes_downloaded: downloaded,
                    total_bytes,
                    speed_bytes_per_sec: 0.0,
                    percentage: 0.0,
                    stage: "cancelled".to_string(),
                },
            );
            return Err("Download cancelado pelo usuário".to_string());
        }

        let chunk = chunk_res.map_err(|e| format!("Erro durante stream: {e}"))?;
        file.write_all(&chunk).map_err(|e| e.to_string())?;
        downloaded += chunk.len() as u64;

        if last_emit.elapsed().as_millis() >= 120 || (total_bytes > 0 && downloaded >= total_bytes)
        {
            let elapsed = started_at.elapsed().as_secs_f64().max(0.001);
            let speed = downloaded as f64 / elapsed;
            let pct = if total_bytes > 0 {
                (downloaded as f64 / total_bytes as f64) * 100.0
            } else {
                0.0
            };

            let _ = app.emit(
                "download-progress",
                DownloadProgressEvent {
                    app_id: app_id.clone(),
                    platform: "windows".to_string(),
                    bytes_downloaded: downloaded,
                    total_bytes,
                    speed_bytes_per_sec: speed,
                    percentage: pct.min(100.0),
                    stage: "downloading".to_string(),
                },
            );
            last_emit = Instant::now();
        }
    }

    Ok(dest_path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn cancel_download(state: State<'_, LauncherState>, app_id: String) -> Result<(), String> {
    if let Ok(map) = state.cancellations.lock() {
        if let Some(flag) = map.get(&app_id) {
            flag.store(true, Ordering::Relaxed);
        }
    }
    Ok(())
}

#[tauri::command]
pub fn verify_sha256(file_path: String, expected_sha256: String) -> Result<bool, String> {
    let tmp_dir = get_store_root()?.join("tmp");
    let safe_path = ensure_file_in_dir(&file_path, &tmp_dir)?;
    let actual = compute_file_sha256(&safe_path)?;
    let expected = expected_sha256.trim().to_lowercase();

    if actual != expected {
        let _ = fs::remove_file(&safe_path);
        return Err(format!(
            "Falha de integridade SHA-256! Esperado: {expected}, obtido: {actual}. O arquivo corrompido foi removido."
        ));
    }
    Ok(true)
}

#[tauri::command]
pub fn install_app(
    app_id: String,
    version: String,
    install_type: String,
    downloaded_file_path: String,
    executable_relative_path: String,
    silent_args: Vec<String>,
) -> Result<InstalledAppRecord, String> {
    validate_safe_id(&app_id)?;
    let root = get_store_root()?;
    let tmp_dir = root.join("tmp");
    let src_file = ensure_file_in_dir(&downloaded_file_path, &tmp_dir)?;

    let apps_dir = root.join("apps");
    let app_dir = apps_dir.join(&app_id);
    let staging_dir = apps_dir.join(format!(".staging-{app_id}"));
    if staging_dir.exists() {
        fs::remove_dir_all(&staging_dir).map_err(|e| e.to_string())?;
    }
    fs::create_dir_all(&staging_dir).map_err(|e| e.to_string())?;

    let exec_path = resolve_safe_subpath(&app_dir, &executable_relative_path)?;

    match install_type.as_str() {
        "portable_zip" => {
            let file = File::open(&src_file).map_err(|e| e.to_string())?;
            let mut archive = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;
            for i in 0..archive.len() {
                let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
                if entry.is_symlink() {
                    continue;
                }
                let out_path = resolve_safe_subpath(&staging_dir, entry.name())?;
                if entry.is_dir() {
                    fs::create_dir_all(&out_path).map_err(|e| e.to_string())?;
                } else {
                    if let Some(parent) = out_path.parent() {
                        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
                    }
                    let mut outfile = File::create(&out_path).map_err(|e| e.to_string())?;
                    std::io::copy(&mut entry, &mut outfile).map_err(|e| e.to_string())?;
                }
            }
            let _ = fs::remove_file(&src_file);
        }
        "portable_exe" => {
            let staged_exec = resolve_safe_subpath(&staging_dir, &executable_relative_path)?;
            if let Some(parent) = staged_exec.parent() {
                fs::create_dir_all(parent).map_err(|e| e.to_string())?;
            }
            fs::rename(&src_file, &staged_exec)
                .or_else(|_| {
                    fs::copy(&src_file, &staged_exec)?;
                    fs::remove_file(&src_file)
                })
                .map_err(|e| e.to_string())?;
        }
        "installer" => {
            let status = Command::new(&src_file)
                .args(&silent_args)
                .status()
                .map_err(|e| format!("Falha ao executar instalador: {e}"))?;
            let _ = fs::remove_file(&src_file);
            if !status.success() {
                let _ = fs::remove_dir_all(&staging_dir);
                return Err(format!("Instalador retornou código {:?}", status.code()));
            }
        }
        other => {
            let _ = fs::remove_dir_all(&staging_dir);
            return Err(format!("Tipo de instalação desconhecido: {other}"));
        }
    }

    if app_dir.exists() {
        fs::remove_dir_all(&app_dir).map_err(|e| e.to_string())?;
    }
    fs::rename(&staging_dir, &app_dir).map_err(|e| e.to_string())?;

    let record = InstalledAppRecord {
        app_id: app_id.clone(),
        version,
        install_type,
        install_dir: app_dir.to_string_lossy().to_string(),
        executable_path: exec_path.to_string_lossy().to_string(),
        installed_at: Utc::now().to_rfc3339(),
    };

    let reg_path = registry_path()?;
    let mut records = read_registry_from(&reg_path)?;
    records.retain(|r| r.app_id != app_id);
    records.push(record.clone());
    write_registry_to(&reg_path, &records)?;

    Ok(record)
}

#[tauri::command]
pub fn get_installed_apps() -> Result<Vec<InstalledAppRecord>, String> {
    let reg_path = registry_path()?;
    read_registry_from(&reg_path)
}

#[tauri::command]
pub fn launch_app(app_id: String) -> Result<(), String> {
    validate_safe_id(&app_id)?;
    let reg_path = registry_path()?;
    let records = read_registry_from(&reg_path)?;
    let rec = records
        .into_iter()
        .find(|r| r.app_id == app_id)
        .ok_or_else(|| format!("Aplicativo '{app_id}' não está instalado"))?;

    let root_apps = get_store_root()?.join("apps").join(&app_id);
    let canon_root = fs::canonicalize(&root_apps)
        .map_err(|_| "Pasta de instalação não encontrada".to_string())?;
    let canon_exec = fs::canonicalize(&rec.executable_path)
        .map_err(|_| "Executável não encontrado no disco".to_string())?;

    if !canon_exec.starts_with(&canon_root) {
        return Err("Caminho de execução fora da pasta gerenciada bloqueado".to_string());
    }

    Command::new(&canon_exec)
        .current_dir(&canon_root)
        .spawn()
        .map_err(|e| format!("Falha ao iniciar aplicativo: {e}"))?;

    Ok(())
}

#[tauri::command]
pub fn uninstall_app(app_id: String) -> Result<(), String> {
    validate_safe_id(&app_id)?;
    let app_dir = get_store_root()?.join("apps").join(&app_id);
    if app_dir.exists() {
        fs::remove_dir_all(&app_dir).map_err(|e| e.to_string())?;
    }
    let reg_path = registry_path()?;
    let mut records = read_registry_from(&reg_path)?;
    records.retain(|r| r.app_id != app_id);
    write_registry_to(&reg_path, &records)?;
    Ok(())
}

#[tauri::command]
pub fn open_install_folder(app_id: String) -> Result<(), String> {
    validate_safe_id(&app_id)?;
    let app_dir = get_store_root()?.join("apps").join(&app_id);
    if !app_dir.exists() {
        return Err("Pasta de instalação não encontrada".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(&app_dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(LauncherState::default())
        .invoke_handler(tauri::generate_handler![
            commands::download_app,
            commands::cancel_download,
            commands::verify_sha256,
            commands::install_app,
            commands::get_installed_apps,
            commands::launch_app,
            commands::uninstall_app,
            commands::open_install_folder
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn computes_sha256_correctly() {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let tmp = std::env::temp_dir().join(format!("minhaloja-test-{nonce}.bin"));
        fs::write(&tmp, b"hello world").unwrap();
        let hash = compute_file_sha256(&tmp).unwrap();
        let _ = fs::remove_file(&tmp);
        assert_eq!(
            hash,
            "b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9"
        );
    }

    #[test]
    fn blocks_path_traversal_and_invalid_ids() {
        assert!(validate_safe_id("../evil").is_err());
        assert!(validate_safe_id("valid-app-1").is_ok());

        let base = Path::new("C:\\Users\\test\\AppData\\Local\\MinhaLoja\\apps\\app1");
        assert!(resolve_safe_subpath(base, "..\\..\\Windows\\System32\\cmd.exe").is_err());
        assert!(resolve_safe_subpath(base, "bin/App.exe").is_ok());
    }

    #[test]
    fn roundtrips_installed_registry() {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let reg = std::env::temp_dir().join(format!("installed-test-{nonce}.json"));
        let sample = vec![InstalledAppRecord {
            app_id: "nexus-code".to_string(),
            version: "1.0.0".to_string(),
            install_type: "portable_zip".to_string(),
            install_dir: "C:\\Apps\\nexus".to_string(),
            executable_path: "C:\\Apps\\nexus\\Nexus.exe".to_string(),
            installed_at: "2026-12-11T00:00:00Z".to_string(),
        }];
        write_registry_to(&reg, &sample).unwrap();
        let loaded = read_registry_from(&reg).unwrap();
        let _ = fs::remove_file(&reg);
        assert_eq!(loaded, sample);
    }
}
