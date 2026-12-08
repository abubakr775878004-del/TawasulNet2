
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const key = process.env.BRIDGE_KEY;

  if (!key || request.headers.get('x-api-key') !== key) {
    return Response.json(
      { error: 'unauthorized' },
      { status: 401 }
    );
  }

  let url = '';

  try {
    const body = await request.json();
    url = String(body.url ?? '').trim().replace(/\/+$/, '');
  } catch {
    return Response.json(
      { error: 'bad request' },
      { status: 400 }
    );
  }

  if (
    url.length > 255 ||
    !/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(url)
  ) {
    return Response.json(
      { error: 'bad url' },
      { status: 400 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    return Response.json(
      { error: 'server configuration missing' },
      { status: 500 }
    );
  }

  const supabase = createClient(
    supabaseUrl,
    serviceKey,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );

  const { error } = await supabase
    .from('bridge_config')
    .upsert(
      {
        id: 1,
        bridge_url: url,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'id',
      }
    );

  if (error) {
    return Response.json(
      { error: 'save failed' },
      { status: 500 }
    );
  }

  return Response.json({ ok: true });
}
