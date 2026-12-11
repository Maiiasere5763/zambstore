import {
  Download,
  Play,
  RefreshCw,
  Trash2,
  XCircle,
  Loader2,
  Monitor,
  Smartphone,
} from 'lucide-react';
import type { AppEntry } from '@app-store/shared-types';
import { useStore } from '../context/StoreContext';
import { isNewerVersion } from '../utils/platform';

export function SmartActionButton({ app }: { app: AppEntry }) {
  const {
    env,
    installedWindows,
    installedAndroid,
    downloads,
    startInstall,
    cancelDownload,
    launchApp,
    requestUninstall,
  } = useStore();

  const progress = downloads[app.id];
  const win = app.platforms.windows;
  const android = app.platforms.android;

  if (progress) {
    const label =
      progress.stage === 'verifying'
        ? 'Verificando SHA-256...'
        : progress.stage === 'installing'
          ? 'Instalando...'
          : `Baixando (${Math.round(progress.percentage)}%)`;

    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled
          className="flex items-center gap-2 rounded-xl bg-indigo-600/30 px-5 py-2.5 text-sm font-semibold text-indigo-200"
        >
          <Loader2 className="h-4 w-4 animate-spin" />
          {label}
        </button>
        {env === 'desktop' && progress.stage === 'downloading' && (
          <button
            type="button"
            onClick={() => void cancelDownload(app.id)}
            className="rounded-xl border border-slate-700 bg-slate-800 p-2.5 text-slate-300 hover:bg-slate-700"
            title="Cancelar download"
          >
            <XCircle className="h-4 w-4" />
          </button>
        )}
      </div>
    );
  }

  // Desktop Launcher (Windows)
  if (env === 'desktop') {
    if (!win) {
      return (
        <span className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs text-slate-400">
          Disponível apenas para Android
        </span>
      );
    }

    const installed = installedWindows[app.id];
    if (installed) {
      const hasUpdate = isNewerVersion(win.version, installed.version);
      return (
        <div className="flex flex-wrap items-center gap-2.5">
          {hasUpdate ? (
            <button
              type="button"
              onClick={() => void startInstall(app, 'windows')}
              className="flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
            >
              <RefreshCw className="h-4 w-4" />
              Atualizar (v{installed.version} → v{win.version})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void launchApp(app)}
              className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              <Play className="h-4 w-4 fill-current" />
              Abrir
            </button>
          )}
          <button
            type="button"
            onClick={() => requestUninstall(app)}
            className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm font-medium text-rose-300 transition hover:bg-rose-500/20"
          >
            <Trash2 className="h-4 w-4" />
            Desinstalar
          </button>
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void startInstall(app, 'windows')}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500"
      >
        <Download className="h-4 w-4" />
        Instalar para Windows
      </button>
    );
  }

  // Android Companion
  if (env === 'android') {
    if (!android) {
      return (
        <span className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs text-slate-400">
          Disponível apenas para Windows
        </span>
      );
    }

    const installed = installedAndroid[app.id];
    if (installed) {
      const hasUpdate = android.versionCode > installed.versionCode;
      return hasUpdate ? (
        <button
          type="button"
          onClick={() => void startInstall(app, 'android')}
          className="flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
        >
          <RefreshCw className="h-4 w-4" />
          Atualizar APK (v{installed.versionName} → v{android.version})
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void launchApp(app)}
          className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          <Play className="h-4 w-4 fill-current" />
          Abrir
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void startInstall(app, 'android')}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
      >
        <Download className="h-4 w-4" />
        Instalar APK
      </button>
    );
  }

  // Web Browser
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {win && (
        <button
          type="button"
          onClick={() => void startInstall(app, 'windows')}
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500"
        >
          <Monitor className="h-4 w-4" />
          Baixar para Windows (.exe/.zip)
        </button>
      )}
      {android && (
        <button
          type="button"
          onClick={() => void startInstall(app, 'android')}
          className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-5 py-2.5 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
        >
          <Smartphone className="h-4 w-4" />
          Baixar APK (Android)
        </button>
      )}
    </div>
  );
}
