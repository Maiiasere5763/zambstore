import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function ConfirmUninstallModal() {
  const { uninstallTarget, cancelUninstall, confirmUninstall } = useStore();

  useEffect(() => {
    if (!uninstallTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelUninstall();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [uninstallTarget, cancelUninstall]);

  if (!uninstallTarget) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="uninstall-title"
      onClick={cancelUninstall}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#181a22] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center gap-3 text-rose-400">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 ring-1 ring-rose-500/25">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 id="uninstall-title" className="text-base font-semibold text-zinc-100">
              Desinstalar {uninstallTarget.name}?
            </h3>
            <p className="text-xs text-zinc-400">
              Os arquivos locais do aplicativo serão removidos.
            </p>
          </div>
        </div>
        <p className="mb-6 text-sm leading-relaxed text-zinc-300">
          Esta ação remove a pasta de instalação gerenciada pelo Launcher e atualiza sua
          biblioteca local.
        </p>
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={cancelUninstall}
            className="rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 py-2 text-sm font-medium text-zinc-300 transition hover:bg-white/[0.08]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void confirmUninstall()}
            className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-500"
          >
            Confirmar Desinstalação
          </button>
        </div>
      </div>
    </div>
  );
}
