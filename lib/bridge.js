
export async function bridgeFetch(path, init) {
  const base = process.env.BRIDGE_URL;
  const key = process.env.BRIDGE_KEY;
  if (!(base && key)) throw new Error('bridge not configured');
  let res;
  try {
    res = await fetch(base + path, {
      ...init,
      headers: { 'x-api-key': key, 'Content-Type': 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(50000),
    });
  } catch (e) {
    throw new Error('bridge unreachable');
  }
  if (res.status === 502) throw new Error('bridge offline');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? 'bridge error');
  return data;
}

export const cardStatus = card =>
  bridgeFetch('/status?card=' + encodeURIComponent(card));
