import { requireAdmin } from '../../../../lib/server/adminAuth';
import { bridgeFetch } from '../../../../lib/bridge';

export const dynamic = 'force-dynamic';

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function normalizeCreated(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const result = [];

  for (const item of value) {
    const code = typeof item === 'string'
      ? item.trim()
      : String(item?.username || item?.user || item?.name || '').trim();

    if (!code || code.length > 80 || seen.has(code)) continue;
    seen.add(code);
    result.push(code);
  }

  return result;
}

async function createMikrotikBatch(auth, body) {
  const count = Number(body.count);
  const length = Number(body.length);
  const prefix = String(body.prefix ?? '').trim();
  const type = String(body.type ?? '');
  const profile = String(body.profile ?? '').trim();

  if (!Number.isInteger(count) || count < 1 || count > 500) {
    return json({ error: 'عدد الكروت يجب أن يكون من 1 إلى 500' }, 400);
  }

  // Termux bridge accepts card lengths from 6 to 12 only.
  if (!Number.isInteger(length) || length < 6 || length > 12) {
    return json({ error: 'طول الكرت يجب أن يكون من 6 إلى 12' }, 400);
  }

  if (prefix.length > length || (prefix && !/^[a-zA-Z0-9]+$/.test(prefix))) {
    return json({ error: 'البادئة يجب أن تكون أحرفًا أو أرقامًا فقط وألا تتجاوز طول الكرت' }, 400);
  }

  if (!['digits', 'lower', 'upper', 'any'].includes(type)) {
    return json({ error: 'نوع إنشاء الكرت غير صالح' }, 400);
  }

  if (!profile) {
    return json({ error: 'يجب اختيار البروفايل في MikroTik' }, 400);
  }

  const { data: batch, error: batchError } = await auth.adminClient
    .from('mikrotik_card_batches')
    .insert({
      profile_name: profile,
      requested_count: count,
      status: 'review',
      cards_added: 0,
      created_by: auth.user.id,
    })
    .select('id')
    .single();

  if (batchError || !batch) {
    return json({
      error: 'تعذّر إنشاء سجل مراجعة الكروت: ' + (batchError?.message || 'خطأ غير معروف'),
    }, 500);
  }

  let bridgeData = null;
  let bridgeError = null;

  try {
    const payload = { count, length, type, profile };
    if (prefix) payload.prefix = prefix;

    bridgeData = await bridgeFetch('/create', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (error) {
    bridgeError = error;
    bridgeData = error?.data || null;
  }

  const created = normalizeCreated(bridgeData?.created);
  const incomplete = String(bridgeData?.incomplete || '').trim();
  const rows = created.map((code) => ({
    batch_id: batch.id,
    code,
    status: 'review',
  }));

  if (incomplete && !created.includes(incomplete)) {
    rows.push({
      batch_id: batch.id,
      code: incomplete,
      status: 'failed',
      error_message: bridgeError?.message || bridgeData?.error || 'تعذّر إكمال إعداد هذا الكرت على MikroTik',
    });
  }

  let cardsError = null;
  if (rows.length > 0) {
    const { error } = await auth.adminClient
      .from('mikrotik_generated_cards')
      .insert(rows);
    cardsError = error;
  }

  if (cardsError) {
    await auth.adminClient
      .from('mikrotik_card_batches')
      .update({ status: created.length > 0 ? 'partial' : 'failed' })
      .eq('id', batch.id);

    return json({
      error: 'تم تنفيذ الإنشاء على MikroTik، لكن تعذّر حفظ الأكواد في سجل المراجعة. احتفظ بالأكواد الظاهرة ولا تعاود الإنشاء قبل مراجعة السجل.',
      batch_id: batch.id,
      created,
      incomplete: incomplete || null,
      database_error: cardsError.message,
    }, 500);
  }

  const hasBridgeError = Boolean(bridgeError || bridgeData?.error);
  const isComplete = !hasBridgeError && created.length === count && !incomplete;
  const batchStatus = isComplete
    ? 'review'
    : created.length > 0 || incomplete
      ? 'partial'
      : 'failed';

  const { error: updateError } = await auth.adminClient
    .from('mikrotik_card_batches')
    .update({ status: batchStatus })
    .eq('id', batch.id);

  if (updateError) {
    return json({
      error: 'تم حفظ الأكواد، لكن تعذّر تحديث حالة الدفعة: ' + updateError.message,
      batch_id: batch.id,
      created,
      incomplete: incomplete || null,
      status: batchStatus,
    }, 500);
  }

  return json({
    success: isComplete,
    batch_id: batch.id,
    created,
    incomplete: incomplete || null,
    requested: count,
    saved_for_review: created.length,
    status: batchStatus,
    error: hasBridgeError ? (bridgeData?.error || bridgeError?.message || 'لم يكتمل إنشاء جميع الكروت') : null,
  });
}

async function importMikrotikBatch(auth, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ error: 'بيانات الاستيراد غير صالحة' }, 400);
  }

  const batchId = String(body.batch_id || '');
  const packageId = String(body.package_id || '');

  if (!batchId || !packageId) {
    return json({ error: 'اختر دفعة وباقة صحيحتين' }, 400);
  }

  const { data, error } = await auth.adminClient.rpc(
    'import_mikrotik_cards_to_inventory',
    {
      p_batch_id: batchId,
      p_package_id: packageId,
    }
  );

  if (error) {
    return json({ error: error.message || 'تعذّر استيراد الكروت إلى المخزون' }, 400);
  }

  return json(data || { success: false, error: 'لم ترجع قاعدة البيانات نتيجة الاستيراد' });
}

