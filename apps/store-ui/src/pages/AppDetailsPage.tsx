import { useEffect, useState } from 'react';
import Markdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  HardDrive,
  Monitor,
  ShieldCheck,
  Smartphone,
  Tag,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBytes } from '../utils/platform';
import { SmartActionButton } from '../components/SmartActionButton';

export function AppDetailsPage() {
  const { catalog, selectedAppId, setSelectedAppId, pushToast } = useStore();
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  useEffect(() => {
    if (!lightboxUrl) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxUrl(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxUrl]);

  const app = catalog?.apps.find((a) => a.id === selectedAppId);
  if (!app) return null;

  const win = app.platforms.windows;
  const android = app.platforms.android;
  const primary = win ?? android;

  const handleCopyHash = async (hash: string) => {
    await navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    pushToast('info', 'Hash SHA-256 copiado para a área de transferência');
    setTimeout(() => setCopiedHash(null), 2000);
  };

  return (
    <div className="space-y-8">
      <button
        type="button"
        onClick={() => setSelectedAppId(null)}
        className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#14161d] px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:border-white/[0.14] hover:bg-[#191b24]"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar para Explorar
      </button>

      <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#14161d] shadow-2xl shadow-black/40">
        <div className="relative h-52 w-full overflow-hidden bg-gradient-to-br from-[#1b1f38] via-[#141624] to-[#0f1017]">
          {app.bannerUrl ? (
            <img
              src={app.bannerUrl}
              alt={app.name}
              className="h-full w-full object-cover opacity-60"
            />
          ) : (
            <img
              src={app.iconUrl}
              alt=""
              aria-hidden="true"
              className="h-full w-full scale-150 object-cover opacity-20 blur-3xl"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#14161d] via-[#14161d]/40 to-transparent" />
        </div>

        <div className="relative z-10 -mt-14 flex flex-col justify-between gap-6 px-6 pb-8 md:flex-row md:items-end">
          <div className="flex items-end gap-5">
            <img
              src={app.iconUrl}
              alt={app.name}
              className="h-24 w-24 rounded-2xl border-4 border-[#14161d] bg-zinc-900 object-cover shadow-xl"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-2xl font-bold tracking-tight text-white">{app.name}</h2>
                <span className="rounded-lg border border-white/[0.08] bg-white/[0.05] px-2.5 py-0.5 text-xs font-medium text-zinc-300">
                  {app.category}
                </span>
              </div>
              <p className="mt-1 text-sm text-zinc-400">{app.tagline}</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-zinc-400">
                <span>Desenvolvedor: <strong className="font-medium text-zinc-300">{app.developer}</strong></span>
                {primary && (
                  <>
                    <span className="flex items-center gap-1 tabular-nums">
                      <Tag className="h-3.5 w-3.5 text-zinc-500" /> v{primary.version}
                    </span>
                    <span className="flex items-center gap-1 tabular-nums">
                      <HardDrive className="h-3.5 w-3.5 text-zinc-500" />{' '}
                      {formatBytes(primary.sizeBytes)}
                    </span>
                    <span className="flex items-center gap-1 tabular-nums">
                      <Calendar className="h-3.5 w-3.5 text-zinc-500" /> {primary.releaseDate}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <SmartActionButton app={app} />
        </div>
      </div>

      {app.screenshots.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Capturas de Tela
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {app.screenshots.map((shot, idx) => (
              <button
                key={shot + idx}
                type="button"
                onClick={() => setLightboxUrl(shot)}
                className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#14161d] transition hover:border-indigo-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/70"
              >
                <img
                  src={shot}
                  alt={`${app.name} screenshot ${idx + 1}`}
                  className="aspect-video w-full object-cover transition duration-300 hover:scale-105"
                />
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#14161d] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)] lg:col-span-2">
          <h3 className="text-base font-semibold text-zinc-100">Descrição</h3>
          <div className="prose prose-invert prose-sm max-w-[68ch] leading-relaxed text-zinc-300">
            <Markdown rehypePlugins={[rehypeSanitize]}>{app.description}</Markdown>
          </div>

          {app.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {app.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-xs text-zinc-400"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </section>

        <aside className="space-y-4">
          {win && (
            <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#14161d] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <Monitor className="h-4 w-4 text-indigo-400" />
                  Windows (v{win.version})
                </span>
                <span className="rounded-md border border-white/[0.06] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                  {win.installType}
                </span>
              </div>
              <p className="tabular-nums text-xs text-zinc-400">
                Tamanho: {formatBytes(win.sizeBytes)} • {win.releaseDate}
              </p>
              <div className="rounded-xl border border-white/[0.06] bg-[#09090b]/70 p-3 text-xs leading-relaxed text-zinc-300 whitespace-pre-line">
                {win.changelog || 'Sem notas de versão.'}
              </div>
              <button
                type="button"
                onClick={() => void handleCopyHash(win.sha256)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#09090b]/80 px-3 py-2 text-left font-mono text-[11px] text-zinc-400 transition hover:border-white/[0.15] hover:text-zinc-200"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  SHA-256: {win.sha256.slice(0, 18)}...
                </span>
                {copiedHash === win.sha256 ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          )}

          {android && (
            <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#14161d] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <Smartphone className="h-4 w-4 text-emerald-400" />
                  Android (v{android.version})
                </span>
                <span className="rounded-md border border-white/[0.06] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                  SDK {android.minSdk}+
                </span>
              </div>
              <p className="tabular-nums text-xs text-zinc-400">
                {android.packageName} • {formatBytes(android.sizeBytes)}
              </p>
              <div className="rounded-xl border border-white/[0.06] bg-[#09090b]/70 p-3 text-xs leading-relaxed text-zinc-300 whitespace-pre-line">
                {android.changelog || 'Sem notas de versão.'}
              </div>
              <button
                type="button"
                onClick={() => void handleCopyHash(android.sha256)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#09090b]/80 px-3 py-2 text-left font-mono text-[11px] text-zinc-400 transition hover:border-white/[0.15] hover:text-zinc-200"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  SHA-256: {android.sha256.slice(0, 18)}...
                </span>
                {copiedHash === android.sha256 ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          )}
        </aside>
      </div>

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Visualização ampliada da captura de tela"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            aria-label="Fechar visualização"
            onClick={() => setLightboxUrl(null)}
            className="absolute right-6 top-6 rounded-full border border-white/10 bg-zinc-900 p-2 text-zinc-300 hover:bg-zinc-800"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Screenshot ampliada"
            className="max-h-[85vh] max-w-[90vw] rounded-2xl border border-white/10 object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
