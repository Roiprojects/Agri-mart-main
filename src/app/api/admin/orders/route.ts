import { NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';
import { dataStore } from '@/lib/store';
import { readPortalDb } from '@/lib/warehouse-portal-store';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const paymentStatus = searchParams.get('paymentStatus');
    const orderType = searchParams.get('orderType');
    const source = (searchParams.get('source') || 'ALL').toUpperCase();
    const hubId = searchParams.get('hubId');

    const allUsers = (devDb as any).data?.users || [];
    const allOrderItems = (devDb as any).data?.orderItems || [];
    let portalDb: any = { warehouseMeta: [], franchisees: [], transfers: [] };
    try {
      portalDb = readPortalDb();
    } catch {}

    const franchiseesList = Array.isArray(portalDb.franchisees) ? portalDb.franchisees : [];
    const defaultFranchisee = franchiseesList[0] || {
      id: 'fr-lake-01',
      name: 'Lake Agro Franchisee',
      district: 'Hubballi',
      linkedWarehouseIds: ['wh-hubballi', 'wh-dharwad'],
    };

    // 1. B2C Shop Product Orders (devDb + in-memory store deduped)
    const dbProductOrders = devDb.getOrders().map((o: any) => {
      const user = allUsers.find((u: any) => u.id === o.userId);
      const orderItems = allOrderItems.filter((i: any) => i.orderId === o.id);
      const matchedFr =
        franchiseesList.find((f: any) => f.id === o.franchiseeId) ||
        franchiseesList.find(
          (f: any) =>
            Array.isArray(f.linkedWarehouseIds) &&
            o.assignedWarehouseId &&
            f.linkedWarehouseIds.includes(o.assignedWarehouseId)
        );
      return {
        ...o,
        orderType: 'PRODUCT',
        originLabel: 'Shop Product',
        warehouseId: o.assignedWarehouseId || 'wh-hubballi',
        warehouseName: o.assignedWarehouseName || 'Hubballi Central Dark Warehouse',
        franchiseeId: o.franchiseeId || matchedFr?.id || null,
        franchiseeName: o.franchiseeName || matchedFr?.name || null,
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
        warehouseId: o.assignedWarehouseId || 'wh-hubballi',
        warehouseName: o.assignedWarehouseName || 'Hubballi Central Dark Warehouse',
        franchiseeId: o.franchiseeId || null,
        franchiseeName: o.franchiseeName || null,
        customerName: o.customerName || o.shippingAddress?.fullName || 'Customer',
        customerMobile: o.customerMobile || o.shippingAddress?.mobile || '',
        customerEmail: o.shippingAddress?.email || '',
        itemCount: Array.isArray(o.items) ? o.items.length : 1,
        items: Array.isArray(o.items) ? o.items : [],
      }));

    // 2. Equipment Rental Bookings
    const rentalOrders = (devDb.getRentalBookings ? devDb.getRentalBookings() : []).map((r: any) => {
      const user = allUsers.find((u: any) => u.id === r.userId);
      const rentAmt = Number(r.rentAmount || r.rentalAmount || 0);
      const depositAmt = Number(r.securityDeposit || 0);
      const totalAmount = Number(r.totalUpfront || (rentAmt + depositAmt) || 0);
      const statusUpper = String(r.status || 'PENDING_APPROVAL').toUpperCase();
      return {
        id: r.id,
        orderNumber: r.bookingNumber || r.bookingCode || r.id,
        userId: r.userId,
        orderType: 'RENTAL',
        originLabel: 'Rent Equipment',
        warehouseId: r.warehouseId || 'wh-hubballi',
        warehouseName: r.warehouseName || 'Hubballi Central Dark Warehouse',
        franchiseeId: r.franchiseeId || defaultFranchisee.id,
        franchiseeName: r.franchiseeName || defaultFranchisee.name,
        customerName: r.customerName || user?.name || 'Customer',
        customerMobile: r.customerMobile || user?.mobile || '',
        customerEmail: user?.email || '',
        totalAmount,
        itemCount: depositAmt > 0 ? 2 : 1,
        status: statusUpper,
        paymentStatus: statusUpper === 'CANCELLED' ? (r.paymentStatus === 'PAID' ? 'REFUNDED' : 'UNPAID') : (r.paymentStatus || 'PENDING'),
        paymentMethod: r.paymentMethod || 'UPI',
        createdAt: r.createdAt || new Date().toISOString(),
        items: [
          {
            id: r.rentalProductId || r.id,
            productName: r.productTitle || r.machineTitle || 'Agricultural Equipment Rental',
            quantity: r.rentalBasis === 'HOURLY' ? (r.totalHours || 1) : (r.totalDays || 1),
            totalPrice: rentAmt,
          },
        ],
      };
    });

    // 3. Farm Service Bookings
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
        warehouseId: s.warehouseId || 'wh-hubballi',
        warehouseName: s.district ? `${s.district} Dispatch Hub` : 'Hubballi Dispatch Hub',
        franchiseeId: s.franchiseeId || defaultFranchisee.id,
        franchiseeName: s.franchiseeName || defaultFranchisee.name,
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

    // 4. Franchisee Stock / Branch Transfer Orders (if any in warehouse-portal-db)
    const franchiseeTransfers = (portalDb.transfers || [])
      .filter((t: any) => t.toLocationKind === 'FRANCHISEE' || t.fromLocationKind === 'FRANCHISEE')
      .map((t: any) => {
        const fr = franchiseesList.find((f: any) => f.id === t.toLocationId || f.id === t.fromLocationId);
        return {
          id: t.id,
          orderNumber: t.transferCode || t.id,
          orderType: 'PRODUCT',
          originLabel: 'Shop Product',
          warehouseId: t.fromLocationId || 'wh-hubballi',
          warehouseName: t.fromLocationName || 'Central Warehouse',
          franchiseeId: fr?.id || t.toLocationId || defaultFranchisee.id,
          franchiseeName: fr?.name || t.toLocationName || defaultFranchisee.name,
          customerName: fr?.name || 'Franchisee Branch',
          customerMobile: fr?.contact || '',
          customerEmail: '',
          totalAmount: Number(t.totalAmount || 0),
          itemCount: Array.isArray(t.items) ? t.items.length : 1,
          status: String(t.status || 'CONFIRMED').toUpperCase(),
          paymentStatus: 'PAID',
          paymentMethod: 'B2B_TRANSFER',
          createdAt: t.createdAt || new Date().toISOString(),
          items: t.items || [],
        };
      });

    let allAggregated = [
      ...dbProductOrders,
      ...memProductOrders,
      ...rentalOrders,
      ...serviceOrders,
      ...(source === 'FRANCHISEE' ? franchiseeTransfers : []),
    ].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

    if (source === 'WAREHOUSE') {
      allAggregated = allAggregated.filter((o) => Boolean(o.warehouseId || o.warehouseName));
      if (hubId && hubId !== 'ALL') {
        allAggregated = allAggregated.filter((o) => o.warehouseId === hubId || o.warehouseName === hubId);
      }
    } else if (source === 'FRANCHISEE') {
      allAggregated = allAggregated.filter((o) => Boolean(o.franchiseeId || o.franchiseeName));
      if (hubId && hubId !== 'ALL') {
        allAggregated = allAggregated.filter((o) => o.franchiseeId === hubId || o.franchiseeName === hubId);
      }
    }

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

    const warehouses = Array.from(
      new Map(
        allAggregated
          .filter((o) => o.warehouseId && o.warehouseName)
          .map((o) => [o.warehouseId, { id: o.warehouseId, name: o.warehouseName }])
      ).values()
    );

    return NextResponse.json({
      success: true,
      data: filtered,
      total: filtered.length,
      warehouses,
      franchisees: franchiseesList.map((f: any) => ({ id: f.id, name: f.name, district: f.district })),
      counts: {
        all: allAggregated.length,
        product: allAggregated.filter((o) => o.orderType === 'PRODUCT').length,
        rental: allAggregated.filter((o) => o.orderType === 'RENTAL').length,
        service: allAggregated.filter((o) => o.orderType === 'SERVICE').length,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
