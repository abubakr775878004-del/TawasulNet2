import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function getDistributor(request) {
  const token = (request.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token || !url || !anonKey || !serviceKey) return null;

  const authClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error } = await authClient.auth.getUser(token);
  if (error || !user) return null;

  const db = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: profile } = await db
    .from('profiles')
    .select('id, role, status, full_name')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile || profile.role !== 'distributor' || !['active', 'approved'].includes(profile.status)) return null;
  return { db, profile };
}

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function GET(request) {
  const auth = await getDistributor(request);
  if (!auth) return json({ error: 'يلزم تسجيل الدخول بحساب موزع نشط' }, 401);

  const { data, error } = await auth.db
    .from('distributor_directory')
    .select('id, distributor_name, shop_name, area, phone, image_path, public_consent, status, admin_note')
    .eq('distributor_id', auth.profile.id)
    .maybeSingle();

  if (error) return json({ error: 'تعذّر تحميل بيانات الدليل' }, 500);

  let image_url = null;
  if (data?.image_path) {
    const { data: signed } = await auth.db.storage
      .from('distributor-directory')
      .createSignedUrl(data.image_path, 60 * 15);
    image_url = signed?.signedUrl || null;
  }

  return json({ profile: data ? { ...data, image_url } : null });
}

export async function POST(request) {
  const auth = await getDistributor(request);
  if (!auth) return json({ error: 'يلزم تسجيل الدخول بحساب موزع نشط' }, 401);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'البيانات غير صالحة' }, 400); }

  const shop_name = String(body.shop_name || '').trim();
  const area = String(body.area || '').trim();
  const phone = String(body.phone || '').trim();
  const distributor_name = String(body.distributor_name || '').trim() || null;
  const image_path = String(body.image_path || '').trim() || null;
  const public_consent = body.public_consent === true;

  if (shop_name.length < 2 || shop_name.length > 120 || area.length < 2 || area.length > 120 || phone.length < 5 || phone.length > 30) {
    return json({ error: 'أدخل اسم مكان البيع والمنطقة ورقم هاتف صحيحًا' }, 400);
  }

  if (image_path && !image_path.startsWith(auth.profile.id + '/')) {
    return json({ error: 'مسار الصورة غير صالح' }, 400);
  }

  const payload = {
    distributor_id: auth.profile.id,
    distributor_name,
    shop_name,
    area,
    phone,
    image_path,
    public_consent,
    status: 'pending',
    admin_note: null,
    reviewed_by: null,
    reviewed_at: null,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await auth.db
    .from('distributor_directory')
    .upsert(payload, { onConflict: 'distributor_id' })
    .select('id, status, public_consent')
    .single();

  if (error) {
    console.error('Directory save error:', error);
    return json({ error: 'تعذّر حفظ البيانات. تأكد من تنفيذ إعداد SQL أولًا.' }, 500);
  }

  return json({ success: true, profile: data });
}
