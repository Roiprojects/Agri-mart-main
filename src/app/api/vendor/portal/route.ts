import { NextRequest, NextResponse } from 'next/server';
import { devDb, readDb, writeDb } from '@/lib/dev-db';
import { readPortalDb, writePortalDb } from '@/lib/warehouse-portal-store';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const vendorId = searchParams.get('vendorId');
    const portalDb = readPortalDb();
    const vendors = portalDb.vendors || [];

    if (!vendorId) {
      return NextResponse.json({
        success: true,
        vendors: vendors.map((v) => ({
          id: v.id,
          name: v.name,
          code: v.code,
          vendorType: v.vendorType || 'PROCUREMENT',
          loginUsername: v.loginUsername || v.email || v.code,
          hasPassword: Boolean(v.loginPassword),
        })),
      });
    }

    const vendor = vendors.find((v) => v.id === vendorId);
    if (!vendor) {
      return NextResponse.json({ success: false, error: 'Vendor not found' }, { status: 404 });
    }

    const products = devDb
      .getProducts()
      .filter((p) => Array.isArray(p.vendorIds) && p.vendorIds.includes(vendor.id));
    const productIds = new Set(products.map((p) => p.id));

    const invoices = (portalDb.adjustmentLogs || []).filter(
      (l) => l.stockInMode === 'VENDOR' && l.vendorId === vendor.id
    );

    const directOrders = devDb
      .getOrders()
      .map((o) => devDb.getOrderWithDetails(o.id))
      .filter(Boolean)
      .filter((o: any) =>
        (o.items || []).some((it: any) => productIds.has(it.productId))
      );

    const inboundDispatches = (portalDb.vendorOutbounds || []).filter(
      (d) => d.vendorId === vendor.id
    );

    return NextResponse.json({
      success: true,
      vendor,
      products,
      invoices,
      directOrders,
      inboundDispatches,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action } = body;
    const portalDb = readPortalDb();
    const vendors = portalDb.vendors || [];

    if (action === 'LOGIN') {
      const { username, password } = body;
      const u = String(username || '').trim().toLowerCase();
      const found = vendors.find((v) => {
        const matchUser =
          String(v.loginUsername || '').toLowerCase() === u ||
          String(v.email || '').toLowerCase() === u ||
          String(v.code || '').toLowerCase() === u;
        if (!matchUser) return false;
        if (v.loginPassword) return String(v.loginPassword) === String(password || '');
        return true;
      });

      if (!found) {
        return NextResponse.json({ success: false, error: 'Invalid vendor username or password.' }, { status: 401 });
      }
      if (!found.isActive) {
        return NextResponse.json({ success: false, error: 'Vendor account is inactive.' }, { status: 403 });
      }
      return NextResponse.json({ success: true, vendor: found });
    }

    if (action === 'DISPATCH_VENDOR_ORDER') {
      const { vendorId, orderId, carrierName, trackingNumber } = body;
      if (!vendorId || !orderId || !trackingNumber?.trim()) {
        return NextResponse.json({ success: false, error: 'Vendor ID, Order ID, and tracking number are required' }, { status: 400 });
      }
      const boundProductIds = new Set(
        devDb
          .getProducts()
          .filter((p) => Array.isArray(p.vendorIds) && p.vendorIds.includes(vendorId))
          .map((p) => p.id)
      );
      const orderDetails = devDb.getOrderWithDetails(orderId);
      if (!orderDetails) return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
      const ownsItem = (orderDetails.items || []).some((it: any) => boundProductIds.has(it.productId));
      if (!ownsItem) {
        return NextResponse.json({ success: false, error: 'Forbidden: this order does not belong to your bound products.' }, { status: 403 });
      }
      const core = readDb();
      const ord = (core.orders || []).find((o) => o.id === orderId);
      if (!ord) return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
      ord.status = 'IN_TRANSIT';
      ord.courierName = carrierName?.trim() || 'Vendor Direct Dispatch';
      ord.trackingNumber = trackingNumber.trim();
      ord.updatedAt = new Date().toISOString();
      writeDb(core);
      return NextResponse.json({ success: true, message: `Order #${ord.orderNumber} marked dispatched (${ord.trackingNumber}).` });
    }

    if (action === 'CONFIRM_VENDOR_RECEIPT') {
      const { vendorId, dispatchId } = body;
      if (!vendorId || !dispatchId) {
        return NextResponse.json({ success: false, error: 'vendorId and dispatchId are required' }, { status: 400 });
      }
      const disp = (portalDb.vendorOutbounds || []).find((d) => d.id === dispatchId);
      if (!disp) return NextResponse.json({ success: false, error: 'Dispatch not found' }, { status: 404 });
      if (disp.vendorId !== vendorId) {
        return NextResponse.json({ success: false, error: 'Forbidden: this dispatch belongs to another vendor.' }, { status: 403 });
      }
      if (disp.status !== 'DISPATCHED') {
        return NextResponse.json({ success: false, error: `Dispatch is already '${disp.status}'.` }, { status: 400 });
      }
      const now = new Date().toISOString();
      disp.status = 'DELIVERED';
      disp.deliveredAt = now;
      disp.deliveredBy = `Vendor Confirmed (${disp.vendorName})`;
      disp.updatedAt = now;
      writePortalDb(portalDb);
      return NextResponse.json({ success: true, message: `Shipment ${disp.dispatchNumber} acknowledged as received.` });
    }

    return NextResponse.json({ success: false, error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
