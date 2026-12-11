import { useState, type DragEvent } from 'react';
import {
  Download,
  Lock,
  Plus,
  Save,
  Trash2,
  UploadCloud,
  Edit3,
  CheckCircle2,
} from 'lucide-react';
import {
  AppEntrySchema,
  type AppEntry,
  type WindowsInstallType,
} from '@app-store/shared-types';
import { useStore } from '../context/StoreContext';
import {
  exportCatalogJson,
  getApiBaseUrl,
  getDataMode,
  getSupabaseClient,
  removeAppFromCatalog,
  upsertAppInCatalog,
} from '../services/catalogService';
import { analyzeBinaryFile, uploadBinary } from '../services/storageService';
import { formatBytes } from '../utils/platform';

function createEmptyApp(): AppEntry {
  return {
    id: '',
    slug: '',
    name: '',
    tagline: '',
    description: '## Sobre o Aplicativo\n\nDescreva os recursos aqui.',
    category: 'Utilitários',
    tags: ['produtividade'],
    developer: 'Meu Estúdio',
    iconUrl:
      'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=256&q=80',
    bannerUrl:
      'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1200&q=80',
    screenshots: [],
    featured: false,
    platforms: {
      windows: {
        version: '1.0.0',
        releaseDate: new Date().toISOString().slice(0, 10),
        changelog: '- Lançamento inicial',
        installType: 'portable_zip',
        fileName: 'app-1.0.0-win64.zip',
        executableRelativePath: 'App.exe',
        downloadUrl: 'https://github.com/meu-estudio/releases/download/v1.0.0/app-1.0.0-win64.zip',
        sizeBytes: 1024000,
        sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      },
    },
  };
}

