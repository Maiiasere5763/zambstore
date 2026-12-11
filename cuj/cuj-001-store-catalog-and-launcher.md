---
id: cuj-001
title: "Catálogo Zod, Vitrine Multiplataforma, Launcher Windows e Instalador Android"
status: review
priority: critical
created: 2026-12-11
updated: 2026-12-11
---

# CUJ-001: Catálogo Zod, Vitrine Multiplataforma, Launcher Windows e Instalador Android

## 使用者故事（User Story）

> Como usuário e administrador da loja,
> quero explorar, publicar, baixar, verificar integridade SHA-256, instalar e executar apps Windows (.exe/.zip) e Android (.apk) a partir de um único catálogo validado por Zod,
> para distribuir e gerenciar softwares multiplataforma com segurança e atualização automática.

---

## 前置條件（Preconditions）

- [x] Node.js 20+, npm workspaces e Rust/Cargo instalados.
- [x] `packages/shared-types` compilado e validado com Zod.
- [x] `data/catalog.example.json` populado com 4 aplicativos de exemplo (Windows, Android e multiplataforma).

---

## 步驟流程（Step-by-Step Flow）

1. O sistema carrega o catálogo via `catalogService` (`mock`, `github` ou `cloud`) e valida com `StoreCatalogSchema`.
2. A vitrine (`store-ui`) exibe destaques, filtros por plataforma/categoria/busca e página de detalhes com Markdown sanitizado.
3. No painel `/admin`, o administrador arrasta um binário `.exe`/`.zip`/`.apk`, calcula SHA-256 via Web Crypto API e exporta/salva o catálogo.
4. No Launcher Windows (Tauri v2), o comando `download_app` baixa via HTTPS em streaming, `verify_sha256` valida o hash, `install_app` extrai/instala em `%LOCALAPPDATA%\ZambStore\apps\<app_id>\` e `launch_app` executa o binário.
5. No Android (Capacitor), `ApkInstallerPlugin` verifica `canRequestPackageInstalls()`, baixa com progresso, valida SHA-256 e dispara a instalação via `FileProvider`.

---

## 驗收標準（Acceptance Criteria）

- [x] **AC-1**：`StoreCatalogSchema` aceita `data/catalog.example.json` e rejeita URLs HTTP não-HTTPS e hashes SHA-256 inválidos.
- [x] **AC-2**：`apps/store-ui` compila (`tsc -b && vite build`) sem erros de tipo ou bundle, com detecção `isTauri()` / `isAndroid()`.
- [x] **AC-3**：`apps/desktop-launcher` compila em Rust e passa nos testes unitários de SHA-256, bloqueio de path traversal e registro `installed.json`.
- [x] **AC-4**：`apps/android-launcher` contém `AndroidManifest.xml`, `file_paths.xml` e `ApkInstallerPlugin.kt` completos.

---

## 技術規格（Technical Spec）

### 架構決策

- Monorepo npm workspaces (`packages/shared-types`, `apps/store-ui`, `apps/desktop-launcher`, `apps/android-launcher`).
- Validação compartilhada via Zod v3 e sanitização Markdown via `rehype-sanitize`.
- Backend local desktop em Rust (Tauri v2) e ponte Android em Kotlin (Capacitor 6).

### 檔案結構

```text
packages/shared-types/src/schema.ts
apps/store-ui/src/services/{catalogService,storageService,launcherBridge}.ts
apps/desktop-launcher/src-tauri/src/lib.rs
apps/android-launcher/android/app/src/main/java/com/zambstore/launcher/ApkInstallerPlugin.kt
```

### 依賴

- `zod`, `react` 19, `vite` 6, `tailwindcss` 4, `lucide-react`, `react-markdown`, `rehype-sanitize`, `@supabase/supabase-js`, `@tauri-apps/api`, `@capacitor/core`.
- Crates Rust: `tauri`, `reqwest`, `sha2`, `hex`, `zip`, `tokio`, `dirs`, `chrono`.

---

## 測試案例（Test Cases）

### 正常路徑（Happy Path）

| 測試名稱 | 輸入 | 預期輸出 |
|---------|------|---------|
| valid_catalog_example | `data/catalog.example.json` | 4 apps validados (Win, Android e multi) |
| sha256_rust_compute | `"hello world"` | `b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9` |
| installed_registry_roundtrip | `InstalledAppRecord` | Leitura e gravação idênticas em JSON |

### 錯誤處理（Error Cases）

| 測試名稱 | 輸入 | 預期行為 |
|---------|------|---------|
| reject_http_url | `http://example.com/app.exe` | Rejeitado pelo `HttpsUrlSchema` e pelo Rust/Kotlin |
| reject_path_traversal | `../../Windows/System32/cmd.exe` | Bloqueado por `resolve_safe_subpath` |
| reject_bad_sha256 | `"abc123"` | Rejeitado pelo `Sha256Schema` e arquivo apagado no Rust/Kotlin |

---

## 邊界案例（Edge Cases）

- [x] Cancelamento de download em andamento no Tauri remove o arquivo temporário parcial.
- [x] Aplicativo Android sem permissão `canRequestPackageInstalls()` abre as configurações do sistema antes de prosseguir.
- [x] Catálogo vazio ou busca sem resultados exibe estado vazio amigável.

---

## 備註（Notes）

- Ambiente local sem `ANDROID_HOME` configurado; compilação `.apk` documentada no `README.md`.
