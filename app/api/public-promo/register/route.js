import { createClient } from '@supabase/supabase-js';
import { createHash, createHmac, randomUUID } from 'node:crypto';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const hashSecret = process.env.PUBLIC_PROMO_HASH_SECRET?.trim();

function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers },
  });
}

function normalizeYemenPhone(value) {
  let digits = String(value || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = '967' + digits.slice(1);
  else if (digits.startsWith('7') && digits.length === 9) digits = '967' + digits;
  if (!/^9677[0-9]{8}$/.test(digits)) return null;
  return '+' + digits;
}

function getCookie(request, name) {
  const cookieHeader = request.headers.get('cookie') || '';
  const item = cookieHeader.split(';').map((part) => part.trim()).find((part) => part.startsWith(name + '='));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : '';
}

function getClientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'unknown';
}

export async function POST(request) {
  if (!supabaseUrl || !serviceRoleKey || !hashSecret) {
    return json({ success: false, error: 'خدمة التسجيل غير مهيأة على الخادم بعد.' }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ success: false, error: 'بيانات الطلب غير صالحة.' }, 400);
  }

  const fullName = String(body?.full_name || '').trim().replace(/\s+/g, ' ');
  const phone = normalizeYemenPhone(body?.phone);

  if (fullName.length < 2 || fullName.length > 100) {
    return json({ success: false, error: 'يرجى إدخال اسم صحيح من حرفين إلى 100 حرف.' }, 400);
  }
  if (!phone) {
    return json({ success: false, error: 'يرجى إدخال رقم واتساب يمني صحيح.' }, 400);
  }

  const suppliedDevice = getCookie(request, 'public_promo_device');
  const deviceId = /^[a-f0-9-]{36}$/i.test(suppliedDevice) ? suppliedDevice : randomUUID();
  const userAgent = request.headers.get('user-agent') || '';
  const deviceHash = createHash('sha256').update(deviceId + ':' + userAgent).digest('hex');
  const ipHash = createHmac('sha256', hashSecret).update(getClientIp(request)).digest('hex');

  try {
    const db = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    // The database RPC will enforce the open-cycle window and prevent a registration/draw race.
    const { data, error } = await db.rpc('register_public_promo_participant', {
      p_full_name: fullName,
      p_phone_normalized: phone,
      p_device_hash: deviceHash,
      p_ip_hash: ipHash,
    });

    if (error) {
      console.error('Public promo registration RPC failed:', error);
      const duplicate = /duplicate|unique|already registered/i.test(error.message || '');
      return json({
        success: false,
        error: duplicate ? 'هذا الرقم مسجل بالفعل في دورة السحب الحالية.' : 'التسجيل غير متاح حاليًا. يرجى المحاولة لاحقًا.',
      }, duplicate ? 409 : 503, {
        'Set-Cookie': 'public_promo_device=' + deviceId + '; Path=/; Max-Age=31536000; SameSite=Lax; Secure; HttpOnly',
      });
    }

    return json({
      success: true,
      message: data?.message || 'تم تسجيل مشاركتك بنجاح.',
    }, 200, {
      'Set-Cookie': 'public_promo_device=' + deviceId + '; Path=/; Max-Age=31536000; SameSite=Lax; Secure; HttpOnly',
    });
  } catch (error) {
    console.error('Public promo registration error:', error);
    return json({ success: false, error: 'حدث خطأ أثناء التسجيل.' }, 500);
  }
}