export function AdminPage() {
  const { catalog, persistCatalog, pushToast } = useStore();
  const mode = getDataMode();
  const apiBase = getApiBaseUrl();

  const [authenticated, setAuthenticated] = useState(false);
  const [adminToken, setAdminToken] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [editing, setEditing] = useState<AppEntry | null>(null);
  const [tagsInput, setTagsInput] = useState('');
  const [screenshotsInput, setScreenshotsInput] = useState('');
  const [enableWindows, setEnableWindows] = useState(true);
  const [enableAndroid, setEnableAndroid] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (apiBase) {
      if (!password.trim()) {
        pushToast('error', 'Informe o ADMIN_API_TOKEN do Worker');
        return;
      }
      setAdminToken(password.trim());
      setAuthenticated(true);
      pushToast('success', 'Sessão Admin conectada ao Worker R2');
      return;
    }

    if (mode === 'cloud') {
      const supabase = getSupabaseClient();
      if (!supabase) {
        pushToast('error', 'Supabase não configurado no .env');
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        pushToast('error', error.message);
        return;
      }
      setAuthenticated(true);
      pushToast('success', 'Autenticado via Supabase');
      return;
    }

    const expected = import.meta.env.VITE_ADMIN_PASSWORD || 'admin123';
    if (password === expected) {
      setAuthenticated(true);
      pushToast('success', 'Painel Admin desbloqueado');
    } else {
      pushToast('error', 'Senha incorreta');
    }
  };

  const startEdit = (app: AppEntry) => {
    setEditing(structuredClone(app));
    setTagsInput(app.tags.join(', '));
    setScreenshotsInput(app.screenshots.join('\n'));
    setEnableWindows(Boolean(app.platforms.windows));
    setEnableAndroid(Boolean(app.platforms.android));
    setFormErrors([]);
  };

  const startNew = () => {
    const fresh = createEmptyApp();
    setEditing(fresh);
    setTagsInput(fresh.tags.join(', '));
    setScreenshotsInput('');
    setEnableWindows(true);
    setEnableAndroid(false);
    setFormErrors([]);
  };

  const handleBinaryDrop = async (
    target: 'windows' | 'android',
    file: File,
  ) => {
    if (!editing) return;
    setUploading(true);
    try {
      const info = await analyzeBinaryFile(file);
      const version =
        target === 'windows'
          ? editing.platforms.windows?.version || '1.0.0'
          : editing.platforms.android?.version || '1.0.0';
      const downloadUrl = await uploadBinary(
        file,
        editing.id || 'novo-app',
        version,
        {
          platform: target,
          sha256: info.sha256,
          adminToken: adminToken || undefined,
        },
      );

      setEditing((prev) => {
        if (!prev) return prev;
        if (target === 'windows') {
          return {
            ...prev,
            platforms: {
              ...prev.platforms,
              windows: {
                ...(prev.platforms.windows ?? {
                  version: '1.0.0',
                  releaseDate: new Date().toISOString().slice(0, 10),
                  changelog: '',
                  installType: 'portable_zip',
                  executableRelativePath: 'App.exe',
                }),
                fileName: info.fileName,
                sizeBytes: info.sizeBytes,
                sha256: info.sha256,
                downloadUrl,
              },
            },
          };
        }
        return {
          ...prev,
          platforms: {
            ...prev.platforms,
            android: {
              ...(prev.platforms.android ?? {
                packageName: 'com.meuestudio.novoapp',
                version: '1.0.0',
                versionCode: 1,
                minSdk: 24,
                releaseDate: new Date().toISOString().slice(0, 10),
                changelog: '',
              }),
              fileName: info.fileName,
              sizeBytes: info.sizeBytes,
              sha256: info.sha256,
              downloadUrl,
            },
          },
        };
      });

      pushToast(
        'success',
        `SHA-256 calculado para ${info.fileName} (${formatBytes(info.sizeBytes)})`,
      );
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Erro ao processar binário',
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSaveApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !catalog) return;

    const candidate: AppEntry = {
      ...editing,
      slug: editing.slug || editing.id,
      tags: tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      screenshots: screenshotsInput
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      platforms: {
        ...(enableWindows && editing.platforms.windows
          ? { windows: editing.platforms.windows }
          : {}),
        ...(enableAndroid && editing.platforms.android
          ? { android: editing.platforms.android }
          : {}),
      },
    };

    const parsed = AppEntrySchema.safeParse(candidate);
    if (!parsed.success) {
      setFormErrors(
        parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      );
      return;
    }

    setFormErrors([]);
    const nextCatalog = upsertAppInCatalog(catalog, parsed.data);
    await persistCatalog(nextCatalog, adminToken || undefined);
    setEditing(null);
  };

  const handleDeleteApp = async (appId: string) => {
    if (!catalog) return;
    const next = removeAppFromCatalog(catalog, appId);
    await persistCatalog(next, adminToken || undefined);
  };

  if (!authenticated) {
    return (
      <div className="mx-auto mt-10 max-w-md rounded-2xl border border-slate-800 bg-slate-900/70 p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Painel Administrativo</h2>
            <p className="text-xs text-slate-400">
              Modo: <strong className="uppercase">{mode}</strong>
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
          {mode === 'cloud' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                E-mail (Supabase)
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Senha de Acesso
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'cloud' ? '••••••••' : 'Padrão demo: admin123'}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Entrar no Painel
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Gerenciar Catálogo</h2>
          <p className="text-sm text-slate-400">
            Crie, edite aplicativos e calcule SHA-256 automaticamente via drag-and-drop.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {catalog && mode !== 'cloud' && (
            <button
              type="button"
              onClick={() => exportCatalogJson(catalog)}
              className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <Download className="h-4 w-4" />
              Baixar catalog.json
            </button>
          )}
          <button
            type="button"
            onClick={startNew}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Novo Aplicativo
          </button>
        </div>
      </div>

      {editing ? (
        <form
          onSubmit={(e) => void handleSaveApp(e)}
          className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-6"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white">
              {editing.id ? `Editando: ${editing.name || editing.id}` : 'Novo Aplicativo'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs text-slate-400 hover:text-slate-200"
            >
              Cancelar
            </button>
          </div>

          {formErrors.length > 0 && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-xs text-rose-200">
              <p className="mb-1 font-semibold">Corrija os campos abaixo:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {formErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">ID (slug único)</label>
              <input
                type="text"
                value={editing.id}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    id: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                  })
                }
                placeholder="meu-app-exemplo"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Nome do App</label>
              <input
                type="text"
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Categoria</label>
              <input
                type="text"
                value={editing.category}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Desenvolvedor</label>
              <input
                type="text"
                value={editing.developer}
                onChange={(e) => setEditing({ ...editing, developer: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs text-slate-400">Tagline (1 linha)</label>
              <input
                type="text"
                value={editing.tagline}
                onChange={(e) => setEditing({ ...editing, tagline: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">URL do Ícone (HTTPS)</label>
              <input
                type="url"
                value={editing.iconUrl}
                onChange={(e) => setEditing({ ...editing, iconUrl: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">URL do Banner (HTTPS)</label>
              <input
                type="url"
                value={editing.bannerUrl}
                onChange={(e) => setEditing({ ...editing, bannerUrl: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Tags (separadas por vírgula)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div className="flex items-center gap-2 pt-5">
              <input
                id="featured-toggle"
                type="checkbox"
                checked={editing.featured}
                onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-indigo-600"
              />
              <label htmlFor="featured-toggle" className="text-sm text-slate-300">
                Destacar no Hero Banner (featured)
              </label>
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs text-slate-400">
                Descrição (Markdown)
              </label>
              <textarea
                rows={4}
                value={editing.description}
                onChange={(e) =>
                  setEditing({ ...editing, description: e.target.value })
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs text-slate-400">
                Screenshots (1 URL HTTPS por linha)
              </label>
              <textarea
                rows={2}
                value={screenshotsInput}
                onChange={(e) => setScreenshotsInput(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              />
            </div>
          </div>

          {/* Windows Platform */}
          <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <input
                type="checkbox"
                checked={enableWindows}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setEnableWindows(checked);
                  if (checked && !editing.platforms.windows) {
                    setEditing({
                      ...editing,
                      platforms: {
                        ...editing.platforms,
                        windows: createEmptyApp().platforms.windows,
                      },
                    });
                  }
                }}
              />
              Release Windows (.exe / .zip)
            </label>

            {enableWindows && editing.platforms.windows && (
              <>
                <BinaryDropzone
                  label="Arraste o .exe ou .zip aqui para calcular SHA-256 e tamanho"
                  accept=".exe,.zip"
                  busy={uploading}
                  onFile={(file) => void handleBinaryDrop('windows', file)}
                />
                <div className="grid gap-3 md:grid-cols-3">
                  <input
                    type="text"
                    placeholder="Versão (ex: 1.2.0)"
                    value={editing.platforms.windows.version}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        platforms: {
                          ...editing.platforms,
                          windows: {
                            ...editing.platforms.windows!,
                            version: e.target.value,
                          },
                        },
                      })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
                  />
                  <select
                    value={editing.platforms.windows.installType}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        platforms: {
                          ...editing.platforms,
                          windows: {
                            ...editing.platforms.windows!,
                            installType: e.target.value as WindowsInstallType,
                          },
                        },
                      })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
                  >
                    <option value="portable_zip">portable_zip</option>
                    <option value="portable_exe">portable_exe</option>
                    <option value="installer">installer</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Executável relativo (ex: App.exe)"
                    value={editing.platforms.windows.executableRelativePath}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        platforms: {
                          ...editing.platforms,
                          windows: {
                            ...editing.platforms.windows!,
                            executableRelativePath: e.target.value,
                          },
                        },
                      })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
                  />
                  <input
                    type="url"
                    placeholder="Download URL (HTTPS)"
                    value={editing.platforms.windows.downloadUrl}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        platforms: {
                          ...editing.platforms,
                          windows: {
                            ...editing.platforms.windows!,
                            downloadUrl: e.target.value,
                          },
                        },
                      })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 md:col-span-2"
                  />
                  <input
                    type="number"
                    placeholder="Tamanho (bytes)"
                    value={editing.platforms.windows.sizeBytes}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        platforms: {
                          ...editing.platforms,
                          windows: {
                            ...editing.platforms.windows!,
                            sizeBytes: Number(e.target.value),
                          },
                        },
                      })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
                  />
                  <input
                    type="text"
                    placeholder="SHA-256 (64 hex)"
                    value={editing.platforms.windows.sha256}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        platforms: {
                          ...editing.platforms,
                          windows: {
                            ...editing.platforms.windows!,
                            sha256: e.target.value,
                          },
                        },
                      })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100 md:col-span-3"
                  />
                </div>
              </>
            )}
          </div>

          {/* Android Platform */}
          <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <input
                type="checkbox"
                checked={enableAndroid}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setEnableAndroid(checked);
                  if (checked && !editing.platforms.android) {
                    setEditing({
                      ...editing,
                      platforms: {
                        ...editing.platforms,
                        android: {
                          packageName: 'com.meuestudio.meuapp',
                          version: '1.0.0',
                          versionCode: 1,
                          minSdk: 24,
                          releaseDate: new Date().toISOString().slice(0, 10),
                          changelog: '- Lançamento Android',
                          fileName: 'app-1.0.0.apk',
                          downloadUrl:
                            'https://github.com/meu-estudio/releases/download/v1.0.0/app-1.0.0.apk',
                          sizeBytes: 15000000,
                          sha256:
                            'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
                        },
                      },
                    });
                  }
                }}
              />
              Release Android (.apk)
            </label>

            {enableAndroid && editing.platforms.android && (
              <>
                <BinaryDropzone
                  label="Arraste o .apk aqui para calcular SHA-256 e tamanho"
                  accept=".apk"
                  busy={uploading}
                  onFile={(file) => void handleBinaryDrop('android', file)}
                />
                <div className="grid gap-3 md:grid-cols-3">
                  <input
                    type="text"
                    placeholder="packageName (com.estudio.app)"
                    value={editing.platforms.android.packageName}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        platforms: {
                          ...editing.platforms,
                          android: {
                            ...editing.platforms.android!,
                            packageName: e.target.value,
                          },
                        },
                      })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
                  />
                  <input
                    type="text"
                    placeholder="Versão (ex: 1.0.0)"
                    value={editing.platforms.android.version}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        platforms: {
                          ...editing.platforms,
                          android: {
                            ...editing.platforms.android!,
                            version: e.target.value,
                          },
                        },
                      })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
                  />
                  <input
                    type="number"
                    placeholder="versionCode (ex: 10)"
                    value={editing.platforms.android.versionCode}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        platforms: {
                          ...editing.platforms,
                          android: {
                            ...editing.platforms.android!,
                            versionCode: Number(e.target.value),
                          },
                        },
                      })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
                  />
                  <input
                    type="url"
                    placeholder="Download URL (HTTPS)"
                    value={editing.platforms.android.downloadUrl}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        platforms: {
                          ...editing.platforms,
                          android: {
                            ...editing.platforms.android!,
                            downloadUrl: e.target.value,
                          },
                        },
                      })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 md:col-span-2"
                  />
                  <input
                    type="number"
                    placeholder="Tamanho (bytes)"
                    value={editing.platforms.android.sizeBytes}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        platforms: {
                          ...editing.platforms,
                          android: {
                            ...editing.platforms.android!,
                            sizeBytes: Number(e.target.value),
                          },
                        },
                      })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
                  />
                  <input
                    type="text"
                    placeholder="SHA-256 (64 hex)"
                    value={editing.platforms.android.sha256}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        platforms: {
                          ...editing.platforms,
                          android: {
                            ...editing.platforms.android!,
                            sha256: e.target.value,
                          },
                        },
                      })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100 md:col-span-3"
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="submit"
              className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              <Save className="h-4 w-4" />
              Salvar Aplicativo
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          {catalog?.apps.map((app) => (
            <div
              key={app.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4"
            >
              <div className="flex items-center gap-3.5">
                <img
                  src={app.iconUrl}
                  alt={app.name}
                  className="h-12 w-12 rounded-xl object-cover"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-slate-100">{app.name}</h3>
                    {app.featured && (
                      <CheckCircle2 className="h-4 w-4 text-indigo-400" />
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    {app.id} • {app.category}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(app)}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteApp(app.id)}
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20"
                  title="Excluir"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function BinaryDropzone({
  label,
  accept,
  busy,
  onFile,
}: {
  label: string;
  accept: string;
  busy: boolean;
  onFile: (file: File) => void;
}) {
  const [dragging, setDragging] = useState(false);

  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) onFile(file);
  };

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition ${
        dragging
          ? 'border-indigo-500 bg-indigo-500/10'
          : 'border-slate-700 bg-slate-900/60 hover:border-slate-600'
      }`}
    >
      <UploadCloud className="mb-2 h-6 w-6 text-indigo-400" />
      <span className="text-xs font-medium text-slate-300">
        {busy ? 'Calculando SHA-256...' : label}
      </span>
      <input
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
        }}
      />
    </label>
  );
}