export async function POST(request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'بيانات الطلب غير صالحة' }, 400);
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ error: 'بيانات الطلب غير صالحة' }, 400);
  }

  if (body.action === 'import') {
    return importMikrotikBatch(auth, body);
  }

  return createMikrotikBatch(auth, body);
}

export async function DELETE(request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'بيانات الحذف غير صالحة' }, 400);
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ error: 'بيانات الحذف غير صالحة' }, 400);
  }

  const batchId = String(body.batch_id || '');
  const cardId = String(body.card_id || '');

  if (!batchId) {
    return json({ error: 'معرّف الدفعة مفقود' }, 400);
  }

  // حذف الدفعة من سجل الموقع فقط، مع حماية كروت المخزون المستوردة.
  if (body.action === 'delete_batch') {
    const { data: cards, error: cardsError } = await auth.adminClient
      .from('mikrotik_generated_cards')
      .select('id, status, inventory_card_id')
      .eq('batch_id', batchId);

    if (cardsError) {
      return json({ error: cardsError.message || 'تعذّر التحقق من كروت الدفعة' }, 400);
    }

    const importedCards = (cards || []).filter((card) =>
      card.status === 'imported' || Boolean(card.inventory_card_id)
    );

    if (importedCards.length > 0) {
      return json({
        error: 'لا يمكن حذف هذه الدفعة لأنها تحتوي كروت سبق استيرادها إلى مخزون الموقع. لم يتم حذف أي شيء.',
        imported_count: importedCards.length,
      }, 409);
    }

    const { data: deletedBatch, error: deleteError } = await auth.adminClient
      .from('mikrotik_card_batches')
      .delete()
      .eq('id', batchId)
      .select('id')
      .maybeSingle();

    if (deleteError) {
      return json({ error: deleteError.message || 'تعذّر حذف الدفعة من سجل الموقع' }, 400);
    }

    if (!deletedBatch) {
      return json({ error: 'الدفعة غير موجودة أو سبق حذفها' }, 404);
    }

    return json({
      success: true,
      batch_id: deletedBatch.id,
      deleted_cards: (cards || []).length,
      scope: 'website_review_only',
    });
  }

  if (!cardId) {
    return json({ error: 'معرّف الكرت مفقود' }, 400);
  }

  const { data, error } = await auth.adminClient
    .from('mikrotik_generated_cards')
    .update({ status: 'deleted' })
    .eq('id', cardId)
    .eq('batch_id', batchId)
    .eq('status', 'review')
    .select('id')
    .maybeSingle();

  if (error) {
    return json({ error: error.message || 'تعذّر إزالة الكرت من المراجعة' }, 400);
  }

  if (!data) {
    return json({ error: 'الكرت غير موجود في المراجعة أو سبق التعامل معه' }, 404);
  }

  return json({ success: true, card_id: data.id });
}
