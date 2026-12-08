import { NextRequest, NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';
import { requireAuth } from '@/lib/auth-server';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(request);
    if ('errorResponse' in auth) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const { reason = 'Customer requested cancellation' } = body;

    const result = devDb.cancelOrder(id, auth.user.id, reason);

    if (!result.success) {
      return NextResponse.json({ success: false, message: result.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: result.message });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
