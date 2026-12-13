import {
  Compass,
  Library,
  Download,
  Settings,
  ShieldCheck,
  Monitor,
  Smartphone,
  Globe,
  X,
} from 'lucide-react';
import { useStore, type NavTab } from '../context/StoreContext';
import { ZambStoreLogo } from './ZambStoreLogo';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof Compass }[] = [
  { id: 'explore', label: 'Explorar', icon: Compass },
  { id: 'library', label: 'Biblioteca', icon: Library },
  { id: 'downloads', label: 'Downloads', icon: Download },
  { id: 'settings', label: 'Configurações', icon: Settings },
  { id: 'admin', label: 'Admin', icon: ShieldCheck },
];

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const {
    env,
    catalog,
    activeTab,
    setActiveTab,
    setSelectedAppId,
    downloads,
    updatesAvailable,
  } = useStore();

  const activeDownloadCount = Object.keys(downloads).length;

  const envMeta =
    env === 'desktop'
      ? { label: 'Launcher PC', icon: Monitor, color: 'text-emerald-400' }
      : env === 'android'
        ? { label: 'Android App', icon: Smartphone, color: 'text-sky-400' }
        : { label: 'Vitrine Web', icon: Globe, color: 'text-indigo-400' };

  const EnvIcon = envMeta.icon;

  const handleSelect = (id: NavTab) => {
    setSelectedAppId(null);
    setActiveTab(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-[#0f1015] px-4 py-6">
      <div className="mb-8 flex items-center justify-between gap-3 px-2">
        <div className="flex items-center gap-3 min-w-0">
          <ZambStoreLogo className="h-10 w-10 shrink-0 drop-shadow-[0_2px_8px_rgba(226,185,59,0.28)]" />
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-semibold tracking-tight text-zinc-100">
              {catalog?.storeName || 'ZambStore'}
            </h1>
            <div className={`flex items-center gap-1.5 text-[11px] font-medium ${envMeta.color}`}>
              <EnvIcon className="h-3 w-3" />
              <span>{envMeta.label}</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fechar menu"
          className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-zinc-100 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Navegação principal" className="flex flex-1 flex-col gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/70 ${
                isActive
                  ? 'bg-indigo-500/12 text-indigo-300 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] ring-1 ring-indigo-500/25'
                  : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`h-4 w-4 transition-colors ${
                    isActive ? 'text-indigo-400' : 'text-zinc-500 group-hover:text-zinc-300'
                  }`}
                />
                {item.label}
              </span>
              {item.id === 'library' && updatesAvailable.length > 0 && (
                <span className="tabular-nums rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300 ring-1 ring-amber-500/30">
                  {updatesAvailable.length}
                </span>
              )}
              {item.id === 'downloads' && activeDownloadCount > 0 && (
                <span className="tabular-nums rounded-full bg-indigo-500/20 px-2 py-0.5 text-[11px] font-semibold text-indigo-300 ring-1 ring-indigo-500/30">
                  {activeDownloadCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="mt-6 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 text-xs text-zinc-400 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]">
        <div className="flex items-center gap-2 font-medium text-zinc-200">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Integridade Verificada
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
          Binários validados com hash SHA-256 e transporte HTTPS.
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-white/[0.07] lg:block">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Menu de navegação">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-64 border-r border-white/[0.08] shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
