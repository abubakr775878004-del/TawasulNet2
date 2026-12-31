import { requireAdmin } from '../../../../lib/server/adminAuth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

async function getStorageBytes(adminClient) {
  const { data: buckets, error: bucketsError } = await adminClient.storage.listBuckets();
  if (bucketsError) throw bucketsError;

  let totalBytes = 0;
  const queue = (buckets || []).map((bucket) => ({ bucket: bucket.name, path: '' }));
  const visited = new Set();

  while (queue.length) {
    const current = queue.shift();
    const key = `${current.bucket}/${current.path}`;
    if (visited.has(key)) continue;
    visited.add(key);

    let offset = 0;
    while (true) {
      const { data: entries, error } = await adminClient.storage
        .from(current.bucket)
        .list(current.path, { limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } });

      if (error) throw error;
      const rows = entries || [];

      for (const entry of rows) {
        const isFolder = entry.id == null && entry.metadata == null;
        if (isFolder) {
          const childPath = current.path ? `${current.path}/${entry.name}` : entry.name;
          queue.push({ bucket: current.bucket, path: childPath });
        } else {
          const size = Number(entry.metadata?.size ?? entry.metadata?.['content-length'] ?? 0);
          if (Number.isFinite(size) && size > 0) totalBytes += size;
        }
      }

      if (rows.length < 1000) break;
      offset += rows.length;
    }
  }

  return totalBytes;
}

export async function GET(request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const { adminClient } = auth;

    const [
      { data: databaseBytes, error: databaseError },
      storageBytes,
    ] = await Promise.all([
      adminClient.rpc('get_database_size_bytes'),
      getStorageBytes(adminClient),
    ]);

    if (databaseError) throw new Error(`تعذر قياس قاعدة البيانات: ${databaseError.message}`);
    if (databaseBytes == null || !Number.isFinite(Number(databaseBytes))) {
      throw new Error('دالة قياس حجم قاعدة البيانات أعادت قيمة غير صالحة.');
    }

    // لوحة المدير تعرض دورة الجمعة الحالية حتى قبل الساعة 08:00،
    // دون تغيير دالة التاريخ المستخدمة في آلية السحب الأسبوعي.
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Aden',
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const part = (type) => parts.find((item) => item.type === type)?.value;
    const weekdayIndex = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[part('weekday')];
    if (weekdayIndex == null) throw new Error('تعذر تحديد يوم الأسبوع في توقيت عدن.');

    const localDate = new Date(Date.UTC(
      Number(part('year')),
      Number(part('month')) - 1,
      Number(part('day'))
    ));
    const daysSinceFriday = (weekdayIndex - 5 + 7) % 7;
    localDate.setUTCDate(localDate.getUTCDate() - daysSinceFriday);
    const weekKey = [
      localDate.getUTCFullYear(),
      String(localDate.getUTCMonth() + 1).padStart(2, '0'),
      String(localDate.getUTCDate()).padStart(2, '0'),
    ].join('-');

    const { count, error: participantsError } = await adminClient
      .from('weekly_participants')
      .select('customer_key', { count: 'exact', head: true })
      .eq('week_key', weekKey);

    if (participantsError) throw new Error(`تعذر جلب عدد المشاركين: ${participantsError.message}`);

    return Response.json({
      database: { usedBytes: Number(databaseBytes) },
      storage: { usedBytes: storageBytes },
      weeklyParticipants: count ?? 0,
      weekKey,
      updatedAt: new Date().toISOString(),
    }, {
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    });
  } catch (error) {
    console.error('[PROJECT USAGE]', error);
    return Response.json({
      error: error?.message || 'تعذر جلب إحصائيات المشروع.',
    }, {
      status: 500,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
}
