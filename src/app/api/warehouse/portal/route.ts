import { NextRequest, NextResponse } from 'next/server';
import { devDb, readDb, writeDb } from '@/lib/dev-db';
import { revalidateFrontendPath } from '@/lib/revalidation-dispatcher';
import { validateEmailOptional, validatePhoneNumber } from '@/lib/validation';
import { handleDmsPortalAction } from '@/lib/dms-portal-actions';
import {
  computeOrderRoutePreview,
  DispatchGroup,
  FactoryStockRequest,
  generateOtp,
  getFullPortalState,
  getLocationName,
  getOrCreateStockRow,
  LocationKind,
  PortalExceptionCase,
  readPortalDb,
  reconcileWaitingOrdersForLocation,
  StockTransfer,
  syncCoreWarehouseStock,
  VendorOutboundDispatch,
  writePortalDb,
} from '@/lib/warehouse-portal-store';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const previewOrderId = searchParams.get('routePreviewOrderId');
    if (previewOrderId) {
      const preview = computeOrderRoutePreview(previewOrderId);
      return NextResponse.json({ success: true, preview });
    }
    const state = getFullPortalState();
    return NextResponse.json({ success: true, ...state });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action } = body;
    if (!action) {
      return NextResponse.json({ success: false, error: 'action is required' }, { status: 400 });
    }

    const db = readPortalDb();
    const now = new Date().toISOString();

    const getActorAuth = (staffId?: string) => {
      if (!staffId) return { actor: null, isCentral: true, assignedIds: [] as string[] };
      const actor = (db.staffUsers || []).find((u: any) => u.id === staffId) || null;
      const isCentral = Boolean(
        actor?.assignments?.some((a: any) => (a.roles || []).includes('CENTRAL_ADMIN'))
      );
      const assignedIds: string[] = Array.from(
        new Set((actor?.assignments || []).map((a: any) => a.locationId).filter(Boolean))
      );
      return { actor, isCentral, assignedIds };
    };

    const actorAuth = getActorAuth(body.actorStaffId);
    const CENTRAL_ONLY_ACTIONS = new Set([
      'SAVE_WAREHOUSE',
      'DELETE_WAREHOUSE',
      'SAVE_FRANCHISEE',
      'DELETE_FRANCHISEE',
      'SAVE_STAFF',
      'DELETE_STAFF',
      'TOGGLE_STAFF_STATUS',
      'SAVE_CARRIER',
      'DELETE_CARRIER',
      'SAVE_VENDOR',
      'DELETE_VENDOR',
      'BIND_PRODUCT_VENDORS',
      'TOGGLE_SUPER_ADMIN_PROVIDER',
      'SEED_TEST_SCENARIOS',
      'DISPATCH_FACTORY_REQUEST',
      'REJECT_FACTORY_REQUEST',
    ]);
    if (body.actorStaffId && CENTRAL_ONLY_ACTIONS.has(action) && !actorAuth.isCentral) {
      return NextResponse.json(
        { success: false, error: 'Only Central Admin can perform this master or factory HQ action.' },
        { status: 403 }
      );
    }

    // Location-scoped write guards for non-Central Admin warehouse staff
    if (body.actorStaffId && !actorAuth.isCentral) {
      if (['STOCK_IN', 'SET_OPENING_STOCK', 'ADJUST_STOCK', 'RELEASE_HELD_STOCK'].includes(action)) {
        if (body.locationId && !actorAuth.assignedIds.includes(body.locationId)) {
          return NextResponse.json({ success: false, error: 'Forbidden: cannot modify stock for another warehouse.' }, { status: 403 });
        }
      }
      if (action === 'CREATE_TRANSFER' && body.sourceWarehouseId && !actorAuth.assignedIds.includes(body.sourceWarehouseId)) {
        return NextResponse.json({ success: false, error: 'Forbidden: cannot create a transfer from another warehouse.' }, { status: 403 });
      }
      if (
        [
          'PREPARE_TRANSFER_GROUP',
          'UPDATE_GROUP_PACKING',
          'ISSUE_CHALLAN',
          'CONFIRM_OWN_VEHICLE_DISPATCH',
          'DISPATCH_PARTNER_GROUP',
          'CANCEL_TRANSFER_GROUP',
        ].includes(action) &&
        body.transferId
      ) {
        const targetTrf = db.transfers.find((t) => t.id === body.transferId);
        if (targetTrf && !actorAuth.assignedIds.includes(targetTrf.sourceWarehouseId)) {
          return NextResponse.json({ success: false, error: 'Forbidden: this transfer belongs to another source warehouse.' }, { status: 403 });
        }
      }
      if (['REQUEST_RECEIPT_OTP', 'REASSIGN_RECEIVER', 'ACCEPT_RECEIPT', 'UPLOAD_SIGNED_COPY'].includes(action) && body.transferId) {
        const targetTrf = db.transfers.find((t) => t.id === body.transferId);
        const targetGrp = targetTrf?.groups.find((g) => g.id === body.groupId);
        if (targetTrf && targetGrp) {
          const allowedDest = actorAuth.assignedIds.includes(targetGrp.destinationId);
          const allowedSrcForSigned = action === 'UPLOAD_SIGNED_COPY' && actorAuth.assignedIds.includes(targetTrf.sourceWarehouseId);
          if (!allowedDest && !allowedSrcForSigned) {
            return NextResponse.json({ success: false, error: 'Forbidden: this incoming load belongs to another location.' }, { status: 403 });
          }
        }
      }
      if (action === 'REQUEST_WAREHOUSE_STOCK' && body.requestingWarehouseId && !actorAuth.assignedIds.includes(body.requestingWarehouseId)) {
        return NextResponse.json({ success: false, error: 'Forbidden: cannot request stock on behalf of another warehouse.' }, { status: 403 });
      }
      if (action === 'REQUEST_FACTORY_STOCK' && body.warehouseId && !actorAuth.assignedIds.includes(body.warehouseId)) {
        return NextResponse.json({ success: false, error: 'Forbidden: cannot request factory stock on behalf of another warehouse.' }, { status: 403 });
      }
      if (action === 'RECEIVE_FACTORY_REQUEST' && body.requestId) {
        const targetFacReq = (db.factoryRequests || []).find((r: any) => r.id === body.requestId);
        if (targetFacReq && !actorAuth.assignedIds.includes(targetFacReq.warehouseId)) {
          return NextResponse.json({ success: false, error: 'Forbidden: this factory shipment belongs to another warehouse.' }, { status: 403 });
        }
      }
      if (action === 'CREATE_VENDOR_OUTBOUND' && body.sourceWarehouseId && !actorAuth.assignedIds.includes(body.sourceWarehouseId)) {
        return NextResponse.json({ success: false, error: 'Forbidden: cannot outbound stock to a vendor from another warehouse.' }, { status: 403 });
      }
      if ((action === 'CONFIRM_VENDOR_OUTBOUND_DELIVERY' || action === 'CANCEL_VENDOR_OUTBOUND') && body.dispatchId) {
        const targetDisp = (db.vendorOutbounds || []).find((d: any) => d.id === body.dispatchId);
        if (targetDisp && !actorAuth.assignedIds.includes(targetDisp.sourceWarehouseId)) {
          return NextResponse.json({ success: false, error: 'Forbidden: this vendor outbound belongs to another warehouse.' }, { status: 403 });
        }
      }
      if ((action === 'APPROVE_STOCK_REQUEST' || action === 'REJECT_STOCK_REQUEST') && body.requestId) {
        const targetReq = (db.stockRequests || []).find((r: any) => r.id === body.requestId);
        if (targetReq && !actorAuth.assignedIds.includes(targetReq.targetWarehouseId)) {
          return NextResponse.json({ success: false, error: 'Forbidden: this stock request belongs to another warehouse.' }, { status: 403 });
        }
      }
      if (action === 'CONFIRM_ORDER_ROUTE' && body.sourceLocationId && !actorAuth.assignedIds.includes(body.sourceLocationId)) {
        return NextResponse.json({ success: false, error: 'Forbidden: cannot allocate stock from another warehouse.' }, { status: 403 });
      }
      if (action === 'DISPATCH_IN_HOUSE_ORDER' && body.sourceLocationId && !actorAuth.assignedIds.includes(body.sourceLocationId)) {
        return NextResponse.json({ success: false, error: 'Forbidden: cannot dispatch stock from another warehouse.' }, { status: 403 });
      }
      if (['DISPATCH_CARRIER_ORDER', 'MARK_OUT_FOR_DELIVERY', 'VERIFY_CUSTOMER_OTP', 'RECORD_FAILED_DELIVERY', 'CANCEL_ORDER_FULFILLMENT'].includes(action) && body.orderId) {
        const targetFul = db.orderFulfillments.find((f) => f.orderId === body.orderId);
        if (targetFul) {
          const allowedLocs = [targetFul.sourceLocationId, targetFul.branchLocationId, targetFul.franchiseeId].filter(Boolean) as string[];
          if (allowedLocs.length > 0 && !allowedLocs.some((id) => actorAuth.assignedIds.includes(id))) {
            return NextResponse.json({ success: false, error: 'Forbidden: this order belongs to another warehouse or franchisee.' }, { status: 403 });
          }
        }
      }
      if ((action === 'ASSIGN_WAREHOUSE_TASK' || action === 'DISPATCH_WAREHOUSE_TASK') && body.warehouseId && !actorAuth.assignedIds.includes(body.warehouseId)) {
        return NextResponse.json({ success: false, error: 'Forbidden: cannot assign or dispatch tasks for another warehouse.' }, { status: 403 });
      }
      if (action === 'RESOLVE_EXCEPTION' && body.exceptionId) {
        const targetEx = db.exceptions.find((e) => e.id === body.exceptionId);
        if (targetEx?.locationId && !actorAuth.assignedIds.includes(targetEx.locationId)) {
          return NextResponse.json({ success: false, error: 'Forbidden: this exception belongs to another warehouse.' }, { status: 403 });
        }
        if (body.restockLocationId && !actorAuth.assignedIds.includes(body.restockLocationId)) {
          return NextResponse.json({ success: false, error: 'Forbidden: cannot restock return into another warehouse.' }, { status: 403 });
        }
      }
    }

    if (action === 'STAFF_LOGIN') {
      const { loginId, password } = body;
      const lid = String(loginId || '').trim().toLowerCase();
      const found = (db.staffUsers || []).find(
        (u: any) =>
          (String(u.loginId || '').toLowerCase() === lid ||
            String(u.email || '').toLowerCase() === lid) &&
          String(u.password || '') === String(password || '')
      );
      if (!found) {
        return NextResponse.json({ success: false, error: 'Invalid warehouse staff login ID or password.' }, { status: 401 });
      }
      if (found.status === 'SUSPENDED') {
        return NextResponse.json({ success: false, error: 'This staff account is currently suspended.' }, { status: 403 });
      }
      const hasWarehouseAccess = (found.assignments || []).some(
        (a: any) => a.locationKind === 'WAREHOUSE' || (a.roles || []).includes('CENTRAL_ADMIN')
      );
      if (!hasWarehouseAccess) {
        return NextResponse.json(
          { success: false, error: 'Franchisee accounts cannot sign in here. Please use the Franchisee Portal (/franchisee).' },
          { status: 403 }
        );
      }
      return NextResponse.json({ success: true, staff: found });
    }

    // -------------------------------------------------------------------------
    // DMS ALIGNED FLOWS (Billing Settings, Inward Invoices, Outbound POs,
    // 6-Step Sales Tax Invoices & e-Way Bills, 24h Stock Correction,
    // 2-Stage Return Buffer, Invoice Payments)
    // -------------------------------------------------------------------------
    const dmsResponse = await handleDmsPortalAction(action, body, db, actorAuth, now);
    if (dmsResponse) return dmsResponse;

    // -------------------------------------------------------------------------
    // 1. WAREHOUSES (MAIN & BRANCHES)
    // -------------------------------------------------------------------------
    if (action === 'SAVE_WAREHOUSE') {
      const {
        id,
        name,
        code,
        tier,
        address,
        district,
        latitude,
        longitude,
        serviceRadiusKm,
        servicedPincodes,
        managerName,
        operatingContact,
        isActive,
      } = body;
      if (!name?.trim()) {
        return NextResponse.json({ success: false, error: 'Warehouse name is required' }, { status: 400 });
      }
      const core = readDb();
      if (!core.warehouses) core.warehouses = [];
      const whId = id || `wh-${Date.now()}`;
      const whCode = (code || `WH-${name.trim().slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-3)}`).toUpperCase();
      const idx = core.warehouses.findIndex((w) => w.id === whId);

      const whRecord = {
        id: whId,
        name: name.trim(),
        code: whCode,
        latitude: Number(latitude) || 15.3647,
        longitude: Number(longitude) || 75.124,
        serviceRadiusKm: Number(serviceRadiusKm) || 60,
        servicedPincodes: servicedPincodes || '',
        address: address || '',
        managerName: managerName || '',
        contactNumber: operatingContact || '',
        isActive: isActive !== undefined ? Boolean(isActive) : true,
        createdAt: idx >= 0 ? core.warehouses[idx].createdAt : now,
      };

      if (idx >= 0) core.warehouses[idx] = whRecord;
      else core.warehouses.push(whRecord);
      writeDb(core);

      const metaIdx = db.warehouseMeta.findIndex((m) => m.warehouseId === whId);
      const metaRecord = {
        warehouseId: whId,
        tier: (tier === 'MAIN' ? 'MAIN' : 'BRANCH') as 'MAIN' | 'BRANCH',
        district: district || '',
        operatingContact: operatingContact || '',
        contactNumber2: body.contactNumber2 || '',
        zone: body.zone || '',
        city: body.city || '',
        state: body.state || 'Karnataka',
        stateCode: body.stateCode || '29',
        pincode: body.pincode || '',
        gstin: body.gstin || '',
        pan: body.pan || '',
        billingAddress: body.billingAddress || address || '',
        shippingAddress: body.sameAsBilling !== false ? (body.billingAddress || address || '') : (body.shippingAddress || address || ''),
        sameAsBilling: body.sameAsBilling !== undefined ? Boolean(body.sameAsBilling) : true,
      };
      if (metaIdx >= 0) db.warehouseMeta[metaIdx] = metaRecord;
      else db.warehouseMeta.push(metaRecord);
      writePortalDb(db);

      return NextResponse.json({ success: true, message: 'Warehouse profile saved.', warehouse: whRecord });
    }

    if (action === 'DELETE_WAREHOUSE') {
      const { id } = body;
      const core = readDb();
      core.warehouses = (core.warehouses || []).filter((w) => w.id !== id);
      writeDb(core);
      db.warehouseMeta = db.warehouseMeta.filter((m) => m.warehouseId !== id);
      db.franchisees.forEach((f) => {
        f.linkedWarehouseIds = f.linkedWarehouseIds.filter((wid) => wid !== id);
      });
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Warehouse removed.' });
    }

    // -------------------------------------------------------------------------
    // 2. FRANCHISEES
    // -------------------------------------------------------------------------
    if (action === 'SAVE_FRANCHISEE') {
      const { id, name, code, address, district, latitude, longitude, contact, linkedWarehouseIds, isActive } = body;
      if (!name?.trim()) {
        return NextResponse.json({ success: false, error: 'Franchisee name is required' }, { status: 400 });
      }
      const frId = id || `fr-${Date.now()}`;
      const idx = db.franchisees.findIndex((f) => f.id === frId);
      const record = {
        id: frId,
        name: name.trim(),
        code: (code || `FR-${name.trim().slice(0, 4).toUpperCase()}`).toUpperCase(),
        firmName: body.firmName || '',
        ownerName: body.ownerName || '',
        email: body.email || '',
        emergencyContact: body.emergencyContact || '',
        address: address || '',
        city: body.city || '',
        district: district || '',
        state: body.state || 'Karnataka',
        stateCode: body.stateCode || '29',
        zone: body.zone || '',
        pincode: body.pincode || '',
        gstin: body.gstin || '',
        pan: body.pan || '',
        bankName: body.bankName || '',
        bankAccountName: body.bankAccountName || '',
        bankAccountNumber: body.bankAccountNumber || '',
        bankIfsc: body.bankIfsc || '',
        bankBranch: body.bankBranch || '',
        tradeLicenseNo: body.tradeLicenseNo || '',
        creditLimit: body.creditLimit ? Number(body.creditLimit) : 0,
        minStockThreshold: body.minStockThreshold ? Number(body.minStockThreshold) : 0,
        maxStockThreshold: body.maxStockThreshold ? Number(body.maxStockThreshold) : 0,
        invoicePrefix: body.invoicePrefix || '',
        latitude: Number(latitude) || 15.4,
        longitude: Number(longitude) || 75.15,
        contact: contact || '',
        linkedWarehouseIds: Array.isArray(linkedWarehouseIds) ? linkedWarehouseIds : [],
        mappedChannelPartnerIds: Array.isArray(body.mappedChannelPartnerIds) ? body.mappedChannelPartnerIds : [],
        isActive: isActive !== undefined ? Boolean(isActive) : true,
        createdAt: idx >= 0 ? db.franchisees[idx].createdAt : now,
        updatedAt: now,
      };
      if (idx >= 0) db.franchisees[idx] = record;
      else db.franchisees.push(record);
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Franchisee profile saved.', franchisee: record });
    }

    if (action === 'DELETE_FRANCHISEE') {
      db.franchisees = db.franchisees.filter((f) => f.id !== body.id);
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Franchisee removed.' });
    }

    // -------------------------------------------------------------------------
    // 3. STAFF USERS & ACCESS
    // -------------------------------------------------------------------------
    if (action === 'SAVE_STAFF') {
      const { id, name, email, mobile, loginId, password, status, assignments } = body;
      if (!name?.trim()) {
        return NextResponse.json({ success: false, error: 'Staff name is required' }, { status: 400 });
      }
      if (email) {
        const emailCheck = validateEmailOptional(email);
        if (!emailCheck.valid) return NextResponse.json({ success: false, error: emailCheck.error }, { status: 400 });
      }
      if (mobile) {
        const phoneCheck = validatePhoneNumber(mobile);
        if (!phoneCheck.valid) return NextResponse.json({ success: false, error: phoneCheck.error }, { status: 400 });
      }
      const staffId = id || `staff-${Date.now()}`;
      const idx = db.staffUsers.findIndex((u) => u.id === staffId);
      const existing = idx >= 0 ? db.staffUsers[idx] : null;
      const record = {
        id: staffId,
        name: name.trim(),
        email: email || '',
        mobile: mobile || '',
        loginId: loginId || email || mobile || existing?.loginId || '',
        password: password || existing?.password || 'franchisee@123',
        status: (status || existing?.status || 'ACTIVE') as 'INVITED' | 'ACTIVE' | 'SUSPENDED',
        assignments: Array.isArray(assignments) ? assignments : [],
        invitedAt: idx >= 0 ? db.staffUsers[idx].invitedAt : now,
        activatedAt: status === 'ACTIVE' ? now : idx >= 0 ? db.staffUsers[idx].activatedAt : now,
      };
      if (idx >= 0) db.staffUsers[idx] = record;
      else db.staffUsers.push(record);
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Staff access saved.', staff: record });
    }

    if (action === 'RESEND_INVITE') {
      const staff = db.staffUsers.find((u) => u.id === body.id);
      if (!staff) return NextResponse.json({ success: false, error: 'Staff not found' }, { status: 404 });
      staff.invitedAt = now;
      staff.status = 'ACTIVE';
      staff.activatedAt = now;
      writePortalDb(db);
      return NextResponse.json({ success: true, message: `Invitation resent & login activated for ${staff.name}.` });
    }

    if (action === 'TOGGLE_STAFF_STATUS') {
      const staff = db.staffUsers.find((u) => u.id === body.id);
      if (!staff) return NextResponse.json({ success: false, error: 'Staff not found' }, { status: 404 });
      staff.status = staff.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
      writePortalDb(db);
      return NextResponse.json({ success: true, message: `${staff.name} is now ${staff.status}.` });
    }

    if (action === 'DELETE_STAFF') {
      db.staffUsers = db.staffUsers.filter((u) => u.id !== body.id);
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Staff user removed.' });
    }

    // -------------------------------------------------------------------------
    // 4. DELIVERY CHANNEL PARTNERS (CARRIERS)
    // -------------------------------------------------------------------------
    if (action === 'SAVE_CARRIER') {
      const { id, name, code, mode, trackingUrlTemplate, contactPerson, contactMobile, notes, isActive } = body;
      if (!name?.trim()) return NextResponse.json({ success: false, error: 'Channel partner name is required' }, { status: 400 });
      const carId = id || `car-${Date.now()}`;
      const idx = db.carriers.findIndex((c) => c.id === carId);
      const record = {
        id: carId,
        name: name.trim(),
        code: (code || name.trim().slice(0, 5)).toUpperCase(),
        mode: (mode === 'CONNECTED' ? 'CONNECTED' : 'MANUAL') as 'MANUAL' | 'CONNECTED',
        partnerType: body.partnerType || 'courier',
        channel: body.channel || 'both',
        trackingUrlTemplate: trackingUrlTemplate || '',
        contactPerson: contactPerson || '',
        contactMobile: contactMobile || '',
        gstin: body.gstin || '',
        pan: body.pan || '',
        city: body.city || '',
        state: body.state || '',
        pincode: body.pincode || '',
        notes: notes || '',
        isActive: isActive !== undefined ? Boolean(isActive) : true,
      };
      if (idx >= 0) db.carriers[idx] = record;
      else db.carriers.push(record);
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Channel partner saved.', carrier: record });
    }

    if (action === 'DELETE_CARRIER') {
      db.carriers = db.carriers.filter((c) => c.id !== body.id);
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Channel partner removed.' });
    }

    // -------------------------------------------------------------------------
    // 4B. VENDORS (PROCUREMENT) & PRODUCT-VENDOR BINDING
    // -------------------------------------------------------------------------
    if (action === 'SAVE_VENDOR') {
      const {
        id,
        name,
        code,
        vendorType,
        contactPerson,
        phone,
        email,
        gstin,
        panNumber,
        address,
        city,
        state,
        pincode,
        bankName,
        bankAccountNumber,
        bankIfsc,
        paymentTerms,
        loginUsername,
        loginPassword,
        notes,
        isActive,
      } = body;
      if (!name?.trim()) return NextResponse.json({ success: false, error: 'Vendor name is required' }, { status: 400 });
      if (!db.vendors) db.vendors = [];
      const venId = id || `ven-${Date.now()}`;
      const idx = db.vendors.findIndex((v) => v.id === venId);
      const record = {
        id: venId,
        name: name.trim(),
        code: (code || `VEN-${name.trim().slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-3)}`).toUpperCase(),
        vendorType: (['PROCUREMENT', 'DEALER_BUYER', 'AGGREGATOR', 'BOTH'].includes(vendorType)
          ? vendorType
          : 'PROCUREMENT') as 'PROCUREMENT' | 'DEALER_BUYER' | 'AGGREGATOR' | 'BOTH',
        contactPerson: contactPerson || '',
        phone: phone || '',
        email: email || '',
        gstin: gstin || '',
        panNumber: panNumber || '',
        address: address || '',
        city: city || '',
        state: state || '',
        pincode: pincode || '',
        bankName: bankName || '',
        bankAccountNumber: bankAccountNumber || '',
        bankIfsc: bankIfsc || '',
        paymentTerms: paymentTerms || 'Net 15',
        loginUsername: loginUsername || '',
        loginPassword: loginPassword || '',
        notes: notes || '',
        isActive: isActive !== undefined ? Boolean(isActive) : true,
        createdAt: idx >= 0 ? db.vendors[idx].createdAt : now,
      };
      if (idx >= 0) db.vendors[idx] = record;
      else db.vendors.push(record);
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Vendor saved.', vendor: record });
    }

    if (action === 'DELETE_VENDOR') {
      db.vendors = (db.vendors || []).filter((v) => v.id !== body.id);
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Vendor removed.' });
    }

    if (action === 'BIND_PRODUCT_VENDORS') {
      const { productId, vendorIds, fulfillmentMode } = body;
      if (!productId) return NextResponse.json({ success: false, error: 'productId is required' }, { status: 400 });
      const core = readDb();
      const prod = (core.products || []).find((p) => p.id === productId);
      if (!prod) return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
      prod.vendorIds = Array.isArray(vendorIds) ? vendorIds : [];
      if (fulfillmentMode === 'IN_HOUSE' || fulfillmentMode === 'VENDOR_DIRECT') {
        prod.fulfillmentMode = fulfillmentMode;
      }
      prod.updatedAt = now;
      writeDb(core);
      return NextResponse.json({ success: true, message: 'Product vendor binding updated.' });
    }

    if (action === 'TOGGLE_SUPER_ADMIN_PROVIDER') {
      const core = readDb();
      const providers = core.shippingProviders || [];
      const idx = providers.findIndex((p: any) => String(p.id) === String(body.id));
      if (idx < 0) return NextResponse.json({ success: false, error: 'Shipping provider not found' }, { status: 404 });
      providers[idx].isActive = !providers[idx].isActive;
      core.shippingProviders = providers;
      writeDb(core);
      return NextResponse.json({
        success: true,
        message: `${providers[idx].friendlyName} is now ${providers[idx].isActive ? 'Active' : 'Inactive'} in Super Admin Shipping.`,
      });
    }

    // -------------------------------------------------------------------------
    // 5. STOCK & AVAILABILITY (STOCK IN / OPENING / ADJUST / RELEASE HELD)
    // -------------------------------------------------------------------------
    if (action === 'STOCK_IN') {
      const {
        locationId,
        locationKind,
        productId,
        variantId,
        productName,
        variantName,
        quantity,
        stockInMode,
        vendorId,
        invoiceNumber,
        invoiceDate,
        invoiceAmount,
        manufacturingDate,
        expiryDate,
        batchNumber,
        reason,
        performedBy,
      } = body;

      const qty = Math.max(0, Number(quantity) || 0);
      if (!locationId || !productId || !variantId || qty <= 0) {
        return NextResponse.json({ success: false, error: 'Location, product, and quantity (> 0) are required' }, { status: 400 });
      }
      const mode: 'IN_HOUSE' | 'VENDOR' = stockInMode === 'VENDOR' ? 'VENDOR' : 'IN_HOUSE';
      let vendorName = '';
      if (mode === 'VENDOR') {
        if (!vendorId) {
          return NextResponse.json({ success: false, error: 'Please select a vendor for Vendor Stock-In' }, { status: 400 });
        }
        if (!invoiceNumber?.trim()) {
          return NextResponse.json({ success: false, error: 'Invoice number is required for Vendor Stock-In' }, { status: 400 });
        }
        const vendor = (db.vendors || []).find((v) => v.id === vendorId);
        vendorName = vendor?.name || vendorId;
      }

      const kind: LocationKind = locationKind || (db.franchisees.some((f) => f.id === locationId) ? 'FRANCHISEE' : 'WAREHOUSE');
      const row = getOrCreateStockRow(db, locationId, kind, productId, variantId);
      row.onHand += qty;
      row.updatedAt = now;

      db.adjustmentLogs.unshift({
        id: `sin-${Date.now()}`,
        locationId,
        locationName: getLocationName(db, locationId),
        productId,
        variantId,
        productName: productName || productId,
        variantName: variantName || 'Standard',
        delta: qty,
        balanceAfter: row.onHand,
        type: 'STOCK_IN',
        stockInMode: mode,
        vendorId: mode === 'VENDOR' ? vendorId : undefined,
        vendorName: mode === 'VENDOR' ? vendorName : undefined,
        counterpartyName: mode === 'VENDOR' ? vendorName : 'In-House Production',
        invoiceNumber: mode === 'VENDOR' ? invoiceNumber.trim() : undefined,
        invoiceDate: mode === 'VENDOR' ? (invoiceDate || '') : undefined,
        invoiceAmount: mode === 'VENDOR' && invoiceAmount ? Number(invoiceAmount) : undefined,
        manufacturingDate: mode === 'IN_HOUSE' ? (manufacturingDate || '') : undefined,
        expiryDate: mode === 'IN_HOUSE' ? (expiryDate || '') : undefined,
        batchNumber: mode === 'IN_HOUSE' ? (batchNumber || '') : undefined,
        reason: reason?.trim() || (mode === 'VENDOR' ? `Vendor Stock-In (${vendorName} • Inv #${invoiceNumber.trim()})` : 'In-House Stock-In'),
        referenceId: mode === 'VENDOR' ? invoiceNumber.trim() : (batchNumber || undefined),
        performedBy: performedBy || 'Inventory Operator',
        createdAt: now,
      });

      reconcileWaitingOrdersForLocation(db, locationId, now);
      writePortalDb(db);
      if (kind === 'WAREHOUSE') {
        syncCoreWarehouseStock(locationId, productId, variantId, row.onHand, row.reserved);
      }
      try { await revalidateFrontendPath('/shop'); } catch {}
      return NextResponse.json({ success: true, message: `Added ${qty} units via ${mode === 'VENDOR' ? 'Vendor Invoice' : 'In-House'} Stock-In.`, stock: row });
    }

    if (action === 'SET_OPENING_STOCK' || action === 'ADJUST_STOCK') {
      const { locationId, locationKind, productId, variantId, productName, variantName, quantity, delta, reason, reorderThreshold, performedBy } = body;
      if (!locationId || !productId || !variantId) {
        return NextResponse.json({ success: false, error: 'locationId, productId, and variantId are required' }, { status: 400 });
      }
      const kind: LocationKind = locationKind || (db.franchisees.some((f) => f.id === locationId) ? 'FRANCHISEE' : 'WAREHOUSE');
      const row = getOrCreateStockRow(db, locationId, kind, productId, variantId);

      let change = 0;
      if (action === 'SET_OPENING_STOCK') {
        if (row.openingStockSet) {
          return NextResponse.json(
            {
              success: false,
              error:
                'Opening stock has already been set once for this product at this location. From now on, use Stock In (STR / Inward Invoice) or Adjust.',
            },
            { status: 400 }
          );
        }
        const newOnHand = Math.max(0, Number(quantity) || 0);
        if (newOnHand < row.reserved) {
          return NextResponse.json(
            { success: false, error: `Cannot set On Hand (${newOnHand}) below Reserved stock (${row.reserved}).` },
            { status: 400 }
          );
        }
        change = newOnHand - row.onHand;
        row.onHand = newOnHand;
        row.openingStockSet = true;
      } else {
        if (!reason?.trim()) {
          return NextResponse.json({ success: false, error: 'Reason is required for stock adjustment' }, { status: 400 });
        }
        change = Number(delta) || 0;
        if (change === 0) {
          return NextResponse.json({ success: false, error: 'Adjustment delta must be non-zero' }, { status: 400 });
        }
        if (row.onHand + change < row.reserved) {
          return NextResponse.json(
            { success: false, error: `Cannot reduce stock by ${Math.abs(change)}: only ${Math.max(0, row.onHand - row.reserved)} available (${row.reserved} reserved).` },
            { status: 400 }
          );
        }
        row.onHand = row.onHand + change;
      }
      if (reorderThreshold !== undefined) row.reorderThreshold = Math.max(0, Number(reorderThreshold) || 0);
      row.updatedAt = now;

      db.adjustmentLogs.unshift({
        id: `adj-${Date.now()}`,
        locationId,
        locationName: getLocationName(db, locationId),
        productId,
        variantId,
        productName: productName || productId,
        variantName: variantName || 'Standard',
        delta: change,
        balanceAfter: row.onHand,
        type: action === 'SET_OPENING_STOCK' ? 'OPENING' : 'ADJUST',
        reason: reason || 'Opening balance recorded',
        performedBy: performedBy || 'Inventory Operator',
        createdAt: now,
      });

      reconcileWaitingOrdersForLocation(db, locationId, now);
      writePortalDb(db);
      if (kind === 'WAREHOUSE') {
        syncCoreWarehouseStock(locationId, productId, variantId, row.onHand, row.reserved);
      }
      try { await revalidateFrontendPath('/shop'); } catch {}
      return NextResponse.json({ success: true, message: 'Stock balance updated.', stock: row });
    }

    if (action === 'RELEASE_HELD_STOCK') {
      const { locationId, productId, variantId, productName, variantName, qty, toAvailable, reason, performedBy } = body;
      const row = db.stocks.find(
        (s) => s.locationId === locationId && s.productId === productId && s.variantId === variantId
      );
      if (!row || row.held <= 0) {
        return NextResponse.json({ success: false, error: 'No held stock found' }, { status: 400 });
      }
      const releaseQty = Math.min(row.held, Math.max(1, Number(qty) || row.held));
      row.held -= releaseQty;
      if (toAvailable) row.onHand += releaseQty;
      row.updatedAt = now;

      db.adjustmentLogs.unshift({
        id: `adj-${Date.now()}`,
        locationId,
        locationName: getLocationName(db, locationId),
        productId,
        variantId,
        productName: productName || productId,
        variantName: variantName || 'Standard',
        delta: toAvailable ? releaseQty : -releaseQty,
        balanceAfter: row.onHand,
        type: 'RELEASE',
        reason: reason || (toAvailable ? 'Inspected held units released to available stock' : 'Damaged held units written off'),
        performedBy: performedBy || 'Warehouse Manager',
        createdAt: now,
      });
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Held stock updated.' });
    }

    // -------------------------------------------------------------------------
    // 6. STOCK TRANSFERS & BULK TRIPS
    // -------------------------------------------------------------------------
    if (action === 'CREATE_TRANSFER') {
      const { sourceWarehouseId, notes, groups, createdBy, prepareNow } = body;
      if (!sourceWarehouseId || !Array.isArray(groups) || groups.length === 0) {
        return NextResponse.json({ success: false, error: 'Source warehouse and at least one dispatch group are required' }, { status: 400 });
      }
      if (groups.some((g: any) => g.destinationId === sourceWarehouseId)) {
        return NextResponse.json({ success: false, error: 'Source and destination warehouse cannot be the same.' }, { status: 400 });
      }
      const sourceName = getLocationName(db, sourceWarehouseId);
      const transferNumber = `TRF-${new Date().getFullYear()}-${String(db.transfers.length + 1).padStart(4, '0')}`;

      const builtGroups: DispatchGroup[] = groups.map((g: any, gIdx: number) => {
        const destKind: LocationKind = db.franchisees.some((f) => f.id === g.destinationId) ? 'FRANCHISEE' : 'WAREHOUSE';
        const items = (g.items || []).map((it: any, iIdx: number) => ({
          id: `tli-${Date.now()}-${gIdx}-${iIdx}`,
          productId: it.productId,
          variantId: it.variantId,
          productName: it.productName,
          variantName: it.variantName,
          sku: it.sku || '',
          requestedQty: Math.max(1, Number(it.requestedQty) || 1),
          packedQty: Math.max(1, Number(it.packedQty || it.requestedQty) || 1),
          receivedGoodQty: 0,
          receivedDamagedQty: 0,
          orderId: it.orderId || undefined,
          orderNumber: it.orderNumber || undefined,
          packageId: it.packageId || `PKG-${transferNumber.slice(-4)}-${gIdx + 1}-${iIdx + 1}`,
        }));

        const hasReplenishment = items.some((i: any) => !i.orderId);
        const hasOrders = items.some((i: any) => Boolean(i.orderId));
        const purpose = hasReplenishment && hasOrders ? 'MIXED' : hasOrders ? 'ORDER_PACKAGES' : 'REPLENISHMENT';

        return {
          id: `grp-${Date.now()}-${gIdx}`,
          destinationId: g.destinationId,
          destinationKind: destKind,
          destinationName: getLocationName(db, g.destinationId),
          transportMethod: g.transportMethod === 'DELIVERY_PARTNER' ? 'DELIVERY_PARTNER' : 'OWN_VEHICLE',
          purpose,
          status: 'DRAFT',
          items,
          vehicleRegistration: g.vehicleRegistration || '',
          vehicleType: g.vehicleType || '',
          driverName: g.driverName || '',
          driverReference: g.driverReference || '',
          driverMobile: g.driverMobile || '',
          carrierId: g.carrierId || '',
          carrierName: g.carrierName || '',
          receipts: [],
        };
      });

      const transfer: StockTransfer = {
        id: `trf-${Date.now()}`,
        transferNumber,
        sourceWarehouseId,
        sourceWarehouseName: sourceName,
        isBulkTrip: builtGroups.length > 1,
        notes: notes || '',
        groups: builtGroups,
        createdBy: createdBy || 'Warehouse Dispatcher',
        createdAt: now,
        updatedAt: now,
      };

      if (prepareNow) {
        for (const grp of transfer.groups) {
          for (const item of grp.items) {
            const row = getOrCreateStockRow(db, sourceWarehouseId, 'WAREHOUSE', item.productId, item.variantId);
            const available = Math.max(0, row.onHand - row.reserved);
            if (available < item.packedQty) {
              return NextResponse.json(
                {
                  success: false,
                  error: `Shortage at ${sourceName} for ${item.productName} (${item.variantName}): available ${available}, requested ${item.packedQty}`,
                },
                { status: 400 }
              );
            }
          }
          for (const item of grp.items) {
            const row = getOrCreateStockRow(db, sourceWarehouseId, 'WAREHOUSE', item.productId, item.variantId);
            row.reserved += item.packedQty;
            row.updatedAt = now;
            syncCoreWarehouseStock(sourceWarehouseId, item.productId, item.variantId, row.onHand, row.reserved);
          }
          grp.status = 'PREPARED';
        }
      }

      db.transfers.unshift(transfer);
      writePortalDb(db);
      return NextResponse.json({ success: true, message: `Transfer ${transferNumber} created.`, transfer });
    }

    if (action === 'PREPARE_TRANSFER_GROUP') {
      const { transferId, groupId } = body;
      const transfer = db.transfers.find((t) => t.id === transferId);
      const grp = transfer?.groups.find((g) => g.id === groupId);
      if (!transfer || !grp) return NextResponse.json({ success: false, error: 'Transfer group not found' }, { status: 404 });
      if (grp.status !== 'DRAFT') return NextResponse.json({ success: false, error: 'Only draft groups can be prepared' }, { status: 400 });

      for (const item of grp.items) {
        const row = getOrCreateStockRow(db, transfer.sourceWarehouseId, 'WAREHOUSE', item.productId, item.variantId);
        const available = Math.max(0, row.onHand - row.reserved);
        if (available < item.packedQty) {
          return NextResponse.json(
            { success: false, error: `Insufficient available stock for ${item.productName} (${item.variantName}): ${available} < ${item.packedQty}` },
            { status: 400 }
          );
        }
      }
      for (const item of grp.items) {
        const row = getOrCreateStockRow(db, transfer.sourceWarehouseId, 'WAREHOUSE', item.productId, item.variantId);
        row.reserved += item.packedQty;
        row.updatedAt = now;
        syncCoreWarehouseStock(transfer.sourceWarehouseId, item.productId, item.variantId, row.onHand, row.reserved);
      }
      grp.status = 'PREPARED';
      transfer.updatedAt = now;
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Dispatch group prepared and stock reserved.' });
    }

    if (action === 'UPDATE_GROUP_PACKING') {
      const { transferId, groupId, items, transportMethod } = body;
      const transfer = db.transfers.find((t) => t.id === transferId);
      const grp = transfer?.groups.find((g) => g.id === groupId);
      if (!transfer || !grp) return NextResponse.json({ success: false, error: 'Transfer group not found' }, { status: 404 });

      if (transportMethod) grp.transportMethod = transportMethod;
      if (Array.isArray(items)) {
        for (const upd of items) {
          const item = grp.items.find((i) => i.id === upd.id);
          if (!item) continue;
          const newPacked = Math.max(0, Number(upd.packedQty) || 0);
          if (grp.status === 'PREPARED' && newPacked !== item.packedQty) {
            const row = getOrCreateStockRow(db, transfer.sourceWarehouseId, 'WAREHOUSE', item.productId, item.variantId);
            const delta = newPacked - item.packedQty;
            if (delta > Math.max(0, row.onHand - row.reserved)) {
              return NextResponse.json({ success: false, error: `Not enough available stock to increase ${item.productName}` }, { status: 400 });
            }
            row.reserved = Math.max(0, row.reserved + delta);
            syncCoreWarehouseStock(transfer.sourceWarehouseId, item.productId, item.variantId, row.onHand, row.reserved);
          }
          item.packedQty = newPacked;
        }
      }
      transfer.updatedAt = now;
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Pick & pack quantities updated.' });
    }

    if (action === 'ISSUE_CHALLAN') {
      const { transferId, groupId, assignedDriverId, vehicleRegistration, vehicleType, driverName, driverReference, driverMobile } = body;
      if (driverMobile) {
        const phoneCheck = validatePhoneNumber(driverMobile);
        if (!phoneCheck.valid) return NextResponse.json({ success: false, error: phoneCheck.error }, { status: 400 });
      }
      const transfer = db.transfers.find((t) => t.id === transferId);
      const grp = transfer?.groups.find((g) => g.id === groupId);
      if (!transfer || !grp) return NextResponse.json({ success: false, error: 'Transfer group not found' }, { status: 404 });

      // Resolve registered driver from warehouse driver master if selected or phone-matched
      const srcMeta = db.warehouseMeta.find((m) => m.warehouseId === transfer.sourceWarehouseId);
      const matchedDrv =
        (srcMeta?.drivers || []).find((d) => assignedDriverId && d.id === assignedDriverId) ||
        (srcMeta?.drivers || []).find(
          (d) =>
            driverMobile &&
            String(d.phone || '').replace(/\D/g, '').slice(-10) === String(driverMobile).replace(/\D/g, '').slice(-10)
        );

      grp.assignedDriverId = assignedDriverId || matchedDrv?.id || grp.assignedDriverId;
      grp.vehicleRegistration = vehicleRegistration || matchedDrv?.vehicleNo || '';
      grp.vehicleType = vehicleType;
      grp.driverName = driverName || matchedDrv?.name || '';
      grp.driverReference = driverReference || matchedDrv?.licenseNo || '';
      grp.driverMobile = driverMobile || matchedDrv?.phone || '';
      grp.driverAcknowledged = true;

      const challanNumber = grp.challan?.challanNumber || `CH-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
      grp.challan = {
        challanNumber,
        groupId: grp.id,
        transferNumber: transfer.transferNumber,
        sourceLocationId: transfer.sourceWarehouseId,
        sourceName: transfer.sourceWarehouseName,
        destinationLocationId: grp.destinationId,
        destinationName: grp.destinationName,
        vehicleRegistration,
        vehicleType,
        driverName,
        driverReference: driverReference || '',
        driverMobile,
        deliveryCopyIssued: true,
        acknowledgmentCopyIssued: true,
        issuedAt: now,
      };
      grp.pickupOtpCode = generateOtp();
      grp.pickupOtpVerified = false;
      transfer.updatedAt = now;
      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: `Two copies of challan ${challanNumber} issued & Pickup OTP generated.`,
        challan: grp.challan,
        pickupOtpCode: grp.pickupOtpCode,
      });
    }

    if (action === 'CONFIRM_OWN_VEHICLE_DISPATCH') {
      const { transferId, groupId, otpCode } = body;
      const transfer = db.transfers.find((t) => t.id === transferId);
      const grp = transfer?.groups.find((g) => g.id === groupId);
      if (!transfer || !grp) return NextResponse.json({ success: false, error: 'Transfer group not found' }, { status: 404 });
      if (grp.status !== 'PREPARED') {
        return NextResponse.json({ success: false, error: `Cannot dispatch: group is already '${grp.status}'.` }, { status: 400 });
      }
      if (!grp.challan) return NextResponse.json({ success: false, error: 'Issue both challan copies before dispatch' }, { status: 400 });
      if (String(otpCode).trim() !== String(grp.pickupOtpCode)) {
        return NextResponse.json({ success: false, error: 'Invalid driver Pickup OTP' }, { status: 400 });
      }

      grp.pickupOtpVerified = true;
      grp.status = 'IN_TRANSIT';
      grp.dispatchedAt = now;

      for (const item of grp.items) {
        const row = getOrCreateStockRow(db, transfer.sourceWarehouseId, 'WAREHOUSE', item.productId, item.variantId);
        row.onHand = Math.max(0, row.onHand - item.packedQty);
        row.reserved = Math.max(0, row.reserved - item.packedQty);
        row.updatedAt = now;
        syncCoreWarehouseStock(transfer.sourceWarehouseId, item.productId, item.variantId, row.onHand, row.reserved);

        db.adjustmentLogs.unshift({
          id: `adj-${Date.now()}-${item.id}`,
          locationId: transfer.sourceWarehouseId,
          locationName: transfer.sourceWarehouseName,
          productId: item.productId,
          variantId: item.variantId,
          productName: item.productName,
          variantName: item.variantName,
          sku: item.sku,
          delta: -item.packedQty,
          balanceAfter: row.onHand,
          type: 'TRANSFER_OUT',
          counterpartyName: grp.destinationName,
          challanNumber: grp.challan.challanNumber,
          reason: `Dispatched on ${grp.challan.challanNumber} to ${grp.destinationName}`,
          referenceId: transfer.transferNumber,
          performedBy: grp.driverName || 'Driver',
          createdAt: now,
        });

        if (item.orderId) {
          const ful = db.orderFulfillments.find((f) => f.orderId === item.orderId);
          if (ful) {
            ful.status = 'IN_TRANSIT';
            ful.updatedAt = now;
            const leg = ful.legs.find((l) => l.groupId === grp.id);
            if (leg) {
              leg.status = 'IN_TRANSIT';
              leg.challanNumber = grp.challan.challanNumber;
            }
          }
        }
      }

      for (const reqItem of db.stockRequests || []) {
        if (reqItem.linkedTransferId === transfer.id) {
          reqItem.status = 'DISPATCHED';
          reqItem.warehouseNote = `Dispatched on Challan ${grp.challan.challanNumber} (In Transit)`;
          reqItem.updatedAt = now;
        }
      }

      transfer.updatedAt = now;
      writePortalDb(db);
      return NextResponse.json({ success: true, message: `Dispatch confirmed. Load is now In Transit.` });
    }

    if (action === 'DISPATCH_PARTNER_GROUP') {
      const { transferId, groupId, carrierId, awbNumber, courierRepName, otpCode, generateCourierOtp } = body;
      const transfer = db.transfers.find((t) => t.id === transferId);
      const grp = transfer?.groups.find((g) => g.id === groupId);
      if (!transfer || !grp) return NextResponse.json({ success: false, error: 'Transfer group not found' }, { status: 404 });
      if (grp.status !== 'PREPARED') {
        return NextResponse.json({ success: false, error: `Cannot dispatch: group is already '${grp.status}'.` }, { status: 400 });
      }

      const carrier = db.carriers.find((c) => c.id === carrierId);
      if (generateCourierOtp) {
        grp.carrierId = carrierId;
        grp.carrierName = carrier?.name || body.carrierName || 'Delivery Partner';
        grp.awbNumber = awbNumber || `AWB-${Date.now().toString().slice(-8)}`;
        grp.trackingUrl = carrier?.trackingUrlTemplate
          ? carrier.trackingUrlTemplate.replace('{AWB}', grp.awbNumber || '')
          : '';
        grp.courierRepName = courierRepName || 'Courier Representative';
        grp.courierOtpCode = generateOtp();
        writePortalDb(db);
        return NextResponse.json({
          success: true,
          message: 'AWB assigned & Courier Pickup OTP generated.',
          courierOtpCode: grp.courierOtpCode,
          awbNumber: grp.awbNumber,
        });
      }

      if (String(otpCode).trim() !== String(grp.courierOtpCode)) {
        return NextResponse.json({ success: false, error: 'Invalid courier representative OTP' }, { status: 400 });
      }
      grp.courierOtpVerified = true;
      grp.status = 'IN_TRANSIT';
      grp.dispatchedAt = now;

      for (const item of grp.items) {
        const row = getOrCreateStockRow(db, transfer.sourceWarehouseId, 'WAREHOUSE', item.productId, item.variantId);
        row.onHand = Math.max(0, row.onHand - item.packedQty);
        row.reserved = Math.max(0, row.reserved - item.packedQty);
        row.updatedAt = now;
        syncCoreWarehouseStock(transfer.sourceWarehouseId, item.productId, item.variantId, row.onHand, row.reserved);

        db.adjustmentLogs.unshift({
          id: `adj-cp-${Date.now()}-${item.id}`,
          locationId: transfer.sourceWarehouseId,
          locationName: transfer.sourceWarehouseName,
          productId: item.productId,
          variantId: item.variantId,
          productName: item.productName,
          variantName: item.variantName,
          sku: item.sku,
          delta: -item.packedQty,
          balanceAfter: row.onHand,
          type: 'TRANSFER_OUT',
          counterpartyName: grp.destinationName,
          challanNumber: grp.awbNumber,
          reason: `Channel Partner dispatch (${grp.carrierName || 'Carrier'} • ${grp.awbNumber}) to ${grp.destinationName}`,
          referenceId: transfer.transferNumber,
          performedBy: grp.courierRepName || 'Channel Partner',
          createdAt: now,
        });

        if (item.orderId) {
          const ful = db.orderFulfillments.find((f) => f.orderId === item.orderId);
          if (ful) {
            ful.status = 'IN_TRANSIT';
            ful.updatedAt = now;
            const leg = ful.legs.find((l) => l.groupId === grp.id);
            if (leg) {
              leg.status = 'IN_TRANSIT';
              leg.awbNumber = grp.awbNumber;
              leg.carrierName = grp.carrierName;
            }
          }
        }
      }
      for (const reqItem of db.stockRequests || []) {
        if (reqItem.linkedTransferId === transfer.id) {
          reqItem.status = 'DISPATCHED';
          reqItem.warehouseNote = `Dispatched via ${grp.carrierName || 'Channel Partner'} (${grp.awbNumber})`;
          reqItem.updatedAt = now;
        }
      }

      transfer.updatedAt = now;
      writePortalDb(db);
      return NextResponse.json({ success: true, message: `Carrier handover confirmed (${grp.awbNumber}).` });
    }

    if (action === 'CANCEL_TRANSFER_GROUP') {
      const { transferId, groupId } = body;
      const transfer = db.transfers.find((t) => t.id === transferId);
      const grp = transfer?.groups.find((g) => g.id === groupId);
      if (!transfer || !grp) return NextResponse.json({ success: false, error: 'Transfer group not found' }, { status: 404 });
      if (grp.status !== 'DRAFT' && grp.status !== 'PREPARED') {
        return NextResponse.json({ success: false, error: `Cannot cancel transfer group in status '${grp.status}'.` }, { status: 400 });
      }

      if (grp.status === 'PREPARED') {
        for (const item of grp.items) {
          const row = getOrCreateStockRow(db, transfer.sourceWarehouseId, 'WAREHOUSE', item.productId, item.variantId);
          row.reserved = Math.max(0, row.reserved - item.packedQty);
          syncCoreWarehouseStock(transfer.sourceWarehouseId, item.productId, item.variantId, row.onHand, row.reserved);
        }
      }
      grp.status = 'CANCELLED';
      for (const reqItem of db.stockRequests || []) {
        if (reqItem.linkedTransferId === transfer.id && reqItem.status === 'APPROVED') {
          reqItem.status = 'REJECTED';
          reqItem.warehouseNote = `Linked transfer ${transfer.transferNumber} cancelled`;
          reqItem.updatedAt = now;
        }
      }

      transfer.updatedAt = now;
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Transfer group cancelled and reserved stock released.' });
    }

    // -------------------------------------------------------------------------
    // 7. INCOMING & RECEIVING
    // -------------------------------------------------------------------------
    if (action === 'REQUEST_RECEIPT_OTP') {
      const { transferId, groupId, receiverUserId } = body;
      const transfer = db.transfers.find((t) => t.id === transferId);
      const grp = transfer?.groups.find((g) => g.id === groupId);
      if (!transfer || !grp) return NextResponse.json({ success: false, error: 'Incoming load not found' }, { status: 404 });

      grp.assignedReceiverId = receiverUserId || grp.assignedReceiverId;
      grp.receiptOtpCode = generateOtp();
      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: 'Destination Receipt OTP generated for receiver.',
        receiptOtpCode: grp.receiptOtpCode,
      });
    }

    if (action === 'REASSIGN_RECEIVER') {
      const { transferId, groupId, receiverUserId } = body;
      const transfer = db.transfers.find((t) => t.id === transferId);
      const grp = transfer?.groups.find((g) => g.id === groupId);
      if (!transfer || !grp) return NextResponse.json({ success: false, error: 'Incoming load not found' }, { status: 404 });
      grp.assignedReceiverId = receiverUserId;
      grp.receiptOtpCode = generateOtp();
      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: 'Receiver reassigned with fresh Receipt OTP.',
        receiptOtpCode: grp.receiptOtpCode,
      });
    }

    if (action === 'UPLOAD_SIGNED_COPY') {
      const { transferId, groupId, signedCopyAttachment, signedByName, signedByRole } = body;
      const transfer = db.transfers.find((t) => t.id === transferId);
      const grp = transfer?.groups.find((g) => g.id === groupId);
      if (!transfer || !grp) return NextResponse.json({ success: false, error: 'Transfer group not found' }, { status: 404 });
      if (!grp.challan) return NextResponse.json({ success: false, error: 'No challan found for this group' }, { status: 400 });

      grp.challan.signedCopyAttachment = signedCopyAttachment || 'signed-ack-copy.png';
      grp.challan.signedByName = signedByName || 'Receiver';
      grp.challan.signedByRole = signedByRole || 'RECEIVING_STAFF';
      grp.challan.signedAt = now;

      // If there was a receipt pending signed copy, release those units now
      for (const r of grp.receipts) {
        if (r.status === 'PENDING_SIGNED_COPY') {
          r.signedCopyAttached = true;
          r.signedCopyAttachment = grp.challan.signedCopyAttachment;
          r.status = 'CONFIRMED';
          for (const line of r.lines) {
            if (line.goodQty > 0) {
              const matchedItem = grp.items.find((i) => i.id === line.lineId);
              const prodId = matchedItem?.productId || '';
              const varId = matchedItem?.variantId || '';
              if (!prodId) continue;
              const row = getOrCreateStockRow(db, grp.destinationId, grp.destinationKind, prodId, varId);
              row.onHand += line.goodQty;
              if (line.orderId) row.reserved += line.goodQty;
              row.updatedAt = now;
              if (grp.destinationKind === 'WAREHOUSE') {
                syncCoreWarehouseStock(grp.destinationId, row.productId, row.variantId, row.onHand, row.reserved);
              }
              db.adjustmentLogs.unshift({
                id: `adj-sc-${Date.now()}-${line.lineId}`,
                locationId: grp.destinationId,
                locationName: grp.destinationName,
                productId: prodId,
                variantId: varId,
                productName: matchedItem?.productName || line.productName,
                variantName: matchedItem?.variantName || line.variantName,
                sku: matchedItem?.sku || '',
                delta: line.goodQty,
                balanceAfter: row.onHand,
                type: 'TRANSFER_IN',
                counterpartyName: transfer.sourceWarehouseName,
                challanNumber: grp.challan.challanNumber,
                reason: `Signed copy uploaded — released transfer receipt from ${transfer.sourceWarehouseName}`,
                referenceId: transfer.transferNumber,
                performedBy: signedByName || 'Operator',
                createdAt: now,
              });
            }
          }
        }
      }

      if (grp.status === 'PENDING_SIGNED_COPY') {
        const allReceived = grp.items.every((i) => i.receivedGoodQty + i.receivedDamagedQty >= i.packedQty);
        grp.status = allReceived ? 'RECEIVED' : 'PARTIAL_RECEIPT';
        if (allReceived) {
          for (const reqItem of db.stockRequests || []) {
            if (reqItem.linkedTransferId === transfer.id) {
              reqItem.status = 'RECEIVED';
              reqItem.warehouseNote = `Signed copy verified & received at ${grp.destinationName}`;
              reqItem.updatedAt = now;
            }
          }
        }
      }

      // Resolve any PENDING_SIGNED_COPY exception
      for (const ex of db.exceptions) {
        if (ex.groupId === grp.id && ex.type === 'PENDING_SIGNED_COPY' && ex.status !== 'RESOLVED') {
          ex.status = 'RESOLVED';
          ex.resolutionNote = `Signed acknowledgment copy uploaded by ${signedByName || 'operator'}.`;
          ex.updatedAt = now;
        }
      }

      reconcileWaitingOrdersForLocation(db, grp.destinationId, now);
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Signed acknowledgment copy uploaded and linked.' });
    }

    if (action === 'ACCEPT_RECEIPT') {
      const { transferId, groupId, receiverUserId, receiverName, receiverRole, otpCode, signedCopyAttachment, notes, counts } = body;
      const transfer = db.transfers.find((t) => t.id === transferId);
      const grp = transfer?.groups.find((g) => g.id === groupId);
      if (!transfer || !grp) return NextResponse.json({ success: false, error: 'Incoming load not found' }, { status: 404 });
      if (grp.status === 'RECEIVED') {
        return NextResponse.json({ success: false, error: 'This load is already fully received.' }, { status: 400 });
      }
      if (String(otpCode).trim() !== String(grp.receiptOtpCode)) {
        return NextResponse.json({ success: false, error: 'Invalid destination Receipt OTP' }, { status: 400 });
      }

      const hasSignedCopy =
        grp.transportMethod !== 'OWN_VEHICLE' ||
        Boolean(signedCopyAttachment) ||
        Boolean(grp.challan?.signedCopyAttachment);

      if (signedCopyAttachment && grp.challan) {
        grp.challan.signedCopyAttachment = signedCopyAttachment;
        grp.challan.signedByName = receiverName;
        grp.challan.signedByRole = receiverRole;
        grp.challan.signedAt = now;
      }

      const receiptLines: ReceiptRecord['lines'] = [];
      let anyDamaged = false;

      for (const item of grp.items) {
        const entry = Array.isArray(counts) ? counts.find((c: any) => c.lineId === item.id) : null;
        const remaining = Math.max(0, item.packedQty - (item.receivedGoodQty + item.receivedDamagedQty));
        const goodQty = Math.min(remaining, Math.max(0, Number(entry?.goodQty) || 0));
        const damagedQty = Math.min(remaining - goodQty, Math.max(0, Number(entry?.damagedQty) || 0));

        if (goodQty === 0 && damagedQty === 0) continue;

        item.receivedGoodQty += goodQty;
        item.receivedDamagedQty += damagedQty;

        receiptLines.push({
          lineId: item.id,
          productName: item.productName,
          variantName: item.variantName,
          goodQty,
          damagedQty,
          orderId: item.orderId,
        });

        const row = getOrCreateStockRow(db, grp.destinationId, grp.destinationKind, item.productId, item.variantId);
        if (hasSignedCopy && goodQty > 0) {
          row.onHand += goodQty;
          if (item.orderId) row.reserved += goodQty;
          row.updatedAt = now;
          if (grp.destinationKind === 'WAREHOUSE') {
            syncCoreWarehouseStock(grp.destinationId, item.productId, item.variantId, row.onHand, row.reserved);
          }
          db.adjustmentLogs.unshift({
            id: `adj-${Date.now()}-${item.id}`,
            locationId: grp.destinationId,
            locationName: grp.destinationName,
            productId: item.productId,
            variantId: item.variantId,
            productName: item.productName,
            variantName: item.variantName,
            sku: item.sku,
            delta: goodQty,
            balanceAfter: row.onHand,
            type: 'TRANSFER_IN',
            counterpartyName: transfer.sourceWarehouseName,
            challanNumber: grp.challan?.challanNumber || grp.awbNumber,
            reason: item.orderId
              ? `Received reserved stock for Order #${item.orderNumber || item.orderId}`
              : `Received replenishment from ${transfer.sourceWarehouseName}`,
            referenceId: transfer.transferNumber,
            performedBy: receiverName || 'Receiver',
            createdAt: now,
          });
        }

        if (damagedQty > 0) {
          anyDamaged = true;
          row.held += damagedQty;
          row.updatedAt = now;
          db.adjustmentLogs.unshift({
            id: `adj-dmg-${Date.now()}-${item.id}`,
            locationId: grp.destinationId,
            locationName: grp.destinationName,
            productId: item.productId,
            variantId: item.variantId,
            productName: item.productName,
            variantName: item.variantName,
            sku: item.sku,
            delta: damagedQty,
            balanceAfter: row.onHand,
            type: 'HELD',
            counterpartyName: transfer.sourceWarehouseName,
            reason: `Damaged / refused on receipt (${notes || 'No notes'})`,
            referenceId: transfer.transferNumber,
            performedBy: receiverName || 'Receiver',
            createdAt: now,
          });
        }

        if (item.orderId && hasSignedCopy && goodQty > 0) {
          const ful = db.orderFulfillments.find((f) => f.orderId === item.orderId);
          if (ful) {
            const leg = ful.legs.find((l) => l.groupId === grp.id);
            if (leg) {
              leg.status = 'RECEIVED';
              leg.signedCopyAttached = hasSignedCopy;
              leg.receiverName = receiverName;
            }
            if (grp.destinationKind === 'FRANCHISEE') {
              ful.status = 'READY_FOR_DELIVERY';
              ful.customerOtpCode = ful.customerOtpCode || generateOtp();
            } else {
              ful.status = 'READY_FOR_DISPATCH';
            }
            ful.updatedAt = now;
          }
        }
      }

      const allAccounted = grp.items.every((i) => i.receivedGoodQty + i.receivedDamagedQty >= i.packedQty);
      const receiptNumber = `RCP-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
      const receiptStatus = !hasSignedCopy
        ? 'PENDING_SIGNED_COPY'
        : allAccounted
        ? 'CONFIRMED'
        : 'PARTIAL';

      grp.receipts.push({
        id: `rcp-${Date.now()}`,
        receiptNumber,
        transferId: transfer.id,
        groupId: grp.id,
        locationId: grp.destinationId,
        locationName: grp.destinationName,
        receiverUserId: receiverUserId || 'staff-receiver',
        receiverName: receiverName || 'Receiver',
        receiverRole: receiverRole || 'RECEIVING_STAFF',
        receiptOtpVerified: true,
        signedCopyAttached: hasSignedCopy,
        signedCopyAttachment: grp.challan?.signedCopyAttachment,
        notes: notes || '',
        lines: receiptLines,
        status: receiptStatus,
        createdAt: now,
      });

      if (!hasSignedCopy) {
        grp.status = 'PENDING_SIGNED_COPY';
        db.exceptions.unshift({
          id: `ex-${Date.now()}`,
          type: 'PENDING_SIGNED_COPY',
          title: `Signed Acknowledgment Pending (${grp.challan?.challanNumber || transfer.transferNumber})`,
          description: `Receipt ${receiptNumber} was verified by ${receiverName}, but own-vehicle signed copy is missing. Affected units remain unavailable.`,
          transferId: transfer.id,
          transferNumber: transfer.transferNumber,
          groupId: grp.id,
          locationId: grp.destinationId,
          currentHolder: grp.driverName || grp.destinationName,
          status: 'OPEN',
          createdAt: now,
          updatedAt: now,
        });
      } else if (!allAccounted) {
        grp.status = 'PARTIAL_RECEIPT';
        db.exceptions.unshift({
          id: `ex-part-${Date.now()}`,
          type: 'PARTIAL_RECEIPT',
          title: `Partial Receipt on ${transfer.transferNumber}`,
          description: `Accepted partial units on ${receiptNumber}. Remaining quantities stay open for next delivery or resolution.`,
          transferId: transfer.id,
          transferNumber: transfer.transferNumber,
          groupId: grp.id,
          locationId: grp.destinationId,
          currentHolder: grp.destinationName,
          status: 'OPEN',
          createdAt: now,
          updatedAt: now,
        });
      } else {
        grp.status = 'RECEIVED';
        for (const reqItem of db.stockRequests || []) {
          if (reqItem.linkedTransferId === transfer.id) {
            reqItem.status = 'RECEIVED';
            reqItem.warehouseNote = `Received (${receiptNumber}) at ${grp.destinationName}`;
            reqItem.updatedAt = now;
          }
        }
      }

      if (anyDamaged) {
        db.exceptions.unshift({
          id: `ex-dmg-${Date.now()}`,
          type: 'DAMAGED_HELD',
          title: `Damaged Goods Held on ${transfer.transferNumber}`,
          description: `Damaged/refused items recorded on ${receiptNumber}: ${notes || 'Inspect held stock.'}`,
          transferId: transfer.id,
          transferNumber: transfer.transferNumber,
          groupId: grp.id,
          locationId: grp.destinationId,
          currentHolder: grp.destinationName,
          status: 'OPEN',
          createdAt: now,
          updatedAt: now,
        });
      }

      if (hasSignedCopy) {
        reconcileWaitingOrdersForLocation(db, grp.destinationId, now);
      }
      transfer.updatedAt = now;
      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: hasSignedCopy
          ? `Receipt ${receiptNumber} posted.`
          : `Receipt ${receiptNumber} saved as Pending Signed Copy (upload signed challan to release stock).`,
      });
    }

    // -------------------------------------------------------------------------
    // 8. ORDERS -> DISPATCH, MULTI-LEG ROUTING & FRANCHISEE DELIVERY
    // -------------------------------------------------------------------------
    if (action === 'CREATE_DEMO_ORDER') {
      const { customerName, customerMobile, addressLine, district, pincode, latitude, longitude, productId, variantId, quantity } = body;
      if (customerMobile) {
        const phoneCheck = validatePhoneNumber(customerMobile);
        if (!phoneCheck.valid) return NextResponse.json({ success: false, error: phoneCheck.error }, { status: 400 });
      }
      const core = readDb();
      const prod = core.products.find((p) => p.id === productId) || core.products[0];
      if (!prod) return NextResponse.json({ success: false, error: 'No products in catalog' }, { status: 400 });
      const variant = core.variants.find((v) => v.id === variantId) || core.variants.find((v) => v.productId === prod.id);
      const qty = Math.max(1, Number(quantity) || 1);
      const unitPrice = variant?.price || prod.price;

      const ordId = `ord-${Date.now()}`;
      const orderNumber = `AG-${Math.floor(10000 + Math.random() * 90000)}`;
      const addrId = `addr-${Date.now()}`;
      const userId = `usr-${Date.now()}`;

      core.users.push({
        id: userId,
        name: customerName || 'Walk-in / Portal Customer',
        mobile: customerMobile || '9845000000',
        role: 'CUSTOMER',
        isVerified: true,
        createdAt: now,
        updatedAt: now,
      });
      core.addresses.push({
        id: addrId,
        userId,
        fullName: customerName || 'Portal Customer',
        mobile: customerMobile || '9845000000',
        addressLine: addressLine || 'Main Road, Sector 2',
        taluk: district || 'Hubballi',
        village: district || 'Hubballi',
        district: district || 'Dharwad',
        state: 'Karnataka',
        pincode: pincode || '580020',
        gpsLatitude: Number(latitude) || 15.38,
        gpsLongitude: Number(longitude) || 75.14,
        isDefaultShipping: true,
        isDefaultBilling: true,
        createdAt: now,
        updatedAt: now,
      });
      core.orders.unshift({
        id: ordId,
        orderNumber,
        userId,
        addressId: addrId,
        subtotalAmount: unitPrice * qty,
        deliveryFee: 0,
        discountAmount: 0,
        taxAmount: 0,
        totalAmount: unitPrice * qty,
        status: 'PLACED',
        paymentMethod: 'COD',
        paymentStatus: 'PENDING',
        assignmentMode: 'MANUAL',
        trackingMilestones: [],
        createdAt: now,
        updatedAt: now,
      });
      core.orderItems.push({
        id: `oi-${Date.now()}`,
        orderId: ordId,
        productId: prod.id,
        variantId: variant?.id || `default-${prod.id}`,
        productName: prod.name,
        variantName: variant?.variantName || variant?.title || 'Standard',
        sku: variant?.sku || prod.sku,
        quantity: qty,
        unitPrice,
        totalPrice: unitPrice * qty,
      });
      writeDb(core);
      return NextResponse.json({ success: true, message: `Order #${orderNumber} created.`, orderId: ordId });
    }

    if (action === 'ASSIGN_ORDER_TO_LOCATION') {
      const { orderId, targetLocationId, targetLocationKind, confirmOutOfStock } = body;
      if (!orderId || !targetLocationId) {
        return NextResponse.json({ success: false, error: 'orderId and targetLocationId are required.' }, { status: 400 });
      }
      const order = devDb.getOrderWithDetails(orderId);
      if (!order) return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
      if (['CANCELLED', 'DELIVERED', 'RETURNED'].includes(String(order.status || '').toUpperCase())) {
        return NextResponse.json({ success: false, error: `Cannot reassign order #${order.orderNumber}: status is '${order.status}'.` }, { status: 400 });
      }

      const coreForCheck = readDb();
      const actorHasMainWh = actorAuth.assignedIds.some((id) => {
        const meta = db.warehouseMeta.find((m) => m.warehouseId === id);
        const coreWh = (coreForCheck.warehouses || []).find((w) => w.id === id);
        return (meta?.tier || (coreWh as any)?.tier) === 'MAIN' || id === 'wh-hubballi';
      });
      const resolvedKind: LocationKind =
        targetLocationKind === 'FRANCHISEE' || db.franchisees.some((f) => f.id === targetLocationId)
          ? 'FRANCHISEE'
          : 'WAREHOUSE';

      // Hierarchical routing guard: Branch/Sub-Warehouses cannot reassign to other Warehouses;
      // they may assign ONLY to a Franchisee connected to their warehouse (or fulfill directly to Customer).
      if (body.actorStaffId && !actorAuth.isCentral && !actorHasMainWh) {
        if (resolvedKind === 'WAREHOUSE' && !actorAuth.assignedIds.includes(targetLocationId)) {
          return NextResponse.json(
            {
              success: false,
              error:
                'Branch / Sub-Warehouses cannot reassign orders to other warehouses. Assign to a connected Franchisee or dispatch directly to the customer.',
            },
            { status: 403 }
          );
        }
        if (resolvedKind === 'FRANCHISEE') {
          const fr = db.franchisees.find((f) => f.id === targetLocationId);
          const connected = fr && (fr.linkedWarehouseIds || []).some((whId) => actorAuth.assignedIds.includes(whId));
          if (!connected) {
            return NextResponse.json(
              {
                success: false,
                error: 'Branch / Sub-Warehouses can assign orders only to Franchisees connected to their warehouse.',
              },
              { status: 403 }
            );
          }
        }
      }

      const items = (order.items || []).map((it: any) => ({
        productId: it.productId,
        variantId: it.variantId || `default-${it.productId}`,
        productName: it.productName || 'Item',
        qty: Number(it.quantity) || 1,
      }));

      const shortages: any[] = [];
      for (const item of items) {
        const row = getOrCreateStockRow(db, targetLocationId, resolvedKind, item.productId, item.variantId);
        const available = Math.max(0, row.onHand - row.reserved);
        if (available < item.qty) {
          shortages.push({
            productName: item.productName,
            available,
            required: item.qty,
          });
        }
      }

      if (shortages.length > 0 && !confirmOutOfStock) {
        return NextResponse.json({
          success: false,
          requiresOutOfStockConfirm: true,
          shortages,
          error: `Insufficient stock at ${getLocationName(db, targetLocationId)}`,
        });
      }

      let ful = db.orderFulfillments.find((f) => f.orderId === orderId);
      const prevLocId = ful?.franchiseeId || ful?.sourceLocationId || order.assignedWarehouseId || '';
      if (ful && prevLocId && prevLocId !== targetLocationId) {
        // Release prior reservation if any
        for (const item of items) {
          const prevKind: LocationKind = db.franchisees.some((f) => f.id === prevLocId) ? 'FRANCHISEE' : 'WAREHOUSE';
          const prevRow = getOrCreateStockRow(db, prevLocId, prevKind, item.productId, item.variantId);
          prevRow.reserved = Math.max(0, prevRow.reserved - item.qty);
          if (prevKind === 'WAREHOUSE') {
            syncCoreWarehouseStock(prevLocId, prevRow.productId, prevRow.variantId, prevRow.onHand, prevRow.reserved);
          }
        }
      }

      if (shortages.length === 0) {
        for (const item of items) {
          const row = getOrCreateStockRow(db, targetLocationId, resolvedKind, item.productId, item.variantId);
          row.reserved += item.qty;
          row.updatedAt = now;
          if (resolvedKind === 'WAREHOUSE') {
            syncCoreWarehouseStock(targetLocationId, item.productId, item.variantId, row.onHand, row.reserved);
          }
        }
      }

      const targetName = getLocationName(db, targetLocationId);
      const nextStatus: OrderFulfillmentRecord['status'] =
        shortages.length > 0
          ? 'WAITING_FOR_STOCK'
          : resolvedKind === 'FRANCHISEE'
          ? 'READY_FOR_DELIVERY'
          : 'READY_FOR_DISPATCH';

      if (!ful) {
        ful = {
          id: `ful-${Date.now()}`,
          orderId: order.id,
          orderNumber: order.orderNumber,
          routePattern: resolvedKind === 'FRANCHISEE' ? 'FRANCHISEE_DIRECT' : 'WAREHOUSE_DIRECT',
          sourceLocationId: resolvedKind === 'WAREHOUSE' ? targetLocationId : prevLocId || targetLocationId,
          franchiseeId: resolvedKind === 'FRANCHISEE' ? targetLocationId : undefined,
          status: nextStatus,
          legs: [],
          createdAt: now,
          updatedAt: now,
        };
        db.orderFulfillments.unshift(ful);
      } else {
        if (resolvedKind === 'FRANCHISEE') {
          ful.franchiseeId = targetLocationId;
        } else {
          ful.sourceLocationId = targetLocationId;
          ful.franchiseeId = undefined;
        }
        ful.routePattern = resolvedKind === 'FRANCHISEE' ? 'FRANCHISEE_DIRECT' : 'WAREHOUSE_DIRECT';
        ful.status = nextStatus;
        ful.updatedAt = now;
      }

      const ord = coreForCheck.orders.find((o) => o.id === orderId);
      if (ord) {
        ord.assignedWarehouseId = targetLocationId;
        ord.assignedWarehouseName = targetName;
        ord.assignmentMode = 'MANUAL';
        ord.updatedAt = now;
        ord.assignmentAuditLogs = ord.assignmentAuditLogs || [];
        ord.assignmentAuditLogs.unshift({
          id: `audit-${Date.now()}`,
          orderId,
          fromWarehouseId: prevLocId || undefined,
          toWarehouseId: targetLocationId,
          toWarehouseName: targetName,
          reason:
            shortages.length > 0
              ? `Assigned to ${targetName} (Waiting for stock / STR)`
              : `Assigned to ${targetName}`,
          changedBy: actorAuth.actorName || 'WAREHOUSE_OPERATOR',
          timestamp: now,
        });
        writeDb(coreForCheck);
      }

      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: `Order #${order.orderNumber} assigned to ${targetName} (${nextStatus.replace(/_/g, ' ')}).`,
      });
    }

    if (action === 'CONFIRM_ORDER_ROUTE') {
      const { orderId, routePattern, sourceLocationId, branchLocationId, franchiseeId, carrierId } = body;
      const order = devDb.getOrderWithDetails(orderId);
      if (!order) return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
      if (['CANCELLED', 'DELIVERED', 'RETURNED'].includes(String(order.status || '').toUpperCase())) {
        return NextResponse.json({ success: false, error: `Cannot route order #${order.orderNumber}: status is '${order.status}'.` }, { status: 400 });
      }
      const existingFul = db.orderFulfillments.find((f) => f.orderId === orderId);
      if (existingFul && !['UNALLOCATED', 'ALLOCATION_REVIEW'].includes(existingFul.status)) {
        return NextResponse.json({ success: false, error: `Order #${order.orderNumber} is already routed (${existingFul.status}).` }, { status: 400 });
      }

      const items = (order.items || []).map((it: any) => ({
        productId: it.productId,
        variantId: it.variantId || `default-${it.productId}`,
        productName: it.productName || 'Item',
        variantName: it.variantName || 'Standard',
        sku: it.sku || '',
        qty: Number(it.quantity) || 1,
      }));

      const sourceKind: LocationKind = db.franchisees.some((f) => f.id === sourceLocationId) ? 'FRANCHISEE' : 'WAREHOUSE';
      for (const item of items) {
        const row = getOrCreateStockRow(db, sourceLocationId, sourceKind, item.productId, item.variantId);
        const available = Math.max(0, row.onHand - row.reserved);
        if (available < item.qty) {
          return NextResponse.json(
            { success: false, error: `Stock short at ${getLocationName(db, sourceLocationId)} for ${item.productName}: available ${available}, needed ${item.qty}` },
            { status: 400 }
          );
        }
      }

      // Reserve at source
      for (const item of items) {
        const row = getOrCreateStockRow(db, sourceLocationId, sourceKind, item.productId, item.variantId);
        row.reserved += item.qty;
        row.updatedAt = now;
        if (sourceKind === 'WAREHOUSE') {
          syncCoreWarehouseStock(sourceLocationId, item.productId, item.variantId, row.onHand, row.reserved);
        }
      }

      const legs: OrderFulfillmentRecord['legs'] = [];
      let status: OrderFulfillmentRecord['status'] = 'READY_FOR_DISPATCH';

      const makeTransferForLeg = (fromId: string, toId: string, legIdx: number, prepareImmediately: boolean) => {
        const trfNum = `TRF-${new Date().getFullYear()}-${String(db.transfers.length + 1).padStart(4, '0')}`;
        const grpId = `grp-${Date.now()}-${legIdx}`;
        const toKind: LocationKind = db.franchisees.some((f) => f.id === toId) ? 'FRANCHISEE' : 'WAREHOUSE';
        const trf: StockTransfer = {
          id: `trf-${Date.now()}-${legIdx}`,
          transferNumber: trfNum,
          sourceWarehouseId: fromId,
          sourceWarehouseName: getLocationName(db, fromId),
          isBulkTrip: false,
          notes: `Order #${order.orderNumber} routing leg ${legIdx}`,
          groups: [
            {
              id: grpId,
              destinationId: toId,
              destinationKind: toKind,
              destinationName: getLocationName(db, toId),
              transportMethod: 'OWN_VEHICLE',
              purpose: 'ORDER_PACKAGES',
              status: prepareImmediately ? 'PREPARED' : 'DRAFT',
              items: items.map((it: any, iIdx: number) => ({
                id: `tli-${Date.now()}-${legIdx}-${iIdx}`,
                productId: it.productId,
                variantId: it.variantId,
                productName: it.productName,
                variantName: it.variantName,
                sku: it.sku,
                requestedQty: it.qty,
                packedQty: it.qty,
                receivedGoodQty: 0,
                receivedDamagedQty: 0,
                orderId: order.id,
                orderNumber: order.orderNumber,
                packageId: `PKG-${order.orderNumber}-${legIdx}-${iIdx + 1}`,
              })),
              receipts: [],
            },
          ],
          createdBy: 'Dispatch Operator',
          createdAt: now,
          updatedAt: now,
        };
        db.transfers.unshift(trf);
        legs.push({
          legIndex: legIdx,
          fromId,
          fromName: getLocationName(db, fromId),
          toId,
          toName: getLocationName(db, toId),
          transportMethod: 'OWN_VEHICLE',
          transferId: trf.id,
          transferNumber: trfNum,
          groupId: grpId,
          status: prepareImmediately ? 'PREPARED' : 'WAITING_FOR_STOCK',
        });
      };

      if (routePattern === 'FRANCHISEE_DIRECT') {
        status = 'READY_FOR_DELIVERY';
      } else if (routePattern === 'WAREHOUSE_TO_FRANCHISEE' && franchiseeId) {
        makeTransferForLeg(sourceLocationId, franchiseeId, 1, true);
        status = 'WAITING_FOR_STOCK';
      } else if (routePattern === 'BRANCH_RELAY' && branchLocationId && franchiseeId) {
        makeTransferForLeg(sourceLocationId, branchLocationId, 1, true);
        makeTransferForLeg(branchLocationId, franchiseeId, 2, false);
        status = 'WAITING_FOR_STOCK';
      } else if (routePattern === 'CARRIER_DIRECT') {
        const carrier = db.carriers.find((c) => c.id === carrierId);
        legs.push({
          legIndex: 1,
          fromId: sourceLocationId,
          fromName: getLocationName(db, sourceLocationId),
          toId: 'CUSTOMER',
          toName: order.shippingAddress?.fullName || 'Customer',
          transportMethod: 'DELIVERY_PARTNER',
          carrierName: carrier?.name || '',
          status: 'READY_FOR_DISPATCH',
        });
        status = 'READY_FOR_DISPATCH';
      }

      const customerOtpCode = generateOtp();
      const existingIdx = db.orderFulfillments.findIndex((f) => f.orderId === orderId);
      const record: OrderFulfillmentRecord = {
        orderId,
        orderNumber: order.orderNumber,
        routePattern,
        sourceLocationId,
        branchLocationId,
        franchiseeId,
        carrierId,
        carrierName: db.carriers.find((c) => c.id === carrierId)?.name,
        status,
        customerOtpCode,
        customerOtpVerified: false,
        failedAttempts: existingIdx >= 0 ? db.orderFulfillments[existingIdx].failedAttempts : [],
        legs,
        updatedAt: now,
      };
      if (existingIdx >= 0) db.orderFulfillments[existingIdx] = record;
      else db.orderFulfillments.unshift(record);

      // Update core order assigned warehouse
      const core = readDb();
      const ord = core.orders.find((o) => o.id === orderId);
      if (ord) {
        ord.assignedWarehouseId = sourceLocationId;
        ord.assignedWarehouseName = getLocationName(db, sourceLocationId);
        ord.status = status === 'READY_FOR_DELIVERY' ? 'PACKED' : 'ALLOCATED';
        ord.updatedAt = now;
        writeDb(core);
      }

      writePortalDb(db);
      return NextResponse.json({ success: true, message: `Route confirmed for Order #${order.orderNumber}.`, fulfillment: record });
    }

    if (action === 'DISPATCH_CARRIER_ORDER') {
      const { orderId, carrierId, awbNumber, generateCourierOtp, otpCode } = body;
      const ful = db.orderFulfillments.find((f) => f.orderId === orderId);
      if (!ful) return NextResponse.json({ success: false, error: 'Order fulfillment not found' }, { status: 404 });
      if (ful.status === 'WAITING_FOR_STOCK') {
        reconcileWaitingOrdersForLocation(db, ful.franchiseeId || ful.sourceLocationId, now);
      }
      if (ful.status !== 'READY_FOR_DISPATCH') {
        return NextResponse.json({ success: false, error: `Cannot dispatch order via carrier: current status is '${ful.status}'.` }, { status: 400 });
      }
      const orderCheck = devDb.getOrderWithDetails(orderId);
      for (const it of orderCheck?.items || []) {
        const row = getOrCreateStockRow(db, ful.sourceLocationId, 'WAREHOUSE', it.productId, it.variantId || `default-${it.productId}`);
        if ((row.onHand || 0) < (it.quantity || 1)) {
          return NextResponse.json(
            {
              success: false,
              error: `Insufficient physical stock at ${getLocationName(db, ful.sourceLocationId)} for ${it.productName}: onHand ${row.onHand}, required ${it.quantity}.`,
            },
            { status: 400 }
          );
        }
      }
      const carrier = db.carriers.find((c) => c.id === (carrierId || ful.carrierId));

      if (generateCourierOtp) {
        ful.carrierId = carrier?.id || carrierId;
        ful.carrierName = carrier?.name || body.carrierName || 'Delivery Partner';
        ful.awbNumber = awbNumber || `AWB-${Date.now().toString().slice(-8)}`;
        ful.trackingUrl = carrier?.trackingUrlTemplate ? carrier.trackingUrlTemplate.replace('{AWB}', ful.awbNumber || '') : '';
        ful.courierOtpCode = generateOtp();
        ful.updatedAt = now;
        writePortalDb(db);
        return NextResponse.json({ success: true, message: `AWB ${ful.awbNumber} saved & Courier OTP generated.`, courierOtpCode: ful.courierOtpCode });
      }

      if (String(otpCode).trim() !== String(ful.courierOtpCode)) {
        return NextResponse.json({ success: false, error: 'Invalid courier pickup OTP' }, { status: 400 });
      }

      ful.courierOtpVerified = true;
      ful.status = 'IN_TRANSIT';
      ful.updatedAt = now;
      if (ful.legs[0]) {
        ful.legs[0].status = 'IN_TRANSIT';
        ful.legs[0].awbNumber = ful.awbNumber;
        ful.legs[0].carrierName = ful.carrierName;
      }

      // Deduct source stock
      const order = devDb.getOrderWithDetails(orderId);
      const srcWhName = getLocationName(db, ful.sourceLocationId);
      for (const it of order?.items || []) {
        const row = getOrCreateStockRow(db, ful.sourceLocationId, 'WAREHOUSE', it.productId, it.variantId || `default-${it.productId}`);
        row.onHand = Math.max(0, row.onHand - it.quantity);
        row.reserved = Math.max(0, row.reserved - it.quantity);
        syncCoreWarehouseStock(ful.sourceLocationId, row.productId, row.variantId, row.onHand, row.reserved);

        db.adjustmentLogs.unshift({
          id: `ord-cp-${Date.now()}-${it.productId}`,
          locationId: ful.sourceLocationId,
          locationName: srcWhName,
          productId: it.productId,
          variantId: row.variantId,
          productName: it.productName,
          variantName: (it as any).variantName || 'Standard',
          sku: it.sku || '',
          delta: -it.quantity,
          balanceAfter: row.onHand,
          type: 'ORDER_OUT',
          counterpartyName: order?.shippingAddress?.fullName || 'Customer',
          challanNumber: ful.awbNumber,
          reason: `Channel Partner Dispatch (${ful.carrierName || 'Carrier'} • ${ful.awbNumber}) for Order #${ful.orderNumber}`,
          referenceId: ful.orderNumber,
          performedBy: ful.carrierName || 'Channel Partner',
          createdAt: now,
        });
      }

      const core = readDb();
      const ord = core.orders.find((o) => o.id === orderId);
      if (ord) {
        ord.status = 'IN_TRANSIT';
        ord.courierName = ful.carrierName;
        ord.trackingNumber = ful.awbNumber;
        ord.updatedAt = now;
        writeDb(core);
      }

      writePortalDb(db);
      return NextResponse.json({ success: true, message: `Carrier handover confirmed (${ful.awbNumber}).` });
    }

    if (action === 'DISPATCH_IN_HOUSE_ORDER') {
      const { orderId, sourceLocationId, driverName, driverMobile, vehicleNumber, ewayBillNo, notes } = body;
      const order = devDb.getOrderWithDetails(orderId);
      if (!order) return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
      if (['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'RETURNED'].includes(String(order.status || '').toUpperCase())) {
        return NextResponse.json({ success: false, error: `Order #${order.orderNumber} is already '${order.status}' and cannot be dispatched again.` }, { status: 400 });
      }
      if (!driverName?.trim() || !vehicleNumber?.trim()) {
        return NextResponse.json({ success: false, error: 'Driver name and vehicle number are required for In-House Transport' }, { status: 400 });
      }
      const whId = sourceLocationId || order.assignedWarehouseId || devDb.getWarehouses()[0]?.id || 'wh-main';
      const challanNumber = `DC-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
      const sourceName = getLocationName(db, whId);
      const sourceMeta = (db.warehouseMeta || []).find((m) => m.warehouseId === whId);

      // Verify sufficient stock before deducting
      for (const it of order.items || []) {
        const varId = it.variantId || `default-${it.productId}`;
        const row = getOrCreateStockRow(db, whId, 'WAREHOUSE', it.productId, varId);
        if (row.onHand < it.quantity) {
          return NextResponse.json(
            {
              success: false,
              error: `Insufficient stock at ${sourceName} for ${it.productName}: on-hand ${row.onHand}, required ${it.quantity}. Please Stock-In first.`,
            },
            { status: 400 }
          );
        }
      }

      // Deduct stock from source warehouse
      for (const it of order.items || []) {
        const varId = it.variantId || `default-${it.productId}`;
        const row = getOrCreateStockRow(db, whId, 'WAREHOUSE', it.productId, varId);
        row.onHand = Math.max(0, row.onHand - it.quantity);
        row.reserved = Math.max(0, row.reserved - it.quantity);
        row.updatedAt = now;
        syncCoreWarehouseStock(whId, row.productId, row.variantId, row.onHand, row.reserved);

        db.adjustmentLogs.unshift({
          id: `sout-${Date.now()}-${it.productId}`,
          locationId: whId,
          locationName: sourceName,
          productId: it.productId,
          variantId: varId,
          productName: it.productName,
          variantName: (it as any).variantName || 'Standard',
          sku: it.sku || '',
          delta: -it.quantity,
          balanceAfter: row.onHand,
          type: 'ORDER_OUT',
          counterpartyName: order.shippingAddress?.fullName || order.user?.name || 'Customer',
          challanNumber,
          reason: `In-House Dispatch to Customer #${order.orderNumber} (${challanNumber})`,
          referenceId: challanNumber,
          performedBy: driverName.trim(),
          createdAt: now,
        });
      }

      let ful = db.orderFulfillments.find((f) => f.orderId === orderId);
      if (!ful) {
        ful = {
          id: `ful-${Date.now()}`,
          orderId: order.id,
          orderNumber: order.orderNumber,
          routePattern: 'MAIN_DIRECT',
          sourceLocationId: whId,
          sourceLocationName: sourceName,
          status: 'OUT_FOR_DELIVERY',
          customerOtpCode: generateOtp(),
          customerOtpVerified: false,
          legs: [],
          createdAt: now,
          updatedAt: now,
        };
        db.orderFulfillments.push(ful);
      }
      ful.status = 'OUT_FOR_DELIVERY';
      ful.customerOtpCode = ful.customerOtpCode || generateOtp();
      const matchedOrderDrv =
        (sourceMeta?.drivers || []).find((d) => body.assignedDriverId && d.id === body.assignedDriverId) ||
        (sourceMeta?.drivers || []).find(
          (d) =>
            driverMobile &&
            String(d.phone || '').replace(/\D/g, '').slice(-10) === String(driverMobile).replace(/\D/g, '').slice(-10)
        );
      ful.assignedDriverId = body.assignedDriverId || matchedOrderDrv?.id || ful.assignedDriverId;
      ful.driverName = driverName.trim();
      ful.driverMobile = driverMobile?.trim() || matchedOrderDrv?.phone || '';
      ful.vehicleNumber = vehicleNumber.trim();
      ful.assignedDeliveryStaffName = `${driverName.trim()} (${vehicleNumber.trim()})`;
      ful.updatedAt = now;
      ful.legs = [
        {
          legIndex: 1,
          fromId: whId,
          fromName: sourceName,
          toId: order.shippingAddress?.fullName || 'Customer',
          toName: `${order.shippingAddress?.fullName || 'Customer'} (${order.shippingAddress?.pincode || ''})`,
          status: 'OUT_FOR_DELIVERY',
          challanNumber,
          ewayBillNo: ewayBillNo?.trim() || '',
          driverName: driverName.trim(),
          driverMobile: driverMobile?.trim() || '',
          vehicleNumber: vehicleNumber.trim(),
        } as any,
      ];

      const core = readDb();
      const ord = core.orders.find((o) => o.id === orderId);
      if (ord) {
        ord.status = 'OUT_FOR_DELIVERY';
        ord.assignedWarehouseId = whId;
        ord.assignedWarehouseName = sourceName;
        ord.courierName = `In-House Transport (${vehicleNumber.trim()})`;
        ord.trackingNumber = challanNumber;
        ord.updatedAt = now;
        const smsPhone = ord.shippingAddress?.mobile || ord.customerPhone || '';
        console.log(`[SIMULATED SMS] To: ${smsPhone || 'Customer'} | Order: ${orderId} | Your Agri-Mart Delivery OTP is ${ful.customerOtpCode}. Share this code with your delivery rider upon handover.`);
        if (!Array.isArray((core as any).notifications)) {
          (core as any).notifications = [];
        }
        (core as any).notifications.unshift({
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: ord.userId || (ord as any).customerId || '',
          customerPhone: smsPhone,
          recipient: smsPhone || 'Customer',
          channel: 'SMS',
          event: 'DELIVERY_OTP',
          orderId,
          type: 'DELIVERY_OTP',
          title: `Delivery OTP for ${orderId}: ${ful.customerOtpCode}`,
          message: `Your order ${orderId} is out for delivery. Share OTP ${ful.customerOtpCode} with the delivery rider to confirm handover.`,
          otp: ful.customerOtpCode,
          read: false,
          status: 'SENT',
          sentAt: now,
          createdAt: now,
        });
        writeDb(core);
      }

      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: `In-House Dispatch confirmed with Delivery Challan ${challanNumber}. Customer OTP: ${ful.customerOtpCode} (SMS simulated). Assigned to Driver Portal.`,
        customerOtpCode: ful.customerOtpCode,
        challan: {
          challanNumber,
          issuedAt: now,
          referenceNumber: order.orderNumber,
          ewayBillNo: ewayBillNo?.trim() || '',
          destinationType: 'CUSTOMER',
          sourceName,
          sourceGstin: sourceMeta?.gstin || '',
          destinationName: order.shippingAddress?.fullName || order.user?.name || 'Customer',
          destinationAddress: [order.shippingAddress?.line1, order.shippingAddress?.district, order.shippingAddress?.pincode].filter(Boolean).join(', '),
          destinationPhone: order.shippingAddress?.mobile || '',
          transportMethod: 'OWN_VEHICLE',
          driverName: driverName.trim(),
          driverMobile: driverMobile?.trim() || '',
          vehicleNumber: vehicleNumber.trim(),
          notes: notes || '',
          items: (order.items || []).map((it: any) => {
            const prod = (core.products || []).find((p) => p.id === it.productId);
            return {
              productName: it.productName,
              variantName: it.variantName,
              sku: it.sku,
              hsnCode: prod?.hsnCode || '',
              unit: prod?.unit || 'piece',
              gstRate: prod?.gstRate || 0,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
            };
          }),
        },
      });
    }

    if (action === 'MARK_OUT_FOR_DELIVERY') {
      const { orderId, staffId, staffName } = body;
      const ful = db.orderFulfillments.find((f) => f.orderId === orderId);
      if (!ful) return NextResponse.json({ success: false, error: 'Order fulfillment not found' }, { status: 404 });
      if (ful.status === 'WAITING_FOR_STOCK') {
        reconcileWaitingOrdersForLocation(db, ful.franchiseeId || ful.sourceLocationId, now);
      }
      if (ful.status === 'WAITING_FOR_STOCK') {
        return NextResponse.json(
          { success: false, error: 'Cannot mark Out for Delivery while Waiting for Stock. Receive stock via STR first.' },
          { status: 400 }
        );
      }
      if (ful.status === 'DELIVERED' || ful.status === 'CANCELLED') {
        return NextResponse.json(
          { success: false, error: `Cannot mark Out for Delivery: order is already '${ful.status}'.` },
          { status: 400 }
        );
      }
      if (ful.franchiseeId) {
        const ordCheck = devDb.getOrderWithDetails(orderId);
        for (const it of ordCheck?.items || []) {
          const row = getOrCreateStockRow(db, ful.franchiseeId, 'FRANCHISEE', it.productId, it.variantId || `default-${it.productId}`);
          if ((row.onHand || 0) < (it.quantity || 1)) {
            return NextResponse.json(
              {
                success: false,
                error: `Insufficient franchisee stock for ${it.productName}: available ${row.onHand}, required ${it.quantity}. Request STR or Stock In first.`,
              },
              { status: 400 }
            );
          }
        }
      }
      ful.status = 'OUT_FOR_DELIVERY';
      ful.assignedDeliveryStaffId = staffId;
      ful.assignedDeliveryStaffName = staffName;
      ful.customerOtpCode = ful.customerOtpCode || generateOtp();
      ful.updatedAt = now;

      const core = readDb();
      const ord = core.orders.find((o) => o.id === orderId);
      if (ord) {
        ord.status = 'OUT_FOR_DELIVERY';
        ord.updatedAt = now;
        const smsPhone = ord.shippingAddress?.mobile || ord.customerPhone || '';
        console.log(`[SIMULATED SMS] To: ${smsPhone || 'Customer'} | Order: ${orderId} | Your Agri-Mart Delivery OTP is ${ful.customerOtpCode}. Share this code with your delivery rider upon handover.`);
        if (!Array.isArray((core as any).notifications)) {
          (core as any).notifications = [];
        }
        (core as any).notifications.unshift({
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: ord.userId || (ord as any).customerId || '',
          customerPhone: smsPhone,
          recipient: smsPhone || 'Customer',
          channel: 'SMS',
          event: 'DELIVERY_OTP',
          orderId,
          type: 'DELIVERY_OTP',
          title: `Delivery OTP for ${orderId}: ${ful.customerOtpCode}`,
          message: `Your order ${orderId} is out for delivery. Share OTP ${ful.customerOtpCode} with the delivery rider to confirm handover.`,
          otp: ful.customerOtpCode,
          read: false,
          status: 'SENT',
          sentAt: now,
          createdAt: now,
        });
        writeDb(core);
      }
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Marked Out for Delivery. Customer OTP SMS simulated.', customerOtpCode: ful.customerOtpCode });
    }

    if (action === 'VERIFY_CUSTOMER_OTP') {
      const { orderId, otpCode } = body;
      const ful = db.orderFulfillments.find((f) => f.orderId === orderId);
      if (!ful) return NextResponse.json({ success: false, error: 'Order fulfillment not found' }, { status: 404 });
      if (ful.status !== 'OUT_FOR_DELIVERY') {
        return NextResponse.json({ success: false, error: `Order is '${ful.status}' and cannot verify delivery OTP again.` }, { status: 400 });
      }
      if (String(otpCode).trim() !== String(ful.customerOtpCode)) {
        return NextResponse.json({ success: false, error: 'Invalid Customer Delivery OTP' }, { status: 400 });
      }

      ful.customerOtpVerified = true;
      ful.status = 'DELIVERED';
      ful.deliveryReceiptNumber = `DLV-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
      ful.deliveredAt = now;
      ful.updatedAt = now;

      // Consume reserved stock at franchisee if franchisee delivered
      if (ful.franchiseeId) {
        const order = devDb.getOrderWithDetails(orderId);
        const frName = getLocationName(db, ful.franchiseeId);
        for (const it of order?.items || []) {
          const row = getOrCreateStockRow(db, ful.franchiseeId, 'FRANCHISEE', it.productId, it.variantId || `default-${it.productId}`);
          row.onHand = Math.max(0, row.onHand - it.quantity);
          row.reserved = Math.max(0, row.reserved - it.quantity);
          row.updatedAt = now;
          db.adjustmentLogs.unshift({
            id: `ord-fr-${Date.now()}-${it.productId}`,
            locationId: ful.franchiseeId,
            locationName: frName,
            productId: it.productId,
            variantId: row.variantId,
            productName: it.productName,
            variantName: (it as any).variantName || 'Standard',
            sku: it.sku || '',
            delta: -it.quantity,
            balanceAfter: row.onHand,
            type: 'ORDER_OUT',
            counterpartyName: order?.shippingAddress?.fullName || 'Customer',
            reason: `Franchisee Delivery OTP Verified for Order #${ful.orderNumber} (${ful.deliveryReceiptNumber})`,
            referenceId: ful.deliveryReceiptNumber,
            performedBy: ful.assignedDeliveryStaffName || 'Franchisee Delivery',
            createdAt: now,
          });
        }
      }

      const core = readDb();
      const ord = core.orders.find((o) => o.id === orderId);
      if (ord) {
        ord.status = 'DELIVERED';
        ord.deliveredAt = now;
        ord.updatedAt = now;
        writeDb(core);
      }

      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: `Customer OTP verified. Final receipt ${ful.deliveryReceiptNumber} created.`,
      });
    }

    if (action === 'RECORD_FAILED_DELIVERY') {
      const { orderId, reason, followUpAction, recordedBy } = body;
      const ful = db.orderFulfillments.find((f) => f.orderId === orderId);
      if (!ful) return NextResponse.json({ success: false, error: 'Order fulfillment not found' }, { status: 404 });

      ful.failedAttempts.push({
        id: `fail-${Date.now()}`,
        reason: reason || 'Customer unavailable / OTP failed',
        action: followUpAction || 'RETRY',
        recordedBy: recordedBy || 'Delivery Staff',
        createdAt: now,
      });
      ful.status = followUpAction === 'RETRY' ? 'READY_FOR_DELIVERY' : 'FAILED_ATTEMPT';
      if (followUpAction === 'RETRY') ful.customerOtpCode = generateOtp();
      ful.updatedAt = now;

      db.exceptions.unshift({
        id: `ex-dlv-${Date.now()}`,
        type: 'DELIVERY_FAILED',
        title: `Failed Delivery Attempt on Order #${ful.orderNumber}`,
        description: `${reason || 'OTP verification failed'} (Action: ${followUpAction || 'RETRY'})`,
        orderId: ful.orderId,
        orderNumber: ful.orderNumber,
        locationId: ful.franchiseeId || ful.sourceLocationId,
        currentHolder: ful.assignedDeliveryStaffName || getLocationName(db, ful.franchiseeId || ful.sourceLocationId),
        status: 'OPEN',
        createdAt: now,
        updatedAt: now,
      });

      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Failed delivery attempt recorded.' });
    }

    if (action === 'CANCEL_ORDER_FULFILLMENT') {
      const { orderId, reason } = body;
      const cleanReason = String(reason || '').trim();
      if (!cleanReason) {
        return NextResponse.json(
          { success: false, error: 'A cancellation reason is required when cancelling an assigned order.' },
          { status: 400 }
        );
      }
      const ful = db.orderFulfillments.find((f) => f.orderId === orderId);
      const order = devDb.getOrderWithDetails(orderId);
      if (!order) return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });

      const prePickup = !ful || ['UNALLOCATED', 'ALLOCATION_REVIEW', 'WAITING_FOR_STOCK', 'READY_FOR_DISPATCH'].includes(ful.status);
      if (ful) {
        if (prePickup) {
          // Release reserved stock at source
          for (const it of order.items || []) {
            const row = getOrCreateStockRow(
              db,
              ful.sourceLocationId,
              db.franchisees.some((f) => f.id === ful.sourceLocationId) ? 'FRANCHISEE' : 'WAREHOUSE',
              it.productId,
              it.variantId || `default-${it.productId}`
            );
            row.reserved = Math.max(0, row.reserved - it.quantity);
            syncCoreWarehouseStock(ful.sourceLocationId, row.productId, row.variantId, row.onHand, row.reserved);
          }
          // Cancel unpicked transfer groups
          for (const leg of ful.legs || []) {
            if (leg.transferId && leg.groupId) {
              const trf = db.transfers.find((t) => t.id === leg.transferId);
              const grp = trf?.groups.find((g) => g.id === leg.groupId);
              if (grp && (grp.status === 'DRAFT' || grp.status === 'PREPARED')) grp.status = 'CANCELLED';
            }
          }
        } else {
          // Post pickup: create return recovery exception
          db.exceptions.unshift({
            id: `ex-ret-${Date.now()}`,
            type: 'CANCELLED_RETURN',
            title: `Post-Pickup Cancellation Recovery (#${order.orderNumber})`,
            description: `Order cancelled after pickup (${reason || 'Customer cancelled'}). Keep parcel out of available stock until inspected return is posted.`,
            orderId: order.id,
            orderNumber: order.orderNumber,
            locationId: ful.franchiseeId || ful.sourceLocationId,
            currentHolder: ful.assignedDeliveryStaffName || 'In Transit / Driver',
            status: 'OPEN',
            createdAt: now,
            updatedAt: now,
          });
        }
        ful.status = 'CANCELLED';
        (ful as any).cancellationReason = cleanReason;
        (ful as any).cancelledBy = actorAuth.actorName || 'Warehouse Operator';
        ful.updatedAt = now;
      }

      const core = readDb() as any;
      const ord = core.orders.find((o: any) => o.id === orderId);
      if (ord) {
        ord.status = 'CANCELLED';
        ord.assignedWarehouseId = '';
        ord.assignedWarehouseName = '';
        ord.cancellationReason = cleanReason;
        ord.cancelledAt = now;
        ord.updatedAt = now;
      }
      if (core.popOrderRouting && typeof core.popOrderRouting === 'object') {
        for (const [popKey, routeVal] of Object.entries<any>(core.popOrderRouting)) {
          if (routeVal && routeVal.linkedOrderId === orderId) {
            core.popOrderRouting[popKey] = {
              ...routeVal,
              routingTarget: 'PENDING',
              assignedWarehouseId: '',
              assignedWarehouseName: '',
              linkedOrderId: '',
              cancelledByWarehouse: true,
              cancellationReason: cleanReason,
              updatedAt: now,
            };
          }
        }
      }
      writeDb(core);

      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: prePickup
          ? 'Order cancelled before pickup and reserved stock released.'
          : 'Order cancelled after pickup. Return recovery case opened in Exceptions.',
      });
    }

    // -------------------------------------------------------------------------
    // 9. EXCEPTIONS & RETURNS
    // -------------------------------------------------------------------------
    if (action === 'RESOLVE_EXCEPTION') {
      const { exceptionId, resolutionNote, restockLocationId } = body;
      const ex = db.exceptions.find((e) => e.id === exceptionId);
      if (!ex) return NextResponse.json({ success: false, error: 'Exception not found' }, { status: 404 });
      if (ex.status === 'RESOLVED') {
        return NextResponse.json({ success: false, error: 'This exception is already resolved.' }, { status: 400 });
      }
      if (ex.type === 'PENDING_SIGNED_COPY') {
        return NextResponse.json(
          { success: false, error: 'Upload the signed acknowledgment copy to release held stock and resolve this exception.' },
          { status: 400 }
        );
      }

      ex.status = 'RESOLVED';
      ex.resolutionNote = resolutionNote || 'Resolved by manager';
      ex.updatedAt = now;

      if (ex.type === 'CANCELLED_RETURN' && ex.orderId && restockLocationId) {
        const order = devDb.getOrderWithDetails(ex.orderId);
        const kind: LocationKind = db.franchisees.some((f) => f.id === restockLocationId) ? 'FRANCHISEE' : 'WAREHOUSE';
        const restockLocName = getLocationName(db, restockLocationId);
        for (const it of order?.items || []) {
          const row = getOrCreateStockRow(db, restockLocationId, kind, it.productId, it.variantId || `default-${it.productId}`);
          row.onHand += it.quantity;
          row.updatedAt = now;
          if (kind === 'WAREHOUSE') {
            syncCoreWarehouseStock(restockLocationId, row.productId, row.variantId, row.onHand, row.reserved);
          }
          db.adjustmentLogs.unshift({
            id: `adj-ret-${Date.now()}-${it.id}`,
            locationId: restockLocationId,
            locationName: restockLocName,
            productId: row.productId,
            variantId: row.variantId,
            productName: it.productName,
            variantName: it.variantName || 'Standard',
            sku: it.sku || '',
            delta: it.quantity,
            balanceAfter: row.onHand,
            type: 'RETURN_INSPECT',
            reason: `Inspected return restocked from cancelled Order #${ex.orderNumber}`,
            referenceId: ex.orderNumber,
            performedBy: actorAuth.actor?.name || 'Warehouse Manager',
            createdAt: now,
          });
        }
      }

      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Exception marked resolved.' });
    }

    // -------------------------------------------------------------------------
    // 10. SEED EXAMPLE TEST DATA ACROSS ALL CATEGORIES
    // -------------------------------------------------------------------------
    if (action === 'SEED_TEST_SCENARIOS') {
      const core = readDb();
      const warehouses = core.warehouses || [];
      const mainWh = warehouses[0];
      const branchWh = warehouses[1] || warehouses[0];
      const franchisee = db.franchisees[0];

      if (!mainWh) {
        return NextResponse.json({ success: false, error: 'Create at least one warehouse first.' }, { status: 400 });
      }

      const categories = core.categories || [];
      const products = core.products || [];
      const variants = core.variants || [];
      let seededCount = 0;

      // Ensure at least one product-variant per category has stock across Main, Branch, and Franchisee
      for (const cat of categories) {
        const catProducts = products.filter((p) => p.categoryId === cat.id || p.parentCategoryId === cat.id);
        for (const prod of catProducts.slice(0, 2)) {
          const pVars = variants.filter((v) => v.productId === prod.id);
          const targetVars = pVars.length > 0 ? pVars : [{ id: `default-${prod.id}`, variantName: 'Standard', sku: prod.sku, price: prod.price }];
          for (const v of targetVars.slice(0, 2)) {
            const mainRow = getOrCreateStockRow(db, mainWh.id, 'WAREHOUSE', prod.id, v.id);
            if (mainRow.onHand === 0) {
              mainRow.onHand = 25;
              mainRow.updatedAt = now;
              syncCoreWarehouseStock(mainWh.id, prod.id, v.id, mainRow.onHand, mainRow.reserved);
              seededCount++;
            }
            if (branchWh && branchWh.id !== mainWh.id) {
              const branchRow = getOrCreateStockRow(db, branchWh.id, 'WAREHOUSE', prod.id, v.id);
              if (branchRow.onHand === 0) {
                branchRow.onHand = 3; // deliberately low so shortage/routing alternatives can be tested
                branchRow.updatedAt = now;
                syncCoreWarehouseStock(branchWh.id, prod.id, v.id, branchRow.onHand, branchRow.reserved);
              }
            }
            if (franchisee) {
              const frRow = getOrCreateStockRow(db, franchisee.id, 'FRANCHISEE', prod.id, v.id);
              if (frRow.onHand === 0) {
                frRow.onHand = 2;
                frRow.updatedAt = now;
              }
            }
          }
        }
      }

      // Create one sample multi-stop bulk transfer if none exist
      if (db.transfers.length === 0 && products.length > 0) {
        const sampleProd = products[0];
        const sampleVar = variants.find((v) => v.productId === sampleProd.id);
        const varId = sampleVar?.id || `default-${sampleProd.id}`;
        const varName = sampleVar?.variantName || 'Standard';
        const trfNum = `TRF-${new Date().getFullYear()}-0001`;

        const groups: DispatchGroup[] = [];
        if (branchWh && branchWh.id !== mainWh.id) {
          groups.push({
            id: `grp-seed-1`,
            destinationId: branchWh.id,
            destinationKind: 'WAREHOUSE',
            destinationName: branchWh.name,
            transportMethod: 'OWN_VEHICLE',
            purpose: 'REPLENISHMENT',
            status: 'DRAFT',
            items: [
              {
                id: `tli-seed-1`,
                productId: sampleProd.id,
                variantId: varId,
                productName: sampleProd.name,
                variantName: varName,
                sku: sampleVar?.sku || sampleProd.sku,
                requestedQty: 5,
                packedQty: 5,
                receivedGoodQty: 0,
                receivedDamagedQty: 0,
                packageId: `PKG-SEED-1`,
              },
            ],
            receipts: [],
          });
        }
        if (franchisee) {
          groups.push({
            id: `grp-seed-2`,
            destinationId: franchisee.id,
            destinationKind: 'FRANCHISEE',
            destinationName: franchisee.name,
            transportMethod: 'OWN_VEHICLE',
            purpose: 'REPLENISHMENT',
            status: 'DRAFT',
            items: [
              {
                id: `tli-seed-2`,
                productId: sampleProd.id,
                variantId: varId,
                productName: sampleProd.name,
                variantName: varName,
                sku: sampleVar?.sku || sampleProd.sku,
                requestedQty: 3,
                packedQty: 3,
                receivedGoodQty: 0,
                receivedDamagedQty: 0,
                packageId: `PKG-SEED-2`,
              },
            ],
            receipts: [],
          });
        }
        if (groups.length > 0) {
          db.transfers.unshift({
            id: `trf-seed-${Date.now()}`,
            transferNumber: trfNum,
            sourceWarehouseId: mainWh.id,
            sourceWarehouseName: mainWh.name,
            isBulkTrip: groups.length > 1,
            notes: 'Sample multi-stop bulk trip across branch & franchisee (editable)',
            groups,
            createdBy: 'Test Seeder',
            createdAt: now,
            updatedAt: now,
          });
        }
      }

      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: `Seeded example stock across ${categories.length} categories (${seededCount} new stock rows) and sample workflow data.`,
      });
    }

    // -------------------------------------------------------------------------
    // 11. FRANCHISEE STOCK REQUESTS (APPROVE & CREATE TRANSFER / REJECT)
    // -------------------------------------------------------------------------
    if (action === 'APPROVE_STOCK_REQUEST') {
      const { requestId, warehouseNote, approvedBy } = body;
      if (!db.stockRequests) db.stockRequests = [];
      const reqItem = db.stockRequests.find((r) => r.id === requestId);
      if (!reqItem) return NextResponse.json({ success: false, error: 'Stock request not found' }, { status: 404 });
      if (reqItem.status !== 'PENDING') {
        return NextResponse.json({ success: false, error: 'Only pending requests can be approved' }, { status: 400 });
      }

      const srcKind = reqItem.sourceKind || (db.franchisees.some((f) => f.id === reqItem.targetWarehouseId) ? 'FRANCHISEE' : 'WAREHOUSE');

      // Check & reserve stock at target source (Main, Sub-Warehouse, or Nearby Franchisee)
      for (const it of reqItem.items) {
        const row = getOrCreateStockRow(db, reqItem.targetWarehouseId, srcKind, it.productId, it.variantId);
        const available = Math.max(0, row.onHand - row.reserved);
        if (available < it.requestedQty) {
          return NextResponse.json(
            {
              success: false,
              error: `Insufficient stock at ${reqItem.targetWarehouseName} for ${it.productName} (${it.variantName}): available ${available}, requested ${it.requestedQty}`,
            },
            { status: 400 }
          );
        }
      }

      for (const it of reqItem.items) {
        const row = getOrCreateStockRow(db, reqItem.targetWarehouseId, srcKind, it.productId, it.variantId);
        row.reserved += it.requestedQty;
        row.updatedAt = now;
        if (srcKind === 'WAREHOUSE') {
          syncCoreWarehouseStock(reqItem.targetWarehouseId, it.productId, it.variantId, row.onHand, row.reserved);
        }
      }

      const transferNumber = `TRF-${new Date().getFullYear()}-${String(db.transfers.length + 1).padStart(4, '0')}`;
      const transferId = `trf-${Date.now()}`;
      const grpId = `grp-${Date.now()}`;
      const destKind: LocationKind = db.franchisees.some((f) => f.id === reqItem.franchiseeId) ? 'FRANCHISEE' : 'WAREHOUSE';

      db.transfers.unshift({
        id: transferId,
        transferNumber,
        sourceWarehouseId: reqItem.targetWarehouseId,
        sourceWarehouseName: reqItem.targetWarehouseName,
        isBulkTrip: false,
        notes: `${destKind === 'WAREHOUSE' ? 'Warehouse Stock Request' : 'Franchisee Request'} ${reqItem.requestNumber} (${reqItem.franchiseeName})`,
        groups: [
          {
            id: grpId,
            destinationId: reqItem.franchiseeId,
            destinationKind: destKind,
            destinationName: reqItem.franchiseeName,
            transportMethod: 'OWN_VEHICLE',
            purpose: 'REPLENISHMENT',
            status: 'PREPARED',
            items: reqItem.items.map((it, idx) => ({
              id: `tli-${Date.now()}-${idx}`,
              productId: it.productId,
              variantId: it.variantId,
              productName: it.productName,
              variantName: it.variantName,
              sku: it.sku,
              requestedQty: it.requestedQty,
              packedQty: it.requestedQty,
              receivedGoodQty: 0,
              receivedDamagedQty: 0,
              packageId: `PKG-${reqItem.requestNumber.slice(-4)}-${idx + 1}`,
            })),
            receipts: [],
          },
        ],
        createdBy: approvedBy || 'Warehouse Dispatcher',
        createdAt: now,
        updatedAt: now,
      });

      reqItem.status = 'APPROVED';
      reqItem.warehouseNote = warehouseNote || `Approved and prepared as ${transferNumber}`;
      reqItem.linkedTransferId = transferId;
      reqItem.linkedTransferNumber = transferNumber;
      reqItem.updatedAt = now;
      writePortalDb(db);

      return NextResponse.json({
        success: true,
        message: `Request ${reqItem.requestNumber} approved. Transfer ${transferNumber} prepared & stock reserved.`,
      });
    }

    if (action === 'REQUEST_WAREHOUSE_STOCK') {
      const { requestingWarehouseId, targetWarehouseId, items, note } = body;
      if (!requestingWarehouseId || !targetWarehouseId || !Array.isArray(items) || items.length === 0) {
        return NextResponse.json({ success: false, error: 'Requesting warehouse, target warehouse, and items are required' }, { status: 400 });
      }
      if (requestingWarehouseId === targetWarehouseId) {
        return NextResponse.json({ success: false, error: 'Requesting and target warehouses must be different' }, { status: 400 });
      }
      if (!db.stockRequests) db.stockRequests = [];
      const reqNum = `STR-${new Date().getFullYear()}-${String(db.stockRequests.length + 1).padStart(4, '0')}`;
      const newReq = {
        id: `sreq-${Date.now()}`,
        requestNumber: reqNum,
        franchiseeId: requestingWarehouseId,
        franchiseeName: getLocationName(db, requestingWarehouseId),
        targetWarehouseId,
        targetWarehouseName: getLocationName(db, targetWarehouseId),
        status: 'PENDING' as const,
        items: items.map((it: any) => ({
          productId: it.productId,
          variantId: it.variantId,
          productName: it.productName,
          variantName: it.variantName || 'Standard',
          sku: it.sku || '',
          requestedQty: Math.max(1, Number(it.requestedQty) || 1),
        })),
        note: note || 'Inter-warehouse stock replenishment request',
        createdAt: now,
        updatedAt: now,
      };
      db.stockRequests.unshift(newReq as any);
      writePortalDb(db);
      return NextResponse.json({ success: true, message: `Warehouse stock request ${reqNum} submitted.`, request: newReq });
    }

    if (action === 'REJECT_STOCK_REQUEST') {
      const { requestId, warehouseNote } = body;
      if (!db.stockRequests) db.stockRequests = [];
      const reqItem = db.stockRequests.find((r) => r.id === requestId);
      if (!reqItem) return NextResponse.json({ success: false, error: 'Stock request not found' }, { status: 404 });
      reqItem.status = 'REJECTED';
      reqItem.warehouseNote = warehouseNote || 'Rejected by warehouse';
      reqItem.updatedAt = now;
      writePortalDb(db);
      return NextResponse.json({ success: true, message: `Request ${reqItem.requestNumber} rejected.` });
    }

    if (action === 'ASSIGN_WAREHOUSE_TASK') {
      const { taskType, taskId, warehouseId, status, confirmOutOfStock } = body;
      if (!taskType || !taskId || !warehouseId) {
        return NextResponse.json({ success: false, error: 'taskType, taskId, and warehouseId are required' }, { status: 400 });
      }
      const core = readDb();
      const whName = getLocationName(db, warehouseId);
      if (taskType === 'RENTAL') {
        const rb = (core.rentalBookings || []).find((r: any) => r.id === taskId);
        if (!rb) return NextResponse.json({ success: false, error: 'Rental booking not found' }, { status: 404 });

        // Check per-warehouse rental equipment availability when confirmOutOfStock is explicitly evaluated
        const rentalRow = (db.rentalStocks || []).find(
          (rs) => rs.warehouseId === warehouseId && rs.rentalProductId === rb.rentalProductId
        );
        const availUnits = rentalRow ? Math.max(0, rentalRow.onHand - rentalRow.rentedOut) : 0;
        if (confirmOutOfStock === false && availUnits < 1) {
          return NextResponse.json(
            {
              success: false,
              requiresOutOfStockConfirm: true,
              available: availUnits,
              error: `${whName} has 0 available units for this rental equipment. Do you still want to assign this booking (Order Movement only)?`,
            },
            { status: 400 }
          );
        }

        (rb as any).assignedWarehouseId = warehouseId;
        (rb as any).assignedWarehouseName = whName;
        (rb as any).assignedViaOutOfStockOverride = availUnits < 1;
        if (status) rb.status = status;
      } else if (taskType === 'SERVICE') {
        const sr = (core.serviceRequests || []).find((s: any) => s.id === taskId);
        if (!sr) return NextResponse.json({ success: false, error: 'Service request not found' }, { status: 404 });
        (sr as any).assignedWarehouseId = warehouseId;
        (sr as any).assignedWarehouseName = whName;
        if (status) sr.status = status;
      } else if (taskType === 'POP') {
        let found = false;
        for (const fp of core.farmerProfiles || []) {
          for (const ce of (fp as any).cropEntries || []) {
            const reqs = ce.requirements || [];
            for (let idx = 0; idx < reqs.length; idx++) {
              const pid = `pop-${fp.id}-${ce.id || idx}-${idx}`;
              if (pid === taskId) {
                reqs[idx].assignedWarehouseId = warehouseId;
                reqs[idx].assignedWarehouseName = whName;
                reqs[idx].warehouseStatus = status || 'ASSIGNED';
                found = true;
              }
            }
          }
        }
        if (!found) return NextResponse.json({ success: false, error: 'POP deliverable not found' }, { status: 404 });
      }
      writeDb(core);
      return NextResponse.json({ success: true, message: `Assigned to ${whName}.` });
    }

    if (action === 'DISPATCH_WAREHOUSE_TASK') {
      const { taskType, taskId, warehouseId, assignedDriverId, driverName, driverMobile, vehicleNumber, notes } = body;
      if (!taskType || !taskId) {
        return NextResponse.json({ success: false, error: 'taskType and taskId are required' }, { status: 400 });
      }
      const core = readDb();
      const whId = warehouseId || devDb.getWarehouses()[0]?.id || 'wh-main';
      const sourceName = getLocationName(db, whId);
      const srcMeta = db.warehouseMeta.find((m) => m.warehouseId === whId);
      const matchedTaskDrv = (srcMeta?.drivers || []).find((d) => assignedDriverId && d.id === assignedDriverId);
      const resolvedDriverId = assignedDriverId || matchedTaskDrv?.id || '';
      const resolvedDriverName = driverName || matchedTaskDrv?.name || 'Warehouse Fleet';
      const resolvedDriverMobile = driverMobile || matchedTaskDrv?.phone || '';
      const resolvedVehicle = vehicleNumber || matchedTaskDrv?.vehicleNo || 'OWN-FLEET';
      const taskOtp = generateOtp();
      const challanNumber = `DC-${taskType.slice(0, 3)}-${String(Date.now()).slice(-5)}`;
      let destName = 'Customer';
      let destPhone = '';
      let destAddress = '';
      let itemName = 'Order Item';
      let qty = 1;

      if (taskType === 'RENTAL') {
        const rb: any = (core.rentalBookings || []).find((r: any) => r.id === taskId);
        if (!rb) return NextResponse.json({ success: false, error: 'Rental booking not found' }, { status: 404 });
        if (['ACTIVE', 'DELIVERED', 'COMPLETED', 'CANCELLED'].includes(String(rb.status || '').toUpperCase())) {
          return NextResponse.json({ success: false, error: `Rental booking is already '${rb.status}'.` }, { status: 400 });
        }
        rb.assignedWarehouseId = whId;
        rb.assignedWarehouseName = sourceName;
        rb.assignedDriverId = resolvedDriverId;
        rb.driverName = resolvedDriverName;
        rb.driverMobile = resolvedDriverMobile;
        rb.vehicleNumber = resolvedVehicle;
        rb.customerOtpCode = taskOtp;
        rb.status = 'ACTIVE';
        rb.challanNumber = challanNumber;
        destName = rb.customerName || 'Customer';
        destPhone = rb.customerPhone || rb.mobile || '';
        destAddress = rb.deliveryAddress || rb.village || '';
        itemName = rb.equipmentName || rb.productName || 'Rental Equipment';
        // Track per-warehouse rental stock checkout if initialized
        const rStk = (db.rentalStocks || []).find(
          (rs) => rs.warehouseId === whId && (rs.rentalProductId === rb.rentalProductId || rs.rentalProductName === itemName)
        );
        if (rStk && rStk.onHand > rStk.rentedOut) {
          rStk.rentedOut += 1;
          rStk.updatedAt = now;
          writePortalDb(db);
        }
      } else if (taskType === 'SERVICE') {
        const sr: any = (core.serviceRequests || []).find((s: any) => s.id === taskId);
        if (!sr) return NextResponse.json({ success: false, error: 'Service request not found' }, { status: 404 });
        if (['DISPATCHED', 'COMPLETED', 'CANCELLED'].includes(String(sr.status || '').toUpperCase())) {
          return NextResponse.json({ success: false, error: `Service request is already '${sr.status}'.` }, { status: 400 });
        }
        sr.assignedWarehouseId = whId;
        sr.assignedWarehouseName = sourceName;
        sr.assignedDriverId = resolvedDriverId;
        sr.driverName = resolvedDriverName;
        sr.driverMobile = resolvedDriverMobile;
        sr.vehicleNumber = resolvedVehicle;
        sr.customerOtpCode = taskOtp;
        sr.status = 'DISPATCHED';
        sr.challanNumber = challanNumber;
        destName = sr.customerName || sr.farmerName || 'Farmer';
        destPhone = sr.customerPhone || sr.mobile || '';
        destAddress = sr.village || sr.address || '';
        itemName = sr.serviceName || sr.serviceType || 'Agri Service';
      } else if (taskType === 'POP') {
        let found = false;
        let alreadyDone = false;
        for (const fp of core.farmerProfiles || []) {
          for (const ce of (fp as any).cropEntries || []) {
            const reqs = ce.requirements || [];
            for (let idx = 0; idx < reqs.length; idx++) {
              const pid = `pop-${fp.id}-${ce.id || idx}-${idx}`;
              if (pid === taskId) {
                if (['DISPATCHED', 'COMPLETED'].includes(String(reqs[idx].warehouseStatus || '').toUpperCase())) {
                  alreadyDone = true;
                } else {
                  reqs[idx].assignedWarehouseId = whId;
                  reqs[idx].assignedWarehouseName = sourceName;
                  reqs[idx].warehouseStatus = 'DISPATCHED';
                  reqs[idx].challanNumber = challanNumber;
                  destName = (fp as any).farmerName || (fp as any).name || 'Farmer';
                  destPhone = (fp as any).mobile || (fp as any).phone || '';
                  destAddress = (fp as any).village || (fp as any).district || '';
                  itemName = reqs[idx].productName || reqs[idx].serviceType || 'POP Deliverable';
                  qty = Number(reqs[idx].quantity || 1);
                }
                found = true;
              }
            }
          }
        }
        if (alreadyDone) return NextResponse.json({ success: false, error: 'POP deliverable is already dispatched.' }, { status: 400 });
        if (!found) return NextResponse.json({ success: false, error: 'POP deliverable not found' }, { status: 404 });
      }

      writeDb(core);
      return NextResponse.json({
        success: true,
        message: `${taskType} dispatched with Delivery Challan ${challanNumber}. Customer OTP: ${taskOtp}.`,
        customerOtpCode: taskOtp,
        challan: {
          challanNumber,
          issuedAt: now,
          referenceNumber: taskId,
          destinationType: 'CUSTOMER',
          sourceName,
          destinationName: destName,
          destinationAddress: destAddress,
          destinationPhone: destPhone,
          transportMethod: 'OWN_VEHICLE',
          driverName: resolvedDriverName,
          driverMobile: resolvedDriverMobile,
          vehicleNumber: resolvedVehicle,
          notes: notes || `${taskType} dispatch`,
          items: [{ productName: itemName, quantity: qty }],
        },
      });
    }

    if (action === 'TOGGLE_VENDOR_INVOICE_PAID') {
      const { logId } = body;
      const log: any = (db.adjustmentLogs || []).find((l) => l.id === logId);
      if (!log) return NextResponse.json({ success: false, error: 'Invoice log not found' }, { status: 404 });
      log.paymentStatus = log.paymentStatus === 'PAID' ? 'PENDING' : 'PAID';
      log.paidAt = log.paymentStatus === 'PAID' ? now : undefined;
      writePortalDb(db);
      return NextResponse.json({ success: true, message: `Invoice ${log.invoiceNumber || log.id} marked ${log.paymentStatus}.` });
    }

    // -------------------------------------------------------------------------
    // 12. FACTORY STOCK REQUESTS (WAREHOUSE -> FACTORY HQ -> GRN INCOMING)
    // -------------------------------------------------------------------------
    if (action === 'REQUEST_FACTORY_STOCK') {
      const { warehouseId, items, priority, notes, requestedByUserId, requestedByName } = body;
      if (!warehouseId || !Array.isArray(items) || items.length === 0) {
        return NextResponse.json({ success: false, error: 'Warehouse and at least one product item are required.' }, { status: 400 });
      }
      const whExists = devDb.getWarehouses().some((w) => w.id === warehouseId);
      if (!whExists) {
        return NextResponse.json({ success: false, error: 'Target warehouse not found.' }, { status: 404 });
      }
      for (const it of items) {
        if (!it.productId || !it.variantId || Number(it.requestedQty) <= 0) {
          return NextResponse.json({ success: false, error: 'Every requested item must have a valid product and quantity > 0.' }, { status: 400 });
        }
      }

      if (!db.factoryRequests) db.factoryRequests = [];
      const requestNumber = `FPR-${new Date().getFullYear()}-${String(db.factoryRequests.length + 1).padStart(4, '0')}`;
      const newReq: FactoryStockRequest = {
        id: `freq-${Date.now()}`,
        requestNumber,
        warehouseId,
        warehouseName: getLocationName(db, warehouseId),
        requestedByUserId: requestedByUserId || body.actorStaffId || 'staff',
        requestedByName: requestedByName || actorAuth.actor?.name || 'Warehouse Manager',
        priority: priority === 'URGENT' ? 'URGENT' : 'NORMAL',
        notes: (notes || '').trim(),
        items: items.map((it: any, idx: number) => ({
          id: `fri-${Date.now()}-${idx}`,
          productId: it.productId,
          variantId: it.variantId,
          productName: it.productName || it.productId,
          variantName: it.variantName || 'Standard',
          sku: it.sku || '',
          requestedQty: Math.max(1, Math.floor(Number(it.requestedQty))),
          dispatchedQty: 0,
          receivedGoodQty: 0,
          receivedDamagedQty: 0,
        })),
        status: 'PENDING',
        createdAt: now,
        updatedAt: now,
      };
      db.factoryRequests.unshift(newReq);
      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: `Factory Stock Request ${requestNumber} submitted to Factory HQ.`,
        factoryRequest: newReq,
      });
    }

    if (action === 'DISPATCH_FACTORY_REQUEST') {
      const {
        requestId,
        dispatchedItems,
        batchNumber,
        manufacturingDate,
        expiryDate,
        vehicleNumber,
        driverName,
        driverMobile,
        ewayBillNo,
        factoryNote,
        dispatchedBy,
      } = body;
      if (!db.factoryRequests) db.factoryRequests = [];
      const reqItem = db.factoryRequests.find((r) => r.id === requestId);
      if (!reqItem) return NextResponse.json({ success: false, error: 'Factory stock request not found.' }, { status: 404 });
      if (reqItem.status !== 'PENDING') {
        return NextResponse.json({ success: false, error: `Cannot dispatch: request is already '${reqItem.status}'.` }, { status: 400 });
      }
      if (!driverName?.trim() || !vehicleNumber?.trim()) {
        return NextResponse.json({ success: false, error: 'Driver name and vehicle number are required for Factory Dispatch.' }, { status: 400 });
      }
      if (driverMobile) {
        const phoneCheck = validatePhoneNumber(driverMobile);
        if (!phoneCheck.valid) return NextResponse.json({ success: false, error: phoneCheck.error }, { status: 400 });
      }

      let totalDispatched = 0;
      for (const item of reqItem.items) {
        const override = Array.isArray(dispatchedItems)
          ? dispatchedItems.find((d: any) => d.id === item.id)
          : null;
        const qty = override !== undefined && override !== null
          ? Math.max(0, Math.floor(Number(override.dispatchedQty) || 0))
          : item.requestedQty;
        item.dispatchedQty = qty;
        totalDispatched += qty;
      }
      if (totalDispatched <= 0) {
        return NextResponse.json({ success: false, error: 'Dispatched quantity must be greater than 0.' }, { status: 400 });
      }

      const challanNumber = `FCH-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
      const receiptOtpCode = generateOtp();
      reqItem.status = 'DISPATCHED';
      reqItem.challanNumber = challanNumber;
      reqItem.ewayBillNo = (ewayBillNo || '').trim();
      reqItem.batchNumber = (batchNumber || `FAC-${Date.now().toString().slice(-6)}`).trim();
      reqItem.manufacturingDate = manufacturingDate || new Date().toISOString().slice(0, 10);
      reqItem.expiryDate = expiryDate || '';
      reqItem.vehicleNumber = vehicleNumber.trim();
      reqItem.driverName = driverName.trim();
      reqItem.driverMobile = (driverMobile || '').trim();
      reqItem.factoryNote = (factoryNote || '').trim();
      reqItem.dispatchedBy = dispatchedBy || actorAuth.actor?.name || 'Factory HQ';
      reqItem.dispatchedAt = now;
      reqItem.receiptOtpCode = receiptOtpCode;
      reqItem.updatedAt = now;

      writePortalDb(db);

      const core = readDb();
      const destMeta = (db.warehouseMeta || []).find((m) => m.warehouseId === reqItem.warehouseId);
      const destWh = (core.warehouses || []).find((w) => w.id === reqItem.warehouseId);

      return NextResponse.json({
        success: true,
        message: `Factory Request ${reqItem.requestNumber} dispatched on Challan ${challanNumber}. Ready for GRN in 04. Incoming.`,
        factoryRequest: reqItem,
        receiptOtpCode,
        challan: {
          documentTitle: 'Factory Dispatch Challan',
          challanNumber,
          issuedAt: now,
          referenceNumber: reqItem.requestNumber,
          ewayBillNo: reqItem.ewayBillNo,
          destinationType: 'WAREHOUSE',
          sourceName: 'Agri-Mart Factory HQ / Central Production',
          sourceAddress: 'Central Manufacturing Plant, Industrial Area, Hubballi',
          sourceGstin: '29AABCA1234F1Z5',
          destinationName: reqItem.warehouseName,
          destinationAddress: destWh?.address || destMeta?.shippingAddress || '',
          destinationPhone: destMeta?.operatingContact || destWh?.contactNumber || '',
          destinationGstin: destMeta?.gstin || '',
          transportMethod: 'OWN_VEHICLE',
          driverName: reqItem.driverName,
          driverMobile: reqItem.driverMobile,
          vehicleNumber: reqItem.vehicleNumber,
          notes: `Batch: ${reqItem.batchNumber}${reqItem.manufacturingDate ? ` | Mfg: ${reqItem.manufacturingDate}` : ''}${reqItem.expiryDate ? ` | Exp: ${reqItem.expiryDate}` : ''}${reqItem.factoryNote ? ` | ${reqItem.factoryNote}` : ''}`,
          items: reqItem.items
            .filter((i) => i.dispatchedQty > 0)
            .map((it) => {
              const prod = (core.products || []).find((p) => p.id === it.productId);
              return {
                productName: it.productName,
                variantName: it.variantName,
                sku: it.sku,
                hsnCode: prod?.hsnCode || '',
                unit: prod?.unit || 'piece',
                gstRate: prod?.gstRate || 0,
                quantity: it.dispatchedQty,
              };
            }),
        },
      });
    }

    if (action === 'REJECT_FACTORY_REQUEST') {
      const { requestId, factoryNote } = body;
      if (!db.factoryRequests) db.factoryRequests = [];
      const reqItem = db.factoryRequests.find((r) => r.id === requestId);
      if (!reqItem) return NextResponse.json({ success: false, error: 'Factory stock request not found.' }, { status: 404 });
      if (reqItem.status !== 'PENDING') {
        return NextResponse.json({ success: false, error: `Only pending requests can be rejected (current status: ${reqItem.status}).` }, { status: 400 });
      }
      reqItem.status = 'REJECTED';
      reqItem.factoryNote = (factoryNote || 'Rejected by Factory HQ').trim();
      reqItem.updatedAt = now;
      writePortalDb(db);
      return NextResponse.json({ success: true, message: `Factory Request ${reqItem.requestNumber} rejected.` });
    }

    if (action === 'RECEIVE_FACTORY_REQUEST') {
      const { requestId, otpCode, counts, receiptNotes, receivedBy } = body;
      if (!db.factoryRequests) db.factoryRequests = [];
      const reqItem = db.factoryRequests.find((r) => r.id === requestId);
      if (!reqItem) return NextResponse.json({ success: false, error: 'Factory shipment not found.' }, { status: 404 });
      if (reqItem.status !== 'DISPATCHED') {
        return NextResponse.json({ success: false, error: `Cannot receive: shipment status is '${reqItem.status}'.` }, { status: 400 });
      }
      if (String(otpCode || '').trim() !== String(reqItem.receiptOtpCode || '').trim()) {
        return NextResponse.json({ success: false, error: 'Invalid Factory Receipt OTP.' }, { status: 400 });
      }

      let totalAccepted = 0;
      const parsedLines: { item: any; goodQty: number; damagedQty: number }[] = [];
      for (const item of reqItem.items) {
        if (item.dispatchedQty <= 0) continue;
        const entry = Array.isArray(counts) ? counts.find((c: any) => c.lineId === item.id) : null;
        const goodQty = entry ? Math.max(0, Math.floor(Number(entry.goodQty) || 0)) : item.dispatchedQty;
        const damagedQty = entry ? Math.max(0, Math.floor(Number(entry.damagedQty) || 0)) : 0;
        if (goodQty + damagedQty > item.dispatchedQty) {
          return NextResponse.json(
            {
              success: false,
              error: `Received qty (${goodQty + damagedQty}) exceeds dispatched qty (${item.dispatchedQty}) for ${item.productName}.`,
            },
            { status: 400 }
          );
        }
        totalAccepted += goodQty + damagedQty;
        parsedLines.push({ item, goodQty, damagedQty });
      }
      if (totalAccepted <= 0) {
        return NextResponse.json({ success: false, error: 'Enter at least 1 good or damaged unit to post GRN.' }, { status: 400 });
      }

      const grnNumber = `GRN-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
      const receiverName = receivedBy || actorAuth.actor?.name || 'Warehouse Receiver';
      let anyDamaged = false;

      for (const { item, goodQty, damagedQty } of parsedLines) {
        item.receivedGoodQty = goodQty;
        item.receivedDamagedQty = damagedQty;
        const row = getOrCreateStockRow(db, reqItem.warehouseId, 'WAREHOUSE', item.productId, item.variantId);
        if (goodQty > 0) {
          row.onHand += goodQty;
          row.updatedAt = now;
          syncCoreWarehouseStock(reqItem.warehouseId, item.productId, item.variantId, row.onHand, row.reserved);

          db.adjustmentLogs.unshift({
            id: `fac-in-${Date.now()}-${item.id}`,
            locationId: reqItem.warehouseId,
            locationName: reqItem.warehouseName,
            productId: item.productId,
            variantId: item.variantId,
            productName: item.productName,
            variantName: item.variantName,
            sku: item.sku,
            delta: goodQty,
            balanceAfter: row.onHand,
            type: 'FACTORY_IN',
            stockInMode: 'FACTORY',
            counterpartyName: 'Agri-Mart Factory HQ',
            challanNumber: reqItem.challanNumber,
            batchNumber: reqItem.batchNumber,
            manufacturingDate: reqItem.manufacturingDate,
            expiryDate: reqItem.expiryDate,
            reason: `Factory GRN ${grnNumber} (${reqItem.requestNumber} • Challan ${reqItem.challanNumber})`,
            referenceId: grnNumber,
            performedBy: receiverName,
            createdAt: now,
          });
        }
        if (damagedQty > 0) {
          anyDamaged = true;
          row.held += damagedQty;
          row.updatedAt = now;
          db.adjustmentLogs.unshift({
            id: `fac-dmg-${Date.now()}-${item.id}`,
            locationId: reqItem.warehouseId,
            locationName: reqItem.warehouseName,
            productId: item.productId,
            variantId: item.variantId,
            productName: item.productName,
            variantName: item.variantName,
            sku: item.sku,
            delta: damagedQty,
            balanceAfter: row.onHand,
            type: 'HELD',
            counterpartyName: 'Agri-Mart Factory HQ',
            challanNumber: reqItem.challanNumber,
            reason: `Damaged on Factory GRN ${grnNumber} (${receiptNotes || 'Held for inspection'})`,
            referenceId: grnNumber,
            performedBy: receiverName,
            createdAt: now,
          });
        }
      }

      if (anyDamaged) {
        db.exceptions.unshift({
          id: `ex-fac-${Date.now()}`,
          type: 'DAMAGED_HELD',
          title: `Damaged Goods on Factory GRN ${grnNumber} (${reqItem.requestNumber})`,
          description: `Damaged units received from Factory HQ on Challan ${reqItem.challanNumber}: ${receiptNotes || 'Inspect held units.'}`,
          locationId: reqItem.warehouseId,
          currentHolder: reqItem.warehouseName,
          status: 'OPEN',
          createdAt: now,
          updatedAt: now,
        });
      }

      reconcileWaitingOrdersForLocation(db, reqItem.warehouseId, now);
      reqItem.status = 'RECEIVED';
      reqItem.grnNumber = grnNumber;
      reqItem.receivedBy = receiverName;
      reqItem.receivedAt = now;
      reqItem.receiptNotes = (receiptNotes || '').trim();
      reqItem.updatedAt = now;
      writePortalDb(db);
      try { await revalidateFrontendPath('/shop'); } catch {}

      return NextResponse.json({
        success: true,
        message: `Factory Shipment ${reqItem.requestNumber} received as ${grnNumber}. Warehouse stock updated.`,
        factoryRequest: reqItem,
      });
    }

    // -------------------------------------------------------------------------
    // 13. OUTBOUND DISPATCH TO VENDORS (B2B SALE / RETURN TO VENDOR - RTV)
    // -------------------------------------------------------------------------
    if (action === 'CREATE_VENDOR_OUTBOUND') {
      const {
        sourceWarehouseId,
        vendorId,
        dispatchType,
        transportMethod,
        vehicleNumber,
        driverName,
        driverMobile,
        carrierId,
        waybillNumber,
        ewayBillNo,
        invoiceReference,
        notes,
        items,
        createdBy,
      } = body;

      if (!sourceWarehouseId || !vendorId || !Array.isArray(items) || items.length === 0) {
        return NextResponse.json({ success: false, error: 'Source warehouse, vendor, and at least one item are required.' }, { status: 400 });
      }
      const vendor = (db.vendors || []).find((v) => v.id === vendorId);
      if (!vendor) return NextResponse.json({ success: false, error: 'Selected vendor not found.' }, { status: 404 });
      if (!vendor.isActive) return NextResponse.json({ success: false, error: 'Cannot outbound stock to an inactive vendor.' }, { status: 400 });

      const tMethod: 'OWN_VEHICLE' | 'DELIVERY_PARTNER' =
        transportMethod === 'DELIVERY_PARTNER' ? 'DELIVERY_PARTNER' : 'OWN_VEHICLE';
      if (tMethod === 'OWN_VEHICLE' && (!driverName?.trim() || !vehicleNumber?.trim())) {
        return NextResponse.json({ success: false, error: 'Driver name and vehicle number are required for Own Vehicle outbound.' }, { status: 400 });
      }
      if (driverMobile) {
        const phoneCheck = validatePhoneNumber(driverMobile);
        if (!phoneCheck.valid) return NextResponse.json({ success: false, error: phoneCheck.error }, { status: 400 });
      }

      const sourceName = getLocationName(db, sourceWarehouseId);
      const core = readDb();

      // Validate quantities & stock availability across ALL items first
      const validatedItems: VendorOutboundDispatch['items'] = [];
      for (let idx = 0; idx < items.length; idx++) {
        const it = items[idx];
        const qty = Math.floor(Number(it.quantity) || 0);
        if (!it.productId || !it.variantId || qty <= 0) {
          return NextResponse.json({ success: false, error: 'Every outbound item must have quantity > 0.' }, { status: 400 });
        }
        const row = getOrCreateStockRow(db, sourceWarehouseId, 'WAREHOUSE', it.productId, it.variantId);
        const available = Math.max(0, row.onHand - row.reserved);
        if (available < qty) {
          return NextResponse.json(
            {
              success: false,
              error: `Insufficient available stock at ${sourceName} for ${it.productName || it.productId}: available ${available}, requested ${qty}.`,
            },
            { status: 400 }
          );
        }
        const prod = (core.products || []).find((p) => p.id === it.productId);
        validatedItems.push({
          id: `voi-${Date.now()}-${idx}`,
          productId: it.productId,
          variantId: it.variantId,
          productName: it.productName || prod?.name || it.productId,
          variantName: it.variantName || 'Standard',
          sku: it.sku || prod?.sku || '',
          hsnCode: prod?.hsnCode || '',
          unit: prod?.unit || 'piece',
          gstRate: prod?.gstRate || 0,
          quantity: qty,
          unitPrice: Math.max(0, Number(it.unitPrice ?? prod?.price ?? 0)),
        });
      }

      if (!db.vendorOutbounds) db.vendorOutbounds = [];
      const dType: 'B2B_SALE' | 'RETURN_TO_VENDOR' =
        dispatchType === 'RETURN_TO_VENDOR' ? 'RETURN_TO_VENDOR' : 'B2B_SALE';
      const prefix = dType === 'RETURN_TO_VENDOR' ? 'RTV' : 'VOD';
      const dispatchNumber = `${prefix}-${new Date().getFullYear()}-${String(db.vendorOutbounds.length + 1).padStart(4, '0')}`;
      const challanNumber = `${dType === 'RETURN_TO_VENDOR' ? 'RTVDC' : 'VDC'}-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
      const carrier = tMethod === 'DELIVERY_PARTNER' ? db.carriers.find((c) => c.id === carrierId) : null;
      const awb = tMethod === 'DELIVERY_PARTNER' ? (waybillNumber?.trim() || `AWB-${Date.now().toString().slice(-8)}`) : '';
      const operatorName = createdBy || actorAuth.actor?.name || 'Warehouse Dispatcher';

      // Deduct stock & post movement ledger entries
      for (const item of validatedItems) {
        const row = getOrCreateStockRow(db, sourceWarehouseId, 'WAREHOUSE', item.productId, item.variantId);
        row.onHand = Math.max(0, row.onHand - item.quantity);
        row.updatedAt = now;
        syncCoreWarehouseStock(sourceWarehouseId, item.productId, item.variantId, row.onHand, row.reserved);

        db.adjustmentLogs.unshift({
          id: `vout-${Date.now()}-${item.id}`,
          locationId: sourceWarehouseId,
          locationName: sourceName,
          productId: item.productId,
          variantId: item.variantId,
          productName: item.productName,
          variantName: item.variantName,
          sku: item.sku,
          delta: -item.quantity,
          balanceAfter: row.onHand,
          type: dType === 'RETURN_TO_VENDOR' ? 'VENDOR_RETURN' : 'VENDOR_OUT',
          vendorId: vendor.id,
          vendorName: vendor.name,
          counterpartyName: vendor.name,
          challanNumber,
          invoiceNumber: invoiceReference?.trim() || undefined,
          reason:
            dType === 'RETURN_TO_VENDOR'
              ? `Return to Vendor (RTV) → ${vendor.name} (${dispatchNumber} • ${challanNumber})`
              : `Outbound B2B Dispatch → ${vendor.name} (${dispatchNumber} • ${challanNumber})`,
          referenceId: dispatchNumber,
          performedBy: operatorName,
          createdAt: now,
        });
      }

      const totalAmount = validatedItems.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
      const vendorAddr = [vendor.address, vendor.city, vendor.state, vendor.pincode].filter(Boolean).join(', ');
      const newOutbound: VendorOutboundDispatch = {
        id: `vob-${Date.now()}`,
        dispatchNumber,
        dispatchType: dType,
        sourceWarehouseId,
        sourceWarehouseName: sourceName,
        vendorId: vendor.id,
        vendorName: vendor.name,
        vendorGstin: vendor.gstin || '',
        vendorAddress: vendorAddr,
        vendorPhone: vendor.phone || '',
        transportMethod: tMethod,
        vehicleNumber: tMethod === 'OWN_VEHICLE' ? vehicleNumber.trim() : '',
        driverName: tMethod === 'OWN_VEHICLE' ? driverName.trim() : '',
        driverMobile: tMethod === 'OWN_VEHICLE' ? (driverMobile || '').trim() : '',
        carrierId: carrier?.id || '',
        carrierName: carrier?.name || (tMethod === 'DELIVERY_PARTNER' ? 'Delivery Partner' : ''),
        waybillNumber: awb,
        ewayBillNo: (ewayBillNo || '').trim(),
        challanNumber,
        invoiceReference: (invoiceReference || '').trim(),
        items: validatedItems,
        totalAmount,
        status: 'DISPATCHED',
        notes: (notes || '').trim(),
        createdBy: operatorName,
        dispatchedAt: now,
        createdAt: now,
        updatedAt: now,
      };

      db.vendorOutbounds.unshift(newOutbound);
      writePortalDb(db);
      try { await revalidateFrontendPath('/shop'); } catch {}

      const srcMeta = (db.warehouseMeta || []).find((m) => m.warehouseId === sourceWarehouseId);
      const srcWh = (core.warehouses || []).find((w) => w.id === sourceWarehouseId);

      return NextResponse.json({
        success: true,
        message: `${dType === 'RETURN_TO_VENDOR' ? 'Return to Vendor' : 'Outbound Dispatch'} ${dispatchNumber} created with Challan ${challanNumber}.`,
        vendorOutbound: newOutbound,
        challan: {
          documentTitle: dType === 'RETURN_TO_VENDOR' ? 'Return-to-Vendor (RTV) Challan' : 'Vendor Outbound Delivery Challan',
          challanNumber,
          issuedAt: now,
          referenceNumber: dispatchNumber,
          ewayBillNo: newOutbound.ewayBillNo,
          destinationType: 'VENDOR',
          sourceName,
          sourceAddress: srcWh?.address || srcMeta?.shippingAddress || '',
          sourceGstin: srcMeta?.gstin || '',
          destinationName: vendor.name,
          destinationAddress: vendorAddr,
          destinationPhone: vendor.phone || '',
          destinationGstin: vendor.gstin || '',
          transportMethod: tMethod,
          driverName: newOutbound.driverName,
          driverMobile: newOutbound.driverMobile,
          vehicleNumber: newOutbound.vehicleNumber,
          carrierName: newOutbound.carrierName,
          waybillNumber: newOutbound.waybillNumber,
          notes: [
            dType === 'RETURN_TO_VENDOR' ? 'Return to Supplier (RTV)' : 'B2B Outbound Supply to Vendor/Dealer',
            newOutbound.invoiceReference ? `Ref/Inv: ${newOutbound.invoiceReference}` : '',
            newOutbound.notes || '',
          ]
            .filter(Boolean)
            .join(' • '),
          items: validatedItems.map((it) => ({
            productName: it.productName,
            variantName: it.variantName,
            sku: it.sku,
            hsnCode: it.hsnCode,
            unit: it.unit,
            gstRate: it.gstRate,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
          })),
        },
      });
    }

    if (action === 'CONFIRM_VENDOR_OUTBOUND_DELIVERY') {
      const { dispatchId, deliveredBy } = body;
      if (!db.vendorOutbounds) db.vendorOutbounds = [];
      const disp = db.vendorOutbounds.find((d) => d.id === dispatchId);
      if (!disp) return NextResponse.json({ success: false, error: 'Vendor outbound dispatch not found.' }, { status: 404 });
      if (disp.status !== 'DISPATCHED') {
        return NextResponse.json({ success: false, error: `Cannot confirm delivery: current status is '${disp.status}'.` }, { status: 400 });
      }
      disp.status = 'DELIVERED';
      disp.deliveredAt = now;
      disp.deliveredBy = deliveredBy || actorAuth.actor?.name || 'Warehouse Staff';
      disp.updatedAt = now;
      writePortalDb(db);
      return NextResponse.json({ success: true, message: `Vendor outbound ${disp.dispatchNumber} marked Delivered.` });
    }

    if (action === 'CANCEL_VENDOR_OUTBOUND') {
      const { dispatchId, reason, performedBy } = body;
      if (!db.vendorOutbounds) db.vendorOutbounds = [];
      const disp = db.vendorOutbounds.find((d) => d.id === dispatchId);
      if (!disp) return NextResponse.json({ success: false, error: 'Vendor outbound dispatch not found.' }, { status: 404 });
      if (disp.status !== 'DISPATCHED') {
        return NextResponse.json({ success: false, error: `Only DISPATCHED outbounds can be cancelled (current status: ${disp.status}).` }, { status: 400 });
      }

      const operatorName = performedBy || actorAuth.actor?.name || 'Warehouse Manager';
      for (const item of disp.items) {
        const row = getOrCreateStockRow(db, disp.sourceWarehouseId, 'WAREHOUSE', item.productId, item.variantId);
        row.onHand += item.quantity;
        row.updatedAt = now;
        syncCoreWarehouseStock(disp.sourceWarehouseId, item.productId, item.variantId, row.onHand, row.reserved);

        db.adjustmentLogs.unshift({
          id: `vcan-${Date.now()}-${item.id}`,
          locationId: disp.sourceWarehouseId,
          locationName: disp.sourceWarehouseName,
          productId: item.productId,
          variantId: item.variantId,
          productName: item.productName,
          variantName: item.variantName,
          sku: item.sku,
          delta: item.quantity,
          balanceAfter: row.onHand,
          type: 'ADJUST',
          vendorId: disp.vendorId,
          vendorName: disp.vendorName,
          counterpartyName: disp.vendorName,
          challanNumber: disp.challanNumber,
          reason: `Cancelled Vendor Outbound ${disp.dispatchNumber} — stock restored (${reason || 'Cancelled'})`,
          referenceId: disp.dispatchNumber,
          performedBy: operatorName,
          createdAt: now,
        });
      }

      disp.status = 'CANCELLED';
      disp.notes = [disp.notes, `Cancelled: ${reason || 'Cancelled by warehouse'}`].filter(Boolean).join(' | ');
      disp.updatedAt = now;
      writePortalDb(db);
      try { await revalidateFrontendPath('/shop'); } catch {}
      return NextResponse.json({ success: true, message: `Vendor outbound ${disp.dispatchNumber} cancelled and stock restored.` });
    }

    return NextResponse.json({ success: false, error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
