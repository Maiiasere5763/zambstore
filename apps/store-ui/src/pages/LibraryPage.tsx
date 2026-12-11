import { FolderOpen, Library, Play, RefreshCw, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isNewerVersion } from '../utils/platform';

export function LibraryPage() {
  const {
    env,
    catalog,
    installedWindows,
    installedAndroid,
    updatesAvailable,
    setSelectedAppId,
    setActiveTab,
    launchApp,
    startInstall,
    requestUninstall,
    openFolder,
  } = useStore();

  const installedApps = (catalog?.apps ?? []).filter((app) => {
    if (env === 'desktop') return Boolean(installedWindows[app.id]);
    if (env === 'android') return Boolean(installedAndroid[app.id]);
    return false;
  });

  if (env === 'web') {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.1] bg-[#14161d]/40 p-14 text-center">
        <Library className="mb-3 h-10 w-10 text-indigo-400" />
        <h2 className="text-lg font-semibold text-zinc-100">
          Biblioteca Local disponível no Launcher
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-400">
          No navegador você pode baixar os instaladores diretamente pela aba Explorar.
          Para gerenciar instalações locais, atualizações em 1 clique e execução direta,
          utilize o Launcher Desktop (Windows) ou o App Android.
        </p>
        <button
          type="button"
          onClick={() => setActiveTab('explore')}
          className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
        >
          Ir para Explorar
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">Minha Biblioteca</h2>
          <p className="tabular-nums text-sm text-zinc-400">
            {installedApps.length} aplicativo(s) instalado(s) neste dispositivo
          </p>
        </div>
        {updatesAvailable.length > 0 && (
          <span className="tabular-nums rounded-full bg-amber-500/15 px-3.5 py-1.5 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/30">
            {updatesAvailable.length} atualização(ões) disponível(is)
          </span>
        )}
      </div>

      {installedApps.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.1] bg-[#14161d]/40 p-14 text-center">
          <Library className="mb-3 h-10 w-10 text-zinc-600" />
          <p className="text-base font-medium text-zinc-200">
            Nenhum aplicativo instalado ainda
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            Explore o catálogo e instale seu primeiro aplicativo.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {installedApps.map((app) => {
            const winRec = installedWindows[app.id];
            const androidRec = installedAndroid[app.id];
            const hasUpdate =
              env === 'desktop' && winRec && app.platforms.windows
                ? isNewerVersion(app.platforms.windows.version, winRec.version)
                : env === 'android' && androidRec && app.platforms.android
                  ? app.platforms.android.versionCode > androidRec.versionCode
                  : false;

            return (
              <div
                key={app.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#14161d] p-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]"
              >
                <button
                  type="button"
                  onClick={() => setSelectedAppId(app.id)}
                  className="flex items-center gap-4 text-left"
                >
                  <img
                    src={app.iconUrl}
                    alt={app.name}
                    className="h-14 w-14 rounded-xl object-cover"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-zinc-100 hover:text-indigo-300">
                        {app.name}
                      </h3>
                      {hasUpdate && (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300 ring-1 ring-amber-500/30">
                          Atualização disponível
                        </span>
                      )}
                    </div>
                    <p className="tabular-nums text-xs text-zinc-400">
                      Versão instalada:{' '}
                      {winRec ? `v${winRec.version}` : `v${androidRec?.versionName}`}
                    </p>
                  </div>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {hasUpdate ? (
                    <button
                      type="button"
                      onClick={() => void startInstall(app)}
                      className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Atualizar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void launchApp(app)}
                      className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Abrir
                    </button>
                  )}

                  {env === 'desktop' && (
                    <>
                      <button
                        type="button"
                        onClick={() => void openFolder(app.id)}
                        className="rounded-xl border border-white/[0.1] bg-white/[0.04] p-2 text-zinc-300 transition hover:bg-white/[0.08]"
                        title="Abrir pasta de instalação"
                        aria-label="Abrir pasta de instalação"
                      >
                        <FolderOpen className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => requestUninstall(app)}
                        className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2 text-rose-300 transition hover:bg-rose-500/20"
                        title="Desinstalar"
                        aria-label="Desinstalar"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
