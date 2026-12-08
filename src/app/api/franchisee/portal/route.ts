import { NextRequest, NextResponse } from 'next/server';
import {
  getFranchiseePortalState,
  getLocationName,
  getOrCreateStockRow,
  readPortalDb,
  reconcileWaitingOrdersForLocation,
  writePortalDb,
} from '@/lib/warehouse-portal-store';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const franchiseeId = searchParams.get('franchiseeId');
    const db = readPortalDb();

    if (!franchiseeId) {
      const directory = (db.staffUsers || [])
        .filter((u) => u.status === 'ACTIVE' && u.assignments?.some((a) => a.locationKind === 'FRANCHISEE'))
        .map((u) => {
          const frAssignment = u.assignments.find((a) => a.locationKind === 'FRANCHISEE');
          const fr = db.franchisees.find((f) => f.id === frAssignment?.locationId);
          return {
            staffName: u.name,
            loginId: u.loginId || u.email || u.mobile,
            password: u.password || (u.id === 'staff-fr-01' ? 'lake@123' : 'franchisee@123'),
            franchiseeName: fr?.name || frAssignment?.locationId,
          };
        });
      return NextResponse.json({ success: true, directory });
    }

    const state = getFranchiseePortalState(franchiseeId);
    return NextResponse.json({ success: true, ...state });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action } = body;
    const db = readPortalDb();
    const now = new Date().toISOString();

    if (action === 'LOGIN') {
      const loginInput = String(body.loginId || '').trim().toLowerCase();
      const passwordInput = String(body.password || '').trim();
      if (!loginInput || !passwordInput) {
        return NextResponse.json({ success: false, error: 'User ID and Password are required' }, { status: 400 });
      }

      const staff = (db.staffUsers || []).find((u) => {
        if (u.status !== 'ACTIVE') return false;
        const matchesId =
          (u.loginId || '').toLowerCase() === loginInput ||
          (u.email || '').toLowerCase() === loginInput ||
          (u.mobile || '').toLowerCase() === loginInput;
        const expectedPass = u.password || (u.id === 'staff-fr-01' ? 'lake@123' : 'franchisee@123');
        return matchesId && expectedPass === passwordInput;
      });

      if (!staff) {
        return NextResponse.json({ success: false, error: 'Invalid User ID or Password' }, { status: 401 });
      }

      const franchiseeAssignments = (staff.assignments || []).filter((a) => a.locationKind === 'FRANCHISEE');
      if (franchiseeAssignments.length === 0) {
        return NextResponse.json(
          { success: false, error: 'This user does not have a Franchisee profile assigned.' },
          { status: 403 }
        );
      }

      const assignedFranchisees = franchiseeAssignments
        .map((a) => db.franchisees.find((f) => f.id === a.locationId))
        .filter(Boolean);

      return NextResponse.json({
        success: true,
        staff: {
          id: staff.id,
          name: staff.name,
          email: staff.email,
          mobile: staff.mobile,
          roles: franchiseeAssignments.flatMap((a) => a.roles),
        },
        assignedFranchisees,
        activeFranchisee: assignedFranchisees[0],
      });
    }

    if (action === 'CREATE_STOCK_REQUEST') {
      const { franchiseeId, targetWarehouseId, requestedByUserId, requestedByName, items, notes, paymentTag } = body;
      if (!franchiseeId || !targetWarehouseId || !Array.isArray(items) || items.length === 0) {
        return NextResponse.json(
          { success: false, error: 'franchiseeId, targetWarehouseId, and at least one product are required' },
          { status: 400 }
        );
      }

      if (!db.stockRequests) db.stockRequests = [];
      const isFranchiseeSource = db.franchisees.some((f) => f.id === targetWarehouseId);
      const whMeta = db.warehouseMeta.find((m) => m.warehouseId === targetWarehouseId);
      const sourceKind = isFranchiseeSource ? ('FRANCHISEE' as const) : ('WAREHOUSE' as const);
      const sourceTier = isFranchiseeSource
        ? ('FRANCHISEE' as const)
        : whMeta?.tier === 'MAIN'
        ? ('MAIN' as const)
        : ('BRANCH' as const);

      const requestNumber = `STR-${new Date().getFullYear()}-${String(db.stockRequests.length + 1).padStart(4, '0')}`;
      const newReq = {
        id: `req-${Date.now()}`,
        requestNumber,
        franchiseeId,
        franchiseeName: getLocationName(db, franchiseeId),
        targetWarehouseId,
        targetWarehouseName: getLocationName(db, targetWarehouseId),
        sourceKind,
        sourceTier,
        requestedByUserId: requestedByUserId || 'franchisee-agent',
        requestedByName: requestedByName || 'Franchisee Agent',
        items: items.map((it: any) => ({
          productId: it.productId,
          variantId: it.variantId,
          productName: it.productName,
          variantName: it.variantName || 'Standard',
          sku: it.sku || '',
          requestedQty: Math.max(1, Number(it.requestedQty) || 1),
        })),
        notes: notes || '',
        paymentTag: paymentTag === 'PAID' ? ('PAID' as const) : ('UNPAID' as const),
        status: 'PENDING' as const,
        createdAt: now,
        updatedAt: now,
      };

      db.stockRequests.unshift(newReq);
      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: `Stock request ${requestNumber} (${newReq.paymentTag}) sent to ${newReq.targetWarehouseName}.`,
        request: newReq,
      });
    }

    // Simple Franchisee Stock In (or One-Time Opening Stock) — NO complex wallet!
    if (action === 'FRANCHISEE_STOCK_IN') {
      const { franchiseeId, productId, variantId, productName, variantName, sku, quantity, isOpening, note, performedBy } = body;
      const qty = Math.floor(Number(quantity) || 0);
      if (!franchiseeId || !productId || !variantId || qty <= 0) {
        return NextResponse.json({ success: false, error: 'Franchisee, product, and quantity (> 0) are required.' }, { status: 400 });
      }
      const fr = db.franchisees.find((f) => f.id === franchiseeId);
      if (!fr) return NextResponse.json({ success: false, error: 'Franchisee not found.' }, { status: 404 });

      const row = getOrCreateStockRow(db, franchiseeId, 'FRANCHISEE', productId, variantId);
      if (isOpening) {
        if (row.openingStockSet) {
          return NextResponse.json(
            { success: false, error: 'Opening stock already set once for this SKU. Use regular Stock In instead.' },
            { status: 400 }
          );
        }
        row.onHand = qty;
        row.openingStockSet = true;
      } else {
        row.onHand += qty;
      }
      row.updatedAt = now;

      db.adjustmentLogs.unshift({
        id: `fr-in-${Date.now()}`,
        locationId: franchiseeId,
        locationName: fr.name,
        productId,
        variantId,
        productName: productName || productId,
        variantName: variantName || 'Standard',
        sku: sku || '',
        delta: qty,
        balanceAfter: row.onHand,
        type: isOpening ? 'OPENING' : 'STOCK_IN',
        reason: note?.trim() || (isOpening ? 'Franchisee one-time opening stock' : 'Franchisee direct stock in'),
        performedBy: performedBy || fr.name,
        createdAt: now,
      });
      reconcileWaitingOrdersForLocation(db, franchiseeId, now);
      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: isOpening
          ? `Opening stock set to ${qty} units (locked as one-time setup).`
          : `Added +${qty} units to ${fr.name} stock.`,
        stock: row,
      });
    }

    // Simple Franchisee Walk-in / Direct Sale Stock-Out
    if (action === 'RECORD_FRANCHISEE_SALE') {
      const { franchiseeId, productId, variantId, productName, variantName, sku, quantity, customerName, note, performedBy } = body;
      const qty = Math.floor(Number(quantity) || 0);
      if (!franchiseeId || !productId || !variantId || qty <= 0) {
        return NextResponse.json({ success: false, error: 'Franchisee, product, and sale quantity (> 0) are required.' }, { status: 400 });
      }
      const fr = db.franchisees.find((f) => f.id === franchiseeId);
      if (!fr) return NextResponse.json({ success: false, error: 'Franchisee not found.' }, { status: 404 });

      const row = getOrCreateStockRow(db, franchiseeId, 'FRANCHISEE', productId, variantId);
      const available = Math.max(0, row.onHand - row.reserved);
      if (qty > available) {
        return NextResponse.json(
          { success: false, error: `Insufficient stock at ${fr.name}: available ${available}, requested ${qty}.` },
          { status: 400 }
        );
      }

      row.onHand -= qty;
      row.updatedAt = now;
      db.adjustmentLogs.unshift({
        id: `fr-sale-${Date.now()}`,
        locationId: franchiseeId,
        locationName: fr.name,
        productId,
        variantId,
        productName: productName || productId,
        variantName: variantName || 'Standard',
        sku: sku || '',
        delta: -qty,
        balanceAfter: row.onHand,
        type: 'FRANCHISEE_SALE',
        counterpartyName: customerName?.trim() || 'Walk-in Customer',
        reason: `Franchisee direct sale (${customerName?.trim() || 'Counter Sale'})${note ? ` — ${note}` : ''}`,
        performedBy: performedBy || fr.name,
        createdAt: now,
      });
      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: `Direct sale of ${qty} units recorded. Remaining stock: ${row.onHand}.`,
        stock: row,
      });
    }

    return NextResponse.json({ success: false, error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
