import { StoreCatalogSchema } from '@app-store/shared-types';
import fallbackCatalog from '../../../data/catalog.example.json';

interface Env {
  APPS_BUCKET: R2Bucket;
  ADMIN_API_TOKEN: string;
  ALLOWED_ORIGINS?: string;
}

const ALLOWED_EXTENSIONS = new Set([
  '.apk',
  '.exe',
  '.zip',
  '.png',
  '.webp',
  '.jpg',
  '.jpeg',
]);

const SHA256_HEX = /^[a-f0-9]{64}$/i;

function isAllowedOrigin(origin: string | null, env: Env): string | null {
  if (!origin) return null;
  if (
    origin === 'tauri://localhost' ||
    origin === 'http://tauri.localhost' ||
    origin === 'https://tauri.localhost' ||
    /^https?:\/\/localhost(:\d+)?$/i.test(origin) ||
    /^https?:\/\/127\.0\.0\.1(:\d+)?$/i.test(origin) ||
    /^https:\/\/[a-z0-9-]+\.pages\.dev$/i.test(origin)
  ) {
    return origin;
  }
  if (env.ALLOWED_ORIGINS) {
    const extras = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
    if (extras.includes(origin)) return origin;
  }
  return null;
}

function corsHeaders(request: Request, env: Env): HeadersInit {
  const allowed = isAllowedOrigin(request.headers.get('Origin'), env);
  return {
    ...(allowed ? { 'Access-Control-Allow-Origin': allowed, Vary: 'Origin' } : {}),
    'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Content-SHA256, Range',
    'Access-Control-Expose-Headers': 'Content-Length, Content-Range, ETag, X-Content-SHA256',
  };
}

