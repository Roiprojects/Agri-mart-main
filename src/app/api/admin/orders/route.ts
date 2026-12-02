import { NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';
import { dataStore } from '@/lib/store';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const paymentStatus = searchParams.get('paymentStatus');
    const orderType = searchParams.get('orderType');

    const allUsers = (devDb as any).data?.users || [];
    const allOrderItems = (devDb as any).data?.orderItems || [];

    // 1. B2C Shop Product Orders (devDb + in-memory store deduped)
    const dbProductOrders = devDb.getOrders().map((o: any) => {
      const user = allUsers.find((u: any) => u.id === o.userId);
      const orderItems = allOrderItems.filter((i: any) => i.orderId === o.id);
      return {
        ...o,
        orderType: 'PRODUCT',
        originLabel: 'Shop Product',
        customerName: o.shippingAddress?.fullName || user?.name || 'Customer',
        customerMobile: o.shippingAddress?.mobile || user?.mobile || '',
        customerEmail: user?.email || '',
        itemCount: orderItems.length || 1,
        items: orderItems,
      };
    });

    const seenProductIds = new Set(dbProductOrders.map((o: any) => o.id));
    const memProductOrders = (dataStore.orders || [])
      .filter((o: any) => !seenProductIds.has(o.id))
      .map((o: any) => ({
        ...o,
        orderType: 'PRODUCT',
        originLabel: 'Shop Product',
        customerName: o.customerName || o.shippingAddress?.fullName || 'Customer',
        customerMobile: o.customerMobile || o.shippingAddress?.mobile || '',
        customerEmail: o.shippingAddress?.email || '',
        itemCount: Array.isArray(o.items) ? o.items.length : 1,
        items: Array.isArray(o.items) ? o.items : [],
      }));

    // 2. B2C Equipment Rental Bookings
    const rentalOrders = (devDb.getRentalBookings ? devDb.getRentalBookings() : []).map((r: any) => {
      const user = allUsers.find((u: any) => u.id === r.userId);
      const totalAmount = Number(r.totalUpfront || r.rentalAmount || 0);
      const statusUpper = String(r.status || 'PENDING_APPROVAL').toUpperCase();
      return {
        id: r.id,
        orderNumber: r.bookingCode || r.id,
        userId: r.userId,
        orderType: 'RENTAL',
        originLabel: 'Rent Equipment',
        customerName: r.customerName || user?.name || 'Customer',
        customerMobile: r.customerMobile || user?.mobile || '',
        customerEmail: user?.email || '',
        totalAmount,
        itemCount: 1,
        status: statusUpper,
        paymentStatus: statusUpper === 'CANCELLED' ? 'REFUNDED' : (r.paymentStatus || 'PAID'),
        paymentMethod: r.paymentMethod || 'UPI',
        createdAt: r.createdAt || new Date().toISOString(),
        items: [
          {
            id: r.rentalProductId || r.id,
            productName: r.machineTitle || 'Agricultural Equipment Rental',
            quantity: 1,
            totalPrice: totalAmount,
          },
        ],
      };
    });

    // 3. B2C Farm Service Bookings
    const serviceOrders = (devDb.getServiceRequests ? devDb.getServiceRequests() : []).map((s: any) => {
      const user = allUsers.find((u: any) => u.id === s.userId);
      const totalAmount = Number(s.estimatedCost || s.advancePaid || 0);
      const statusUpper = String(s.status || 'REQUESTED').toUpperCase();
      return {
        id: s.id,
        orderNumber: s.requestCode || s.id,
        userId: s.userId,
        orderType: 'SERVICE',
        originLabel: 'Rent Service',
        customerName: s.customerName || user?.name || 'Customer',
        customerMobile: s.customerMobile || user?.mobile || '',
        customerEmail: user?.email || '',
        totalAmount,
        itemCount: 1,
        status: statusUpper,
        paymentStatus: statusUpper === 'CANCELLED' ? 'REFUNDED' : (s.paymentStatus || 'PAID'),
        paymentMethod: s.paymentMethod || 'UPI',
        createdAt: s.createdAt || new Date().toISOString(),
        items: [
          {
            id: s.serviceId || s.id,
            productName: s.serviceName || s.jobWorkName || 'Farm Service Booking',
            quantity: 1,
            totalPrice: totalAmount,
          },
        ],
      };
    });

    const allAggregated = [
      ...dbProductOrders,
      ...memProductOrders,
      ...rentalOrders,
      ...serviceOrders,
    ].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

    let filtered = allAggregated;
    if (orderType && orderType !== 'ALL') {
      filtered = filtered.filter((o) => o.orderType === orderType);
    }
    if (status && status !== 'ALL') {
      filtered = filtered.filter((o) => String(o.status || '').toUpperCase() === status.toUpperCase());
    }
    if (paymentStatus && paymentStatus !== 'ALL') {
      filtered = filtered.filter((o) => String(o.paymentStatus || '').toUpperCase() === paymentStatus.toUpperCase());
    }

    return NextResponse.json({
      success: true,
      data: filtered,
      total: filtered.length,
      counts: {
        all: allAggregated.length,
        product: dbProductOrders.length + memProductOrders.length,
        rental: rentalOrders.length,
        service: serviceOrders.length,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
