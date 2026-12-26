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
      .select('id, distributor_name, shop_name, area, phone, image_path, status, public_consent')
      .eq('status', 'approved')
      .order('area', { ascending: true })
      .order('shop_name', { ascending: true });

    if (error) {
      console.error('Public distributors query error:', error);
      return response({ error: 'تعذّر تحميل دليل الموزعين' }, 500);
    }

    // Keep the consent gate server-side while accepting boolean values returned
    // by Postgres consistently; only approved, explicitly consenting rows leave this API.
    const publicRows = (rows || []).filter((row) =>
      row.public_consent === true || row.public_consent === 'true'
    );

    const distributors = await Promise.all(publicRows.map(async (row) => {
      let image_url = null;
      if (row.image_path) {
        const { data } = await db.storage
          .from(bucket)
          .createSignedUrl(row.image_path, 60 * 20);
        image_url = data?.signedUrl || null;
      }
      const { status, public_consent, ...publicProfile } = row;
      return { ...publicProfile, image_url };
    }));

    const now = new Date().toISOString();
    const { data: adRows, error: adsError } = await db
      .from('directory_ads')
      .select('id, title, business_name, description, image_path, phone, whatsapp, target_url, starts_at, ends_at')
      .eq('is_active', true)
      .lte('starts_at', now)
      .gt('ends_at', now)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    const ads = adsError ? [] : await Promise.all((adRows || []).map(async (ad) => {
      let image_url = null;
      if (ad.image_path) {
        const { data: signed } = await db.storage.from('directory-ads').createSignedUrl(ad.image_path, 60 * 20);
        image_url = signed?.signedUrl || null;
      }
      return { ...ad, image_url };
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

    return response({ distributors, winners, ads });
  } catch (error) {
    console.error('Public directory error:', error);
    return response({ error: 'حدث خطأ أثناء تحميل الدليل' }, 500);
  }
}
