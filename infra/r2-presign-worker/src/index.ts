import { AwsClient } from 'aws4fetch';

interface Env {
  R2_ACCOUNT_ID: string;
  R2_ACCESS_KEY_ID: string;
  R2_SECRET_ACCESS_KEY: string;
  R2_BUCKET_NAME: string;
  R2_PUBLIC_BASE_URL: string;
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  ALLOWED_ORIGIN: string;
}

const SAFE_KEY_PATTERN = /^apps\/[a-z0-9-]+\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/;

function corsHeaders(origin: string) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

async function verifySupabaseJwt(authHeader: string | null, env: Env): Promise<boolean> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const res = await fetch(`${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1/user`, {
    headers: {
      Authorization: authHeader,
      apikey: env.SUPABASE_ANON_KEY,
    },
  });
  return res.ok;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(env.ALLOWED_ORIGIN);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const authorized = await verifySupabaseJwt(request.headers.get('Authorization'), env);
    if (!authorized) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    let body: { key?: string; contentType?: string };
    try {
      body = (await request.json()) as { key?: string; contentType?: string };
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
        status: 400,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const key = body.key?.trim() || '';
    if (!SAFE_KEY_PATTERN.test(key)) {
      return new Response(JSON.stringify({ error: 'Invalid object key format' }), {
        status: 400,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const r2 = new AwsClient({
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      service: 's3',
      region: 'auto',
    });

    const endpoint = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET_NAME}/${key}?X-Amz-Expires=900`;
    const signed = await r2.sign(
      new Request(endpoint, {
        method: 'PUT',
        headers: {
          'Content-Type': body.contentType || 'application/octet-stream',
        },
      }),
      { aws: { signQuery: true } },
    );

    const publicUrl = `${env.R2_PUBLIC_BASE_URL.replace(/\/$/, '')}/${key}`;

    return new Response(
      JSON.stringify({
        uploadUrl: signed.url,
        publicUrl,
      }),
      {
        status: 200,
        headers: { ...cors, 'Content-Type': 'application/json' },
      },
    );
  },
};
