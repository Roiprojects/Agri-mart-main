'use client';

import React, { useState, useMemo } from 'react';
import { Plus, Trash2, CheckCircle2, AlertTriangle, Layers } from 'lucide-react';
import { WmsDialog } from './WmsDialog';
import { WmsButton } from './WmsButton';
import { computeLineGst, isInterStateSupply, round2 } from '@/lib/dms-utils';

interface ShelfRow {
  shelfBucket: 'FRESH_GT_90D' | 'MID_30_90D' | 'NEAR_EXPIRY_LT_30D' | 'NO_EXPIRY';
  quantity: number;
  binCode: string;
}

interface BatchRow {
  batchNumber: string;
  manufacturingDate: string;
  expiryDate: string;
  quantity: number;
  shelfSplits: ShelfRow[];
}

interface LineRow {
  productId: string;
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  hsnCode: string;
  unit: string;
  billedQty: number;
  bonusQty: number;
  unitPrice: number;
  gstRate: number;
  batches: BatchRow[];
}

interface RecordInwardInvoiceModalProps {
  open: boolean;
  onClose: () => void;
  defaultWarehouseId: string;
  defaultProduct?: any;
  portalData: any;
  accessibleWarehouses: any[];
  activeStaff: any;
  postAction: (payload: any) => Promise<any>;
}

const SHELF_LABELS: Record<string, string> = {
  FRESH_GT_90D: 'Fresh (> 90 Days)',
  MID_30_90D: 'Mid Shelf (30–90 Days)',
  NEAR_EXPIRY_LT_30D: 'Near Expiry (< 30 Days)',
  NO_EXPIRY: 'Non-Perishable / No Expiry',
};

