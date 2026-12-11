import { Database, RotateCcw, Shield } from 'lucide-react';
import { getDataMode } from '../services/catalogService';
import { useStore } from '../context/StoreContext';

export function SettingsPage() {
  const { env, resetDemoCatalog } = useStore();
  const mode = getDataMode();

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-white">Configurações</h2>
        <p className="text-sm text-zinc-400">
          Detalhes do ambiente atual, fonte de catálogo e políticas de segurança.
        </p>
      </div>

      <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#14161d] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]">
        <div className="flex items-center gap-3">
          <Database className="h-5 w-5 text-indigo-400" />
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              Fonte de Dados & Storage
            </h3>
            <p className="text-xs text-zinc-400">
              Modo ativo:{' '}
              <strong className="uppercase text-zinc-200">{mode}</strong> • Ambiente:{' '}
              <strong className="uppercase text-zinc-200">{env}</strong>
            </p>
          </div>
        </div>

        {mode === 'mock' && (
          <button
            type="button"
            onClick={resetDemoCatalog}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.08]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restaurar Catálogo de Exemplo
          </button>
        )}
      </div>

      <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#14161d] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]">
        <div className="flex items-center gap-3">
          <Shield className="h-5 w-5 text-emerald-400" />
          <h3 className="text-sm font-semibold text-zinc-100">
            Políticas de Segurança Ativas
          </h3>
        </div>
        <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-zinc-400">
          <li>Somente URLs HTTPS são aceitas pelo validador Zod e pelos launchers.</li>
          <li>
            Validação SHA-256 obrigatória antes da extração no Windows e antes do
            instalador no Android.
          </li>
          <li>
            Conteúdo Markdown sanitizado via <code className="text-zinc-300">rehype-sanitize</code>.
          </li>
          <li>
            Instalações Windows isoladas em{' '}
            <code className="text-zinc-300">%LOCALAPPDATA%\ZambStore\apps\</code>.
          </li>
        </ul>
      </div>
    </div>
  );
}
