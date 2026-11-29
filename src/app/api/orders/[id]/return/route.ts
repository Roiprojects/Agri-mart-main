import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/dev-db';
import { dataStore } from '@/lib/store';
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
    const reason = String(body.reason || 'Customer requested return').trim();

    const db = readDb();
    const order = (db.orders || []).find((o: any) => o.id === id);

    if (order) {
      if (order.userId !== auth.user.id && auth.user.role !== 'ADMIN') {
        return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
      }
      if (order.status === 'CANCELLED') {
        return NextResponse.json({ success: false, message: 'Cancelled orders cannot be returned.' }, { status: 400 });
      }
      if (order.status === 'RETURNED') {
        return NextResponse.json({ success: false, message: 'Return already requested for this order.' }, { status: 400 });
      }

      const refundId = `REF-${Date.now()}`;
      (order as any).status = 'RETURNED';
      (order as any).returnReason = reason;
      (order as any).returnedAt = new Date().toISOString();
      (order as any).refundId = refundId;
      writeDb(db);

      return NextResponse.json({
        success: true,
        refundId,
        message: `Return initiated for Order #${order.orderNumber}. Refund Reference: ${refundId}`,
      });
    }

    const memOrder: any = dataStore.orders.find((o: any) => o.id === id);
    if (memOrder) {
      if (memOrder.userId !== auth.user.id && auth.user.role !== 'ADMIN') {
        return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
      }
      const refundId = `REF-${Date.now()}`;
      memOrder.status = 'RETURNED';
      memOrder.returnReason = reason;
      memOrder.refundId = refundId;
      return NextResponse.json({
        success: true,
        refundId,
        message: `Return initiated for Order #${memOrder.orderNumber}. Refund Reference: ${refundId}`,
      });
    }

    return NextResponse.json({ success: false, message: 'Order not found.' }, { status: 404 });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || 'Return failed' }, { status: 500 });
  }
}
