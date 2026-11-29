import { NextRequest, NextResponse } from 'next/server';
import { dataStore } from '@/lib/store';
import { assignNearestWarehouse } from '@/lib/warehouse-assignment';
import { requireAuth } from '@/lib/auth-server';
import { validatePhoneNumber, validateEmailOptional } from '@/lib/validation';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if ('errorResponse' in auth) return auth.errorResponse;

    const body = await request.json();
    const { customerName, customerMobile, items, shippingAddress, paymentMethod } = body;

    const phoneRes = validatePhoneNumber(customerMobile || shippingAddress?.mobile);
    if (!phoneRes.valid) {
      return NextResponse.json({ success: false, error: phoneRes.error }, { status: 400 });
    }
    const emailRes = validateEmailOptional(shippingAddress?.email);
    if (!emailRes.valid) {
      return NextResponse.json({ success: false, error: emailRes.error }, { status: 400 });
    }

    const warehouseAssignment = assignNearestWarehouse(
      shippingAddress?.gpsLatitude,
      shippingAddress?.gpsLongitude,
      shippingAddress?.pincode
    );

    const subtotal = items.reduce((acc: number, item: any) => acc + item.price * item.quantity, 0);
    const orderNumber = 'AGM-2026-' + Math.floor(1000 + Math.random() * 9000);

    const newOrder = {
      id: 'ord-' + Date.now(),
      orderNumber,
      userId: auth.user.id,
      customerName,
      customerMobile,
      items,
      totalAmount: subtotal + warehouseAssignment.deliveryFee,
      discountAmount: 0,
      deliveryFee: warehouseAssignment.deliveryFee,
      status: 'CONFIRMED' as const,
      paymentMethod: paymentMethod || 'UPI',
      paymentStatus: 'PAID' as const,
      assignedWarehouseId: warehouseAssignment.assignedWarehouse.id,
      assignedWarehouseName: warehouseAssignment.assignedWarehouse.name,
      assignmentMode: 'AUTO' as const,
      shippingAddress,
      trackingNumber: 'TRK-AM-' + Math.floor(100000 + Math.random() * 900000),
      courierName: 'AgriMart Rural Express',
      createdAt: new Date().toISOString(),
    };

    dataStore.orders.unshift(newOrder);

    return NextResponse.json({
      success: true,
      order: newOrder,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Order creation failed' },
      { status: 400 }
    );
  }
}
