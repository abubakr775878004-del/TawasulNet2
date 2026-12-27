import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const distributorBucket = 'distributor-directory';
const adsBucket = 'directory-ads';

function response(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

async function createImageUrl(db, bucket, imagePath, kind, recordId) {
  if (!imagePath) return null;

  const { data, error } = await db.storage
    .from(bucket)
    .createSignedUrl(imagePath, 60 * 20);

  if (error) {
    console.error('Public directory image signing failed:', {
      kind,
      recordId,
      bucket,
      imagePath,
      message: error.message,
      statusCode: error.statusCode,
      errorName: error.name,
    });
    return null;
  }

  if (!data?.signedUrl) {
    console.error('Public directory image signing returned no URL:', {
      kind,
      recordId,
      bucket,
      imagePath,
    });
    return null;
  }

  return data.signedUrl;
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

    // Only approved, explicitly consenting distributor profiles are public.
    const publicRows = (rows || []).filter((row) =>
      row.public_consent === true || row.public_consent === 'true'
    );

    const distributors = await Promise.all(publicRows.map(async (row) => {
      const image_url = await createImageUrl(
        db,
        distributorBucket,
        row.image_path,
        'distributor',
        row.id
      );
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

    if (adsError) {
      console.error('Public directory ads query error:', adsError);
    }

    const ads = await Promise.all((adRows || []).map(async (ad) => {
      const image_url = await createImageUrl(
        db,
        adsBucket,
        ad.image_path,
        'advertisement',
        ad.id
      );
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
