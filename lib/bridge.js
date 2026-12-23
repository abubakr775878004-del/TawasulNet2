
import { createClient } from '@supabase/supabase-js';

const OFFLINE_STATUSES = [502, 503, 504, 530];

async function getBridgeUrls() {
  const fallback = process.env.BRIDGE_URL?.trim().replace(/\/+$/, '');

  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (url && serviceKey) {
      const supabase = createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: {
          fetch: (input, options) =>
            fetch(input, { ...options, cache: 'no-store' }),
        },
      });

      const { data, error } = await supabase
        .from('bridge_config')
        .select('bridge_url')
        .eq('id', 1)
        .maybeSingle();

      if (!error && data?.bridge_url) {
        const dynamicUrl = data.bridge_url.trim().replace(/\/+$/, '');

        if (/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(dynamicUrl)) {
          return [...new Set([dynamicUrl, fallback].filter(Boolean))];
        }
      }
    }
  } catch (e) {
    // fall back to the BRIDGE_URL environment variable
  }

  return fallback ? [fallback] : [];
}

export async function bridgeFetch(path, init) {
  const urls = await getBridgeUrls();
  const key = process.env.BRIDGE_KEY;

  if (!(urls.length > 0 && key)) {
    throw new Error('bridge not configured');
  }

  let offline = false;

  for (const base of urls) {
    let res;

    try {
      res = await fetch(base + path, {
        ...init,
        headers: {
          ...(init?.headers ?? {}),
          'x-api-key': key,
          'Content-Type': 'application/json',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(1800000),
      });
    } catch (e) {
      continue;
    }

    if (OFFLINE_STATUSES.includes(res.status)) {
      offline = true;
      continue;
    }

    let data = null;

    try {
      data = await res.json();
    } catch (e) {
      data = null;
    }

    if (!res.ok) {
      throw new Error(data?.error ?? 'bridge error');
    }

    return data;
  }

  throw new Error(offline ? 'bridge offline' : 'bridge unreachable');
}

export const cardStatus = card =>
  bridgeFetch('/status?card=' + encodeURIComponent(card));

export const bridgeStats = () =>
  bridgeFetch('/stats');
