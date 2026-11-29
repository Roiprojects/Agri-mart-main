import { NextRequest, NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';
import { dataStore } from '@/lib/store';
import { requireAuth } from '@/lib/auth-server';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if ('errorResponse' in auth) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const orderId = searchParams.get('id');
  const currentUserId = auth.user.id;

  if (orderId) {
    const details = devDb.getOrderWithDetails(orderId);
    const storeOrder = dataStore.orders.find((o: any) => o.id === orderId);
    const target = details || storeOrder;
    if (!target) {
      return NextResponse.json({ success: false, message: 'Order not found' }, { status: 404 });
    }
    if ((target as any).userId !== currentUserId && auth.user.role !== 'ADMIN') {
      return NextResponse.json({ success: false, message: 'Forbidden: Order belongs to another user' }, { status: 403 });
    }
    return NextResponse.json({ success: true, data: target });
  }

  const dbOrders = devDb.getOrders(currentUserId).map((o) => devDb.getOrderWithDetails(o.id)).filter(Boolean);
  const memOrders = dataStore.orders.filter((o: any) => o.userId === currentUserId);
  const seen = new Set(dbOrders.map((o: any) => o.id));
  const merged = [...memOrders.filter((o: any) => !seen.has(o.id)), ...dbOrders];
  return NextResponse.json({ success: true, count: merged.length, data: merged });
}
