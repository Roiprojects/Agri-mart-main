import { NextRequest, NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';
import { dataStore } from '@/lib/store';
import { requireAuth } from '@/lib/auth-server';
import { getLocationName, readPortalDb } from '@/lib/warehouse-portal-store';

function attachOrderFulfillment(order: any, portalDb: ReturnType<typeof readPortalDb>) {
  const ful = (portalDb.orderFulfillments || []).find((f) => f.orderId === order.id);
  const leg = ful?.legs?.[0] as any;
  const assignedLocId = ful?.franchiseeId || ful?.sourceLocationId || order.assignedWarehouseId || '';
  const isTerminal = ['DELIVERED', 'COMPLETED', 'CANCELLED', 'RETURNED'].includes(
    String(ful?.status || order.status || '').toUpperCase()
  );
  return {
    ...order,
    status: ful?.status === 'DELIVERED' ? 'DELIVERED' : ful?.status === 'OUT_FOR_DELIVERY' ? 'OUT_FOR_DELIVERY' : ful?.status === 'IN_TRANSIT' ? 'DISPATCHED' : order.status,
    fulfillmentStatus: ful?.status || null,
    assignedWarehouseName: assignedLocId
      ? getLocationName(portalDb, assignedLocId)
      : order.assignedWarehouseName || null,
    customerOtpCode: !isTerminal && ful?.customerOtpCode ? ful.customerOtpCode : null,
    driverName: ful?.driverName || leg?.driverName || null,
    driverMobile: ful?.driverMobile || leg?.driverMobile || null,
    vehicleNumber: ful?.vehicleNumber || leg?.vehicleNumber || null,
    carrierName: ful?.carrierName || null,
    awbNumber: ful?.awbNumber || null,
    trackingUrl: ful?.trackingUrl || null,
    deliveryReceiptNumber: ful?.deliveryReceiptNumber || null,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if ('errorResponse' in auth) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const orderId = searchParams.get('id');
  const currentUserId = auth.user.id;
  const portalDb = readPortalDb();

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
    return NextResponse.json({ success: true, data: attachOrderFulfillment(target, portalDb) });
  }

  // 1. Shop Product Orders
  const dbOrders = devDb
    .getOrders(currentUserId)
    .map((o) => devDb.getOrderWithDetails(o.id))
    .filter(Boolean)
    .map((o: any) => ({
      ...attachOrderFulfillment(o, portalDb),
      orderType: 'PRODUCT',
      originLabel: 'Shop Product',
    }));

  const seenOrderIds = new Set(dbOrders.map((o: any) => o.id));
  const memOrders = dataStore.orders
    .filter((o: any) => o.userId === currentUserId && !seenOrderIds.has(o.id))
    .map((o: any) => ({
      ...attachOrderFulfillment(o, portalDb),
      orderType: 'PRODUCT',
      originLabel: 'Shop Product',
    }));

  // 2. Equipment Rental Bookings
  const rentalOrders = devDb.getRentalBookings({ userId: currentUserId }).map((r: any) => {
    const stUpper = String(r.status || '').toUpperCase();
    const isTerminal = ['DELIVERED', 'COMPLETED', 'CANCELLED', 'RETURNED_ON_TIME', 'RETURNED_LATE', 'RETURNED_DAMAGED'].includes(stUpper);
    return {
      id: r.id,
      orderNumber: r.bookingCode || r.bookingNumber || r.id,
      userId: r.userId,
      orderType: 'RENTAL',
      originLabel: 'Rent Equipment',
      status: r.status || 'PENDING_APPROVAL',
      paymentMethod: r.paymentMethod || 'UPI',
      totalAmount: Number(r.totalUpfront || r.rentalAmount || 0),
      createdAt: r.createdAt,
      assignedWarehouseName: r.assignedWarehouseName || r.warehouseName || 'Regional Hub',
      cancellationReason: r.cancellationReason,
      cancelledAt: r.cancelledAt,
      refundId: r.refundId,
      refundStatus: r.refundStatus,
      refundAmount: r.refundAmount,
      refundedAt: r.refundedAt,
      customerOtpCode: !isTerminal && r.customerOtpCode ? r.customerOtpCode : null,
      driverName: r.driverName || null,
      driverMobile: r.driverMobile || null,
      vehicleNumber: r.vehicleNumber || null,
      items: [
        {
          id: r.rentalProductId || r.id,
          productName: r.machineTitle || r.equipmentName || 'Agricultural Equipment Rental',
          variantTitle: `${r.rentalBasis === 'HOURLY' ? `${r.totalHours || 1} Hr(s)` : `${r.totalDays || 1} Day(s)`} • ${r.startDate || ''}`,
          quantity: 1,
          totalPrice: Number(r.totalUpfront || r.rentalAmount || 0),
          image: r.machineImage || '/images/products/agrimart/product_1646_2.jpg',
        },
      ],
      shippingAddress: {
        fullName: r.customerName,
        mobile: r.customerMobile || r.customerPhone,
        addressLine: r.deliveryAddress,
        pincode: r.pincode,
      },
    };
  });

  // 3. Farm Service Bookings
  const serviceOrders = devDb.getServiceRequests({ userId: currentUserId }).map((s: any) => {
    const stUpper = String(s.status || '').toUpperCase();
    const isTerminal = ['COMPLETED', 'CANCELLED'].includes(stUpper);
    return {
      id: s.id,
      orderNumber: s.requestCode || s.requestNumber || s.id,
      userId: s.userId,
      orderType: 'SERVICE',
      originLabel: 'Rent Service',
      status: s.status || 'REQUESTED',
      paymentMethod: s.paymentMethod || 'UPI',
      totalAmount: Number(s.estimatedCost || s.advancePaid || 0),
      createdAt: s.createdAt,
      assignedWarehouseName: s.assignedWarehouseName || s.district || 'Field Dispatch Hub',
      cancellationReason: s.cancellationReason,
      cancelledAt: s.cancelledAt,
      refundId: s.refundId,
      refundStatus: s.refundStatus,
      refundAmount: s.refundAmount,
      refundedAt: s.refundedAt,
      customerOtpCode: !isTerminal && s.customerOtpCode ? s.customerOtpCode : null,
      driverName: s.driverName || null,
      driverMobile: s.driverMobile || null,
      vehicleNumber: s.vehicleNumber || null,
      items: [
        {
          id: s.serviceId || s.id,
          productName: s.serviceName || s.jobWorkName || 'Farm Service Booking',
          variantTitle: `${s.bookingBasis || 'ACRE'} • ${s.preferredDate || ''}`,
          quantity: 1,
          totalPrice: Number(s.estimatedCost || s.advancePaid || 0),
          image: s.photoUrl || '/images/gallery/03-tractor-soil.jpg',
        },
      ],
      shippingAddress: {
        fullName: s.customerName || s.farmerName,
        mobile: s.customerMobile || s.phone,
        addressLine: s.address || s.village,
        pincode: s.pincode,
      },
    };
  });

  const unified = [...memOrders, ...dbOrders, ...rentalOrders, ...serviceOrders].sort(
    (a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );

  return NextResponse.json({ success: true, count: unified.length, data: unified });
}
