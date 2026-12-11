import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type {
  AppEntry,
  DownloadProgressEvent,
  InstalledAppRecord,
} from '@app-store/shared-types';
import { isAndroid, isTauri, isValidHttpsUrl } from '../utils/platform';

export interface AndroidInstalledVersion {
  installed?: boolean;
  versionCode: number;
  versionName: string;
}

interface ApkInstallerPluginInterface {
  getInstalledAppVersion(options: {
    packageName: string;
  }): Promise<AndroidInstalledVersion | null>;
  downloadAndInstallApk(options: {
    appId: string;
    url: string;
    expectedSha256: string;
    fileName: string;
  }): Promise<void>;
  launchAndroidApp(options: { packageName: string }): Promise<void>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (event: DownloadProgressEvent) => void,
  ): Promise<PluginListenerHandle>;
}

const ApkInstaller = registerPlugin<ApkInstallerPluginInterface>('ApkInstaller');

export async function subscribeDownloadProgress(
  onProgress: (event: DownloadProgressEvent) => void,
): Promise<() => void> {
  if (isTauri()) {
    const unlisten: UnlistenFn = await listen<DownloadProgressEvent>(
      'download-progress',
      (event) => onProgress(event.payload),
    );
    return unlisten;
  }

  if (isAndroid()) {
    const handle = await ApkInstaller.addListener('downloadProgress', onProgress);
    return () => {
      void handle.remove();
    };
  }

  return () => {};
}

export async function getInstalledWindowsApps(): Promise<InstalledAppRecord[]> {
  if (!isTauri()) return [];
  return invoke<InstalledAppRecord[]>('get_installed_apps');
}

export async function installOrUpdateWindowsApp(
  app: AppEntry,
  onStage?: (stage: DownloadProgressEvent['stage']) => void,
): Promise<InstalledAppRecord> {
  const win = app.platforms.windows;
  if (!win) throw new Error('Este aplicativo não possui versão para Windows');
  if (!isValidHttpsUrl(win.downloadUrl)) {
    throw new Error('URL de download bloqueada: apenas HTTPS é permitido');
  }

  onStage?.('downloading');
  const tempPath = await invoke<string>('download_app', {
    appId: app.id,
    url: win.downloadUrl,
    fileName: win.fileName,
  });

  onStage?.('verifying');
  await invoke<boolean>('verify_sha256', {
    filePath: tempPath,
    expectedSha256: win.sha256,
  });

  onStage?.('installing');
  const record = await invoke<InstalledAppRecord>('install_app', {
    appId: app.id,
    version: win.version,
    installType: win.installType,
    downloadedFilePath: tempPath,
    executableRelativePath: win.executableRelativePath,
    silentArgs: win.silentArgs ?? [],
  });

  onStage?.('completed');
  return record;
}

export async function cancelWindowsDownload(appId: string): Promise<void> {
  if (!isTauri()) return;
  await invoke('cancel_download', { appId });
}

export async function launchWindowsApp(appId: string): Promise<void> {
  if (!isTauri()) return;
  await invoke('launch_app', { appId });
}

export async function uninstallWindowsApp(appId: string): Promise<void> {
  if (!isTauri()) return;
  await invoke('uninstall_app', { appId });
}

export async function openWindowsInstallFolder(appId: string): Promise<void> {
  if (!isTauri()) return;
  await invoke('open_install_folder', { appId });
}

export async function getAndroidInstalledVersion(
  packageName: string,
): Promise<AndroidInstalledVersion | null> {
  if (!isAndroid()) return null;
  try {
    const res = await ApkInstaller.getInstalledAppVersion({ packageName });
    if (!res || res.installed === false || !res.versionCode) return null;
    return res;
  } catch {
    return null;
  }
}

export async function installOrUpdateAndroidApp(app: AppEntry): Promise<void> {
  const android = app.platforms.android;
  if (!android) throw new Error('Este aplicativo não possui versão para Android');
  if (!isValidHttpsUrl(android.downloadUrl)) {
    throw new Error('URL de download bloqueada: apenas HTTPS é permitido');
  }

  await ApkInstaller.downloadAndInstallApk({
    appId: app.id,
    url: android.downloadUrl,
    expectedSha256: android.sha256,
    fileName: android.fileName,
  });
}

export async function launchAndroidApp(packageName: string): Promise<void> {
  if (!isAndroid()) return;
  await ApkInstaller.launchAndroidApp({ packageName });
}

export function triggerWebDownload(url: string, fileName: string): void {
  if (!isValidHttpsUrl(url)) {
    throw new Error('URL de download bloqueada: apenas HTTPS é permitido');
  }
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.click();
}
