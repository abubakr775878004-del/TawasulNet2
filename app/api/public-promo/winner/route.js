import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function response(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return response({ success: false, error: 'الخدمة غير متاحة' }, 503);

  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await db
      .from('public_promo_winners')
      .select('won_at, public_promo_participants(full_name)')
      .order('won_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    if (!data) return response({ success: true, winner: null });

    return response({
      success: true,
      winner: {
        name: data.public_promo_participants?.full_name || null,
        won_at: data.won_at,
      },
    });
  } catch (error) {
    console.error('Public promo winner lookup failed:', error);
    return response({ success: false, error: 'تعذر تحميل نتيجة السحب' }, 500);
  }
}