export function RecordInwardInvoiceModal({
  open,
  onClose,
  defaultWarehouseId,
  defaultProduct,
  portalData,
  accessibleWarehouses,
  activeStaff,
  postAction,
}: RecordInwardInvoiceModalProps) {
  const catalogVariants = portalData?.catalogVariants || [];
  const vendors = (portalData?.vendors || []).filter((v: any) => v.isActive !== false);

  const makeInitialLine = (cv: any): LineRow => ({
    productId: cv?.productId || '',
    variantId: cv?.variantId || '',
    productName: cv?.productName || '',
    variantName: cv?.variantName || 'Standard',
    sku: cv?.sku || '',
    hsnCode: cv?.hsnCode || '',
    unit: cv?.unit || 'piece',
    billedQty: 10,
    bonusQty: 0,
    unitPrice: Number(cv?.price) || 0,
    gstRate: Number(cv?.gstRate) || 0,
    batches: [
      {
        batchNumber: `BAT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-01`,
        manufacturingDate: new Date().toISOString().slice(0, 10),
        expiryDate: '',
        quantity: 10,
        shelfSplits: [{ shelfBucket: 'NO_EXPIRY', quantity: 10, binCode: 'RACK-A1' }],
      },
    ],
  });

  const [warehouseId, setWarehouseId] = useState(defaultWarehouseId || accessibleWarehouses[0]?.id || '');
  const [sourceType, setSourceType] = useState<'FACTORY' | 'VENDOR'>('FACTORY');
  const [supplierId, setSupplierId] = useState(vendors[0]?.id || '');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<LineRow[]>(() =>
    defaultProduct ? [makeInitialLine(defaultProduct)] : catalogVariants[0] ? [makeInitialLine(catalogVariants[0])] : []
  );
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectedWh = accessibleWarehouses.find((w: any) => w.id === warehouseId);
  const selectedVendor = vendors.find((v: any) => v.id === supplierId);

  const interState = useMemo(() => {
    if (sourceType === 'FACTORY') {
      return isInterStateSupply('29AABCA1234F1Z5', '29', selectedWh?.gstin, selectedWh?.stateCode || '29');
    }
    return isInterStateSupply(selectedVendor?.gstin, '29', selectedWh?.gstin, selectedWh?.stateCode || '29');
  }, [sourceType, selectedVendor, selectedWh]);

  const totals = useMemo(() => {
    let subTotal = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    let grandTotal = 0;
    let totalBilled = 0;
    let totalBonus = 0;
    for (const ln of lines) {
      const tax = computeLineGst(ln.billedQty, ln.unitPrice, ln.gstRate, interState);
      subTotal += tax.taxableAmount;
      cgst += tax.cgstAmount;
      sgst += tax.sgstAmount;
      igst += tax.igstAmount;
      grandTotal += tax.lineTotal;
      totalBilled += Number(ln.billedQty) || 0;
      totalBonus += Number(ln.bonusQty) || 0;
    }
    return {
      subTotal: round2(subTotal),
      cgst: round2(cgst),
      sgst: round2(sgst),
      igst: round2(igst),
      grandTotal: round2(grandTotal),
      totalBilled,
      totalBonus,
      totalPhysical: totalBilled + totalBonus,
    };
  }, [lines, interState]);

  const updateLine = (idx: number, updater: (cur: LineRow) => LineRow) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? updater(l) : l)));
  };

  const handleSelectVariant = (idx: number, key: string) => {
    const cv = catalogVariants.find((c: any) => `${c.productId}::${c.variantId}` === key);
    if (!cv) return;
    updateLine(idx, (cur) => ({
      ...cur,
      productId: cv.productId,
      variantId: cv.variantId,
      productName: cv.productName,
      variantName: cv.variantName,
      sku: cv.sku,
      hsnCode: cv.hsnCode || '',
      unit: cv.unit || 'piece',
      unitPrice: Number(cv.price) || 0,
      gstRate: Number(cv.gstRate) || 0,
    }));
  };

  const syncSingleBatchToTotal = (idx: number, newBilled: number, newBonus: number) => {
    const total = Math.max(0, newBilled) + Math.max(0, newBonus);
    updateLine(idx, (cur) => {
      const nextBatches = [...cur.batches];
      if (nextBatches.length === 1) {
        const b = { ...nextBatches[0], quantity: total };
        if (b.shelfSplits.length === 1) {
          b.shelfSplits = [{ ...b.shelfSplits[0], quantity: total }];
        }
        nextBatches[0] = b;
      }
      return { ...cur, billedQty: newBilled, bonusQty: newBonus, batches: nextBatches };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!warehouseId) {
      setFormError('Select a destination warehouse.');
      return;
    }
    if (!invoiceNumber.trim()) {
      setFormError('Official Factory / Vendor ERP Invoice Number is required.');
      return;
    }
    if (sourceType === 'VENDOR' && !supplierId) {
      setFormError('Please select a Procurement Vendor.');
      return;
    }
    if (lines.length === 0) {
      setFormError('Add at least one SKU line item.');
      return;
    }

    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const totalPhysical = (Number(ln.billedQty) || 0) + (Number(ln.bonusQty) || 0);
      if (!ln.productId || totalPhysical <= 0) {
        setFormError(`Line ${i + 1}: select a product and enter Billed + Bonus qty > 0.`);
        return;
      }
      const batchSum = ln.batches.reduce((s, b) => s + (Number(b.quantity) || 0), 0);
      if (batchSum !== totalPhysical) {
        setFormError(
          `Line ${i + 1} (${ln.productName}): Batch total (${batchSum}) must strictly match Billed + Bonus (${totalPhysical}).`
        );
        return;
      }
      for (const b of ln.batches) {
        if (!b.batchNumber.trim()) {
          setFormError(`Line ${i + 1}: every batch requires a Batch / Lot Number.`);
          return;
        }
        const shelfSum = b.shelfSplits.reduce((s, sp) => s + (Number(sp.quantity) || 0), 0);
        if (shelfSum !== Number(b.quantity)) {
          setFormError(
            `Line ${i + 1}, Batch ${b.batchNumber}: Shelf-life split total (${shelfSum}) must equal Batch qty (${b.quantity}).`
          );
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      const res = await postAction({
        action: 'RECORD_INWARD_INVOICE',
        warehouseId,
        sourceType,
        supplierId: sourceType === 'VENDOR' ? supplierId : undefined,
        invoiceNumber: invoiceNumber.trim(),
        invoiceDate,
        dueDate,
        notes,
        items: lines,
        performedBy: activeStaff?.name,
      });
      if (res?.success) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WmsDialog
      open={open}
      onClose={onClose}
      title="Record Official Inward Invoice (DMS Inbound Operations)"
      subtitle="Billed Qty + Free/Bonus Qty + 4-Tier Batch & Shelf-Life Allocation. Physical stock increases by Billed + Bonus; billing charges Billed Qty only."
      maxWidthClass="max-w-4xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div
            role="alert"
            aria-live="polite"
            className="bg-rose-50 border border-rose-300 text-rose-800 rounded p-2.5 flex items-center gap-2 text-xs font-medium"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {/* Source Selector */}
        <fieldset className="border border-slate-200 rounded p-3 bg-slate-50/60 space-y-3">
          <legend className="text-[11px] font-bold uppercase tracking-wider text-slate-600 px-1">
            1. Inward Source &amp; Official ERP Invoice Header
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="inw-source" className="block font-semibold text-slate-700 mb-1">
                Inward Source Type *
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setSourceType('FACTORY')}
                  className={`py-1.5 px-2 rounded border font-semibold cursor-pointer ${
                    sourceType === 'FACTORY'
                      ? 'bg-indigo-50 border-indigo-600 text-indigo-800'
                      : 'bg-white border-[#d2d6de] text-slate-600'
                  }`}
                >
                  Factory / Plant
                </button>
                <button
                  type="button"
                  onClick={() => setSourceType('VENDOR')}
                  className={`py-1.5 px-2 rounded border font-semibold cursor-pointer ${
                    sourceType === 'VENDOR'
                      ? 'bg-blue-50 border-[#2585be] text-[#2585be]'
                      : 'bg-white border-[#d2d6de] text-slate-600'
                  }`}
                >
                  Procurement Vendor
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="inw-warehouse" className="block font-semibold text-slate-700 mb-1">
                Receiving Warehouse *
              </label>
              <select
                id="inw-warehouse"
                name="warehouseId"
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                required
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
              >
                {accessibleWarehouses.map((w: any) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.tier})
                  </option>
                ))}
              </select>
            </div>

            {sourceType === 'VENDOR' ? (
              <div>
                <label htmlFor="inw-vendor" className="block font-semibold text-slate-700 mb-1">
                  Supplier / Vendor *
                </label>
                <select
                  id="inw-vendor"
                  name="supplierId"
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  required
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                >
                  <option value="">-- Choose Vendor --</option>
                  {vendors.map((v: any) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.code})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Supplying Plant</label>
                <div className="border border-indigo-200 bg-indigo-50/60 text-indigo-800 rounded px-2.5 py-1.5 font-semibold">
                  Agri-Mart Factory HQ / Plant (GSTIN: 29AABCA1234F1Z5)
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="inw-invno" className="block font-semibold text-slate-700 mb-1">
                ERP / Supplier Invoice # *
              </label>
              <input
                id="inw-invno"
                name="invoiceNumber"
                type="text"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                placeholder="e.g. FAC/26-27/1042"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white font-mono"
              />
            </div>
            <div>
              <label htmlFor="inw-date" className="block font-semibold text-slate-700 mb-1">
                Invoice Date *
              </label>
              <input
                id="inw-date"
                name="invoiceDate"
                type="date"
                required
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
              />
            </div>
            <div>
              <label htmlFor="inw-due" className="block font-semibold text-slate-700 mb-1">
                Payment Due Date
              </label>
              <input
                id="inw-due"
                name="dueDate"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
              />
            </div>
          </div>
        </fieldset>

        {/* Line Items with Billed + Bonus + 4-Tier Batch & Shelf-Life Splits */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#2585be]" />
              2. SKU Lines, Bonus/Credit Units &amp; 4-Tier Batch / Shelf-Life Breakdown
            </h2>
            <WmsButton
              type="button"
              variant="secondary"
              size="sm"
              icon={<Plus className="w-3 h-3" />}
              onClick={() => {
                if (catalogVariants[0]) setLines((prev) => [...prev, makeInitialLine(catalogVariants[0])]);
              }}
            >
              Add SKU Line
            </WmsButton>
          </div>

          {lines.map((ln, idx) => {
            const totalPhysical = (Number(ln.billedQty) || 0) + (Number(ln.bonusQty) || 0);
            const batchSum = ln.batches.reduce((s, b) => s + (Number(b.quantity) || 0), 0);
            const batchValid = batchSum === totalPhysical && totalPhysical > 0;
            const tax = computeLineGst(ln.billedQty, ln.unitPrice, ln.gstRate, interState);

            return (
              <div key={idx} className="border border-[#d2d6de] rounded p-3 bg-white space-y-3">
                <div className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-12 sm:col-span-4">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Product &amp; Variant *</label>
                    <select
                      value={`${ln.productId}::${ln.variantId}`}
                      onChange={(e) => handleSelectVariant(idx, e.target.value)}
                      className="w-full border border-[#d2d6de] rounded px-2 py-1.5 bg-white"
                    >
                      {catalogVariants.map((cv: any) => (
                        <option key={`${cv.productId}::${cv.variantId}`} value={`${cv.productId}::${cv.variantId}`}>
                          {cv.productName} ({cv.variantName}) [{cv.sku}]
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Billed Qty *</label>
                    <input
                      type="number"
                      min={0}
                      value={ln.billedQty}
                      onChange={(e) => syncSingleBatchToTotal(idx, Math.max(0, Number(e.target.value) || 0), ln.bonusQty)}
                      className="w-full border border-[#d2d6de] rounded px-2 py-1.5"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-emerald-700 mb-1">Bonus / Free Qty</label>
                    <input
                      type="number"
                      min={0}
                      value={ln.bonusQty}
                      onChange={(e) => syncSingleBatchToTotal(idx, ln.billedQty, Math.max(0, Number(e.target.value) || 0))}
                      className="w-full border border-emerald-300 bg-emerald-50/40 rounded px-2 py-1.5"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Unit Rate (₹)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={ln.unitPrice}
                      onChange={(e) => updateLine(idx, (cur) => ({ ...cur, unitPrice: Math.max(0, Number(e.target.value) || 0) }))}
                      className="w-full border border-[#d2d6de] rounded px-2 py-1.5"
                    />
                  </div>
                  <div className="col-span-8 sm:col-span-1">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">GST %</label>
                    <input
                      type="number"
                      min={0}
                      max={28}
                      value={ln.gstRate}
                      onChange={(e) => updateLine(idx, (cur) => ({ ...cur, gstRate: Math.max(0, Number(e.target.value) || 0) }))}
                      className="w-full border border-[#d2d6de] rounded px-2 py-1.5"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-1 flex justify-end">
                    {lines.length > 1 && (
                      <button
                        type="button"
                        aria-label="Remove SKU line"
                        onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Live 4-Tier Contract Banner */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 text-[11px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-700">
                      Physical Stock In: <strong className="text-emerald-700">+{totalPhysical}</strong>{' '}
                      <span className="text-slate-500">
                        (Billed {ln.billedQty} + Bonus {ln.bonusQty})
                      </span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold ${
                        batchValid
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {batchValid ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                      Σ Batches: {batchSum} / {totalPhysical}
                    </span>
                  </div>
                  <div className="font-mono text-slate-700">
                    Billed Value: <strong>₹{tax.lineTotal.toLocaleString('en-IN')}</strong>{' '}
                    <span className="text-[10px] text-slate-500">
                      ({interState ? `IGST ${ln.gstRate}%` : `CGST ${ln.gstRate / 2}% + SGST ${ln.gstRate / 2}%`})
                    </span>
                  </div>
                </div>

                {/* Batches & Shelf-Life Allocation */}
                <div className="space-y-2 pl-2 border-l-2 border-[#2585be]/40">
                  {ln.batches.map((b, bIdx) => {
                    const shelfSum = b.shelfSplits.reduce((s, sp) => s + (Number(sp.quantity) || 0), 0);
                    const shelfValid = shelfSum === Number(b.quantity);
                    return (
                      <div key={bIdx} className="bg-[#f4f6f9] border border-[#e5e7eb] rounded p-2.5 space-y-2">
                        <div className="grid grid-cols-12 gap-2 items-end">
                          <div className="col-span-6 sm:col-span-3">
                            <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Batch / Lot # *</label>
                            <input
                              type="text"
                              autoCorrect="off"
                              spellCheck={false}
                              value={b.batchNumber}
                              onChange={(e) =>
                                updateLine(idx, (cur) => ({
                                  ...cur,
                                  batches: cur.batches.map((row, bi) =>
                                    bi === bIdx ? { ...row, batchNumber: e.target.value } : row
                                  ),
                                }))
                              }
                              className="w-full border border-[#d2d6de] rounded px-2 py-1 bg-white font-mono text-[11px]"
                            />
                          </div>
                          <div className="col-span-6 sm:col-span-3">
                            <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Mfg Date</label>
                            <input
                              type="date"
                              value={b.manufacturingDate}
                              onChange={(e) =>
                                updateLine(idx, (cur) => ({
                                  ...cur,
                                  batches: cur.batches.map((row, bi) =>
                                    bi === bIdx ? { ...row, manufacturingDate: e.target.value } : row
                                  ),
                                }))
                              }
                              className="w-full border border-[#d2d6de] rounded px-2 py-1 bg-white text-[11px]"
                            />
                          </div>
                          <div className="col-span-6 sm:col-span-3">
                            <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Expiry Date</label>
                            <input
                              type="date"
                              value={b.expiryDate}
                              onChange={(e) =>
                                updateLine(idx, (cur) => ({
                                  ...cur,
                                  batches: cur.batches.map((row, bi) =>
                                    bi === bIdx ? { ...row, expiryDate: e.target.value } : row
                                  ),
                                }))
                              }
                              className="w-full border border-[#d2d6de] rounded px-2 py-1 bg-white text-[11px]"
                            />
                          </div>
                          <div className="col-span-4 sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Batch Qty *</label>
                            <input
                              type="number"
                              min={1}
                              value={b.quantity}
                              onChange={(e) => {
                                const q = Math.max(0, Number(e.target.value) || 0);
                                updateLine(idx, (cur) => ({
                                  ...cur,
                                  batches: cur.batches.map((row, bi) => {
                                    if (bi !== bIdx) return row;
                                    const nextSplits =
                                      row.shelfSplits.length === 1
                                        ? [{ ...row.shelfSplits[0], quantity: q }]
                                        : row.shelfSplits;
                                    return { ...row, quantity: q, shelfSplits: nextSplits };
                                  }),
                                }));
                              }}
                              className="w-full border border-[#d2d6de] rounded px-2 py-1 bg-white text-[11px] font-bold"
                            />
                          </div>
                          <div className="col-span-2 sm:col-span-1 flex justify-end">
                            {ln.batches.length > 1 && (
                              <button
                                type="button"
                                aria-label="Remove batch"
                                onClick={() =>
                                  updateLine(idx, (cur) => ({
                                    ...cur,
                                    batches: cur.batches.filter((_, bi) => bi !== bIdx),
                                  }))
                                }
                                className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Tier 4: Shelf-Life / Bin Splits */}
                        <div className="space-y-1.5 pt-1 border-t border-slate-200/80">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-semibold text-slate-600">
                              Shelf-Life &amp; Bin Allocation{' '}
                              <span className={shelfValid ? 'text-emerald-700' : 'text-rose-700 font-bold'}>
                                (Σ {shelfSum} / {b.quantity})
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateLine(idx, (cur) => ({
                                  ...cur,
                                  batches: cur.batches.map((row, bi) =>
                                    bi === bIdx
                                      ? {
                                          ...row,
                                          shelfSplits: [
                                            ...row.shelfSplits,
                                            { shelfBucket: 'FRESH_GT_90D', quantity: 0, binCode: '' },
                                          ],
                                        }
                                      : row
                                  ),
                                }))
                              }
                              className="text-[#2585be] hover:underline font-semibold cursor-pointer"
                            >
                              + Split Shelf / Bin
                            </button>
                          </div>
                          {b.shelfSplits.map((sp, sIdx) => (
                            <div key={sIdx} className="grid grid-cols-12 gap-2 items-center">
                              <div className="col-span-5">
                                <select
                                  value={sp.shelfBucket}
                                  onChange={(e) =>
                                    updateLine(idx, (cur) => ({
                                      ...cur,
                                      batches: cur.batches.map((row, bi) =>
                                        bi === bIdx
                                          ? {
                                              ...row,
                                              shelfSplits: row.shelfSplits.map((sRow, si) =>
                                                si === sIdx ? { ...sRow, shelfBucket: e.target.value as any } : sRow
                                              ),
                                            }
                                          : row
                                      ),
                                    }))
                                  }
                                  className="w-full border border-[#d2d6de] rounded px-2 py-1 bg-white text-[11px]"
                                >
                                  {Object.entries(SHELF_LABELS).map(([k, lbl]) => (
                                    <option key={k} value={k}>
                                      {lbl}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-span-4">
                                <input
                                  placeholder="Bin / Rack (e.g. RACK-A1)"
                                  value={sp.binCode}
                                  onChange={(e) =>
                                    updateLine(idx, (cur) => ({
                                      ...cur,
                                      batches: cur.batches.map((row, bi) =>
                                        bi === bIdx
                                          ? {
                                              ...row,
                                              shelfSplits: row.shelfSplits.map((sRow, si) =>
                                                si === sIdx ? { ...sRow, binCode: e.target.value } : sRow
                                              ),
                                            }
                                          : row
                                      ),
                                    }))
                                  }
                                  className="w-full border border-[#d2d6de] rounded px-2 py-1 bg-white text-[11px] font-mono"
                                />
                              </div>
                              <div className="col-span-2">
                                <input
                                  type="number"
                                  min={0}
                                  value={sp.quantity}
                                  onChange={(e) =>
                                    updateLine(idx, (cur) => ({
                                      ...cur,
                                      batches: cur.batches.map((row, bi) =>
                                        bi === bIdx
                                          ? {
                                              ...row,
                                              shelfSplits: row.shelfSplits.map((sRow, si) =>
                                                si === sIdx ? { ...sRow, quantity: Math.max(0, Number(e.target.value) || 0) } : sRow
                                              ),
                                            }
                                          : row
                                      ),
                                    }))
                                  }
                                  className="w-full border border-[#d2d6de] rounded px-2 py-1 bg-white text-[11px]"
                                />
                              </div>
                              <div className="col-span-1 flex justify-end">
                                {b.shelfSplits.length > 1 && (
                                  <button
                                    type="button"
                                    aria-label="Remove shelf split"
                                    onClick={() =>
                                      updateLine(idx, (cur) => ({
                                        ...cur,
                                        batches: cur.batches.map((row, bi) =>
                                          bi === bIdx
                                            ? { ...row, shelfSplits: row.shelfSplits.filter((_, si) => si !== sIdx) }
                                            : row
                                        ),
                                      }))
                                    }
                                    className="text-rose-600 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      updateLine(idx, (cur) => ({
                        ...cur,
                        batches: [
                          ...cur.batches,
                          {
                            batchNumber: `BAT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-0${cur.batches.length + 1}`,
                            manufacturingDate: new Date().toISOString().slice(0, 10),
                            expiryDate: '',
                            quantity: 0,
                            shelfSplits: [{ shelfBucket: 'NO_EXPIRY', quantity: 0, binCode: '' }],
                          },
                        ],
                      }))
                    }
                    className="text-[11px] font-semibold text-[#2585be] hover:underline cursor-pointer"
                  >
                    + Add Another Batch for this SKU
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Notes & Financial Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          <div>
            <label htmlFor="inw-notes" className="block font-semibold text-slate-700 mb-1">
              Inward / GRN Remarks
            </label>
            <textarea
              id="inw-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="LR / Transport note, condition on arrival, scheme details..."
              className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
            />
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-3 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Physical Stock Added (Billed + Bonus):</span>
              <strong className="text-emerald-700">
                +{totals.totalPhysical} ({totals.totalBilled} + {totals.totalBonus} free)
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Taxable Sub-Total (Billed Qty Only):</span>
              <span className="font-mono">₹{totals.subTotal.toLocaleString('en-IN')}</span>
            </div>
            {interState ? (
              <div className="flex justify-between">
                <span className="text-slate-600">IGST (Inter-State):</span>
                <span className="font-mono">₹{totals.igst.toLocaleString('en-IN')}</span>
              </div>
            ) : (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-600">CGST:</span>
                  <span className="font-mono">₹{totals.cgst.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">SGST:</span>
                  <span className="font-mono">₹{totals.sgst.toLocaleString('en-IN')}</span>
                </div>
              </>
            )}
            <div className="flex justify-between font-bold text-sm text-slate-900 border-t border-slate-200 pt-1.5 mt-1">
              <span>Payable Inward Invoice Total:</span>
              <span className="font-mono">₹{totals.grandTotal.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <WmsButton type="button" onClick={onClose}>
            Cancel
          </WmsButton>
          <WmsButton type="submit" variant="success" disabled={submitting}>
            {submitting ? 'Posting Inward Invoice...' : 'Post Inward Invoice & Credit Stock'}
          </WmsButton>
        </div>
      </form>
    </WmsDialog>
  );
}
