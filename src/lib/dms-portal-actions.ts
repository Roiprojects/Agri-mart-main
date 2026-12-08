import { NextResponse } from 'next/server';
import { devDb, readDb, writeDb } from './dev-db';
import { revalidateFrontendPath } from './revalidation-dispatcher';
import { validatePhoneNumber } from './validation';
import {
  calculateDefaultEwayBillValidity,
  classifyShelfBucket,
  computeLineGst,
  extractStateCode,
  generateAckNumber,
  generateEwayBillNumber,
  generateIrnHash,
  isInterStateSupply,
  isInvoiceEditLocked,
  round2,
} from './dms-utils';
import {
  BatchShelfSplit,
  DmsInwardInvoice,
  DmsInwardInvoiceItem,
  DmsOutboundPO,
  DmsPaymentEvent,
  DmsReturnRecord,
  DmsSalesInvoice,
  DmsSalesInvoiceItem,
  generateOtp,
  getLocationName,
  getOrCreateStockRow,
  reconcileWaitingOrdersForLocation,
  RentalLocationStock,
  StockBatchRecord,
  syncCoreWarehouseStock,
  WarehouseDriver,
  WarehousePortalDb,
  writePortalDb,
} from './warehouse-portal-store';

export interface DmsActorAuth {
  actor: any;
  isCentral: boolean;
  assignedIds: string[];
}

export const DMS_ACTIONS = new Set([
  'SAVE_WAREHOUSE_BILLING_SETTINGS',
  'RECORD_INWARD_INVOICE',
  'CREATE_OUTBOUND_PO',
  'CANCEL_OUTBOUND_PO',
  'GENERATE_SALES_INVOICE',
  'CORRECT_SALES_INVOICE_QTY',
  'SYNC_INVOICE_GST',
  'CREATE_SALES_RETURN',
  'INSPECT_RETURN_ITEM',
  'RECORD_INVOICE_PAYMENT',
  'ASSIGN_ORDER_TO_LOCATION',
  'MARK_CARRIER_ORDER_DELIVERED',
  'SET_RENTAL_OPENING_STOCK',
  'RENTAL_STOCK_IN',
  'RENTAL_STOCK_OUT',
]);

function checkWarehouseAccess(
  body: any,
  actorAuth: DmsActorAuth,
  targetWarehouseId: string,
  errorMsg: string
): NextResponse | null {
  if (body.actorStaffId && !actorAuth.isCentral) {
    if (!targetWarehouseId || !actorAuth.assignedIds.includes(targetWarehouseId)) {
      return NextResponse.json({ success: false, error: errorMsg }, { status: 403 });
    }
  }
  return null;
}

