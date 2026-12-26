import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function getAdmin(request) {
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
    .select('id, role, status')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile || profile.role !== 'admin' || profile.status !== 'active') return null;
  return { db, profile };
}

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function GET(request) {
  const auth = await getAdmin(request);
  if (!auth) return json({ error: 'غير مصرح' }, 401);

  const { data, error } = await auth.db
    .from('distributor_directory')
    .select('id, distributor_id, distributor_name, shop_name, area, phone, image_path, public_consent, status, admin_note, created_at')
    .order('created_at', { ascending: false });

  if (error) return json({ error: 'تعذّر تحميل طلبات الدليل' }, 500);

  const rows = await Promise.all((data || []).map(async (row) => {
    let image_url = null;
    if (row.image_path) {
      const { data: signed } = await auth.db.storage
        .from('distributor-directory')
        .createSignedUrl(row.image_path, 60 * 15);
      image_url = signed?.signedUrl || null;
    }
    return { ...row, image_url };
  }));

  return json({ rows });
}

export async function PATCH(request) {
  const auth = await getAdmin(request);
  if (!auth) return json({ error: 'غير مصرح' }, 401);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'البيانات غير صالحة' }, 400); }

  const id = String(body.id || '');
  const status = String(body.status || '');
  const admin_note = String(body.admin_note || '').trim().slice(0, 500) || null;
  const shop_name = String(body.shop_name || '').trim();
  const area = String(body.area || '').trim();
  const phone = String(body.phone || '').trim();
  const distributor_name = String(body.distributor_name || '').trim() || null;
  if (!id || !['approved', 'rejected', 'suspended', 'pending'].includes(status)) {
    return json({ error: 'بيانات المراجعة غير صالحة' }, 400);
  }
  if (shop_name.length < 2 || shop_name.length > 120 || area.length < 2 || area.length > 120 || phone.length < 5 || phone.length > 30) {
    return json({ error: 'اسم مكان البيع والمنطقة ورقم الهاتف يجب أن تكون صحيحة' }, 400);
  }

  if (status === 'approved') {
    const { data: existing, error: lookupError } = await auth.db
      .from('distributor_directory')
      .select('public_consent')
      .eq('id', id)
      .maybeSingle();
    if (lookupError || !existing) return json({ error: 'طلب الدليل غير موجود' }, 404);
    if (existing.public_consent !== true) return json({ error: 'لا يمكن النشر قبل موافقة الموزع الصريحة' }, 403);
  }

  const { data, error } = await auth.db
    .from('distributor_directory')
    .update({
      distributor_name,
      shop_name,
      area,
      phone,
      status,
      admin_note,
      reviewed_by: auth.profile.id,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('id, status')
    .maybeSingle();

  if (error || !data) return json({ error: 'تعذّرت مراجعة هذا الطلب' }, 500);
  return json({ success: true, row: data });
}
