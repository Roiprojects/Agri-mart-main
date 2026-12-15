import { NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';
import { getLocationName, readPortalDb } from '@/lib/warehouse-portal-store';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const paymentStatus = searchParams.get('paymentStatus');
    const source = searchParams.get('source');
    const orderType = searchParams.get('orderType');
    const hubId = searchParams.get('hubId');

    const allUsers = (devDb as any).data?.users || [];
    const portalDb = readPortalDb();
    let orders = devDb.getOrders();

    if (status && status !== 'ALL') {
      orders = orders.filter((o) => o.status === status);
    }
    if (paymentStatus && paymentStatus !== 'ALL') {
      orders = orders.filter((o) => o.paymentStatus === paymentStatus);
    }

    const enriched = orders
      .map((o: any) => {
        const user = allUsers.find((u: any) => u.id === o.userId);
        const linkedItems = (devDb as any).data?.orderItems?.filter((i: any) => i.orderId === o.id) || [];
        const orderItems = linkedItems.length > 0 ? linkedItems : Array.isArray(o.items) ? o.items : [];
        const fulfillment = (portalDb.orderFulfillments || []).find((f) => f.orderId === o.id) || null;
        const assignedLocId = fulfillment?.franchiseeId || fulfillment?.sourceLocationId || o.assignedWarehouseId || '';
        const resolvedLocName = assignedLocId
          ? getLocationName(portalDb, assignedLocId) || o.assignedWarehouseName || assignedLocId
          : o.routedToSuperAdmin
            ? 'Super Admin'
            : '';
        const resolvedOrderType =
          o.orderType ||
          (String(o.source || '').toUpperCase() === 'POP' ? 'PRODUCT' : 'PRODUCT');
        return {
          ...o,
          orderType: resolvedOrderType,
          originLabel: o.originLabel || (String(o.source || '').toUpperCase() === 'POP' ? 'Package of Practice' : 'Storefront'),
          warehouseId: assignedLocId,
          warehouseName: resolvedLocName,
          customerName: o.shippingAddress?.fullName || o.customerName || user?.name || 'Customer',
          customerMobile: o.shippingAddress?.mobile || o.customerMobile || user?.mobile || '',
          customerEmail: o.customerEmail || user?.email || '',
          itemCount: orderItems.length || 1,
          items: orderItems,
          assignedLocationId: assignedLocId,
          assignedLocationName: resolvedLocName,
          fulfillmentStatus: fulfillment?.status || '',
          assignedViaOutOfStockOverride: Boolean(fulfillment?.assignedViaOutOfStockOverride),
        };
      })
      .filter((o: any) => {
        if (source === 'WAREHOUSE' && !o.warehouseId) return false;
        if (hubId && hubId !== 'ALL' && o.warehouseId !== hubId) return false;
        if (orderType && orderType !== 'ALL' && o.orderType !== orderType) return false;
        return true;
      });

    const warehouses = (portalDb.warehouses || []).map((w: any) => ({
      id: w.id,
      name: w.name,
    }));

    return NextResponse.json({ success: true, data: enriched, total: enriched.length, warehouses });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
