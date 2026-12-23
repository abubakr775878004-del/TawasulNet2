
import { requireAdmin } from '../../../../lib/server/adminAuth';
import { bridgeFetch } from '../../../../lib/bridge';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const auth = await requireAdmin(request);

  if (!auth.ok) {
    return auth.response;
  }

  try {
    const body = await request.json();

    const count = Number(body.count);
    const length = Number(body.length);
    const prefix = String(body.prefix ?? '');
    const type = String(body.type ?? '');
    const profile = String(body.profile ?? '').trim();

    if (!Number.isInteger(count) || count < 1 || count > 500) {
      return Response.json(
        { error: 'عدد الكروت يجب أن يكون من 1 إلى 500' },
        { status: 400 }
      );
    }

    if (!Number.isInteger(length) || length < 4 || length > 32) {
      return Response.json(
        { error: 'طول الكرت غير صالح' },
        { status: 400 }
      );
    }

    if (prefix.length > length) {
      return Response.json(
        { error: 'البادئة أطول من طول الكرت' },
        { status: 400 }
      );
    }

    if (!/^[a-zA-Z0-9]*$/.test(prefix)) {
      return Response.json(
        { error: 'البادئة يجب أن تحتوي على أحرف أو أرقام فقط' },
        { status: 400 }
      );
    }

    if (!type || !/^[a-zA-Z]+$/.test(type)) {
      return Response.json(
        { error: 'نوع إنشاء الكرت غير صالح' },
        { status: 400 }
      );
    }

    if (!profile) {
      return Response.json(
        { error: 'يجب اختيار الباقة في MikroTik' },
        { status: 400 }
      );
    }

    const result = await bridgeFetch('/create', {
      method: 'POST',
      body: JSON.stringify({
        count,
        length,
        prefix,
        type,
        profile,
      }),
    });

    return Response.json(result, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    return Response.json(
      {
        error: error?.message || 'تعذر إنشاء الكروت',
      },
      {
        status: 502,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }
}
