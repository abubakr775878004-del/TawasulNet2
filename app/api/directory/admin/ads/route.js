import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function getAdmin(request) {
  const token = (request.headers.get('authorization') || '').match(/^Bearer\\s+(.+)$/i)?.[1];
  if (!token || !url || !anonKey || !serviceKey) return null;
  const authClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error } = await authClient.auth.getUser(token);
  if (error || !user) return null;
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: profile } = await db.from('profiles').select('id, role, status').eq('id', user.id).maybeSingle();
  if (!profile || profile.role !== 'admin' || profile.status !== 'active') return null;
  return { db, profile };
}

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function withImages(db, rows) {
  return Promise.all((rows || []).map(async (row) => {
    let image_url = null;
    if (row.image_path) {
      const { data } = await db.storage.from('directory-ads').createSignedUrl(row.image_path, 60 * 20);
      image_url = data?.signedUrl || null;
    }
    return { ...row, image_url };
  }));
}

export async function GET(request) {
  const auth = await getAdmin(request);
  if (!auth) return json({ error: 'غير مصرح' }, 401);
  const { data, error } = await auth.db.from('directory_ads').select('*').order('created_at', { ascending: false });
  if (error) return json({ error: 'تعذّر تحميل الإعلانات' }, 500);
  return json({ ads: await withImages(auth.db, data) });
}

export async function POST(request) {
  const auth = await getAdmin(request);
  if (!auth) return json({ error: 'غير مصرح' }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'البيانات غير صالحة' }, 400); }
  const title = String(body.title || '').trim().slice(0, 120);
  const business_name = String(body.business_name || '').trim().slice(0, 120);
  const description = String(body.description || '').trim().slice(0, 500);
  const image_path = String(body.image_path || '').trim() || null;
  const phone = String(body.phone || '').trim().slice(0, 30) || null;
  const whatsapp = String(body.whatsapp || '').trim().slice(0, 40) || null;
  const target_url = String(body.target_url || '').trim().slice(0, 500) || null;
  const starts_at = body.starts_at;
  const ends_at = body.ends_at;
  const sort_order = Math.max(0, Math.min(9999, Number(body.sort_order) || 0));
  if (title.length < 2 || business_name.length < 2 || !starts_at || !ends_at ||
      !Number.isFinite(Date.parse(starts_at)) || !Number.isFinite(Date.parse(ends_at)) ||
      Date.parse(ends_at) <= Date.parse(starts_at)) {
    return json({ error: 'أدخل عنوان الإعلان واسم النشاط ووقت بداية ونهاية صحيحين' }, 400);
  }
  if (image_path && !image_path.startsWith(auth.profile.id + '/')) return json({ error: 'مسار صورة الإعلان غير صالح' }, 400);
  const { data, error } = await auth.db.from('directory_ads').insert({
    title, business_name, description, image_path, phone, whatsapp, target_url,
    starts_at: new Date(starts_at).toISOString(), ends_at: new Date(ends_at).toISOString(),
    sort_order, is_active: body.is_active !== false, created_by: auth.profile.id,
  }).select('*').single();
  if (error) return json({ error: 'تعذّر حفظ الإعلان. تأكد من تنفيذ SQL الخاص بالإعلانات.' }, 500);
  return json({ success: true, ad: (await withImages(auth.db, [data]))[0] });
}

export async function PATCH(request) {
  const auth = await getAdmin(request);
  if (!auth) return json({ error: 'غير مصرح' }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'البيانات غير صالحة' }, 400); }
  const id = String(body.id || '');
  if (!id) return json({ error: 'معرّف الإعلان غير صالح' }, 400);
  const patch = {};
  for (const key of ['title', 'business_name', 'description', 'phone', 'whatsapp', 'target_url', 'image_path']) {
    if (key in body) patch[key] = body[key] || null;
  }
  if ('is_active' in body) patch.is_active = body.is_active === true;
  if ('sort_order' in body) patch.sort_order = Math.max(0, Math.min(9999, Number(body.sort_order) || 0));
  if ('starts_at' in body) patch.starts_at = new Date(body.starts_at).toISOString();
  if ('ends_at' in body) patch.ends_at = new Date(body.ends_at).toISOString();
  if ((patch.starts_at && patch.ends_at && Date.parse(patch.ends_at) <= Date.parse(patch.starts_at))) {
    return json({ error: 'وقت نهاية الإعلان يجب أن يكون بعد وقت البداية' }, 400);
  }
  const { data, error } = await auth.db.from('directory_ads').update(patch).eq('id', id).select('*').maybeSingle();
  if (error || !data) return json({ error: 'تعذّر تحديث الإعلان' }, 500);
  return json({ success: true, ad: (await withImages(auth.db, [data]))[0] });
}

export async function DELETE(request) {
  const auth = await getAdmin(request);
  if (!auth) return json({ error: 'غير مصرح' }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'البيانات غير صالحة' }, 400); }
  const id = String(body.id || '');
  if (!id) return json({ error: 'معرّف الإعلان غير صالح' }, 400);
  const { data: ad } = await auth.db.from('directory_ads').select('id, image_path').eq('id', id).maybeSingle();
  if (!ad) return json({ error: 'الإعلان غير موجود' }, 404);
  const { error } = await auth.db.from('directory_ads').delete().eq('id', id);
  if (error) return json({ error: 'تعذّر حذف الإعلان' }, 500);
  if (ad.image_path) await auth.db.storage.from('directory-ads').remove([ad.image_path]);
  return json({ success: true });
}
