import { getApiBaseUrl, getDataMode, getSupabaseClient } from './catalogService';
import { isValidHttpsUrl } from '../utils/platform';

export interface BinaryAnalysisResult {
  fileName: string;
  sizeBytes: number;
  sha256: string;
}

/**
 * Computes SHA-256 and file size locally in the browser using Web Crypto API.
 */
export async function analyzeBinaryFile(file: File): Promise<BinaryAnalysisResult> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const sha256 = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

  return {
    fileName: file.name,
    sizeBytes: file.size,
    sha256,
  };
}

/**
 * Uploads a binary in cloud mode using a presigned URL (Cloudflare R2 / S3).
 * In mock/github modes, returns a suggested GitHub Releases / CDN HTTPS URL.
 */
export async function uploadBinary(
  file: File,
  appId: string,
  version: string,
  options?: { platform?: 'windows' | 'android'; sha256?: string; adminToken?: string },
): Promise<string> {
  const apiBase = getApiBaseUrl();
  if (apiBase && options?.adminToken) {
    const plat = options.platform || 'windows';
    const key = `binaries/${appId}/${plat}/${version}/${file.name}`;
    const res = await fetch(
      `${apiBase}/api/admin/upload?key=${encodeURIComponent(key)}&sha256=${encodeURIComponent(options.sha256 || '')}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${options.adminToken}`,
          'Content-Type': file.type || 'application/octet-stream',
        },
        body: file,
      },
    );
    if (!res.ok) {
      throw new Error(`Falha no upload para o Worker R2 (${res.status})`);
    }
    const data = (await res.json()) as { downloadUrl: string };
    return data.downloadUrl;
  }

  const mode = getDataMode();

  if (mode !== 'cloud') {
    return `https://github.com/Maiiasere5763/zambstore/releases/download/v${version}/${encodeURIComponent(file.name)}`;
  }

  const presignEndpoint = import.meta.env.VITE_R2_PRESIGN_ENDPOINT;
  const publicBase = import.meta.env.VITE_R2_PUBLIC_BASE_URL;

  if (!presignEndpoint || !isValidHttpsUrl(presignEndpoint)) {
    throw new Error('VITE_R2_PRESIGN_ENDPOINT inválida ou não configurada');
  }

  const objectKey = `apps/${appId}/${version}/${file.name}`;
  const supabase = getSupabaseClient();
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (session?.access_token) {
    headers['Authorization'] = `Bearer ${session.access_token}`;
  }

  const presignRes = await fetch(presignEndpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      key: objectKey,
      contentType: file.type || 'application/octet-stream',
    }),
  });

  if (!presignRes.ok) {
    throw new Error(`Falha ao gerar URL pré-assinada (${presignRes.status})`);
  }

  const { uploadUrl, publicUrl } = (await presignRes.json()) as {
    uploadUrl: string;
    publicUrl?: string;
  };

  if (!isValidHttpsUrl(uploadUrl)) {
    throw new Error('URL pré-assinada retornada não utiliza HTTPS');
  }

  const uploadRes = await fetch(uploadUrl, {
    method: 'PUT',
    body: file,
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
    },
  });

  if (!uploadRes.ok) {
    throw new Error(`Falha no upload para o R2/S3 (${uploadRes.status})`);
  }

  return publicUrl || `${publicBase?.replace(/\/$/, '')}/${objectKey}`;
}
