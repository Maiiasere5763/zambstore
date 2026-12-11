import { useEffect, useRef } from 'react';
import { Menu, Search, RefreshCw, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function TopBar({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const { searchQuery, setSearchQuery, refreshAll, loading, setSelectedAppId, setActiveTab } =
    useStore();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-white/[0.07] bg-[#09090b]/85 px-4 py-3.5 backdrop-blur-xl sm:px-6">
      <div className="flex flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menu"
          className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2 text-zinc-300 hover:bg-white/[0.07] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="relative flex-1 max-w-xl">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            ref={inputRef}
            type="text"
            aria-label="Buscar aplicativos"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSelectedAppId(null);
              setActiveTab('explore');
            }}
            placeholder="Buscar aplicativos, tags ou categorias..."
            className="w-full rounded-xl border border-white/[0.08] bg-[#14161d] py-2 pl-10 pr-16 text-[13px] text-zinc-100 placeholder:text-zinc-500 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)] transition focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-zinc-100"
              aria-label="Limpar busca"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 sm:inline-block">
              Ctrl K
            </kbd>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => void refreshAll()}
        disabled={loading}
        className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#14161d] px-3.5 py-2 text-xs font-medium text-zinc-200 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] transition hover:border-white/[0.14] hover:bg-[#1a1d26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/70 disabled:opacity-50"
      >
        <RefreshCw className={`h-3.5 w-3.5 text-zinc-400 ${loading ? 'animate-spin' : ''}`} />
        <span className="hidden sm:inline">Atualizar Catálogo</span>
      </button>
    </header>
  );
}
