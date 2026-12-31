export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function GET(request) {
  const secret = process.env.PROMO_AUTO_DRAW_SECRET?.trim();

  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return json({ success: false, error: 'غير مصرح' }, 401);
  }

  return json({
    success: true,
    message: 'تم التحقق من سر الوصول بنجاح',
  });
}
