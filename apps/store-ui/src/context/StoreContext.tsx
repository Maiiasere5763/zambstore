import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type {
  AppEntry,
  DownloadProgressEvent,
  InstalledAppRecord,
  StoreCatalog,
} from '@app-store/shared-types';
import {
  fetchCatalog,
  resetMockCatalog,
  saveCatalog,
} from '../services/catalogService';
import {
  cancelWindowsDownload,
  getAndroidInstalledVersion,
  getInstalledWindowsApps,
  installOrUpdateAndroidApp,
  installOrUpdateWindowsApp,
  launchAndroidApp,
  launchWindowsApp,
  openWindowsInstallFolder,
  subscribeDownloadProgress,
  triggerWebDownload,
  uninstallWindowsApp,
  type AndroidInstalledVersion,
} from '../services/launcherBridge';
import {
  getRuntimeEnvironment,
  isNewerVersion,
  type RuntimeEnvironment,
} from '../utils/platform';

export type NavTab = 'explore' | 'library' | 'downloads' | 'settings' | 'admin';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface StoreContextValue {
  env: RuntimeEnvironment;
  catalog: StoreCatalog | null;
  loading: boolean;
  error: string | null;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  selectedAppId: string | null;
  setSelectedAppId: (id: string | null) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  installedWindows: Record<string, InstalledAppRecord>;
  installedAndroid: Record<string, AndroidInstalledVersion | null>;
  downloads: Record<string, DownloadProgressEvent>;
  updatesAvailable: AppEntry[];
  toasts: ToastItem[];
  pushToast: (type: ToastItem['type'], message: string) => void;
  dismissToast: (id: string) => void;
  uninstallTarget: AppEntry | null;
  requestUninstall: (app: AppEntry) => void;
  cancelUninstall: () => void;
  confirmUninstall: () => Promise<void>;
  refreshAll: () => Promise<void>;
  startInstall: (app: AppEntry, targetPlatform?: 'windows' | 'android') => Promise<void>;
  cancelDownload: (appId: string) => Promise<void>;
  launchApp: (app: AppEntry) => Promise<void>;
  openFolder: (appId: string) => Promise<void>;
  persistCatalog: (next: StoreCatalog, adminToken?: string) => Promise<void>;
  resetDemoCatalog: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const env = useMemo(() => getRuntimeEnvironment(), []);
  const [catalog, setCatalog] = useState<StoreCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('explore');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [installedWindows, setInstalledWindows] = useState<
    Record<string, InstalledAppRecord>
  >({});
  const [installedAndroid, setInstalledAndroid] = useState<
    Record<string, AndroidInstalledVersion | null>
  >({});
  const [downloads, setDownloads] = useState<Record<string, DownloadProgressEvent>>({});
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [uninstallTarget, setUninstallTarget] = useState<AppEntry | null>(null);

  const pushToast = useCallback((type: ToastItem['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshInstalled = useCallback(
    async (loadedCatalog: StoreCatalog | null) => {
      if (env === 'desktop') {
        try {
          const list = await getInstalledWindowsApps();
          const map: Record<string, InstalledAppRecord> = {};
          for (const rec of list) map[rec.appId] = rec;
          setInstalledWindows(map);
        } catch (err) {
          console.error(err);
        }
      } else if (env === 'android' && loadedCatalog) {
        const entries = await Promise.all(
          loadedCatalog.apps
            .filter((a) => a.platforms.android)
            .map(async (a) => {
              const pkg = a.platforms.android!.packageName;
              const ver = await getAndroidInstalledVersion(pkg);
              return [a.id, ver] as const;
            }),
        );
        setInstalledAndroid(Object.fromEntries(entries));
      }
    },
    [env],
  );

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCatalog();
      setCatalog(data);
      await refreshInstalled(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao carregar catálogo';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [refreshInstalled]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void subscribeDownloadProgress((evt) => {
      setDownloads((prev) => {
        if (evt.stage === 'completed' || evt.stage === 'cancelled') {
          const copy = { ...prev };
          delete copy[evt.appId];
          return copy;
        }
        return { ...prev, [evt.appId]: evt };
      });
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      unlisten?.();
    };
  }, []);

  const updatesAvailable = useMemo(() => {
    if (!catalog) return [];
    return catalog.apps.filter((app) => {
      if (env === 'desktop' && app.platforms.windows && installedWindows[app.id]) {
        return isNewerVersion(
          app.platforms.windows.version,
          installedWindows[app.id].version,
        );
      }
      if (env === 'android' && app.platforms.android && installedAndroid[app.id]) {
        return (
          app.platforms.android.versionCode >
          (installedAndroid[app.id]?.versionCode ?? 0)
        );
      }
      return false;
    });
  }, [catalog, env, installedWindows, installedAndroid]);

  const startInstall = useCallback(
    async (app: AppEntry, targetPlatform?: 'windows' | 'android') => {
      try {
        if (env === 'desktop') {
          const record = await installOrUpdateWindowsApp(app, (stage) => {
            setDownloads((prev) => ({
              ...prev,
              [app.id]: {
                appId: app.id,
                platform: 'windows',
                bytesDownloaded: prev[app.id]?.bytesDownloaded ?? 0,
                totalBytes: app.platforms.windows?.sizeBytes ?? 0,
                speedBytesPerSec: prev[app.id]?.speedBytesPerSec ?? 0,
                percentage: stage === 'completed' ? 100 : (prev[app.id]?.percentage ?? 0),
                stage,
              },
            }));
          });
          setInstalledWindows((prev) => ({ ...prev, [app.id]: record }));
          setDownloads((prev) => {
            const copy = { ...prev };
            delete copy[app.id];
            return copy;
          });
          pushToast('success', `${app.name} instalado com sucesso!`);
          return;
        }

        if (env === 'android') {
          await installOrUpdateAndroidApp(app);
          pushToast('info', `Instalador do Android iniciado para ${app.name}`);
          await refreshInstalled(catalog);
          return;
        }

        // Web fallback
        const plat =
          targetPlatform || (app.platforms.windows ? 'windows' : 'android');
        if (plat === 'windows' && app.platforms.windows) {
          triggerWebDownload(
            app.platforms.windows.downloadUrl,
            app.platforms.windows.fileName,
          );
          pushToast('info', `Download iniciado: ${app.platforms.windows.fileName}`);
        } else if (plat === 'android' && app.platforms.android) {
          triggerWebDownload(
            app.platforms.android.downloadUrl,
            app.platforms.android.fileName,
          );
          pushToast('info', `Download iniciado: ${app.platforms.android.fileName}`);
        }
      } catch (err) {
        setDownloads((prev) => {
          const copy = { ...prev };
          delete copy[app.id];
          return copy;
        });
        const msg = err instanceof Error ? err.message : 'Falha na instalação';
        if (!msg.toLowerCase().includes('cancelado')) {
          pushToast('error', msg);
        }
      }
    },
    [env, catalog, pushToast, refreshInstalled],
  );

  const cancelDownload = useCallback(
    async (appId: string) => {
      await cancelWindowsDownload(appId);
      setDownloads((prev) => {
        const copy = { ...prev };
        delete copy[appId];
        return copy;
      });
      pushToast('info', 'Download cancelado');
    },
    [pushToast],
  );

  const launchApp = useCallback(
    async (app: AppEntry) => {
      try {
        if (env === 'desktop') {
          await launchWindowsApp(app.id);
        } else if (env === 'android' && app.platforms.android) {
          await launchAndroidApp(app.platforms.android.packageName);
        }
      } catch (err) {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'Erro ao abrir aplicativo',
        );
      }
    },
    [env, pushToast],
  );

  const requestUninstall = useCallback((app: AppEntry) => {
    setUninstallTarget(app);
  }, []);

  const cancelUninstall = useCallback(() => {
    setUninstallTarget(null);
  }, []);

  const confirmUninstall = useCallback(async () => {
    if (!uninstallTarget) return;
    try {
      await uninstallWindowsApp(uninstallTarget.id);
      setInstalledWindows((prev) => {
        const copy = { ...prev };
        delete copy[uninstallTarget.id];
        return copy;
      });
      pushToast('success', `${uninstallTarget.name} desinstalado`);
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Falha ao desinstalar',
      );
    } finally {
      setUninstallTarget(null);
    }
  }, [uninstallTarget, pushToast]);

  const openFolder = useCallback(
    async (appId: string) => {
      try {
        await openWindowsInstallFolder(appId);
      } catch (err) {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'Não foi possível abrir a pasta',
        );
      }
    },
    [pushToast],
  );

  const persistCatalog = useCallback(
    async (next: StoreCatalog, adminToken?: string) => {
      const saved = await saveCatalog(next, adminToken);
      setCatalog(saved);
      pushToast('success', 'Catálogo atualizado com sucesso');
    },
    [pushToast],
  );

  const resetDemoCatalog = useCallback(() => {
    const fresh = resetMockCatalog();
    setCatalog(fresh);
    pushToast('info', 'Catálogo restaurado para os dados de exemplo');
  }, [pushToast]);

  return (
    <StoreContext.Provider
      value={{
        env,
        catalog,
        loading,
        error,
        activeTab,
        setActiveTab,
        selectedAppId,
        setSelectedAppId,
        searchQuery,
        setSearchQuery,
        installedWindows,
        installedAndroid,
        downloads,
        updatesAvailable,
        toasts,
        pushToast,
        dismissToast,
        uninstallTarget,
        requestUninstall,
        cancelUninstall,
        confirmUninstall,
        refreshAll,
        startInstall,
        cancelDownload,
        launchApp,
        openFolder,
        persistCatalog,
        resetDemoCatalog,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
