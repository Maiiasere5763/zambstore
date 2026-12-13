import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  StoreCatalogSchema,
  DataModeSchema,
  type StoreCatalog,
  type AppEntry,
  type DataMode,
} from '@app-store/shared-types';
import exampleCatalog from '../../../../data/catalog.example.json';

const MOCK_STORAGE_KEY = 'zambstore_mock_catalog_v3';

export function getApiBaseUrl(): string | null {
  const url = import.meta.env.VITE_API_BASE_URL?.trim();
  return url ? url.replace(/\/$/, '') : null;
}

export function getDataMode(): DataMode {
  const raw = import.meta.env.VITE_DATA_MODE || 'mock';
  const parsed = DataModeSchema.safeParse(raw);
  return parsed.success ? parsed.data : 'mock';
}

let supabaseInstance: SupabaseClient | null = null;
export function getSupabaseClient(): SupabaseClient | null {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  if (!supabaseInstance) {
    supabaseInstance = createClient(url, key);
  }
  return supabaseInstance;
}

export async function fetchCatalog(): Promise<StoreCatalog> {
  const apiBase = getApiBaseUrl();
  if (apiBase) {
    const res = await fetch(`${apiBase}/api/catalog`, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`Falha ao carregar catálogo do Worker (${res.status})`);
    }
    return StoreCatalogSchema.parse(await res.json());
  }

  const mode = getDataMode();

  if (mode === 'mock') {
    const saved = localStorage.getItem(MOCK_STORAGE_KEY);
    if (saved) {
      try {
        return StoreCatalogSchema.parse(JSON.parse(saved));
      } catch {
        localStorage.removeItem(MOCK_STORAGE_KEY);
      }
    }
    return StoreCatalogSchema.parse(exampleCatalog);
  }

  if (mode === 'github') {
    const url = import.meta.env.VITE_GITHUB_CATALOG_URL;
    if (!url) {
      throw new Error('VITE_GITHUB_CATALOG_URL não configurada no .env');
    }
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`Falha ao carregar catálogo do GitHub (${res.status})`);
    }
    const json = await res.json();
    return StoreCatalogSchema.parse(json);
  }

  // mode === 'cloud' (Supabase)
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Credenciais do Supabase não configuradas no .env');
  }
  const { data, error } = await supabase
    .from('store_catalog')
    .select('payload')
    .eq('id', 'main')
    .single();

  if (error) throw new Error(`Erro Supabase: ${error.message}`);
  return StoreCatalogSchema.parse(data.payload);
}

export async function saveCatalog(
  catalog: StoreCatalog,
  adminToken?: string,
): Promise<StoreCatalog> {
  const validated = StoreCatalogSchema.parse({
    ...catalog,
    updatedAt: new Date().toISOString(),
  });

  const apiBase = getApiBaseUrl();
  if (apiBase && adminToken) {
    const res = await fetch(`${apiBase}/api/admin/catalog`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(validated),
    });
    if (!res.ok) {
      throw new Error(`Erro ao salvar catálogo no Worker R2 (${res.status})`);
    }
    return StoreCatalogSchema.parse(await res.json());
  }

  const mode = getDataMode();

  if (mode === 'mock') {
    localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(validated));
    return validated;
  }

  if (mode === 'github') {
    // Em modo github, atualiza cache local e permite download do catalog.json
    localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(validated));
    return validated;
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Credenciais do Supabase não configuradas');
  }

  const { error } = await supabase
    .from('store_catalog')
    .upsert({ id: 'main', payload: validated, updated_at: validated.updatedAt });

  if (error) throw new Error(`Erro ao salvar no Supabase: ${error.message}`);
  return validated;
}

export function resetMockCatalog(): StoreCatalog {
  localStorage.removeItem(MOCK_STORAGE_KEY);
  return StoreCatalogSchema.parse(exampleCatalog);
}

export function exportCatalogJson(catalog: StoreCatalog): void {
  const validated = StoreCatalogSchema.parse(catalog);
  const blob = new Blob([JSON.stringify(validated, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'catalog.json';
  a.click();
  URL.revokeObjectURL(url);
}

export function upsertAppInCatalog(catalog: StoreCatalog, app: AppEntry): StoreCatalog {
  const exists = catalog.apps.some((a) => a.id === app.id);
  const apps = exists
    ? catalog.apps.map((a) => (a.id === app.id ? app : a))
    : [app, ...catalog.apps];
  return { ...catalog, updatedAt: new Date().toISOString(), apps };
}

export function removeAppFromCatalog(catalog: StoreCatalog, appId: string): StoreCatalog {
  return {
    ...catalog,
    updatedAt: new Date().toISOString(),
    apps: catalog.apps.filter((a) => a.id !== appId),
  };
}