function jsonResponse(
  body: unknown,
  status: number,
  request: Request,
  env: Env,
  extraHeaders?: HeadersInit,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(request, env),
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

function isAuthorized(request: Request, env: Env): boolean {
  const expected = env.ADMIN_API_TOKEN;
  if (!expected) return false;
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return false;
  const provided = auth.slice(7);
  if (provided.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

function sanitizeKey(raw: string): string | null {
  const decoded = decodeURIComponent(raw).replace(/^\/+/, '');
  if (
    !decoded ||
    decoded.includes('..') ||
    decoded.includes('\\') ||
    decoded.includes('\0') ||
    !/^[a-zA-Z0-9/._-]+$/.test(decoded)
  ) {
    return null;
  }
  return decoded;
}

function hasAllowedExtension(key: string): boolean {
  const dotIdx = key.lastIndexOf('.');
  if (dotIdx < 0) return false;
  return ALLOWED_EXTENSIONS.has(key.slice(dotIdx).toLowerCase());
}

function parseRangeHeader(
  rangeHeader: string | null,
  totalSize: number,
): { offset: number; length: number; start: number; end: number } | null {
  if (!rangeHeader || !rangeHeader.startsWith('bytes=')) return null;
  const [startStr, endStr] = rangeHeader.slice(6).split('-');
  const start = startStr ? Number.parseInt(startStr, 10) : 0;
  const end = endStr ? Number.parseInt(endStr, 10) : totalSize - 1;
  if (
    Number.isNaN(start) ||
    Number.isNaN(end) ||
    start < 0 ||
    end >= totalSize ||
    start > end
  ) {
    return null;
  }
  return { offset: start, length: end - start + 1, start, end };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    // 1. GET /api/catalog
    if (request.method === 'GET' && path === '/api/catalog') {
      const obj = await env.APPS_BUCKET.get('catalog/catalog.json');
      if (!obj) {
        return jsonResponse(fallbackCatalog, 200, request, env, {
          'Cache-Control': 'public, max-age=60',
        });
      }
      const raw = await obj.text();
      return new Response(raw, {
        status: 200,
        headers: {
          ...corsHeaders(request, env),
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
          ETag: obj.httpEtag,
        },
      });
    }

    // 2. GET /api/download/:key+ (streaming + Range + X-Content-SHA256)
    if (request.method === 'GET' && path.startsWith('/api/download/')) {
      const key = sanitizeKey(path.slice('/api/download/'.length));
      if (!key) {
        return jsonResponse({ error: 'Chave inválida' }, 400, request, env);
      }

      const head = await env.APPS_BUCKET.head(key);
      if (!head) {
        return jsonResponse({ error: 'Arquivo não encontrado' }, 404, request, env);
      }

      const rangeHeader = request.headers.get('Range');
      const parsedRange = parseRangeHeader(rangeHeader, head.size);
      if (rangeHeader && !parsedRange) {
        return new Response('Range Not Satisfiable', {
          status: 416,
          headers: {
            ...corsHeaders(request, env),
            'Content-Range': `bytes */${head.size}`,
          },
        });
      }

      const obj = parsedRange
        ? await env.APPS_BUCKET.get(key, {
            range: { offset: parsedRange.offset, length: parsedRange.length },
          })
        : await env.APPS_BUCKET.get(key);

      if (!obj) {
        return jsonResponse({ error: 'Arquivo não encontrado' }, 404, request, env);
      }

      const fileName = key.split('/').pop() || 'download.bin';
      const sha256 = obj.customMetadata?.sha256 || '';
      const headers = new Headers({
        ...corsHeaders(request, env),
        'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Accept-Ranges': 'bytes',
        ETag: obj.httpEtag,
        ...(sha256 ? { 'X-Content-SHA256': sha256 } : {}),
      });

      if (parsedRange) {
        headers.set('Content-Length', String(parsedRange.length));
        headers.set(
          'Content-Range',
          `bytes ${parsedRange.start}-${parsedRange.end}/${head.size}`,
        );
        return new Response(obj.body, { status: 206, headers });
      }

      headers.set('Content-Length', String(head.size));
      return new Response(obj.body, { status: 200, headers });
    }

    // 3. GET /api/media/:key+
    if (request.method === 'GET' && path.startsWith('/api/media/')) {
      const key = sanitizeKey(path.slice('/api/media/'.length));
      if (!key || !key.startsWith('media/')) {
        return jsonResponse({ error: 'Chave de mídia inválida' }, 400, request, env);
      }
      const obj = await env.APPS_BUCKET.get(key);
      if (!obj) {
        return jsonResponse({ error: 'Mídia não encontrada' }, 404, request, env);
      }
      return new Response(obj.body, {
        status: 200,
        headers: {
          ...corsHeaders(request, env),
          'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
          'Cache-Control': 'public, max-age=31536000, immutable',
          ETag: obj.httpEtag,
        },
      });
    }

    // Admin routes below require Bearer ADMIN_API_TOKEN
    if (path.startsWith('/api/admin/')) {
      if (!isAuthorized(request, env)) {
        return jsonResponse({ error: 'Unauthorized' }, 401, request, env);
      }
    }

    // 4. PUT /api/admin/upload?key=...&sha256=...
    if (request.method === 'PUT' && path === '/api/admin/upload') {
      const key = sanitizeKey(url.searchParams.get('key') || '');
      const sha256 = (
        url.searchParams.get('sha256') ||
        request.headers.get('X-Content-SHA256') ||
        ''
      )
        .trim()
        .toLowerCase();

      if (!key || !hasAllowedExtension(key)) {
        return jsonResponse(
          { error: 'Chave ou extensão inválida (.apk, .exe, .zip, .png, .webp, .jpg)' },
          400,
          request,
          env,
        );
      }
      if (!key.startsWith('binaries/') && !key.startsWith('media/')) {
        return jsonResponse(
          { error: 'Prefixo deve ser binaries/ ou media/' },
          400,
          request,
          env,
        );
      }
      if (sha256 && !SHA256_HEX.test(sha256)) {
        return jsonResponse({ error: 'SHA-256 inválido' }, 400, request, env);
      }

      const contentType =
        request.headers.get('Content-Type') || 'application/octet-stream';
      const putObj = await env.APPS_BUCKET.put(key, request.body, {
        httpMetadata: { contentType },
        customMetadata: sha256 ? { sha256 } : undefined,
      });

      const publicPath = key.startsWith('media/')
        ? `/api/media/${key}`
        : `/api/download/${key}`;

      return jsonResponse(
        {
          key: putObj.key,
          size: putObj.size,
          etag: putObj.httpEtag,
          sha256,
          downloadUrl: `${url.origin}${publicPath}`,
        },
        200,
        request,
        env,
      );
    }

    // 4b. Multipart upload for large files
    if (request.method === 'POST' && path === '/api/admin/multipart/start') {
      const body = (await request.json()) as {
        key?: string;
        sha256?: string;
        contentType?: string;
      };
      const key = sanitizeKey(body.key || '');
      if (!key || !hasAllowedExtension(key) || (!key.startsWith('binaries/') && !key.startsWith('media/'))) {
        return jsonResponse({ error: 'Chave ou extensão inválida' }, 400, request, env);
      }
      const sha256 = (body.sha256 || '').trim().toLowerCase();
      if (sha256 && !SHA256_HEX.test(sha256)) {
        return jsonResponse({ error: 'SHA-256 inválido' }, 400, request, env);
      }
      const upload = await env.APPS_BUCKET.createMultipartUpload(key, {
        httpMetadata: {
          contentType: body.contentType || 'application/octet-stream',
        },
        customMetadata: sha256 ? { sha256 } : undefined,
      });
      return jsonResponse(
        { uploadId: upload.uploadId, key: upload.key },
        200,
        request,
        env,
      );
    }

    if (request.method === 'PUT' && path === '/api/admin/multipart/part') {
      const key = sanitizeKey(url.searchParams.get('key') || '');
      const uploadId = url.searchParams.get('uploadId') || '';
      const partNumber = Number.parseInt(url.searchParams.get('partNumber') || '0', 10);
      if (!key || !uploadId || partNumber < 1) {
        return jsonResponse({ error: 'Parâmetros multipart inválidos' }, 400, request, env);
      }
      const upload = env.APPS_BUCKET.resumeMultipartUpload(key, uploadId);
      const part = await upload.uploadPart(partNumber, request.body!);
      return jsonResponse(part, 200, request, env);
    }

    if (request.method === 'POST' && path === '/api/admin/multipart/complete') {
      const body = (await request.json()) as {
        key?: string;
        uploadId?: string;
        parts?: R2UploadedPart[];
      };
      const key = sanitizeKey(body.key || '');
      if (!key || !body.uploadId || !Array.isArray(body.parts)) {
        return jsonResponse({ error: 'Payload complete inválido' }, 400, request, env);
      }
      const upload = env.APPS_BUCKET.resumeMultipartUpload(key, body.uploadId);
      const obj = await upload.complete(body.parts);
      const publicPath = key.startsWith('media/')
        ? `/api/media/${key}`
        : `/api/download/${key}`;
      return jsonResponse(
        {
          key: obj.key,
          size: obj.size,
          etag: obj.httpEtag,
          downloadUrl: `${url.origin}${publicPath}`,
        },
        200,
        request,
        env,
      );
    }

    // 5. PUT /api/admin/catalog
    if (request.method === 'PUT' && path === '/api/admin/catalog') {
      let json: unknown;
      try {
        json = await request.json();
      } catch {
        return jsonResponse({ error: 'JSON inválido' }, 400, request, env);
      }
      const parsed = StoreCatalogSchema.safeParse(json);
      if (!parsed.success) {
        return jsonResponse(
          { error: 'Catálogo inválido', issues: parsed.error.issues },
          400,
          request,
          env,
        );
      }
      const updated = {
        ...parsed.data,
        updatedAt: new Date().toISOString(),
      };
      await env.APPS_BUCKET.put(
        'catalog/catalog.json',
        JSON.stringify(updated, null, 2),
        {
          httpMetadata: { contentType: 'application/json; charset=utf-8' },
        },
      );
      return jsonResponse(updated, 200, request, env);
    }

    // 6. DELETE /api/admin/object/:key+
    if (request.method === 'DELETE' && path.startsWith('/api/admin/object/')) {
      const key = sanitizeKey(path.slice('/api/admin/object/'.length));
      if (!key) {
        return jsonResponse({ error: 'Chave inválida' }, 400, request, env);
      }
      await env.APPS_BUCKET.delete(key);
      return jsonResponse({ deleted: key }, 200, request, env);
    }

    return jsonResponse({ error: 'Not found' }, 404, request, env);
  },
};
