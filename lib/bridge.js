
import { createClient } from '@supabase/supabase-js';

async function getBridgeUrls() {
  const fallback = process.env.BRIDGE_URL?.trim().replace(/\/+$/, '');

  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (url && serviceKey) {
      const supabase = createClient(url, serviceKey, {
        auth: { persistSession: false },
      });

      const { data, error } = await supabase
        .from('bridge_config')
        .select('value')
        .eq('key', 'bridge_url')
        .maybeSingle();

      if (!error && data?.value) {
        const dynamicUrl = data.value.trim().replace(/\/+$/, '');

        if (/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(dynamicUrl)) {
          return [...new Set([dynamicUrl, fallback].filter(Boolean))];
        }
      }
    }
  } catch (e) {
    // Use the saved environment URL as fallback.
  }

  return fallback ? [fallback] : [];
}

export async function bridgeFetch(path, init) {
  const urls = await getBridgeUrls();
  const key = process.env.BRIDGE_KEY;

  if (!urls.length || !key) {
    throw new Error('bridge not configured');
  }

  let lastError;

  for (const base of urls) {
    try {
      const res = await fetch(base + path, {
        ...init,
        headers: {
          ...(init?.headers || {}),
          'x-api-key': key,
          'Content-Type': 'application/json',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(50000),
      });

      if (!res.ok) {
        let data = {};

        try {
          data = await res.json();
        } catch {}

        throw new Error(
          data.error ?? (res.status === 502 ? 'bridge offline' : 'bridge error')
        );
      }

      return await res.json();
    } catch (e) {
      lastError = e;
    }
  }

  if (lastError?.name === 'TimeoutError') {
    throw new Error('bridge unreachable');
  }

  if (lastError?.message === 'bridge offline') {
    throw lastError;
  }

  throw new Error('bridge unreachable');
}

export const cardStatus = card =>
  bridgeFetch('/status?card=' + encodeURIComponent(card));
