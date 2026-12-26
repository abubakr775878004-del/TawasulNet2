import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const bucket = 'distributor-directory';

function response(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function GET() {
  if (!url || !serviceKey) {
    return response({ error: 'إعدادات الخادم غير مكتملة' }, 500);
  }

  try {
    const db = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: rows, error } = await db
      .from('distributor_directory')
      .select('id, distributor_name, shop_name, area, phone, image_path')
      .eq('status', 'approved')
      .eq('public_consent', true)
      .order('area', { ascending: true })
      .order('shop_name', { ascending: true });

    if (error) return response({ error: 'تعذّر تحميل دليل الموزعين' }, 500);

    const distributors = await Promise.all((rows || []).map(async (row) => {
      let image_url = null;
      if (row.image_path) {
        const { data } = await db.storage
          .from(bucket)
          .createSignedUrl(row.image_path, 60 * 20);
        image_url = data?.signedUrl || null;
      }
      return { ...row, image_url };
    }));

    let winners = [];
    const { data: weekKey, error: weekError } = await db.rpc('get_weekly_draw_friday');
    if (!weekError && weekKey) {
      const { data, error: winnersError } = await db
        .from('weekly_winners')
        .select('id, rank, customer_name, distributor_name, expires_at')
        .eq('week_key', weekKey)
        .gt('expires_at', new Date().toISOString())
        .order('rank', { ascending: true })
        .limit(3);

      if (!winnersError) winners = data || [];
    }

    return response({ distributors, winners });
  } catch (error) {
    console.error('Public directory error:', error);
    return response({ error: 'حدث خطأ أثناء تحميل الدليل' }, 500);
  }
}
