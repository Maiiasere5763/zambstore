import { DownloadCloud, XCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBytes } from '../utils/platform';

export function DownloadsPage() {
  const { downloads, catalog, cancelDownload, env } = useStore();
  const entries = Object.values(downloads);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-white">Fila de Downloads</h2>
        <p className="text-sm text-zinc-400">
          Acompanhe transferências, verificação SHA-256 e instalação em tempo real.
        </p>
      </div>

      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.1] bg-[#14161d]/40 p-14 text-center">
          <DownloadCloud className="mb-3 h-10 w-10 text-zinc-600" />
          <p className="text-base font-medium text-zinc-200">
            Nenhum download em andamento
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            Quando você instalar ou atualizar um aplicativo, o progresso aparecerá aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map((item) => {
            const app = catalog?.apps.find((a) => a.id === item.appId);
            return (
              <div
                key={item.appId}
                className="rounded-2xl border border-white/[0.08] bg-[#14161d] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]"
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-semibold text-zinc-100">
                      {app?.name || item.appId}
                    </h3>
                    <p className="tabular-nums text-xs text-zinc-400">
                      {item.stage === 'verifying'
                        ? 'Verificando integridade SHA-256...'
                        : item.stage === 'installing'
                          ? 'Extraindo e registrando aplicativo...'
                          : `${formatBytes(item.bytesDownloaded)} / ${formatBytes(item.totalBytes)} • ${formatBytes(item.speedBytesPerSec)}/s`}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="tabular-nums font-mono text-sm font-semibold text-indigo-300">
                      {Math.round(item.percentage)}%
                    </span>
                    {env === 'desktop' && item.stage === 'downloading' && (
                      <button
                        type="button"
                        onClick={() => void cancelDownload(item.appId)}
                        className="rounded-lg border border-white/[0.1] p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-rose-300"
                        title="Cancelar"
                        aria-label="Cancelar download"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all"
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
