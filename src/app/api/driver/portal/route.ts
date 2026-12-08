import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/dev-db';
import { revalidateFrontendPath } from '@/lib/revalidation-dispatcher';
import {
  findDriverByCredentials,
  getDriverPortalState,
  getOrCreateStockRow,
  readPortalDb,
  reconcileWaitingOrdersForLocation,
  syncCoreWarehouseStock,
  writePortalDb,
} from '@/lib/warehouse-portal-store';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const driverId = searchParams.get('driverId');
    const warehouseId = searchParams.get('warehouseId') || undefined;
    if (!driverId) {
      return NextResponse.json({ success: false, error: 'driverId is required' }, { status: 400 });
    }
    const state = getDriverPortalState(driverId, warehouseId);
    if (!state) {
      return NextResponse.json({ success: false, error: 'Driver profile not found' }, { status: 404 });
    }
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

    const now = new Date().toISOString();

    if (action === 'LOGIN') {
      const { loginId, password } = body;
      if (!String(loginId || '').trim() || !String(password || '').trim()) {
        return NextResponse.json({ success: false, error: 'Driver Login ID / Mobile and Password are required.' }, { status: 400 });
      }
      const match = findDriverByCredentials(loginId, password);
      if (!match) {
        return NextResponse.json({ success: false, error: 'Invalid Driver Login ID or Password.' }, { status: 401 });
      }
      const state = getDriverPortalState(match.driver.id, match.warehouseId);
      return NextResponse.json({
        success: true,
        message: `Signed in as ${match.driver.name}`,
        ...state,
      });
    }

    if (action === 'GENERATE_DRIVER_REG_OTP') {
      const { name, phone, address } = body;
      const digitsPhone = String(phone || '').replace(/\D/g, '').slice(-10);
      if (!String(name || '').trim() || digitsPhone.length < 10) {
        return NextResponse.json(
          { success: false, error: 'Driver name and 10-digit Phone Number are required to generate OTP.' },
          { status: 400 }
        );
      }
      const otpCode = String(Math.floor(100000 + Math.random() * 900000));
      return NextResponse.json({
        success: true,
        otpCode,
        phone: digitsPhone,
        address: String(address || '').trim(),
        message: `OTP ${otpCode} generated for ${name} (${digitsPhone}).`,
      });
    }

    if (action === 'SAVE_DRIVER_CREDENTIALS') {
      const { warehouseId, driverId: editDriverId, name, phone, address, vehicleNo, licenseNo, loginId, password, autoGenerate } = body;
      const cleanPhone = String(phone || '').trim();
      const digitsPhone = cleanPhone.replace(/\D/g, '').slice(-10);
      if (!String(name || '').trim() || digitsPhone.length < 10) {
        return NextResponse.json(
          { success: false, error: 'Driver name and a valid 10-digit Phone Number are required.' },
          { status: 400 }
        );
      }
      const resolvedLoginId = String(loginId || '').trim() || digitsPhone;
      const generatedPassword =
        String(password || '').trim() ||
        (autoGenerate ? `DRV${digitsPhone.slice(-4)}@${Math.floor(10 + Math.random() * 89)}` : 'driver@123');
      const db = readPortalDb();
      const targetWhId = warehouseId || 'wh-hubballi';
      let meta = db.warehouseMeta.find((m) => m.warehouseId === targetWhId);
      if (!meta) {
        meta = { warehouseId: targetWhId, tier: 'BRANCH', drivers: [] } as any;
        db.warehouseMeta.push(meta!);
      }
      if (!Array.isArray(meta!.drivers)) meta!.drivers = [];

      if (editDriverId) {
        const idx = meta!.drivers.findIndex((d) => d.id === editDriverId);
        if (idx >= 0) {
          meta!.drivers[idx] = {
            ...meta!.drivers[idx],
            name: String(name).trim(),
            phone: cleanPhone,
            address: String(address || meta!.drivers[idx].address || '').trim(),
            vehicleNo: String(vehicleNo || '').trim(),
            licenseNo: String(licenseNo || '').trim(),
            loginId: resolvedLoginId,
            ...(String(password || '').trim() ? { password: String(password).trim() } : {}),
          };
          writePortalDb(db);
          return NextResponse.json({
            success: true,
            credentials: {
              loginId: resolvedLoginId,
              phone: digitsPhone,
              password: meta!.drivers[idx].password || 'driver@123',
            },
            message: `Updated credentials for ${name} (Login: ${resolvedLoginId} / Phone: ${digitsPhone}).`,
          });
        }
      }

      const newDrv = {
        id: `drv-${Date.now()}`,
        name: String(name).trim(),
        phone: cleanPhone,
        address: String(address || '').trim(),
        vehicleNo: String(vehicleNo || '').trim(),
        licenseNo: String(licenseNo || '').trim(),
        loginId: resolvedLoginId,
        password: generatedPassword,
      };
      meta!.drivers.push(newDrv);
      writePortalDb(db);
      return NextResponse.json({
        success: true,
        driver: newDrv,
        credentials: {
          loginId: newDrv.loginId,
          phone: digitsPhone,
          password: newDrv.password,
        },
        message: `Created driver ${name} — Login with Phone ${digitsPhone} & Password "${newDrv.password}".`,
      });
    }

    if (action === 'DELETE_DRIVER') {
      const { driverId: targetDriverId } = body;
      if (!targetDriverId) {
        return NextResponse.json({ success: false, error: 'driverId is required.' }, { status: 400 });
      }
      const db = readPortalDb();
      let removed = false;
      for (const meta of db.warehouseMeta || []) {
        const before = (meta.drivers || []).length;
        meta.drivers = (meta.drivers || []).filter((d) => d.id !== targetDriverId);
        if (meta.drivers.length < before) removed = true;
      }
      if (!removed) {
        return NextResponse.json({ success: false, error: 'Driver not found.' }, { status: 404 });
      }
      writePortalDb(db);
      return NextResponse.json({ success: true, message: 'Driver removed.' });
    }

    const db = readPortalDb();
    const { driverId } = body;
    if (!driverId) {
      return NextResponse.json({ success: false, error: 'driverId is required for authenticated driver actions.' }, { status: 401 });
    }

    // Locate driver profile across warehouses (or allow Super Admin session)
    let driverObj: any =
      driverId === 'super-admin'
        ? { id: 'super-admin', name: 'Central Operations Admin', phone: '9480100001', vehicleNo: 'ALL FLEET', isSuperAdmin: true }
        : null;
    if (!driverObj) {
      for (const meta of db.warehouseMeta || []) {
        const found = (meta.drivers || []).find((d) => d.id === driverId);
        if (found) {
          driverObj = found;
          break;
        }
      }
    }
    if (!driverObj) {
      return NextResponse.json({ success: false, error: 'Driver account not found.' }, { status: 404 });
    }
    const driverPhoneNorm = String(driverObj.phone || '').replace(/\D/g, '').slice(-10);

    // -------------------------------------------------------------------------
    // JOB 1: UPLOAD RECEIVED SIGNED CHALLAN FOR STOCK TRANSFER (WH -> WH / FRANCHISEE)
    // -------------------------------------------------------------------------
    if (action === 'DRIVER_UPLOAD_SIGNED_CHALLAN') {
      const { transferId, groupId, signedCopyAttachment, receivedByName, notes } = body;
      if (!transferId || !groupId) {
        return NextResponse.json({ success: false, error: 'transferId and groupId are required.' }, { status: 400 });
      }
      if (!String(signedCopyAttachment || '').trim()) {
        return NextResponse.json({ success: false, error: 'Please attach the signed received challan copy.' }, { status: 400 });
      }

      const transfer = db.transfers.find((t) => t.id === transferId);
      const grp = transfer?.groups.find((g) => g.id === groupId);
      if (!transfer || !grp) {
        return NextResponse.json({ success: false, error: 'Transfer trip not found.' }, { status: 404 });
      }

      // Strict Driver Ownership Guard (403)
      const ownsById = grp.assignedDriverId === driverObj.id;
      const ownsByPhone =
        !grp.assignedDriverId &&
        driverPhoneNorm &&
        String(grp.driverMobile || '').replace(/\D/g, '').slice(-10) === driverPhoneNorm;
      if (!ownsById && !ownsByPhone) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: this stock transfer trip is not assigned to you.' },
          { status: 403 }
        );
      }

      if (grp.status === 'RECEIVED') {
        return NextResponse.json({ success: false, error: 'This transfer trip has already been marked delivered and cleared.' }, { status: 400 });
      }
      if (!['IN_TRANSIT', 'PENDING_SIGNED_COPY', 'PARTIAL_RECEIPT'].includes(grp.status)) {
        return NextResponse.json(
          { success: false, error: `Cannot upload delivery challan while transfer status is '${grp.status}'.` },
          { status: 400 }
        );
      }

      if (grp.challan) {
        grp.challan.signedCopyAttachment = String(signedCopyAttachment).trim();
        grp.challan.signedByName = String(receivedByName || grp.destinationName).trim();
        grp.challan.signedByRole = 'DRIVER_POD_UPLOAD';
        grp.challan.signedAt = now;
      }
      grp.driverSignedChallanUploaded = true;
      grp.driverDeliveredAt = now;

      // Credit remaining uncredited packed quantities to destination location stock (clears custody!)
      for (const item of grp.items) {
        const alreadyAccounted = (item.receivedGoodQty || 0) + (item.receivedDamagedQty || 0);
        const remainingToCredit =
          grp.status === 'PENDING_SIGNED_COPY'
            ? item.receivedGoodQty // Units were counted but held awaiting signed copy!
            : Math.max(0, (item.packedQty || item.requestedQty) - alreadyAccounted);

        if (grp.status !== 'PENDING_SIGNED_COPY') {
          item.receivedGoodQty = (item.receivedGoodQty || 0) + remainingToCredit;
        }

        if (remainingToCredit > 0) {
          const destRow = getOrCreateStockRow(
            db,
            grp.destinationId,
            grp.destinationKind,
            item.productId,
            item.variantId
          );
          destRow.onHand += remainingToCredit;
          destRow.updatedAt = now;
          if (grp.destinationKind === 'WAREHOUSE') {
            syncCoreWarehouseStock(grp.destinationId, item.productId, item.variantId, destRow.onHand, destRow.reserved);
          }

          db.adjustmentLogs.unshift({
            id: `drv-trf-in-${Date.now()}-${item.id}`,
            locationId: grp.destinationId,
            locationName: grp.destinationName,
            productId: item.productId,
            variantId: item.variantId,
            productName: item.productName,
            variantName: item.variantName,
            sku: item.sku,
            delta: remainingToCredit,
            balanceAfter: destRow.onHand,
            type: 'TRANSFER_IN',
            counterpartyName: transfer.sourceWarehouseName,
            challanNumber: grp.challan?.challanNumber,
            reason: `Driver POD Signed Challan uploaded (${String(signedCopyAttachment).trim()}) for ${transfer.transferNumber}${notes ? ` — ${notes}` : ''}`,
            referenceId: transfer.transferNumber,
            performedBy: `Driver: ${driverObj.name}`,
            createdAt: now,
          });
        }
      }

      grp.status = 'RECEIVED';
      grp.receipts.unshift({
        id: `rcp-drv-${Date.now()}`,
        receiptNumber: `POD-${Date.now().toString().slice(-6)}`,
        transferId: transfer.id,
        groupId: grp.id,
        locationId: grp.destinationId,
        locationName: grp.destinationName,
        receiverUserId: driverObj.id,
        receiverName: String(receivedByName || driverObj.name).trim(),
        receiverRole: 'DRIVER_CHALLAN_POD',
        receiptOtpVerified: true,
        signedCopyAttached: true,
        signedCopyAttachment: String(signedCopyAttachment).trim(),
        notes: String(notes || 'Signed challan uploaded via Driver Portal').trim(),
        lines: grp.items.map((it) => ({
          lineId: it.id,
          productName: it.productName,
          variantName: it.variantName,
          goodQty: it.receivedGoodQty,
          damagedQty: it.receivedDamagedQty || 0,
          orderId: it.orderId,
        })),
        status: 'CONFIRMED',
        createdAt: now,
      });

      // Auto-resolve any PENDING_SIGNED_COPY exceptions on this transfer group
      for (const ex of db.exceptions || []) {
        if (ex.transferId === transfer.id && ex.groupId === grp.id && ex.type === 'PENDING_SIGNED_COPY' && ex.status !== 'RESOLVED') {
          ex.status = 'RESOLVED';
          ex.resolutionNote = `Signed challan uploaded by Driver ${driverObj.name} (${String(signedCopyAttachment).trim()})`;
          ex.updatedAt = now;
        }
      }

      // If transfer linked to a Franchisee/WH stock request (STR), mark it RECEIVED
      for (const req of db.stockRequests || []) {
        if (req.linkedTransferId === transfer.id && req.status !== 'RECEIVED') {
          req.status = 'RECEIVED';
          req.updatedAt = now;
        }
      }

      // Auto-unblock any WAITING_FOR_STOCK orders assigned to the destination now that stock arrived!
      const unblockedOrders = reconcileWaitingOrdersForLocation(db, grp.destinationId, now);

      transfer.updatedAt = now;
      writePortalDb(db);
      try { await revalidateFrontendPath('/shop'); } catch {}

      return NextResponse.json({
        success: true,
        unblockedOrders,
        message:
          unblockedOrders.length > 0
            ? `Signed challan uploaded for ${transfer.transferNumber}. Stock cleared at ${grp.destinationName} and ${unblockedOrders.length} waiting order(s) unlocked for dispatch.`
            : `Signed challan uploaded for ${transfer.transferNumber}. Delivery confirmed & stock cleared at ${grp.destinationName}.`,
      });
    }

    // -------------------------------------------------------------------------
    // JOB 2B: CLAIM NEARBY UNASSIGNED ORDER FOR DELIVERY
    // -------------------------------------------------------------------------
    if (action === 'CLAIM_NEARBY_ORDER') {
      const { orderId } = body;
      if (!orderId) {
        return NextResponse.json({ success: false, error: 'orderId is required.' }, { status: 400 });
      }
      const core = readDb();
      const ord = (core.orders || []).find((o: any) => o.id === orderId);
      if (!ord) {
        return NextResponse.json({ success: false, error: 'Order not found.' }, { status: 404 });
      }
      let ful = db.orderFulfillments.find((f) => f.orderId === orderId);
      if (!ful) {
        ful = {
          id: `ful-${Date.now()}`,
          orderId: ord.id,
          orderNumber: ord.orderNumber,
          sourceLocationId: ord.assignedWarehouseId || 'wh-hubballi',
          sourceLocationKind: 'WAREHOUSE',
          fulfillmentMode: 'DIRECT_TO_CUSTOMER',
          status: 'OUT_FOR_DELIVERY',
          customerOtpCode: String(Math.floor(100000 + Math.random() * 900000)),
          customerOtpVerified: false,
          legs: [],
          createdAt: now,
          updatedAt: now,
        } as any;
        db.orderFulfillments.push(ful!);
      }
      ful!.assignedDriverId = driverObj.id;
      ful!.driverName = driverObj.name;
      ful!.driverMobile = driverObj.phone;
      ful!.vehicleNumber = driverObj.vehicleNo || '';
      if (ful!.status === 'PENDING' || ful!.status === 'READY_FOR_DISPATCH' || ful!.status === 'ALLOCATED') {
        ful!.status = 'OUT_FOR_DELIVERY';
      }
      ful!.updatedAt = now;
      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: `Order #${ord.orderNumber} assigned to you for delivery.`,
      });
    }

    // -------------------------------------------------------------------------
    // JOB 2A: TRIGGER CUSTOMER DELIVERY OTP (SAVES OTP + NOTIFIES CUSTOMER ACCOUNT)
    // -------------------------------------------------------------------------
    if (action === 'TRIGGER_CUSTOMER_OTP') {
      const { taskType = 'ORDER', orderId, taskId } = body;
      const core = readDb();
      const otpCode = String(Math.floor(100000 + Math.random() * 900000));
      let targetUserId = '';
      let refLabel = '';

      if (taskType === 'RENTAL') {
        const rb = (core.rentalBookings || []).find((r: any) => r.id === (taskId || orderId));
        if (!rb) return NextResponse.json({ success: false, error: 'Rental booking not found.' }, { status: 404 });
        (rb as any).customerOtpCode = otpCode;
        targetUserId = String((rb as any).userId || '');
        refLabel = `Rental #${(rb as any).bookingNumber || (rb as any).bookingCode || rb.id}`;
        writeDb(core);
      } else if (taskType === 'SERVICE') {
        const sr = (core.serviceRequests || []).find((s: any) => s.id === (taskId || orderId));
        if (!sr) return NextResponse.json({ success: false, error: 'Service request not found.' }, { status: 404 });
        (sr as any).customerOtpCode = otpCode;
        targetUserId = String((sr as any).userId || '');
        refLabel = `Service #${(sr as any).requestNumber || (sr as any).requestCode || sr.id}`;
        writeDb(core);
      } else {
        const targetOrderId = orderId || taskId;
        const ful = db.orderFulfillments.find((f) => f.orderId === targetOrderId);
        if (!ful) {
          return NextResponse.json({ success: false, error: 'Order fulfillment record not found.' }, { status: 404 });
        }
        ful.customerOtpCode = otpCode;
        ful.updatedAt = now;
        writePortalDb(db);
        const ord = (core.orders || []).find((o: any) => o.id === targetOrderId);
        targetUserId = String(ord?.userId || '');
        refLabel = `Order #${ful.orderNumber || targetOrderId}`;
      }

      if (targetUserId) {
        if (!Array.isArray((core as any).notifications)) (core as any).notifications = [];
        (core as any).notifications.unshift({
          id: `ntf-${Date.now()}`,
          userId: targetUserId,
          title: `Delivery OTP for ${refLabel}`,
          message: `Your 6-digit Delivery Verification OTP is ${otpCode}. Share this with your driver upon receiving the delivery.`,
          type: 'DELIVERY_OTP',
          isRead: false,
          createdAt: now,
        });
        writeDb(core);
      }

      return NextResponse.json({
        success: true,
        otpCode,
        message: `Delivery OTP triggered and sent to customer account (${refLabel}).`,
      });
    }

    // -------------------------------------------------------------------------
    // JOB 2: DIRECT-TO-CUSTOMER DELIVERY VIA CUSTOMER OTP (ORDERS / RENTALS / SERVICES)
    // -------------------------------------------------------------------------
    if (action === 'DRIVER_VERIFY_CUSTOMER_OTP') {
      const { taskType = 'ORDER', orderId, taskId, otpCode } = body;
      const enteredOtp = String(otpCode || '').trim();
      if (!enteredOtp) {
        return NextResponse.json({ success: false, error: 'Please enter the 6-digit Customer OTP.' }, { status: 400 });
      }

      const core = readDb();

      if (taskType === 'RENTAL') {
        const rb = (core.rentalBookings || []).find((r: any) => r.id === (taskId || orderId));
        if (!rb) return NextResponse.json({ success: false, error: 'Rental booking not found.' }, { status: 404 });
        if ((rb as any).assignedDriverId !== driverObj.id) {
          return NextResponse.json({ success: false, error: 'Forbidden: this rental delivery is not assigned to you.' }, { status: 403 });
        }
        if (rb.status === 'DELIVERED' || rb.status === 'COMPLETED') {
          return NextResponse.json({ success: false, error: 'Rental booking is already delivered.' }, { status: 400 });
        }
        const expected = String((rb as any).customerOtpCode || '').trim();
        if (expected && enteredOtp !== expected) {
          return NextResponse.json({ success: false, error: 'Invalid Customer OTP for rental delivery.' }, { status: 400 });
        }
        rb.status = 'DELIVERED' as any;
        (rb as any).deliveredAt = now;
        (rb as any).deliveredByDriver = driverObj.name;
        writeDb(core);
        return NextResponse.json({ success: true, message: `Rental delivery verified via Customer OTP and marked DELIVERED.` });
      }

      if (taskType === 'SERVICE') {
        const sr = (core.serviceRequests || []).find((s: any) => s.id === (taskId || orderId));
        if (!sr) return NextResponse.json({ success: false, error: 'Service request not found.' }, { status: 404 });
        if ((sr as any).assignedDriverId !== driverObj.id) {
          return NextResponse.json({ success: false, error: 'Forbidden: this service job is not assigned to you.' }, { status: 403 });
        }
        if (sr.status === 'COMPLETED') {
          return NextResponse.json({ success: false, error: 'Service job is already completed.' }, { status: 400 });
        }
        const expected = String((sr as any).customerOtpCode || '').trim();
        if (expected && enteredOtp !== expected) {
          return NextResponse.json({ success: false, error: 'Invalid Customer OTP for service completion.' }, { status: 400 });
        }
        sr.status = 'COMPLETED' as any;
        (sr as any).completedAt = now;
        (sr as any).deliveredByDriver = driverObj.name;
        writeDb(core);
        return NextResponse.json({ success: true, message: `Service request verified via Customer OTP and marked COMPLETED.` });
      }

      // Default: E-Commerce Customer Order
      const targetOrderId = orderId || taskId;
      const ful = db.orderFulfillments.find((f) => f.orderId === targetOrderId);
      if (!ful) {
        return NextResponse.json({ success: false, error: 'Order fulfillment record not found.' }, { status: 404 });
      }

      // Strict Driver Ownership Guard (403)
      const leg = ful.legs?.[0] as any;
      const ownsById = ful.assignedDriverId === driverObj.id;
      const ownsByPhone =
        !ful.assignedDriverId &&
        driverPhoneNorm &&
        String(ful.driverMobile || leg?.driverMobile || '').replace(/\D/g, '').slice(-10) === driverPhoneNorm;
      if (!ownsById && !ownsByPhone) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: this customer order is not assigned to you.' },
          { status: 403 }
        );
      }

      if (ful.status === 'DELIVERED') {
        return NextResponse.json({ success: false, error: 'Order is already marked DELIVERED.' }, { status: 400 });
      }
      if (ful.status === 'CANCELLED') {
        return NextResponse.json({ success: false, error: 'Cannot deliver a cancelled order.' }, { status: 400 });
      }
      if (String(ful.customerOtpCode || '').trim() !== enteredOtp) {
        return NextResponse.json({ success: false, error: 'Invalid 6-digit Customer OTP. Please re-verify with customer.' }, { status: 400 });
      }

      ful.customerOtpVerified = true;
      ful.status = 'DELIVERED';
      ful.deliveredAt = now;
      ful.deliveryReceiptNumber = ful.deliveryReceiptNumber || `DR-${Date.now().toString().slice(-6)}`;
      ful.updatedAt = now;
      if (ful.legs?.[0]) {
        ful.legs[0].status = 'DELIVERED';
      }

      const ordIdx = (core.orders || []).findIndex((o: any) => o.id === targetOrderId);
      if (ordIdx >= 0) {
        core.orders[ordIdx].status = 'DELIVERED';
        core.orders[ordIdx].updatedAt = now;
        writeDb(core);
      }

      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: `Order #${ful.orderNumber} verified with Customer OTP and marked DELIVERED (${ful.deliveryReceiptNumber}).`,
      });
    }

    return NextResponse.json({ success: false, error: `Unsupported driver action: ${action}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
