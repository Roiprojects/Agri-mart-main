import { NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const order = devDb.getOrderWithDetails(id);
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: order });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const orders = (devDb as any).data?.orders || [];
    const order = orders.find((o: any) => o.id === id || o.orderNumber === id);
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    const prevStatus = String(order.status || '').toUpperCase();
    const prevPaymentStatus = String(order.paymentStatus || '').toUpperCase();
    const nextStatus = body.status ? String(body.status).toUpperCase() : prevStatus;
    let nextPaymentStatus = body.paymentStatus ? String(body.paymentStatus).toUpperCase() : prevPaymentStatus;

    // Enforce consistent status <-> payment logic
    if (nextStatus === 'CANCELLED' || nextStatus === 'RETURNED') {
      if (nextPaymentStatus === 'PAID') {
        // Paid orders that are cancelled or returned must transition to REFUNDED
        nextPaymentStatus = 'REFUNDED';
      } else if (prevPaymentStatus === 'PAID' && nextPaymentStatus !== 'REFUNDED') {
        nextPaymentStatus = 'REFUNDED';
      } else if (nextPaymentStatus === 'PENDING') {
        nextPaymentStatus = 'UNPAID';
      }

      if (nextPaymentStatus === 'REFUNDED') {
        if (!order.refundId) order.refundId = `REF-${Date.now()}`;
        order.refundStatus = 'REFUNDED';
        order.refundAmount = order.totalAmount;
        order.refundedAt = order.refundedAt || nowIso;
      }

      if (nextStatus === 'CANCELLED') {
        order.cancelledAt = order.cancelledAt || nowIso;
        order.cancellationReason = body.cancellationReason || order.cancellationReason || 'Cancelled by Admin';
        try {
          (devDb as any).releaseStock?.(order.id);
        } catch {}
      } else if (nextStatus === 'RETURNED') {
        order.returnedAt = order.returnedAt || nowIso;
      }
    } else {
      if (nextStatus === 'DELIVERED' && nextPaymentStatus === 'PENDING') {
        nextPaymentStatus = 'PAID';
      }
      if (body.trackingNumber !== undefined) order.trackingNumber = body.trackingNumber;
      if (body.courierName !== undefined) order.courierName = body.courierName;
    }

    order.status = nextStatus;
    order.paymentStatus = nextPaymentStatus;
    if (body.assignedWarehouseId) order.assignedWarehouseId = body.assignedWarehouseId;
    order.updatedAt = nowIso;

    // Push customer notification when fulfillment status changes
    if (nextStatus !== prevStatus && Array.isArray((devDb as any).data?.notifications)) {
      const msg =
        nextStatus === 'CANCELLED'
          ? `Order #${order.orderNumber} was cancelled. Payment status: ${nextPaymentStatus}${order.refundId ? ` (Ref: ${order.refundId})` : ''}.`
          : nextStatus === 'RETURNED'
          ? `Return processed for Order #${order.orderNumber}. Payment status: ${nextPaymentStatus}${order.refundId ? ` (Ref: ${order.refundId})` : ''}.`
          : `Order #${order.orderNumber} status updated to ${nextStatus.replace(/_/g, ' ')}.`;
      (devDb as any).data.notifications.unshift({
        id: `notif-${Date.now()}`,
        userId: order.userId,
        channel: 'SMS',
        recipient: order.shippingAddress?.mobile || 'Customer',
        event: `ORDER_${nextStatus}`,
        title: `Order ${nextStatus.replace(/_/g, ' ')}`,
        message: msg,
        status: 'SENT',
        sentAt: nowIso,
      });
    }

    try {
      (devDb as any).save?.();
    } catch (saveErr) {
      console.warn('Could not call save on devDb', saveErr);
    }

    return NextResponse.json({ success: true, data: order, message: 'Order updated successfully' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