export async function handleDmsPortalAction(
  action: string,
  body: any,
  db: WarehousePortalDb,
  actorAuth: DmsActorAuth,
  now: string
): Promise<NextResponse | null> {
  if (!DMS_ACTIONS.has(action)) return null;

  if (!Array.isArray(db.stockBatches)) db.stockBatches = [];
  if (!Array.isArray(db.inwardInvoices)) db.inwardInvoices = [];
  if (!Array.isArray(db.outboundPOs)) db.outboundPOs = [];
  if (!Array.isArray(db.salesInvoices)) db.salesInvoices = [];
  if (!Array.isArray(db.returnRecords)) db.returnRecords = [];
  if (!Array.isArray(db.paymentEvents)) db.paymentEvents = [];

  const core = readDb();

  // ---------------------------------------------------------------------------
  // A. WAREHOUSE BILLING, BANK & DRIVER MASTER SETTINGS
  // ---------------------------------------------------------------------------
  if (action === 'SAVE_WAREHOUSE_BILLING_SETTINGS') {
    const {
      warehouseId,
      invoiceAutoGenerate,
      invoicePrefix,
      ewayBillAutoGenerate,
      defaultSupplyType,
      bankName,
      bankAccountName,
      bankAccountNumber,
      bankIfsc,
      bankBranch,
      drivers,
    } = body;

    if (!warehouseId) {
      return NextResponse.json({ success: false, error: 'warehouseId is required.' }, { status: 400 });
    }
    const denied = checkWarehouseAccess(
      body,
      actorAuth,
      warehouseId,
      'Forbidden: cannot modify billing settings for another warehouse.'
    );
    if (denied) return denied;

    const cleanAcct = String(bankAccountNumber || '').replace(/[^0-9]/g, '');
    if (cleanAcct && (cleanAcct.length < 9 || cleanAcct.length > 18)) {
      return NextResponse.json(
        { success: false, error: 'Bank Account Number must be 9 to 18 numeric digits.' },
        { status: 400 }
      );
    }
    const cleanIfsc = String(bankIfsc || '').trim().toUpperCase();
    if (cleanIfsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      return NextResponse.json(
        { success: false, error: 'Invalid IFSC code format (expected 11 chars like UBIN0530395).' },
        { status: 400 }
      );
    }

    let validatedDrivers: WarehouseDriver[] | undefined = undefined;
    if (Array.isArray(drivers)) {
      validatedDrivers = [];
      for (let i = 0; i < drivers.length; i++) {
        const d = drivers[i];
        if (!d?.name?.trim()) {
          return NextResponse.json({ success: false, error: 'Every fleet driver must have a name.' }, { status: 400 });
        }
        const ph = validatePhoneNumber(d.phone || '');
        if (!ph.valid) {
          return NextResponse.json(
            { success: false, error: `Driver "${d.name}": ${ph.error}` },
            { status: 400 }
          );
        }
        validatedDrivers.push({
          id: d.id || `drv-${Date.now()}-${i}`,
          name: d.name.trim(),
          phone: ph.cleaned || String(d.phone).trim(),
          licenseNo: String(d.licenseNo || '').trim().toUpperCase(),
          vehicleNo: String(d.vehicleNo || '').trim().toUpperCase(),
          loginId: String(d.loginId || ph.cleaned || d.phone || '').trim().toLowerCase(),
          password: String(d.password || 'driver@123').trim(),
          isActive: d.isActive !== undefined ? Boolean(d.isActive) : true,
        });
      }
    }

    let meta = db.warehouseMeta.find((m) => m.warehouseId === warehouseId);
    if (!meta) {
      const wh = (core.warehouses || []).find((w) => w.id === warehouseId);
      meta = {
        warehouseId,
        tier: 'BRANCH',
        district: wh?.address?.split(',').pop()?.trim() || '',
        operatingContact: wh?.contactNumber || '',
      };
      db.warehouseMeta.push(meta);
    }

    if (invoiceAutoGenerate !== undefined) meta.invoiceAutoGenerate = Boolean(invoiceAutoGenerate);
    if (invoicePrefix !== undefined) meta.invoicePrefix = String(invoicePrefix).trim();
    if (ewayBillAutoGenerate !== undefined) meta.ewayBillAutoGenerate = Boolean(ewayBillAutoGenerate);
    if (defaultSupplyType && ['B2B', 'B2C', 'SEZ', 'DEEMED_EXPORT'].includes(defaultSupplyType)) {
      meta.defaultSupplyType = defaultSupplyType;
    }
    if (bankName !== undefined) meta.bankName = String(bankName).trim();
    if (bankAccountName !== undefined) meta.bankAccountName = String(bankAccountName).trim();
    if (bankAccountNumber !== undefined) meta.bankAccountNumber = cleanAcct;
    if (bankIfsc !== undefined) meta.bankIfsc = cleanIfsc;
    if (bankBranch !== undefined) meta.bankBranch = String(bankBranch).trim();
    if (validatedDrivers !== undefined) meta.drivers = validatedDrivers;

    writePortalDb(db);
    return NextResponse.json({
      success: true,
      message: 'Warehouse billing, bank & fleet settings saved.',
      warehouseMeta: meta,
    });
  }

  // ---------------------------------------------------------------------------
  // B. INWARD INVOICE (FACTORY / VENDOR — BILLED + BONUS + 4-TIER BATCH/SHELF)
  // ---------------------------------------------------------------------------
  if (action === 'RECORD_INWARD_INVOICE') {
    const {
      warehouseId,
      sourceType,
      supplierId,
      invoiceNumber,
      invoiceDate,
      dueDate,
      linkedFactoryRequestId,
      notes,
      items,
      performedBy,
    } = body;

    if (!warehouseId || !invoiceNumber?.trim() || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Warehouse, Invoice Number, and at least one item are required.' },
        { status: 400 }
      );
    }
    const denied = checkWarehouseAccess(
      body,
      actorAuth,
      warehouseId,
      'Forbidden: cannot record inward invoice for another warehouse.'
    );
    if (denied) return denied;

    const cleanInvNo = String(invoiceNumber).trim();
    if (
      db.inwardInvoices.some(
        (inv) => inv.warehouseId === warehouseId && inv.invoiceNumber.toLowerCase() === cleanInvNo.toLowerCase()
      )
    ) {
      return NextResponse.json(
        { success: false, error: `Inward Invoice "${cleanInvNo}" already exists for this warehouse.` },
        { status: 400 }
      );
    }

    const srcType: 'FACTORY' | 'VENDOR' = sourceType === 'VENDOR' ? 'VENDOR' : 'FACTORY';
    let supplierName = 'Agri-Mart Factory HQ / Plant';
    let supplierGstin = '29AABCA1234F1Z5';
    let supplierStateCode = '29';

    if (srcType === 'VENDOR') {
      const ven = (db.vendors || []).find((v) => v.id === supplierId);
      if (!ven) {
        return NextResponse.json({ success: false, error: 'Please select a valid procurement vendor.' }, { status: 400 });
      }
      supplierName = ven.name;
      supplierGstin = ven.gstin || '';
      supplierStateCode = extractStateCode(ven.gstin, '29');
    }

    const whMeta = db.warehouseMeta.find((m) => m.warehouseId === warehouseId);
    const whStateCode = extractStateCode(whMeta?.gstin, whMeta?.stateCode || '29');
    const interState = isInterStateSupply(supplierGstin, supplierStateCode, whMeta?.gstin, whStateCode);
    const warehouseName = getLocationName(db, warehouseId);
    const operatorName = performedBy || actorAuth.actor?.name || 'Warehouse Receiver';

    // Validate ALL items & 4-tier batch/shelf-life contracts BEFORE mutating
    const builtItems: DmsInwardInvoiceItem[] = [];
    for (let idx = 0; idx < items.length; idx++) {
      const raw = items[idx];
      const billedQty = Math.floor(Number(raw.billedQty) || 0);
      const bonusQty = Math.floor(Number(raw.bonusQty) || 0);
      const totalQty = billedQty + bonusQty;

      if (!raw.productId || !raw.variantId) {
        return NextResponse.json({ success: false, error: `Line ${idx + 1}: product and variant are required.` }, { status: 400 });
      }
      if (billedQty < 0 || bonusQty < 0 || totalQty <= 0) {
        return NextResponse.json(
          { success: false, error: `Line ${idx + 1}: Billed + Bonus quantity must be greater than 0.` },
          { status: 400 }
        );
      }

      const prod = (core.products || []).find((p) => p.id === raw.productId);
      const unitPrice = Math.max(0, Number(raw.unitPrice ?? prod?.price ?? 0));
      const gstRate = Math.max(0, Number(raw.gstRate ?? prod?.gstRate ?? 0));

      // 4-tier batch & shelf-life validation
      let parsedBatches: DmsInwardInvoiceItem['batches'] = [];
      if (Array.isArray(raw.batches) && raw.batches.length > 0) {
        let batchSum = 0;
        for (let bIdx = 0; bIdx < raw.batches.length; bIdx++) {
          const b = raw.batches[bIdx];
          const bQty = Math.floor(Number(b.quantity) || 0);
          if (!b.batchNumber?.trim() || bQty <= 0) {
            return NextResponse.json(
              { success: false, error: `Line ${idx + 1}, Batch ${bIdx + 1}: Batch Number and Quantity (> 0) are required.` },
              { status: 400 }
            );
          }
          batchSum += bQty;

          let shelfSplits: BatchShelfSplit[] = [];
          if (Array.isArray(b.shelfSplits) && b.shelfSplits.length > 0) {
            let shelfSum = 0;
            for (const sp of b.shelfSplits) {
              const sq = Math.floor(Number(sp.quantity) || 0);
              if (sq < 0) {
                return NextResponse.json(
                  { success: false, error: `Line ${idx + 1}, Batch ${b.batchNumber}: Shelf split quantity cannot be negative.` },
                  { status: 400 }
                );
              }
              shelfSum += sq;
              if (sq > 0) {
                shelfSplits.push({
                  shelfBucket: sp.shelfBucket || classifyShelfBucket(b.expiryDate),
                  quantity: sq,
                  binCode: String(sp.binCode || '').trim(),
                });
              }
            }
            if (shelfSum !== bQty) {
              return NextResponse.json(
                {
                  success: false,
                  error: `Line ${idx + 1}, Batch ${b.batchNumber}: Shelf-life split sum (${shelfSum}) must equal Batch quantity (${bQty}).`,
                },
                { status: 400 }
              );
            }
          } else {
            shelfSplits = [{ shelfBucket: classifyShelfBucket(b.expiryDate), quantity: bQty, binCode: '' }];
          }

          parsedBatches.push({
            batchNumber: b.batchNumber.trim(),
            manufacturingDate: b.manufacturingDate || '',
            expiryDate: b.expiryDate || '',
            quantity: bQty,
            shelfSplits,
          });
        }
        if (batchSum !== totalQty) {
          return NextResponse.json(
            {
              success: false,
              error: `Line ${idx + 1}: Batch total (${batchSum}) must equal Billed (${billedQty}) + Bonus (${bonusQty}) = ${totalQty}.`,
            },
            { status: 400 }
          );
        }
      } else {
        const autoBatchNo = String(raw.batchNumber || `BAT-${cleanInvNo.replace(/[^A-Z0-9]/gi, '').slice(-6)}-${idx + 1}`).trim();
        parsedBatches = [
          {
            batchNumber: autoBatchNo,
            manufacturingDate: raw.manufacturingDate || '',
            expiryDate: raw.expiryDate || '',
            quantity: totalQty,
            shelfSplits: [{ shelfBucket: classifyShelfBucket(raw.expiryDate), quantity: totalQty, binCode: '' }],
          },
        ];
      }

      // Financials billed strictly on billedQty (bonusQty is free physical stock!)
      const tax = computeLineGst(billedQty, unitPrice, gstRate, interState);
      builtItems.push({
        id: `inwi-${Date.now()}-${idx}`,
        productId: raw.productId,
        variantId: raw.variantId,
        productName: raw.productName || prod?.name || raw.productId,
        variantName: raw.variantName || 'Standard',
        sku: raw.sku || prod?.sku || '',
        hsnCode: raw.hsnCode || prod?.hsnCode || '',
        unit: raw.unit || prod?.unit || 'piece',
        billedQty,
        bonusQty,
        totalQty,
        unitPrice,
        gstRate,
        taxableAmount: tax.taxableAmount,
        cgstAmount: tax.cgstAmount,
        sgstAmount: tax.sgstAmount,
        igstAmount: tax.igstAmount,
        lineTotal: tax.lineTotal,
        batches: parsedBatches,
      });
    }

    const subTotal = round2(builtItems.reduce((s, it) => s + it.taxableAmount, 0));
    const cgstTotal = round2(builtItems.reduce((s, it) => s + it.cgstAmount, 0));
    const sgstTotal = round2(builtItems.reduce((s, it) => s + it.sgstAmount, 0));
    const igstTotal = round2(builtItems.reduce((s, it) => s + it.igstAmount, 0));
    const grandTotal = round2(builtItems.reduce((s, it) => s + it.lineTotal, 0));

    const invDateStr = invoiceDate || now.slice(0, 10);
    const dueDateStr = dueDate || new Date(new Date(invDateStr).getTime() + 15 * 86400000).toISOString().slice(0, 10);
    const invId = `inw-${Date.now()}`;
    const grnNumber = `GRN-${new Date().getFullYear()}-${String(db.inwardInvoices.length + 1).padStart(4, '0')}`;

    const newInward: DmsInwardInvoice = {
      id: invId,
      invoiceNumber: cleanInvNo,
      sourceType: srcType,
      warehouseId,
      warehouseName,
      supplierId: srcType === 'VENDOR' ? supplierId : undefined,
      supplierName,
      supplierGstin,
      supplierStateCode,
      linkedFactoryRequestId: linkedFactoryRequestId || undefined,
      grnNumber,
      invoiceDate: invDateStr,
      dueDate: dueDateStr,
      isInterState: interState,
      items: builtItems,
      subTotal,
      cgstTotal,
      sgstTotal,
      igstTotal,
      grandTotal,
      amountPaid: 0,
      paymentStatus: grandTotal === 0 ? 'PAID' : 'PENDING',
      notes: (notes || '').trim(),
      createdBy: operatorName,
      createdAt: now,
      updatedAt: now,
    };

    // Atomically apply physical stock (+billed + bonus), create batch records, and post Movement Ledger
    for (const item of builtItems) {
      const row = getOrCreateStockRow(db, warehouseId, 'WAREHOUSE', item.productId, item.variantId);
      row.onHand += item.totalQty;
      row.updatedAt = now;
      syncCoreWarehouseStock(warehouseId, item.productId, item.variantId, row.onHand, row.reserved);

      for (let bIdx = 0; bIdx < item.batches.length; bIdx++) {
        const b = item.batches[bIdx];
        const batchRec: StockBatchRecord = {
          id: `bat-${Date.now()}-${item.id}-${bIdx}`,
          locationId: warehouseId,
          locationKind: 'WAREHOUSE',
          productId: item.productId,
          variantId: item.variantId,
          productName: item.productName,
          variantName: item.variantName,
          sku: item.sku,
          inwardInvoiceId: invId,
          inwardInvoiceNumber: cleanInvNo,
          batchNumber: b.batchNumber,
          manufacturingDate: b.manufacturingDate,
          expiryDate: b.expiryDate,
          billedQty: bIdx === 0 ? item.billedQty : 0,
          bonusQty: bIdx === 0 ? item.bonusQty : 0,
          initialQty: b.quantity,
          remainingQty: b.quantity,
          shelfSplits: b.shelfSplits,
          createdAt: now,
          updatedAt: now,
        };
        db.stockBatches.unshift(batchRec);
      }

      const batchSummary = item.batches.map((b) => `${b.batchNumber}(${b.quantity})`).join(', ');
      db.adjustmentLogs.unshift({
        id: `inwl-${Date.now()}-${item.id}`,
        locationId: warehouseId,
        locationName: warehouseName,
        productId: item.productId,
        variantId: item.variantId,
        productName: item.productName,
        variantName: item.variantName,
        sku: item.sku,
        delta: item.totalQty,
        balanceAfter: row.onHand,
        type: 'INWARD_INVOICE',
        stockInMode: srcType === 'VENDOR' ? 'VENDOR' : 'FACTORY',
        vendorId: srcType === 'VENDOR' ? supplierId : undefined,
        vendorName: srcType === 'VENDOR' ? supplierName : undefined,
        counterpartyName: supplierName,
        invoiceNumber: cleanInvNo,
        invoiceDate: invDateStr,
        invoiceAmount: item.lineTotal,
        batchNumber: item.batches[0]?.batchNumber,
        manufacturingDate: item.batches[0]?.manufacturingDate,
        expiryDate: item.batches[0]?.expiryDate,
        reason: `Inward Invoice #${cleanInvNo} (${grnNumber}) — Billed ${item.billedQty}${item.bonusQty > 0 ? ` + Bonus ${item.bonusQty}` : ''} | Batches: ${batchSummary}`,
        referenceId: cleanInvNo,
        performedBy: operatorName,
        createdAt: now,
      });
    }

    db.inwardInvoices.unshift(newInward);
    reconcileWaitingOrdersForLocation(db, warehouseId, now);
    writePortalDb(db);
    try { await revalidateFrontendPath('/shop'); } catch {}

    return NextResponse.json({
      success: true,
      message: `Inward Invoice #${cleanInvNo} posted (${grnNumber}). Stock & batches updated.`,
      inwardInvoice: newInward,
    });
  }

  // ---------------------------------------------------------------------------
  // C. STAGE 1 OUTBOUND PURCHASE ORDER (PURE PO — NO INVOICE, NO STOCK DEDUCT)
  // ---------------------------------------------------------------------------
  if (action === 'CREATE_OUTBOUND_PO') {
    const {
      warehouseId,
      poNumber,
      buyerType,
      buyerId,
      billingAddress,
      shippingAddress,
      destinationWarehouseName,
      poDocumentName,
      poDocumentDataUrl,
      poDate,
      notes,
      items,
      createdBy,
    } = body;

    if (!warehouseId || !poNumber?.trim() || !buyerId || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Warehouse, PO Number, Buyer, and at least one product line are required.' },
        { status: 400 }
      );
    }
    const denied = checkWarehouseAccess(
      body,
      actorAuth,
      warehouseId,
      'Forbidden: cannot create an outbound PO for another warehouse.'
    );
    if (denied) return denied;

    const cleanPoNo = String(poNumber).trim();
    if (
      db.outboundPOs.some(
        (p) => p.warehouseId === warehouseId && p.poNumber.toLowerCase() === cleanPoNo.toLowerCase()
      )
    ) {
      return NextResponse.json(
        { success: false, error: `Purchase Order #${cleanPoNo} already exists for this warehouse.` },
        { status: 400 }
      );
    }

    const bType: 'VENDOR' | 'FRANCHISEE' | 'CHANNEL_PARTNER' =
      buyerType === 'FRANCHISEE'
        ? 'FRANCHISEE'
        : buyerType === 'CHANNEL_PARTNER'
        ? 'CHANNEL_PARTNER'
        : 'VENDOR';

    let buyerName = '';
    let buyerGstin = '';
    let buyerStateCode = '29';
    let buyerPhone = '';
    let buyerEmail = '';
    let defaultAddr = '';

    if (bType === 'FRANCHISEE') {
      const fr = db.franchisees.find((f) => f.id === buyerId);
      if (!fr) return NextResponse.json({ success: false, error: 'Selected franchisee not found.' }, { status: 404 });
      buyerName = fr.firmName || fr.name;
      buyerGstin = fr.gstin || '';
      buyerStateCode = extractStateCode(fr.gstin, fr.stateCode || '29');
      buyerPhone = fr.contact || '';
      buyerEmail = fr.email || '';
      defaultAddr = [fr.address, fr.city || fr.district, fr.state, fr.pincode].filter(Boolean).join(', ');
    } else if (bType === 'CHANNEL_PARTNER') {
      const cp = db.carriers.find((c) => c.id === buyerId);
      if (!cp) return NextResponse.json({ success: false, error: 'Selected channel partner not found.' }, { status: 404 });
      buyerName = cp.name;
      buyerGstin = cp.gstin || '';
      buyerStateCode = extractStateCode(cp.gstin, '29');
      buyerPhone = cp.contactMobile || '';
      defaultAddr = [cp.city, cp.state, cp.pincode].filter(Boolean).join(', ') || cp.name;
    } else {
      const ven = (db.vendors || []).find((v) => v.id === buyerId);
      if (!ven) return NextResponse.json({ success: false, error: 'Selected vendor/dealer not found.' }, { status: 404 });
      buyerName = ven.name;
      buyerGstin = ven.gstin || '';
      buyerStateCode = extractStateCode(ven.gstin, '29');
      buyerPhone = ven.phone || '';
      buyerEmail = ven.email || '';
      defaultAddr = [ven.address, ven.city, ven.state, ven.pincode].filter(Boolean).join(', ');
    }

    const builtItems = [];
    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      const orderedQty = Math.floor(Number(it.orderedQty) || 0);
      if (!it.productId || !it.variantId || orderedQty <= 0) {
        return NextResponse.json(
          { success: false, error: `Line ${idx + 1}: valid product and Ordered Qty (> 0) required.` },
          { status: 400 }
        );
      }
      const prod = (core.products || []).find((p) => p.id === it.productId);
      builtItems.push({
        id: `poi-${Date.now()}-${idx}`,
        productId: it.productId,
        variantId: it.variantId,
        productName: it.productName || prod?.name || it.productId,
        variantName: it.variantName || 'Standard',
        sku: it.sku || prod?.sku || '',
        hsnCode: it.hsnCode || prod?.hsnCode || '',
        unit: it.unit || prod?.unit || 'piece',
        gstRate: Math.max(0, Number(it.gstRate ?? prod?.gstRate ?? 0)),
        orderedQty,
        dispatchedQty: 0,
        unitPrice: Math.max(0, Number(it.unitPrice ?? prod?.price ?? 0)),
      });
    }

    const poDateIso = poDate ? new Date(poDate).toISOString() : now;
    const slaDueAt = new Date(new Date(poDateIso).getTime() + 4 * 24 * 60 * 60 * 1000).toISOString();

    const newPo: DmsOutboundPO = {
      id: `po-${Date.now()}`,
      poNumber: cleanPoNo,
      warehouseId,
      warehouseName: getLocationName(db, warehouseId),
      buyerType: bType,
      buyerId,
      buyerName,
      buyerGstin,
      buyerStateCode,
      buyerPhone,
      buyerEmail,
      billingAddress: String(billingAddress || defaultAddr || buyerName).trim(),
      shippingAddress: String(shippingAddress || billingAddress || defaultAddr || buyerName).trim(),
      destinationWarehouseName: String(destinationWarehouseName || buyerName).trim(),
      poDocumentName: String(poDocumentName || '').trim() || undefined,
      poDocumentDataUrl: String(poDocumentDataUrl || '').trim() || undefined,
      poDate: poDateIso,
      slaDueAt,
      items: builtItems,
      linkedInvoiceIds: [],
      status: 'PENDING',
      notes: String(notes || '').trim(),
      createdBy: createdBy || actorAuth.actor?.name || 'Warehouse Manager',
      createdAt: now,
      updatedAt: now,
    };

    db.outboundPOs.unshift(newPo);
    writePortalDb(db);
    return NextResponse.json({
      success: true,
      message: `Purchase Order #${cleanPoNo} registered (4-Day SLA). Ready for Stage-2 Tax Invoice & Dispatch.`,
      outboundPO: newPo,
    });
  }

  if (action === 'CANCEL_OUTBOUND_PO') {
    const { poId, reason } = body;
    const po = db.outboundPOs.find((p) => p.id === poId);
    if (!po) return NextResponse.json({ success: false, error: 'Outbound PO not found.' }, { status: 404 });
    const denied = checkWarehouseAccess(
      body,
      actorAuth,
      po.warehouseId,
      'Forbidden: cannot cancel a PO belonging to another warehouse.'
    );
    if (denied) return denied;
    if (po.status !== 'PENDING') {
      return NextResponse.json(
        { success: false, error: `Cannot cancel PO #${po.poNumber}: status is '${po.status}' (tranches already invoiced).` },
        { status: 400 }
      );
    }
    po.status = 'CANCELLED';
    po.notes = [po.notes, `Cancelled: ${reason || 'Cancelled by warehouse'}`].filter(Boolean).join(' | ');
    po.updatedAt = now;
    writePortalDb(db);
    return NextResponse.json({ success: true, message: `PO #${po.poNumber} cancelled.` });
  }

  // ---------------------------------------------------------------------------
  // D. STAGE 2: 6-STEP GENERATE SALES TAX INVOICE & FORM GST EWB-01
  // ---------------------------------------------------------------------------
  if (action === 'GENERATE_SALES_INVOICE') {
    const {
      poId,
      invoiceNumberMode,
      manualInvoiceNumber,
      invoiceDate,
      dueDate,
      items,
      vehicleNumber,
      driverName,
      driverPhone,
      driverLicenseNo,
      dcNumber,
      dispatchedThrough,
      approxDistanceKm,
      ewayBillMode,
      manualEwayBillNumber,
      ewayBillValidUpto,
      supplyType,
      notes,
      createdBy,
    } = body;

    const po = db.outboundPOs.find((p) => p.id === poId);
    if (!po) return NextResponse.json({ success: false, error: 'Source Purchase Order not found.' }, { status: 404 });
    const denied = checkWarehouseAccess(
      body,
      actorAuth,
      po.warehouseId,
      'Forbidden: cannot generate invoice for another warehouse.'
    );
    if (denied) return denied;

    if (po.status === 'COMPLETED' || po.status === 'CANCELLED') {
      return NextResponse.json(
        { success: false, error: `PO #${po.poNumber} is already '${po.status}' and cannot be invoiced further.` },
        { status: 400 }
      );
    }

    if (driverPhone) {
      const ph = validatePhoneNumber(driverPhone);
      if (!ph.valid) return NextResponse.json({ success: false, error: ph.error }, { status: 400 });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ success: false, error: 'At least one dispatch line with quantity > 0 is required.' }, { status: 400 });
    }

    // Determine e-Way Bill mode & validate
    const ewbMode: 'AUTO' | 'MANUAL' | 'SKIPPED' =
      ewayBillMode === 'MANUAL' ? 'MANUAL' : ewayBillMode === 'SKIPPED' ? 'SKIPPED' : 'AUTO';
    if (ewbMode === 'MANUAL') {
      const cleanEwb = String(manualEwayBillNumber || '').replace(/\s+/g, '');
      if (!/^\d{12}$/.test(cleanEwb)) {
        return NextResponse.json(
          { success: false, error: 'Manual e-Way Bill Number must be exactly 12 numeric digits.' },
          { status: 400 }
        );
      }
    }

    // Seller metadata & invoice numbering
    const wh = (core.warehouses || []).find((w) => w.id === po.warehouseId);
    let whMeta = db.warehouseMeta.find((m) => m.warehouseId === po.warehouseId);
    if (!whMeta) {
      whMeta = {
        warehouseId: po.warehouseId,
        tier: 'BRANCH',
        district: wh?.address?.split(',').pop()?.trim() || '',
        operatingContact: wh?.contactNumber || '',
      };
      db.warehouseMeta.push(whMeta);
    }

    const invMode: 'AUTO' | 'MANUAL' = invoiceNumberMode === 'MANUAL' ? 'MANUAL' : 'AUTO';
    let finalInvoiceNumber = '';
    if (invMode === 'MANUAL') {
      finalInvoiceNumber = String(manualInvoiceNumber || '').trim();
      if (!finalInvoiceNumber) {
        return NextResponse.json({ success: false, error: 'Manual Invoice Number is required.' }, { status: 400 });
      }
      if (db.salesInvoices.some((s) => s.invoiceNumber.toLowerCase() === finalInvoiceNumber.toLowerCase())) {
        return NextResponse.json(
          { success: false, error: `Invoice Number "${finalInvoiceNumber}" already exists.` },
          { status: 400 }
        );
      }
    } else {
      const prefix = whMeta.invoicePrefix || `AGM/${wh?.code || 'WH'}/`;
      let nextSeq = (whMeta.invoiceSequence || 0) + 1;
      let candidate = `${prefix}${String(nextSeq).padStart(4, '0')}`;
      while (db.salesInvoices.some((s) => s.invoiceNumber.toLowerCase() === candidate.toLowerCase())) {
        nextSeq++;
        candidate = `${prefix}${String(nextSeq).padStart(4, '0')}`;
      }
      finalInvoiceNumber = candidate;
      whMeta.invoiceSequence = nextSeq;
    }

    const sellerGstin = whMeta.gstin || '29AABCA1234F1Z5';
    const sellerStateCode = extractStateCode(sellerGstin, whMeta.stateCode || '29');
    const interState = isInterStateSupply(sellerGstin, sellerStateCode, po.buyerGstin, po.buyerStateCode);

    // Pre-validate EVERY dispatch line atomically against BOTH PO remaining balance AND live physical available stock!
    const preparedLines: { poItem: DmsOutboundPO['items'][number]; dispatchQty: number; invoiceItem: DmsSalesInvoiceItem }[] = [];
    for (let idx = 0; idx < items.length; idx++) {
      const reqLine = items[idx];
      const dispatchQty = Math.floor(Number(reqLine.dispatchQty) || 0);
      if (dispatchQty <= 0) continue;

      const poItem = po.items.find(
        (pi) =>
          (reqLine.poItemId && pi.id === reqLine.poItemId) ||
          (pi.productId === reqLine.productId && pi.variantId === reqLine.variantId)
      );
      if (!poItem) {
        return NextResponse.json(
          { success: false, error: `Item at index ${idx + 1} does not belong to PO #${po.poNumber}.` },
          { status: 400 }
        );
      }

      const remainingPo = Math.max(0, poItem.orderedQty - poItem.dispatchedQty);
      if (dispatchQty > remainingPo) {
        return NextResponse.json(
          {
            success: false,
            error: `Over-dispatch blocked for ${poItem.productName}: requested ${dispatchQty}, PO balance remaining is ${remainingPo}.`,
          },
          { status: 400 }
        );
      }

      const stockRow = getOrCreateStockRow(db, po.warehouseId, 'WAREHOUSE', poItem.productId, poItem.variantId);
      const available = Math.max(0, stockRow.onHand - stockRow.reserved);
      if (dispatchQty > available) {
        return NextResponse.json(
          {
            success: false,
            error: `Insufficient physical stock at ${po.warehouseName} for ${poItem.productName}: available ${available}, requested ${dispatchQty}.`,
          },
          { status: 400 }
        );
      }

      const unitPrice = Math.max(0, Number(reqLine.unitPrice ?? poItem.unitPrice));
      const gst = computeLineGst(dispatchQty, unitPrice, poItem.gstRate, interState);
      preparedLines.push({
        poItem,
        dispatchQty,
        invoiceItem: {
          id: `sii-${Date.now()}-${idx}`,
          poItemId: poItem.id,
          productId: poItem.productId,
          variantId: poItem.variantId,
          productName: poItem.productName,
          variantName: poItem.variantName,
          sku: poItem.sku,
          hsnCode: poItem.hsnCode,
          unit: poItem.unit,
          quantity: dispatchQty,
          unitPrice,
          gstRate: poItem.gstRate,
          taxableAmount: gst.taxableAmount,
          cgstRate: gst.cgstRate,
          sgstRate: gst.sgstRate,
          igstRate: gst.igstRate,
          cgstAmount: gst.cgstAmount,
          sgstAmount: gst.sgstAmount,
          igstAmount: gst.igstAmount,
          lineTotal: gst.lineTotal,
        },
      });
    }

    if (preparedLines.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Enter a dispatch quantity (> 0) for at least one line item.' },
        { status: 400 }
      );
    }

    const invDateIso = invoiceDate ? new Date(invoiceDate).toISOString() : now;
    const dueDateIso = dueDate
      ? new Date(dueDate).toISOString()
      : new Date(new Date(invDateIso).getTime() + 15 * 86400000).toISOString();

    const validUptoIso = ewayBillValidUpto
      ? new Date(ewayBillValidUpto).toISOString()
      : calculateDefaultEwayBillValidity(invDateIso);

    const ewayBillNumber =
      ewbMode === 'AUTO'
        ? generateEwayBillNumber()
        : ewbMode === 'MANUAL'
        ? String(manualEwayBillNumber).replace(/\s+/g, '')
        : '';

    const irn = ewbMode !== 'SKIPPED' ? generateIrnHash(finalInvoiceNumber, sellerGstin) : undefined;
    const ackNo = ewbMode !== 'SKIPPED' ? generateAckNumber() : undefined;

    const subTotal = round2(preparedLines.reduce((s, l) => s + l.invoiceItem.taxableAmount, 0));
    const cgstTotal = round2(preparedLines.reduce((s, l) => s + l.invoiceItem.cgstAmount, 0));
    const sgstTotal = round2(preparedLines.reduce((s, l) => s + l.invoiceItem.sgstAmount, 0));
    const igstTotal = round2(preparedLines.reduce((s, l) => s + l.invoiceItem.igstAmount, 0));
    const grandTotal = round2(preparedLines.reduce((s, l) => s + l.invoiceItem.lineTotal, 0));

    const trancheNumber = (po.linkedInvoiceIds?.length || 0) + 1;
    const operatorName = createdBy || actorAuth.actor?.name || 'Warehouse Dispatcher';
    const invId = `sinv-${Date.now()}`;

    const newInvoice: DmsSalesInvoice = {
      id: invId,
      invoiceNumber: finalInvoiceNumber,
      invoiceNumberMode: invMode,
      invoiceDate: invDateIso,
      dueDate: dueDateIso,
      warehouseId: po.warehouseId,
      warehouseName: po.warehouseName,
      sellerName: wh?.name || po.warehouseName,
      sellerGstin,
      sellerPan: whMeta.pan || sellerGstin.slice(2, 12),
      sellerState: whMeta.state || 'Karnataka',
      sellerStateCode,
      sellerAddress: whMeta.billingAddress || wh?.address || '',
      sellerBank: {
        bankName: whMeta.bankName || 'Union Bank of India',
        accountName: whMeta.bankAccountName || `Agri-Mart Logistics — ${po.warehouseName}`,
        accountNumber: whMeta.bankAccountNumber || '',
        ifsc: whMeta.bankIfsc || '',
        branch: whMeta.bankBranch || '',
      },
      poId: po.id,
      poNumber: po.poNumber,
      poDate: po.poDate,
      trancheNumber,
      buyerType: po.buyerType,
      buyerId: po.buyerId,
      buyerName: po.buyerName,
      buyerGstin: po.buyerGstin,
      buyerStateCode: po.buyerStateCode,
      buyerPhone: po.buyerPhone,
      buyerEmail: po.buyerEmail,
      billingAddress: po.billingAddress,
      shippingAddress: po.shippingAddress,
      consigneeName: po.destinationWarehouseName || po.buyerName,
      supplyType: supplyType || whMeta.defaultSupplyType || 'B2B',
      isInterState: interState,
      vehicleNumber: String(vehicleNumber || '').trim().toUpperCase(),
      driverName: String(driverName || '').trim(),
      driverPhone: String(driverPhone || '').trim(),
      driverLicenseNo: String(driverLicenseNo || '').trim().toUpperCase(),
      dcNumber: String(dcNumber || '').trim() || `DC-${po.poNumber.replace(/[^A-Z0-9]/gi, '').slice(-6)}-T${trancheNumber}`,
      dispatchedThrough: String(dispatchedThrough || '').trim() || (vehicleNumber ? 'Road — Fleet' : 'Road'),
      approxDistanceKm: Math.max(0, Number(approxDistanceKm) || 45),
      ewayBillMode: ewbMode,
      ewayBillNumber: ewayBillNumber || undefined,
      irn,
      ackNo,
      ackDate: ewbMode !== 'SKIPPED' ? now : undefined,
      ewayBillGeneratedAt: ewbMode !== 'SKIPPED' ? now : undefined,
      ewayBillValidUpto: validUptoIso,
      gstSynced: false,
      items: preparedLines.map((l) => l.invoiceItem),
      subTotal,
      cgstTotal,
      sgstTotal,
      igstTotal,
      grandTotal,
      isEdited: false,
      editHistory: [],
      amountPaid: 0,
      paymentStatus: grandTotal === 0 ? 'PAID' : 'PENDING',
      notes: String(notes || '').trim(),
      createdBy: operatorName,
      createdAt: now,
      updatedAt: now,
    };

    // Atomically mutate stock, FIFO batch remainingQty, PO dispatched quantities, and Movement Ledger
    for (const { poItem, dispatchQty, invoiceItem } of preparedLines) {
      const stockRow = getOrCreateStockRow(db, po.warehouseId, 'WAREHOUSE', poItem.productId, poItem.variantId);
      stockRow.onHand = Math.max(0, stockRow.onHand - dispatchQty);
      stockRow.updatedAt = now;
      syncCoreWarehouseStock(po.warehouseId, poItem.productId, poItem.variantId, stockRow.onHand, stockRow.reserved);

      // FIFO deduct from stockBatches if present
      let remToDeduct = dispatchQty;
      const matchingBatches = db.stockBatches
        .filter(
          (b) =>
            b.locationId === po.warehouseId &&
            b.productId === poItem.productId &&
            b.variantId === poItem.variantId &&
            b.remainingQty > 0
        )
        .sort((a, b) => {
          if (a.expiryDate && b.expiryDate) return a.expiryDate.localeCompare(b.expiryDate);
          return a.createdAt.localeCompare(b.createdAt);
        });
      for (const batch of matchingBatches) {
        if (remToDeduct <= 0) break;
        const take = Math.min(batch.remainingQty, remToDeduct);
        batch.remainingQty -= take;
        batch.updatedAt = now;
        remToDeduct -= take;
      }

      poItem.dispatchedQty += dispatchQty;

      db.adjustmentLogs.unshift({
        id: `sout-${Date.now()}-${invoiceItem.id}`,
        locationId: po.warehouseId,
        locationName: po.warehouseName,
        productId: poItem.productId,
        variantId: poItem.variantId,
        productName: poItem.productName,
        variantName: poItem.variantName,
        sku: poItem.sku,
        delta: -dispatchQty,
        balanceAfter: stockRow.onHand,
        type: 'SALES_INVOICE_OUT',
        counterpartyName: po.buyerName,
        invoiceNumber: finalInvoiceNumber,
        invoiceDate: invDateIso.slice(0, 10),
        invoiceAmount: invoiceItem.lineTotal,
        challanNumber: newInvoice.dcNumber,
        ewayBillNumber: ewayBillNumber || undefined,
        reason: `Sales Tax Invoice #${finalInvoiceNumber} (PO #${po.poNumber} • Tranche ${trancheNumber}) → ${po.buyerName}`,
        referenceId: finalInvoiceNumber,
        performedBy: operatorName,
        createdAt: now,
      });
    }

    po.linkedInvoiceIds.push(invId);
    const allDispatched = po.items.every((pi) => pi.dispatchedQty >= pi.orderedQty);
    const anyDispatched = po.items.some((pi) => pi.dispatchedQty > 0);
    po.status = allDispatched ? 'COMPLETED' : anyDispatched ? 'PARTIAL' : 'PENDING';
    po.updatedAt = now;

    db.salesInvoices.unshift(newInvoice);
    writePortalDb(db);
    try { await revalidateFrontendPath('/shop'); } catch {}

    return NextResponse.json({
      success: true,
      message: `Tax Invoice #${finalInvoiceNumber} generated${ewayBillNumber ? ` with e-Way Bill #${ewayBillNumber}` : ' (e-Way Bill skipped)'}.`,
      salesInvoice: newInvoice,
      outboundPO: po,
    });
  }

  // ---------------------------------------------------------------------------
  // E. STRICT 24-HOUR / VALIDITY-CUTOFF STOCK CORRECTION ON SALES INVOICE
  // ---------------------------------------------------------------------------
  if (action === 'CORRECT_SALES_INVOICE_QTY') {
    const { invoiceId, reason, updates, performedBy } = body;
    const inv = db.salesInvoices.find((s) => s.id === invoiceId);
    if (!inv) return NextResponse.json({ success: false, error: 'Sales invoice not found.' }, { status: 404 });

    const denied = checkWarehouseAccess(
      body,
      actorAuth,
      inv.warehouseId,
      'Forbidden: cannot correct an invoice belonging to another warehouse.'
    );
    if (denied) return denied;

    // STRICT SERVER-SIDE CUTOFF LOCK (Closes mspo-new bypass loophole!)
    if (isInvoiceEditLocked(inv.createdAt, inv.ewayBillValidUpto)) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Edit Locked: Invoice validity cutoff (Next-Day 11:59 PM / 24h) has passed. Any stock coming back must be processed through Manage Returns (2-Stage Return Buffer).',
        },
        { status: 400 }
      );
    }

    if (!reason?.trim() || reason.trim().length < 4) {
      return NextResponse.json(
        { success: false, error: 'A mandatory correction reason (min 4 characters) is required.' },
        { status: 400 }
      );
    }

    if (!Array.isArray(updates) || updates.length === 0) {
      return NextResponse.json({ success: false, error: 'Provide line item quantity updates.' }, { status: 400 });
    }

    const linkedPo = inv.poId ? db.outboundPOs.find((p) => p.id === inv.poId) : undefined;
    const changes: {
      item: DmsSalesInvoiceItem;
      poItem?: DmsOutboundPO['items'][number];
      oldQty: number;
      newQty: number;
      diffQty: number;
    }[] = [];

    // Pre-validate ALL changes atomically
    for (const u of updates) {
      const item = inv.items.find((it) => it.id === u.itemId);
      if (!item) continue;
      const newQty = Math.floor(Number(u.newQty));
      if (Number.isNaN(newQty) || newQty < 0) {
        return NextResponse.json({ success: false, error: `Invalid quantity for ${item.productName}.` }, { status: 400 });
      }
      if (newQty === item.quantity) continue;

      const diffQty = newQty - item.quantity; // positive = dispatching MORE; negative = returning stock BACK
      const poItem = linkedPo?.items.find((pi) => pi.id === item.poItemId || (pi.productId === item.productId && pi.variantId === item.variantId));

      if (diffQty > 0) {
        const stockRow = getOrCreateStockRow(db, inv.warehouseId, 'WAREHOUSE', item.productId, item.variantId);
        const available = Math.max(0, stockRow.onHand - stockRow.reserved);
        if (diffQty > available) {
          return NextResponse.json(
            {
              success: false,
              error: `Cannot increase ${item.productName} by +${diffQty}: only ${available} units available in stock.`,
            },
            { status: 400 }
          );
        }
        if (poItem) {
          const poRemaining = Math.max(0, poItem.orderedQty - poItem.dispatchedQty);
          if (diffQty > poRemaining) {
            return NextResponse.json(
              {
                success: false,
                error: `Cannot increase ${item.productName} by +${diffQty}: PO #${linkedPo?.poNumber} has only ${poRemaining} balance left.`,
              },
              { status: 400 }
            );
          }
        }
      } else {
        // Check that existing returns against this invoice item don't exceed newQty
        const alreadyReturned = db.returnRecords
          .filter((r) => r.salesInvoiceId === inv.id)
          .reduce((sum, r) => {
            const ri = r.items.find((x) => x.invoiceItemId === item.id);
            return sum + (ri?.returnedQty || 0);
          }, 0);
        if (newQty < alreadyReturned) {
          return NextResponse.json(
            {
              success: false,
              error: `Cannot reduce ${item.productName} below ${alreadyReturned} (units already logged in Returns).`,
            },
            { status: 400 }
          );
        }
      }

      changes.push({ item, poItem, oldQty: item.quantity, newQty, diffQty });
    }

    if (changes.length === 0) {
      return NextResponse.json({ success: false, error: 'No quantity changes detected.' }, { status: 400 });
    }

    // Preview updated grand total to ensure it doesn't drop below already-settled payments
    let previewGrandTotal = 0;
    for (const it of inv.items) {
      const ch = changes.find((c) => c.item.id === it.id);
      const q = ch ? ch.newQty : it.quantity;
      previewGrandTotal += computeLineGst(q, it.unitPrice, it.gstRate, inv.isInterState).lineTotal;
    }
    previewGrandTotal = round2(previewGrandTotal);
    if (inv.amountPaid > previewGrandTotal + 0.01) {
      return NextResponse.json(
        {
          success: false,
          error: `Cannot reduce invoice total to ₹${previewGrandTotal} because ₹${inv.amountPaid} in payments is already recorded.`,
        },
        { status: 400 }
      );
    }

    const oldGrandTotal = inv.grandTotal;
    const operatorName = performedBy || actorAuth.actor?.name || 'Warehouse Manager';

    // Apply stock deltas, recalculate line GST, update PO balance, log STOCK_CORRECTION
    for (const ch of changes) {
      const stockDelta = -ch.diffQty; // reducing invoice qty returns +units to onHand!
      const stockRow = getOrCreateStockRow(db, inv.warehouseId, 'WAREHOUSE', ch.item.productId, ch.item.variantId);
      stockRow.onHand = Math.max(0, stockRow.onHand + stockDelta);
      stockRow.updatedAt = now;
      syncCoreWarehouseStock(inv.warehouseId, ch.item.productId, ch.item.variantId, stockRow.onHand, stockRow.reserved);

      ch.item.quantity = ch.newQty;
      const tax = computeLineGst(ch.newQty, ch.item.unitPrice, ch.item.gstRate, inv.isInterState);
      ch.item.taxableAmount = tax.taxableAmount;
      ch.item.cgstAmount = tax.cgstAmount;
      ch.item.sgstAmount = tax.sgstAmount;
      ch.item.igstAmount = tax.igstAmount;
      ch.item.lineTotal = tax.lineTotal;

      if (ch.poItem) {
        ch.poItem.dispatchedQty = Math.max(0, ch.poItem.dispatchedQty + ch.diffQty);
      }

      db.adjustmentLogs.unshift({
        id: `scorr-${Date.now()}-${ch.item.id}`,
        locationId: inv.warehouseId,
        locationName: inv.warehouseName,
        productId: ch.item.productId,
        variantId: ch.item.variantId,
        productName: ch.item.productName,
        variantName: ch.item.variantName,
        sku: ch.item.sku,
        delta: stockDelta,
        balanceAfter: stockRow.onHand,
        type: 'STOCK_CORRECTION',
        counterpartyName: inv.buyerName,
        invoiceNumber: inv.invoiceNumber,
        reason: `Stock Correction on Invoice #${inv.invoiceNumber} (${ch.oldQty} → ${ch.newQty}): ${reason.trim()}`,
        referenceId: inv.invoiceNumber,
        performedBy: operatorName,
        createdAt: now,
      });
    }

    inv.subTotal = round2(inv.items.reduce((s, it) => s + it.taxableAmount, 0));
    inv.cgstTotal = round2(inv.items.reduce((s, it) => s + it.cgstAmount, 0));
    inv.sgstTotal = round2(inv.items.reduce((s, it) => s + it.sgstAmount, 0));
    inv.igstTotal = round2(inv.items.reduce((s, it) => s + it.igstAmount, 0));
    inv.grandTotal = round2(inv.items.reduce((s, it) => s + it.lineTotal, 0));
    inv.paymentStatus =
      inv.amountPaid >= inv.grandTotal ? 'PAID' : inv.amountPaid > 0 ? 'PARTIAL' : 'PENDING';
    inv.isEdited = true;
    inv.editHistory.unshift({
      id: `ed-${Date.now()}`,
      editedAt: now,
      editedBy: operatorName,
      reason: reason.trim(),
      changes: changes.map((c) => ({
        itemId: c.item.id,
        productName: c.item.productName,
        variantName: c.item.variantName,
        sku: c.item.sku,
        oldQty: c.oldQty,
        newQty: c.newQty,
        diffQty: c.diffQty,
      })),
      oldGrandTotal,
      newGrandTotal: inv.grandTotal,
    });
    inv.updatedAt = now;

    if (linkedPo) {
      const allDone = linkedPo.items.every((pi) => pi.dispatchedQty >= pi.orderedQty);
      const anyDone = linkedPo.items.some((pi) => pi.dispatchedQty > 0);
      linkedPo.status = allDone ? 'COMPLETED' : anyDone ? 'PARTIAL' : 'PENDING';
      linkedPo.updatedAt = now;
    }

    writePortalDb(db);
    try { await revalidateFrontendPath('/shop'); } catch {}

    return NextResponse.json({
      success: true,
      message: `Stock Correction applied to Invoice #${inv.invoiceNumber}. Stock & GST totals reconciled.`,
      salesInvoice: inv,
    });
  }

  // ---------------------------------------------------------------------------
  // F. PUSH INVOICE TO GST PORTAL
  // ---------------------------------------------------------------------------
  if (action === 'SYNC_INVOICE_GST') {
    const { invoiceId } = body;
    const inv = db.salesInvoices.find((s) => s.id === invoiceId);
    if (!inv) return NextResponse.json({ success: false, error: 'Sales invoice not found.' }, { status: 404 });
    const denied = checkWarehouseAccess(
      body,
      actorAuth,
      inv.warehouseId,
      'Forbidden: cannot sync GST for another warehouse.'
    );
    if (denied) return denied;

    if (!inv.irn) inv.irn = generateIrnHash(inv.invoiceNumber, inv.sellerGstin || '29AABCA1234F1Z5');
    if (!inv.ackNo) inv.ackNo = generateAckNumber();
    if (!inv.ackDate) inv.ackDate = now;
    inv.gstSynced = true;
    inv.gstSyncedAt = now;
    inv.updatedAt = now;
    writePortalDb(db);
    return NextResponse.json({
      success: true,
      message: `Invoice #${inv.invoiceNumber} synced to GST Portal (Ack: ${inv.ackNo}).`,
      salesInvoice: inv,
    });
  }

  // ---------------------------------------------------------------------------
  // G. 2-STAGE RETURNS BUFFER (STAGE 1: QUARANTINE IN RETURN BUFFER)
  // ---------------------------------------------------------------------------
  if (action === 'CREATE_SALES_RETURN') {
    const { salesInvoiceId, reason, items, performedBy } = body;
    const inv = db.salesInvoices.find((s) => s.id === salesInvoiceId);
    if (!inv) return NextResponse.json({ success: false, error: 'Sales invoice not found.' }, { status: 404 });

    const denied = checkWarehouseAccess(
      body,
      actorAuth,
      inv.warehouseId,
      'Forbidden: cannot create a return for another warehouse.'
    );
    if (denied) return denied;

    if (!reason?.trim()) {
      return NextResponse.json({ success: false, error: 'Return reason is required.' }, { status: 400 });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ success: false, error: 'Provide at least one returned item with qty > 0.' }, { status: 400 });
    }

    const builtItems: DmsReturnRecord['items'] = [];
    for (let idx = 0; idx < items.length; idx++) {
      const req = items[idx];
      const retQty = Math.floor(Number(req.returnedQty) || 0);
      if (retQty <= 0) continue;

      const invItem = inv.items.find((it) => it.id === req.invoiceItemId);
      if (!invItem) {
        return NextResponse.json({ success: false, error: 'Returned item does not match this sales invoice.' }, { status: 400 });
      }

      const alreadyReturned = db.returnRecords
        .filter((r) => r.salesInvoiceId === inv.id)
        .reduce((sum, r) => {
          const match = r.items.find((x) => x.invoiceItemId === invItem.id);
          return sum + (match?.returnedQty || 0);
        }, 0);

      const maxReturnable = Math.max(0, invItem.quantity - alreadyReturned);
      if (retQty > maxReturnable) {
        return NextResponse.json(
          {
            success: false,
            error: `Over-return blocked for ${invItem.productName}: requested ${retQty}, max returnable is ${maxReturnable}.`,
          },
          { status: 400 }
        );
      }

      builtItems.push({
        id: `reti-${Date.now()}-${idx}`,
        invoiceItemId: invItem.id,
        productId: invItem.productId,
        variantId: invItem.variantId,
        productName: invItem.productName,
        variantName: invItem.variantName,
        sku: invItem.sku,
        invoicedQty: invItem.quantity,
        returnedQty: retQty,
        restockedQty: 0,
        writtenOffQty: 0,
        pendingInspectionQty: retQty,
        unitPrice: invItem.unitPrice,
      });
    }

    if (builtItems.length === 0) {
      return NextResponse.json({ success: false, error: 'Enter returned quantity (> 0) for at least one line.' }, { status: 400 });
    }

    const returnNumber = `RET-${new Date().getFullYear()}-${String(db.returnRecords.length + 1).padStart(4, '0')}`;
    const operatorName = performedBy || actorAuth.actor?.name || 'Warehouse Receiver';

    // Stage 1: Put returned units strictly into returnedBuffer (NOT sellable onHand!)
    for (const ri of builtItems) {
      const stockRow = getOrCreateStockRow(db, inv.warehouseId, 'WAREHOUSE', ri.productId, ri.variantId);
      stockRow.returnedBuffer = (stockRow.returnedBuffer || 0) + ri.returnedQty;
      stockRow.updatedAt = now;

      db.adjustmentLogs.unshift({
        id: `retbuf-${Date.now()}-${ri.id}`,
        locationId: inv.warehouseId,
        locationName: inv.warehouseName,
        productId: ri.productId,
        variantId: ri.variantId,
        productName: ri.productName,
        variantName: ri.variantName,
        sku: ri.sku,
        delta: 0, // Sellable onHand unchanged until Stage-2 QC inspection!
        balanceAfter: stockRow.onHand,
        type: 'RETURN_BUFFER_IN',
        counterpartyName: inv.buyerName,
        invoiceNumber: inv.invoiceNumber,
        reason: `Stage-1 Return ${returnNumber} (+${ri.returnedQty} quarantined in Return Buffer; awaiting QC) — ${reason.trim()}`,
        referenceId: returnNumber,
        performedBy: operatorName,
        createdAt: now,
      });
    }

    const newRet: DmsReturnRecord = {
      id: `ret-${Date.now()}`,
      returnNumber,
      warehouseId: inv.warehouseId,
      warehouseName: inv.warehouseName,
      salesInvoiceId: inv.id,
      salesInvoiceNumber: inv.invoiceNumber,
      poNumber: inv.poNumber,
      buyerId: inv.buyerId,
      buyerName: inv.buyerName,
      reason: reason.trim(),
      status: 'IN_RETURN_BUFFER',
      items: builtItems,
      inspections: [],
      createdBy: operatorName,
      createdAt: now,
      updatedAt: now,
    };

    db.returnRecords.unshift(newRet);
    writePortalDb(db);

    return NextResponse.json({
      success: true,
      message: `Return ${returnNumber} quarantined in Return Buffer. Inspect items to Restock or Write-off.`,
      returnRecord: newRet,
    });
  }

  // ---------------------------------------------------------------------------
  // H. 2-STAGE RETURNS BUFFER (STAGE 2: QC INSPECT → RESTOCK OR WRITE-OFF)
  // ---------------------------------------------------------------------------
  if (action === 'INSPECT_RETURN_ITEM') {
    const { returnId, itemId, actionType, quantity, note, performedBy } = body;
    const ret = db.returnRecords.find((r) => r.id === returnId);
    if (!ret) return NextResponse.json({ success: false, error: 'Return record not found.' }, { status: 404 });

    const denied = checkWarehouseAccess(
      body,
      actorAuth,
      ret.warehouseId,
      'Forbidden: cannot inspect returns for another warehouse.'
    );
    if (denied) return denied;

    const item = ret.items.find((i) => i.id === itemId);
    if (!item) return NextResponse.json({ success: false, error: 'Return line item not found.' }, { status: 404 });

    const qty = Math.floor(Number(quantity) || 0);
    if (qty <= 0 || qty > item.pendingInspectionQty) {
      return NextResponse.json(
        {
          success: false,
          error: `Inspection qty must be between 1 and pending buffer qty (${item.pendingInspectionQty}).`,
        },
        { status: 400 }
      );
    }

    const mode: 'RESTOCK' | 'WRITE_OFF' = actionType === 'WRITE_OFF' ? 'WRITE_OFF' : 'RESTOCK';
    const operatorName = performedBy || actorAuth.actor?.name || 'QC Inspector';
    const stockRow = getOrCreateStockRow(db, ret.warehouseId, 'WAREHOUSE', item.productId, item.variantId);

    stockRow.returnedBuffer = Math.max(0, (stockRow.returnedBuffer || 0) - qty);
    item.pendingInspectionQty -= qty;

    if (mode === 'RESTOCK') {
      item.restockedQty += qty;
      stockRow.onHand += qty;
      stockRow.updatedAt = now;
      syncCoreWarehouseStock(ret.warehouseId, item.productId, item.variantId, stockRow.onHand, stockRow.reserved);

      db.adjustmentLogs.unshift({
        id: `retres-${Date.now()}-${item.id}`,
        locationId: ret.warehouseId,
        locationName: ret.warehouseName,
        productId: item.productId,
        variantId: item.variantId,
        productName: item.productName,
        variantName: item.variantName,
        sku: item.sku,
        delta: qty,
        balanceAfter: stockRow.onHand,
        type: 'RETURN_RESTOCK',
        counterpartyName: ret.buyerName,
        invoiceNumber: ret.salesInvoiceNumber,
        reason: `Stage-2 Return QC Passed (${ret.returnNumber}): +${qty} restocked to Sellable On Hand${note ? ` — ${note}` : ''}`,
        referenceId: ret.returnNumber,
        performedBy: operatorName,
        createdAt: now,
      });
    } else {
      item.writtenOffQty += qty;
      stockRow.updatedAt = now;

      db.adjustmentLogs.unshift({
        id: `retwo-${Date.now()}-${item.id}`,
        locationId: ret.warehouseId,
        locationName: ret.warehouseName,
        productId: item.productId,
        variantId: item.variantId,
        productName: item.productName,
        variantName: item.variantName,
        sku: item.sku,
        delta: 0,
        balanceAfter: stockRow.onHand,
        type: 'RETURN_WRITEOFF',
        counterpartyName: ret.buyerName,
        invoiceNumber: ret.salesInvoiceNumber,
        reason: `Stage-2 Return Write-Off (${ret.returnNumber}): ${qty} damaged/unsaleable units scrapped from Return Buffer${note ? ` — ${note}` : ''}`,
        referenceId: ret.returnNumber,
        performedBy: operatorName,
        createdAt: now,
      });
    }

    ret.inspections.unshift({
      id: `insp-${Date.now()}`,
      inspectedAt: now,
      inspectedBy: operatorName,
      itemId: item.id,
      productName: item.productName,
      action: mode,
      quantity: qty,
      note: String(note || '').trim(),
    });

    const totalPending = ret.items.reduce((s, it) => s + it.pendingInspectionQty, 0);
    ret.status = totalPending === 0 ? 'COMPLETED' : 'PARTIALLY_PROCESSED';
    ret.updatedAt = now;

    writePortalDb(db);
    if (mode === 'RESTOCK') {
      try { await revalidateFrontendPath('/shop'); } catch {}
    }

    return NextResponse.json({
      success: true,
      message:
        mode === 'RESTOCK'
          ? `Restocked ${qty} units of ${item.productName} from Return Buffer into Sellable On Hand.`
          : `Wrote off ${qty} damaged units of ${item.productName} from Return Buffer.`,
      returnRecord: ret,
    });
  }

  // ---------------------------------------------------------------------------
  // I. RECORD PAYMENT (BOTH INWARD PAYABLES & SALES RECEIVABLES)
  // ---------------------------------------------------------------------------
  if (action === 'RECORD_INVOICE_PAYMENT') {
    const { invoiceKind, invoiceId, amount, paymentMode, paymentDate, referenceNo, note, recordedBy } = body;
    const kind: 'INWARD' | 'SALES' = invoiceKind === 'INWARD' ? 'INWARD' : 'SALES';
    const inv =
      kind === 'INWARD'
        ? db.inwardInvoices.find((i) => i.id === invoiceId)
        : db.salesInvoices.find((s) => s.id === invoiceId);

    if (!inv) {
      return NextResponse.json({ success: false, error: `${kind === 'INWARD' ? 'Inward' : 'Sales'} invoice not found.` }, { status: 404 });
    }
    const denied = checkWarehouseAccess(
      body,
      actorAuth,
      inv.warehouseId,
      'Forbidden: cannot record payment for another warehouse.'
    );
    if (denied) return denied;

    const amt = round2(Number(amount) || 0);
    const remaining = round2(inv.grandTotal - inv.amountPaid);
    if (amt <= 0) {
      return NextResponse.json({ success: false, error: 'Payment amount must be greater than ₹0.' }, { status: 400 });
    }
    if (remaining <= 0) {
      return NextResponse.json({ success: false, error: `Invoice #${inv.invoiceNumber} is already fully paid.` }, { status: 400 });
    }
    if (amt > remaining + 0.01) {
      return NextResponse.json(
        { success: false, error: `Payment ₹${amt} exceeds remaining balance ₹${remaining}.` },
        { status: 400 }
      );
    }

    const mode: 'CASH' | 'UPI' | 'NEFT' | 'CHEQUE' = ['CASH', 'UPI', 'NEFT', 'CHEQUE'].includes(
      String(paymentMode || '').toUpperCase()
    )
      ? (String(paymentMode).toUpperCase() as any)
      : 'UPI';

    const receiptNumber = `PAY-${new Date().getFullYear()}-${String(db.paymentEvents.length + 1).padStart(4, '0')}`;
    const counterpartyName = kind === 'INWARD' ? (inv as DmsInwardInvoice).supplierName : (inv as DmsSalesInvoice).buyerName;

    const paymentEvent: DmsPaymentEvent = {
      id: `pay-${Date.now()}`,
      receiptNumber,
      invoiceKind: kind,
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      warehouseId: inv.warehouseId,
      warehouseName: inv.warehouseName,
      counterpartyName,
      amount: amt,
      paymentMode: mode,
      paymentDate: paymentDate || now.slice(0, 10),
      referenceNo: String(referenceNo || '').trim() || undefined,
      note: String(note || '').trim() || undefined,
      recordedBy: recordedBy || actorAuth.actor?.name || 'Accounts Staff',
      createdAt: now,
    };

    inv.amountPaid = round2(inv.amountPaid + amt);
    inv.paymentStatus = inv.amountPaid >= inv.grandTotal - 0.01 ? 'PAID' : 'PARTIAL';
    inv.updatedAt = now;

    db.paymentEvents.unshift(paymentEvent);
    writePortalDb(db);

    return NextResponse.json({
      success: true,
      message: `Payment ${receiptNumber} (₹${amt.toLocaleString('en-IN')} via ${mode}) recorded against Invoice #${inv.invoiceNumber}.`,
      paymentEvent,
      invoice: inv,
    });
  }

  // ---------------------------------------------------------------------------
  // J. ORDER MOVEMENT: ASSIGN ORDER TO NEAREST WAREHOUSE / FRANCHISEE
  //    (With Zero-Stock Confirmation Popup Support — ZERO premature stock deduction!)
  // ---------------------------------------------------------------------------
  if (action === 'ASSIGN_ORDER_TO_LOCATION') {
    const { orderId, targetLocationId, targetLocationKind, confirmOutOfStock, note } = body;
    if (!orderId || !targetLocationId) {
      return NextResponse.json({ success: false, error: 'orderId and targetLocationId are required.' }, { status: 400 });
    }

    const order = devDb.getOrderWithDetails(orderId);
    if (!order) return NextResponse.json({ success: false, error: 'Order not found.' }, { status: 404 });
    if (['CANCELLED', 'DELIVERED', 'RETURNED'].includes(String(order.status || '').toUpperCase())) {
      return NextResponse.json(
        { success: false, error: `Cannot assign order #${order.orderNumber} because status is '${order.status}'.` },
        { status: 400 }
      );
    }

    // Only Central Admin, Main Warehouse staff, or the currently assigned warehouse can reassign
    const existingFul = db.orderFulfillments.find((f) => f.orderId === orderId);
    if (body.actorStaffId && !actorAuth.isCentral) {
      const mainWhIds = (db.warehouseMeta || []).filter((m) => m.tier === 'MAIN').map((m) => m.warehouseId);
      const isMainStaff = actorAuth.assignedIds.some((id) => mainWhIds.includes(id));
      const ownsCurrent = existingFul?.sourceLocationId && actorAuth.assignedIds.includes(existingFul.sourceLocationId);
      if (!isMainStaff && !ownsCurrent) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: only Admin, Main Warehouse, or currently assigned warehouse can assign/reassign this order.' },
          { status: 403 }
        );
      }
    }

    if (existingFul && ['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(existingFul.status)) {
      return NextResponse.json(
        { success: false, error: `Order #${order.orderNumber} is already '${existingFul.status}' and cannot be reassigned.` },
        { status: 400 }
      );
    }

    const isFranchisee =
      targetLocationKind === 'FRANCHISEE' || db.franchisees.some((f) => f.id === targetLocationId);
    const targetName = getLocationName(db, targetLocationId);

    // Check live available stock at target location for every line item
    const shortages: { productName: string; variantName: string; needed: number; available: number }[] = [];
    for (const it of order.items || []) {
      const varId = (it as any).variantId || `default-${it.productId}`;
      const row = db.stocks.find(
        (s) => s.locationId === targetLocationId && s.productId === it.productId && s.variantId === varId
      );
      const available = row ? Math.max(0, row.onHand - row.reserved) : 0;
      const needed = Number(it.quantity) || 1;
      if (available < needed) {
        shortages.push({
          productName: it.productName || it.productId,
          variantName: (it as any).variantName || 'Standard',
          needed,
          available,
        });
      }
    }

    const hasShortage = shortages.length > 0;
    if (hasShortage && !confirmOutOfStock) {
      return NextResponse.json(
        {
          success: false,
          requiresOutOfStockConfirm: true,
          targetLocationName: targetName,
          shortages,
          error: `${targetName} does not have enough stock (${shortages.map((s) => `${s.productName}: ${s.available}/${s.needed}`).join(', ')}). Confirm to assign anyway so ${targetName} can raise a Stock Transfer Request (STR).`,
        },
        { status: 400 }
      );
    }

    // ORDER MOVEMENT ONLY — NO stock deducted yet!
    const nextStatus = hasShortage ? 'WAITING_FOR_STOCK' : isFranchisee ? 'READY_FOR_DELIVERY' : 'READY_FOR_DISPATCH';
    const customerOtp = isFranchisee ? generateOtp() : existingFul?.customerOtpCode;

    if (existingFul) {
      existingFul.sourceLocationId = targetLocationId;
      existingFul.franchiseeId = isFranchisee ? targetLocationId : undefined;
      existingFul.routePattern = isFranchisee ? 'FRANCHISEE_DIRECT' : 'CARRIER_DIRECT';
      existingFul.status = nextStatus;
      existingFul.assignedViaOutOfStockOverride = hasShortage;
      if (customerOtp) existingFul.customerOtpCode = customerOtp;
      existingFul.updatedAt = now;
    } else {
      db.orderFulfillments.unshift({
        orderId: order.id,
        orderNumber: order.orderNumber,
        routePattern: isFranchisee ? 'FRANCHISEE_DIRECT' : 'CARRIER_DIRECT',
        sourceLocationId: targetLocationId,
        franchiseeId: isFranchisee ? targetLocationId : undefined,
        status: nextStatus,
        assignedViaOutOfStockOverride: hasShortage,
        customerOtpCode: customerOtp,
        failedAttempts: [],
        legs: [
          {
            legIndex: 1,
            fromId: targetLocationId,
            fromName: targetName,
            toId: 'CUSTOMER',
            toName: order.shippingAddress?.fullName || 'Customer',
            transportMethod: 'OWN_VEHICLE',
            status: nextStatus,
          },
        ],
        updatedAt: now,
      });
    }

    // Update core order record assigned warehouse reference
    const coreOrders = core.orders || [];
    const ordIdx = coreOrders.findIndex((o: any) => o.id === orderId);
    if (ordIdx >= 0) {
      (coreOrders[ordIdx] as any).assignedWarehouseId = targetLocationId;
      (coreOrders[ordIdx] as any).assignedWarehouseName = targetName;
      (coreOrders[ordIdx] as any).assignmentNote = String(note || '').trim();
      coreOrders[ordIdx].updatedAt = now;
      writeDb(core);
    }

    writePortalDb(db);
    return NextResponse.json({
      success: true,
      message: hasShortage
        ? `Order #${order.orderNumber} assigned to ${targetName} (Waiting for Stock — ${targetName} can now raise an STR).`
        : `Order #${order.orderNumber} assigned to ${targetName} (${isFranchisee ? 'Franchisee Delivery' : 'Ready for Dispatch'}).`,
      status: nextStatus,
      assignedLocationName: targetName,
      assignedViaOutOfStockOverride: hasShortage,
    });
  }

  // ---------------------------------------------------------------------------
  // K. CHANNEL PARTNER / COURIER MANUAL "MARK DELIVERED" (UNTIL LIVE API INTEGRATED)
  // ---------------------------------------------------------------------------
  if (action === 'MARK_CARRIER_ORDER_DELIVERED') {
    const { orderId, deliveryNote, deliveredBy } = body;
    if (!orderId) return NextResponse.json({ success: false, error: 'orderId is required.' }, { status: 400 });

    const ful = db.orderFulfillments.find((f) => f.orderId === orderId);
    if (!ful) return NextResponse.json({ success: false, error: 'Order fulfillment record not found.' }, { status: 404 });

    const denied = checkWarehouseAccess(
      body,
      actorAuth,
      ful.sourceLocationId,
      'Forbidden: cannot mark delivery for another warehouse order.'
    );
    if (denied) return denied;

    if (ful.status === 'DELIVERED') {
      return NextResponse.json({ success: false, error: 'Order is already marked DELIVERED.' }, { status: 400 });
    }
    if (ful.status === 'CANCELLED') {
      return NextResponse.json({ success: false, error: 'Cannot mark a cancelled order as delivered.' }, { status: 400 });
    }
    if (!['IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(ful.status)) {
      return NextResponse.json(
        { success: false, error: `Dispatch the order via Channel Partner first before marking delivered (current: ${ful.status}).` },
        { status: 400 }
      );
    }

    ful.status = 'DELIVERED';
    ful.carrierDeliveredManually = true;
    ful.carrierDeliveryNote = String(deliveryNote || `Confirmed via ${ful.carrierName || 'Channel Partner'} tracking`).trim();
    ful.deliveredAt = now;
    ful.deliveryReceiptNumber = ful.deliveryReceiptNumber || `CP-DEL-${Date.now().toString().slice(-6)}`;
    ful.updatedAt = now;
    if (ful.legs?.[0]) {
      ful.legs[0].status = 'DELIVERED';
      ful.legs[0].receiverName = deliveredBy || actorAuth.actor?.name || 'Manual Tracking Verification';
    }

    const ordIdx = (core.orders || []).findIndex((o: any) => o.id === orderId);
    if (ordIdx >= 0) {
      core.orders[ordIdx].status = 'DELIVERED';
      core.orders[ordIdx].updatedAt = now;
      writeDb(core);
    }

    writePortalDb(db);
    return NextResponse.json({
      success: true,
      message: `Channel Partner Order #${ful.orderNumber} manually marked DELIVERED (${ful.deliveryReceiptNumber}).`,
    });
  }

  // ---------------------------------------------------------------------------
  // L. PER-WAREHOUSE RENTAL PRODUCT STOCK (ONE-TIME OPENING + STOCK IN / OUT)
  // ---------------------------------------------------------------------------
  if (action === 'SET_RENTAL_OPENING_STOCK' || action === 'RENTAL_STOCK_IN' || action === 'RENTAL_STOCK_OUT') {
    const { warehouseId, rentalProductId, rentalProductName, quantity, isReturnFromCustomer, reason, performedBy } = body;
    if (!warehouseId || !rentalProductId) {
      return NextResponse.json({ success: false, error: 'warehouseId and rentalProductId are required.' }, { status: 400 });
    }
    const denied = checkWarehouseAccess(
      body,
      actorAuth,
      warehouseId,
      'Forbidden: cannot modify rental equipment stock for another warehouse.'
    );
    if (denied) return denied;

    if (!Array.isArray(db.rentalStocks)) db.rentalStocks = [];
    const rp = (core.rentalProducts || []).find((r: any) => r.id === rentalProductId);
    const eqName = rentalProductName || rp?.name || rentalProductId;
    const whName = getLocationName(db, warehouseId);
    const operatorName = performedBy || actorAuth.actor?.name || 'Warehouse Manager';

    let row: RentalLocationStock | undefined = db.rentalStocks.find(
      (r) => r.warehouseId === warehouseId && r.rentalProductId === rentalProductId
    );
    if (!row) {
      row = {
        id: `rstk-${warehouseId}-${rentalProductId}`,
        warehouseId,
        rentalProductId,
        rentalProductName: eqName,
        onHand: 0,
        rentedOut: 0,
        openingStockSet: false,
        updatedAt: now,
      };
      db.rentalStocks.push(row);
    }

    const qty = Math.floor(Number(quantity) || 0);
    if (action === 'SET_RENTAL_OPENING_STOCK') {
      if (row.openingStockSet) {
        return NextResponse.json(
          {
            success: false,
            error: `Opening stock for "${eqName}" at ${whName} has already been entered once. Use Rental Stock In or Stock Out from now on.`,
          },
          { status: 400 }
        );
      }
      if (qty < 0) {
        return NextResponse.json({ success: false, error: 'Opening stock cannot be negative.' }, { status: 400 });
      }
      row.onHand = qty;
      row.openingStockSet = true;
      row.updatedAt = now;

      db.adjustmentLogs.unshift({
        id: `ropen-${Date.now()}`,
        locationId: warehouseId,
        locationName: whName,
        productId: rentalProductId,
        variantId: 'RENTAL',
        productName: `[RENTAL] ${eqName}`,
        variantName: 'Rental Equipment',
        delta: qty,
        balanceAfter: row.onHand,
        type: 'RENTAL_OPENING',
        reason: reason?.trim() || 'One-time Rental Equipment Opening Stock',
        performedBy: operatorName,
        createdAt: now,
      });
      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: `Rental opening stock set to ${qty} units for ${eqName} at ${whName} (one-time lock enabled).`,
        rentalStock: row,
      });
    }

    if (qty <= 0) {
      return NextResponse.json({ success: false, error: 'Quantity must be greater than 0.' }, { status: 400 });
    }

    if (action === 'RENTAL_STOCK_IN') {
      if (isReturnFromCustomer) {
        row.rentedOut = Math.max(0, row.rentedOut - qty);
      } else {
        row.onHand += qty;
      }
      row.updatedAt = now;
      db.adjustmentLogs.unshift({
        id: `rin-${Date.now()}`,
        locationId: warehouseId,
        locationName: whName,
        productId: rentalProductId,
        variantId: 'RENTAL',
        productName: `[RENTAL] ${eqName}`,
        variantName: 'Rental Equipment',
        delta: qty,
        balanceAfter: Math.max(0, row.onHand - row.rentedOut),
        type: isReturnFromCustomer ? 'RENTAL_RETURN' : 'RENTAL_IN',
        reason: reason?.trim() || (isReturnFromCustomer ? 'Rental equipment returned by customer' : 'Rental equipment Stock In'),
        performedBy: operatorName,
        createdAt: now,
      });
      writePortalDb(db);
      return NextResponse.json({
        success: true,
        message: isReturnFromCustomer
          ? `Returned ${qty} rental unit(s) of ${eqName} to available stock.`
          : `Added +${qty} rental unit(s) of ${eqName} to ${whName}.`,
        rentalStock: row,
      });
    }

    // RENTAL_STOCK_OUT
    const available = Math.max(0, row.onHand - row.rentedOut);
    if (qty > available) {
      return NextResponse.json(
        { success: false, error: `Insufficient available rental units for ${eqName}: available ${available}, requested ${qty}.` },
        { status: 400 }
      );
    }
    row.rentedOut += qty;
    row.updatedAt = now;
    db.adjustmentLogs.unshift({
      id: `rout-${Date.now()}`,
      locationId: warehouseId,
      locationName: whName,
      productId: rentalProductId,
      variantId: 'RENTAL',
      productName: `[RENTAL] ${eqName}`,
      variantName: 'Rental Equipment',
      delta: -qty,
      balanceAfter: Math.max(0, row.onHand - row.rentedOut),
      type: 'RENTAL_OUT',
      reason: reason?.trim() || 'Rental equipment dispatched / rented out',
      performedBy: operatorName,
      createdAt: now,
    });
    writePortalDb(db);
    return NextResponse.json({
      success: true,
      message: `Dispatched ${qty} rental unit(s) of ${eqName} from ${whName}.`,
      rentalStock: row,
    });
  }

  return null;
}
