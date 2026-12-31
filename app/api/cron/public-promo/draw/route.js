import { createClient } from '@supabase/supabase-js';
import { sendTelegramMessage } from '../../../../../lib/telegram';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

function isAuthorized(request) {
  const secret = process.env.PUBLIC_PROMO_CRON_SECRET?.trim();
  return Boolean(secret && request.headers.get('authorization') === `Bearer ${secret}`);
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function buildManagerMessage(name, phone, drawAt) {
  const safeName = escapeHtml(name || 'غير محدد');
  const safePhone = escapeHtml(phone || 'غير متوفر');
  const date = new Intl.DateTimeFormat('ar-YE', {
    timeZone: 'Asia/Aden',
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(new Date(drawAt));

  const winnerTemplate = [
    '🎉 <b>مبروك الفوز في سحب تواصل الخاص!</b>',
    '',
    'نبارك لك فوزك في السحب الأسبوعي الخاص بشبكة تواصل، ونتمنى لك دوام التوفيق والسعادة. 🌹',
    '',
    '🎁 <b>هدية الفوز:</b>',
    '',
    'رقم الكرت:',
    '<code>[ضع رقم الكرت هنا]</code>',
    '',
    'شكرًا لمشاركتك، ونورت سحب تواصل! ❤️',
  ].join('\n');

  return [
    '🏆 <b>فائز جديد في سحب تواصل الخاص</b>',
    '━━━━━━━━━━━━━━━━━━',
    `👤 <b>اسم الفائز:</b> ${safeName}`,
    `📱 <b>رقم الواتساب:</b> <code>${safePhone}</code>`,
    `🗓 <b>موعد السحب:</b> ${escapeHtml(date)}`,
    '━━━━━━━━━━━━━━━━━━',
    '<b>رسالة جاهزة لإرسالها للفائز عبر الواتساب:</b>',
    '',
    winnerTemplate,
    '',
    '<i>انسخ رسالة التهنئة، وضع رقم الكرت في الخانة المخصصة، ثم أرسلها للفائز بنفسك.</i>',
  ].join('\n');
}

export async function GET(request) {
  if (!isAuthorized(request)) return json({ success: false, error: 'غير مصرح' }, 401);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return json({ success: false, error: 'إعدادات قاعدة البيانات غير مكتملة' }, 500);

  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const now = new Date().toISOString();

    const { data: cycle, error: cycleError } = await db
      .from('public_promo_cycles')
      .select('id, draw_at, status')
      .eq('status', 'open')
      .lte('draw_at', now)
      .order('draw_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (cycleError) throw cycleError;
    if (!cycle) return json({ success: true, message: 'لا توجد دورة مستحقة للسحب الآن', no_due_cycle: true });

    const { data: result, error: drawError } = await db.rpc('draw_public_promo_cycle', {
      p_cycle_id: cycle.id,
    });
    if (drawError) throw drawError;

    if (result?.status !== 'drawn') {
      return json({ success: true, result, notification_sent: false });
    }

    // This RPC is added by the separate notification-safety SQL migration.
    const { data: claimed, error: claimError } = await db.rpc('claim_public_promo_notification', {
      p_cycle_id: cycle.id,
    });
    if (claimError) throw claimError;
    if (claimed !== true) {
      return json({ success: true, result: { status: 'drawn', winner_name: result.winner_name }, already_claimed: true });
    }

    try {
      const message = buildManagerMessage(result.winner_name, result.winner_phone, cycle.draw_at);
      const telegram = await sendTelegramMessage(message);

      const { error: sentError } = await db
        .from('public_promo_winners')
        .update({ telegram_sent_at: new Date().toISOString(), telegram_claimed_at: null })
        .eq('cycle_id', cycle.id);

      if (sentError) throw sentError;
      return json({
        success: true,
        result: { status: 'drawn', winner_name: result.winner_name },
        telegram_sent: true,
        telegram_message_id: telegram.messageId,
      });
    } catch (error) {
      await db.from('public_promo_winners')
        .update({ telegram_claimed_at: null })
        .eq('cycle_id', cycle.id)
        .is('telegram_sent_at', null);
      throw error;
    }
  } catch (error) {
    console.error('Public promo draw/notification failed:', error);
    return json({ success: false, error: 'تعذر تنفيذ سحب تواصل الخاص أو إرسال إشعار المدير' }, 500);
  }
}
