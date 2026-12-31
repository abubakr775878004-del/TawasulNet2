import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

function isAuthorized(request) {
  const secret = process.env.PUBLIC_PROMO_CRON_SECRET?.trim();
  return Boolean(secret && request.headers.get('authorization') === `Bearer ${secret}`);
}

function adenWeekday(date) {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Aden', weekday: 'short' }).format(date);
}

function nextFridayEightAmAden(now) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Aden',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (name) => parts.find((item) => item.type === name)?.value;
  const localDate = new Date(Date.UTC(Number(part('year')), Number(part('month')) - 1, Number(part('day')) + 7, 5, 0, 0));
  return localDate.toISOString();
}

export async function GET(request) {
  if (!isAuthorized(request)) return json({ success: false, error: 'غير مصرح' }, 401);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return json({ success: false, error: 'إعدادات قاعدة البيانات غير مكتملة' }, 500);

  const now = new Date();
  if (adenWeekday(now) !== 'Fri') {
    return json({ success: false, error: 'فتح الدورة مخصص ليوم الجمعة', local_weekday: adenWeekday(now) }, 400);
  }

  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: existing, error: lookupError } = await db
      .from('public_promo_cycles')
      .select('id, opens_at, closes_at, draw_at, status')
      .eq('status', 'open')
      .order('opens_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (lookupError) throw lookupError;
    if (existing) return json({ success: true, already_open: true, cycle: existing });

    const closesAt = nextFridayEightAmAden(now);
    const { data: cycle, error } = await db
      .from('public_promo_cycles')
      .insert({
        opens_at: now.toISOString(),
        closes_at: closesAt,
        draw_at: closesAt,
        status: 'open',
      })
      .select('id, opens_at, closes_at, draw_at, status')
      .single();

    if (error) throw error;
    return json({ success: true, created: true, cycle });
  } catch (error) {
    console.error('Public promo open cycle failed:', error);
    return json({ success: false, error: 'تعذر فتح دورة السحب الجديدة' }, 500);
  }
}
