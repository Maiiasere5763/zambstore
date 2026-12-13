import { Monitor, Smartphone } from 'lucide-react';
import type { AppEntry } from '@app-store/shared-types';
import { formatBytes } from '../utils/platform';
import { useStore } from '../context/StoreContext';

export function AppCard({ app }: { app: AppEntry }) {
  const { setSelectedAppId, installedWindows, installedAndroid, downloads } =
    useStore();

  const win = app.platforms.windows;
  const android = app.platforms.android;
  const primarySize = win?.sizeBytes ?? android?.sizeBytes ?? 0;
  const isInstalled = Boolean(installedWindows[app.id] || installedAndroid[app.id]);
  const activeDownload = downloads[app.id];

  return (
    <button
      type="button"
      onClick={() => setSelectedAppId(app.id)}
      className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#14161d] text-left shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-400/35 hover:bg-[#191b24] hover:shadow-xl hover:shadow-black/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/70"
    >
      <div className="relative h-32 w-full overflow-hidden bg-gradient-to-br from-[#1b1f38] via-[#141624] to-[#0f1017]">
        {app.bannerUrl ? (
          <img
            src={app.bannerUrl}
            alt={app.name}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <img
            src={app.iconUrl}
            alt=""
            aria-hidden="true"
            className="h-full w-full scale-150 object-cover opacity-20 blur-2xl transition duration-500 group-hover:scale-[1.6]"
            loading="lazy"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#14161d] via-[#14161d]/30 to-transparent" />
        {isInstalled && (
          <span className="absolute right-3 top-3 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/35 backdrop-blur-md">
            Instalado
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-4 pb-4 pt-1">
        <div className="relative z-10 -mt-10 mb-3 flex items-end gap-3.5">
          <img
            src={app.iconUrl}
            alt={app.name}
            className="relative h-14 w-14 rounded-xl border-2 border-[#14161d] bg-zinc-900 object-cover shadow-lg"
          />
          <div className="min-w-0 flex-1 pt-4">
            <h3 className="truncate text-[15px] font-semibold tracking-tight text-zinc-100 transition-colors group-hover:text-indigo-300">
              {app.name}
            </h3>
            <p className="truncate text-xs text-zinc-400">{app.category}</p>
          </div>
        </div>

        <p className="line-clamp-2 flex-1 text-xs leading-relaxed text-zinc-400">
          {app.tagline}
        </p>

        {activeDownload ? (
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between text-[11px] font-medium text-indigo-300">
              <span>
                {activeDownload.stage === 'verifying'
                  ? 'Verificando SHA-256...'
                  : activeDownload.stage === 'installing'
                    ? 'Instalando...'
                    : 'Baixando...'}
              </span>
              <span className="tabular-nums">{Math.round(activeDownload.percentage)}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all"
                style={{ width: `${activeDownload.percentage}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-xs text-zinc-400">
            <div className="flex items-center gap-1.5">
              {win && (
                <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.06] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                  <Monitor className="h-3 w-3 text-indigo-400" />
                  .exe
                </span>
              )}
              {android && (
                <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.06] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                  <Smartphone className="h-3 w-3 text-emerald-400" />
                  .apk
                </span>
              )}
            </div>
            <span className="tabular-nums font-mono text-[11px] text-zinc-400">
              {formatBytes(primarySize)}
            </span>
          </div>
        )}
      </div>
    </button>
  );
}
