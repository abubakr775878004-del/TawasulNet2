
import { requireAdmin } from '../../../../lib/server/adminAuth';
import { bridgeStats, cardStatus } from '../../../../lib/bridge';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await requireAdmin(request);

  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { searchParams } = new URL(request.url);
    const card = searchParams.get('card');

    // Without a card parameter, perform a general read-only router connection check.
    const data = card ? await cardStatus(card) : await bridgeStats();

    return Response.json(data, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    return Response.json(
      {
        error: error?.message || 'bridge error',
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
