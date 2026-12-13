import { useMemo, useState } from 'react';
import { Sparkles, Monitor, Smartphone, Layers, PackageOpen, ArrowUpRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { AppCard } from '../components/AppCard';

type PlatformFilter = 'all' | 'windows' | 'android';

export function ExplorePage() {
  const { catalog, loading, error, searchQuery, setSelectedAppId, refreshAll } =
    useStore();
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('Todas');

  const categories = useMemo(() => {
    if (!catalog) return ['Todas'];
    const unique = Array.from(new Set(catalog.apps.map((a) => a.category)));
    return ['Todas', ...unique];
  }, [catalog]);

  const featuredApps = useMemo(
    () => catalog?.apps.filter((a) => a.featured) ?? [],
    [catalog],
  );

  const filteredApps = useMemo(() => {
    if (!catalog) return [];
    const q = searchQuery.trim().toLowerCase();
    return catalog.apps.filter((app) => {
      if (platformFilter === 'windows' && !app.platforms.windows) return false;
      if (platformFilter === 'android' && !app.platforms.android) return false;
      if (categoryFilter !== 'Todas' && app.category !== categoryFilter) return false;
      if (q) {
        const hay = `${app.name} ${app.tagline} ${app.tags.join(' ')} ${app.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, platformFilter, categoryFilter, searchQuery]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-72 animate-pulse rounded-3xl border border-white/[0.06] bg-[#14161d]" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-72 animate-pulse rounded-2xl border border-white/[0.06] bg-[#14161d]" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-950/20 p-12 text-center">
        <p className="text-base font-semibold text-rose-300">
          Não foi possível carregar o catálogo
        </p>
        <p className="mt-1 text-sm text-zinc-400">{error}</p>
        <button
          type="button"
          onClick={() => void refreshAll()}
          className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-500"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const heroApp = featuredApps[0];

  return (
    <div className="space-y-8">
      {heroApp && !searchQuery && platformFilter === 'all' && categoryFilter === 'Todas' && (
        <section className="relative overflow-hidden rounded-3xl border border-white/[0.09] bg-gradient-to-br from-[#1a1f3d] via-[#121420] to-[#09090b] shadow-2xl shadow-black/40">
          {heroApp.bannerUrl ? (
            <img
              src={heroApp.bannerUrl}
              alt={heroApp.name}
              className="h-72 w-full object-cover opacity-45 sm:h-80"
            />
          ) : (
            <img
              src={heroApp.iconUrl}
              alt=""
              aria-hidden="true"
              className="h-72 w-full scale-125 object-cover opacity-20 blur-3xl sm:h-80"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090b] via-[#09090b]/85 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090b]/90 via-transparent to-transparent" />
          <div className="relative -mt-72 flex h-72 flex-col justify-end p-6 sm:-mt-80 sm:h-80 sm:p-8 md:max-w-2xl">
            <span className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-300 ring-1 ring-indigo-500/35 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" />
              Em Destaque
            </span>
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {heroApp.name}
            </h2>
            <p className="mt-2 line-clamp-2 max-w-xl text-sm leading-relaxed text-zinc-300">
              {heroApp.tagline}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setSelectedAppId(heroApp.id)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                Explorar Aplicativo
                <ArrowUpRight className="h-4 w-4" />
              </button>
              <span className="text-xs font-medium text-zinc-400">
                por {heroApp.developer}
              </span>
            </div>
          </div>
        </section>
      )}

      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all' as const, label: 'Todos', icon: Layers },
            { id: 'windows' as const, label: 'Windows', icon: Monitor },
            { id: 'android' as const, label: 'Android', icon: Smartphone },
          ].map((item) => {
            const Icon = item.icon;
            const active = platformFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPlatformFilter(item.id)}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/70 ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                    : 'border border-white/[0.08] bg-[#14161d] text-zinc-300 hover:border-white/[0.14] hover:bg-[#191b24]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/70 ${
                categoryFilter === cat
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'bg-white/[0.04] text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {filteredApps.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.1] bg-[#14161d]/40 p-14 text-center">
          <PackageOpen className="mb-3 h-10 w-10 text-zinc-600" />
          <p className="text-base font-medium text-zinc-200">
            Nenhum aplicativo encontrado
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            Tente ajustar os filtros de plataforma, categoria ou busca.
          </p>
        </div>
      ) : (
        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredApps.map((app) => (
            <AppCard key={app.id} app={app} />
          ))}
        </section>
      )}
    </div>
  );
}
