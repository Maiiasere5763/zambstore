import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex max-w-sm flex-col gap-2" role="status" aria-live="polite">
      {toasts.map((toast) => {
        const styles =
          toast.type === 'success'
            ? 'border-emerald-500/35 bg-[#121f1a]/95 text-emerald-200'
            : toast.type === 'error'
              ? 'border-rose-500/35 bg-[#221318]/95 text-rose-200'
              : 'border-white/[0.12] bg-[#181a22]/95 text-zinc-200';

        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? AlertCircle
              : Info;

        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur-xl ${styles}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="flex-1 text-xs leading-snug">{toast.message}</p>
            <button
              type="button"
              aria-label="Fechar notificação"
              onClick={() => dismissToast(toast.id)}
              className="opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
