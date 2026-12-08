'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  AlertTriangle,
  Truck,
  FileText,
  Clock,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { WmsDialog } from './WmsDialog';
import { WmsButton } from './WmsButton';
import {
  calculateDefaultEwayBillValidity,
  computeLineGst,
  isInterStateSupply,
  round2,
} from '@/lib/dms-utils';

interface GenerateSalesInvoiceWizardProps {
  open: boolean;
  onClose: () => void;
  po: any;
  portalData: any;
  activeStaff: any;
  postAction: (payload: any) => Promise<any>;
}

const STEP_TITLES = [
  'PO & Address Review',
  'Invoice Numbering',
  'Dispatch Qty & Fleet',
  'e-Way Bill Mode',
  'Validity Cutoff',
  'Review & Submit',
];

function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function GenerateSalesInvoiceWizard({
  open,
  onClose,
  po,
  portalData,
  activeStaff,
  postAction,
}: GenerateSalesInvoiceWizardProps) {
  const router = useRouter();
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);

  const warehouse = (portalData?.warehouses || []).find((w: any) => w.id === po?.warehouseId);
  const drivers = warehouse?.drivers || [];

  const getAvailableStock = (productId: string, variantId: string) => {
    const row = (portalData?.stocks || []).find(
      (s: any) => s.locationId === po?.warehouseId && s.productId === productId && s.variantId === variantId
    );
    return row ? Math.max(0, (row.onHand || 0) - (row.reserved || 0)) : 0;
  };

  const [step, setStep] = useState(1);
  const [invoiceNumberMode, setInvoiceNumberMode] = useState<'AUTO' | 'MANUAL'>(
    warehouse?.invoiceAutoGenerate === false ? 'MANUAL' : 'AUTO'
  );
  const [manualInvoiceNumber, setManualInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10));
  const [supplyType, setSupplyType] = useState<'B2B' | 'B2C' | 'SEZ' | 'DEEMED_EXPORT'>(
    warehouse?.defaultSupplyType || 'B2B'
  );

  const [dispatchQtys, setDispatchQtys] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const it of po?.items || []) {
      const poRem = Math.max(0, (it.orderedQty || 0) - (it.dispatchedQty || 0));
      const avail = getAvailableStock(it.productId, it.variantId);
      map[it.id] = Math.min(poRem, avail);
    }
    return map;
  });

  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [driverLicenseNo, setDriverLicenseNo] = useState('');
  const [dcNumber, setDcNumber] = useState('');
  const [dispatchedThrough, setDispatchedThrough] = useState('Own Fleet / Road');
  const [approxDistanceKm, setApproxDistanceKm] = useState('45');

  const [ewayBillMode, setEwayBillMode] = useState<'AUTO' | 'MANUAL' | 'SKIPPED'>(
    warehouse?.ewayBillAutoGenerate === false ? 'MANUAL' : 'AUTO'
  );
  const [manualEwayBillNumber, setManualEwayBillNumber] = useState('');
  const [validUptoLocal, setValidUptoLocal] = useState(() =>
    toDatetimeLocalValue(calculateDefaultEwayBillValidity())
  );
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    stepHeadingRef.current?.focus();
  }, [step]);

  const interState = useMemo(
    () => isInterStateSupply(warehouse?.gstin, warehouse?.stateCode || '29', po?.buyerGstin, po?.buyerStateCode),
    [warehouse, po]
  );

  const previewAutoNumber = useMemo(() => {
    const prefix = warehouse?.invoicePrefix || `AGM/${warehouse?.code || 'WH'}/`;
    const nextSeq = (warehouse?.invoiceSequence || 0) + 1;
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }, [warehouse]);

  const lineSummaries = useMemo(() => {
    return (po?.items || []).map((it: any) => {
      const poRemaining = Math.max(0, (it.orderedQty || 0) - (it.dispatchedQty || 0));
      const availableStock = getAvailableStock(it.productId, it.variantId);
      const maxAllowed = Math.min(poRemaining, availableStock);
      const qty = Math.max(0, Math.floor(Number(dispatchQtys[it.id]) || 0));
      const tax = computeLineGst(qty, it.unitPrice, it.gstRate || 0, interState);
      return {
        ...it,
        poRemaining,
        availableStock,
        maxAllowed,
        dispatchQty: qty,
        shortage: poRemaining > availableStock,
        ...tax,
      };
    });
  }, [po, dispatchQtys, interState, portalData]);

  const totals = useMemo(() => {
    const active = lineSummaries.filter((l: any) => l.dispatchQty > 0);
    return {
      totalUnits: active.reduce((s: number, l: any) => s + l.dispatchQty, 0),
      subTotal: round2(active.reduce((s: number, l: any) => s + l.taxableAmount, 0)),
      cgst: round2(active.reduce((s: number, l: any) => s + l.cgstAmount, 0)),
      sgst: round2(active.reduce((s: number, l: any) => s + l.sgstAmount, 0)),
      igst: round2(active.reduce((s: number, l: any) => s + l.igstAmount, 0)),
      grandTotal: round2(active.reduce((s: number, l: any) => s + l.lineTotal, 0)),
    };
  }, [lineSummaries]);

  const applyPreset = (mode: 'ALL' | 'HALF' | 'ZERO') => {
    const next: Record<string, number> = {};
    for (const ln of lineSummaries) {
      if (mode === 'ALL') next[ln.id] = ln.maxAllowed;
      else if (mode === 'HALF') next[ln.id] = Math.min(ln.maxAllowed, Math.ceil(ln.poRemaining / 2));
      else next[ln.id] = 0;
    }
    setDispatchQtys(next);
  };

  const handleDriverPick = (drvId: string) => {
    setSelectedDriverId(drvId);
    const drv = drivers.find((d: any) => d.id === drvId);
    if (drv) {
      setDriverName(drv.name || '');
      setDriverPhone(drv.phone || '');
      setDriverLicenseNo(drv.licenseNo || '');
      if (drv.vehicleNo) setVehicleNumber(drv.vehicleNo);
    }
  };

  const goNext = () => {
    setErrorMsg('');
    if (step === 2 && invoiceNumberMode === 'MANUAL' && !manualInvoiceNumber.trim()) {
      setErrorMsg('Please enter a Manual Invoice Number before continuing.');
      return;
    }
    if (step === 3) {
      if (totals.totalUnits <= 0) {
        setErrorMsg('Enter dispatch quantity (> 0) for at least one SKU.');
        return;
      }
      for (const ln of lineSummaries) {
        if (ln.dispatchQty > ln.maxAllowed) {
          setErrorMsg(
            `Dispatch qty (${ln.dispatchQty}) for ${ln.productName} exceeds allowed cap (${ln.maxAllowed}: min of PO balance ${ln.poRemaining} & available stock ${ln.availableStock}).`
          );
          return;
        }
      }
    }
    if (step === 4) {
      if (ewayBillMode === 'MANUAL') {
        const clean = manualEwayBillNumber.replace(/\s+/g, '');
        if (!/^\d{12}$/.test(clean)) {
          setErrorMsg('Manual e-Way Bill Number must be exactly 12 numeric digits.');
          return;
        }
      }
      if (ewayBillMode === 'SKIPPED') {
        setStep(6); // Fast-forward past Step 5 per KSDL DMS workflow
        return;
      }
    }
    setStep((s) => Math.min(6, s + 1));
  };

  const goBack = () => {
    setErrorMsg('');
    if (step === 6 && ewayBillMode === 'SKIPPED') {
      setStep(4);
      return;
    }
    setStep((s) => Math.max(1, s - 1));
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const payloadItems = lineSummaries
        .filter((l: any) => l.dispatchQty > 0)
        .map((l: any) => ({
          poItemId: l.id,
          productId: l.productId,
          variantId: l.variantId,
          dispatchQty: l.dispatchQty,
          unitPrice: l.unitPrice,
        }));

      const res = await postAction({
        action: 'GENERATE_SALES_INVOICE',
        poId: po.id,
        invoiceNumberMode,
        manualInvoiceNumber: invoiceNumberMode === 'MANUAL' ? manualInvoiceNumber.trim() : undefined,
        invoiceDate,
        dueDate,
        supplyType,
        items: payloadItems,
        vehicleNumber,
        driverName,
        driverPhone,
        driverLicenseNo,
        dcNumber,
        dispatchedThrough,
        approxDistanceKm: Number(approxDistanceKm) || 45,
        ewayBillMode,
        manualEwayBillNumber: ewayBillMode === 'MANUAL' ? manualEwayBillNumber.replace(/\s+/g, '') : undefined,
        ewayBillValidUpto: validUptoLocal ? new Date(validUptoLocal).toISOString() : undefined,
        notes,
        createdBy: activeStaff?.name,
      });
      if (res?.success && res?.salesInvoice?.id) {
        onClose();
        router.push(`/warehouse/invoices/sales/${res.salesInvoice.id}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!po) return null;

  return (
    <WmsDialog
      open={open}
      onClose={onClose}
      title={`Generate Tax Invoice & e-Way Bill — PO #${po.poNumber}`}
      subtitle={`Stage-2 Fulfillment Tranche #${(po.linkedInvoiceIds?.length || 0) + 1} • ${po.warehouseName} → ${po.buyerName}`}
      maxWidthClass="max-w-4xl"
    >
      <form onSubmit={handleFinalSubmit} className="space-y-5">
        {/* Accessible Multi-Step Progress Tracker */}
        <nav aria-label="Invoice Generation Progress" className="border-b border-slate-200 pb-3">
          <ol className="grid grid-cols-2 sm:grid-cols-6 gap-1.5 text-[11px]">
            {STEP_TITLES.map((title, i) => {
              const num = i + 1;
              const isSkipped = num === 5 && ewayBillMode === 'SKIPPED';
              const active = step === num;
              const done = step > num && !isSkipped;
              return (
                <li
                  key={num}
                  aria-current={active ? 'step' : undefined}
                  className={`px-2 py-1.5 rounded border font-semibold flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#2585be] text-white border-[#1f72a3]'
                      : isSkipped
                      ? 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                      : done
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-50 text-slate-500 border-slate-200'
                  }`}
                >
                  <span className="font-mono text-[10px]">{num}.</span>
                  <span className="truncate">{title}</span>
                </li>
              );
            })}
          </ol>
        </nav>

        {errorMsg && (
          <div
            role="alert"
            aria-live="polite"
            className="bg-rose-50 border border-rose-300 text-rose-800 rounded p-2.5 flex items-center gap-2 font-medium"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* STEP 1: PO & WAREHOUSE BINDING REVIEW */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 ref={stepHeadingRef} tabIndex={-1} className="text-sm font-bold text-slate-900 outline-none">
              Step 1: Purchase Order &amp; Bill-To / Ship-To Verification
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="border border-slate-200 rounded p-3 bg-slate-50/70 space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Billed To (Buyer)</div>
                <div className="font-bold text-slate-900">{po.buyerName}</div>
                <div className="text-slate-600">{po.billingAddress}</div>
                {po.buyerGstin && <div className="font-mono text-[11px] text-slate-700">GSTIN: {po.buyerGstin}</div>}
                {po.buyerPhone && <div className="text-[11px] text-slate-600">Phone: {po.buyerPhone}</div>}
              </div>

              <div className="border border-slate-200 rounded p-3 bg-blue-50/40 space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#2585be]">Shipped To (Consignee)</div>
                <div className="font-bold text-slate-900">{po.destinationWarehouseName || po.buyerName}</div>
                <div className="text-slate-600">{po.shippingAddress}</div>
                <div className="text-[11px] font-semibold text-slate-700 pt-1">
                  GST Regime:{' '}
                  <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200">
                    {interState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}
                  </span>
                </div>
              </div>
            </div>

            {po.poDocumentName && (
              <div className="bg-emerald-50 border border-emerald-200 rounded p-2.5 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-emerald-800 font-semibold">
                  <FileText className="w-4 h-4" /> Attached Buyer PO Document: {po.poDocumentName}
                </span>
                {po.poDocumentDataUrl && (
                  <a
                    href={po.poDocumentDataUrl}
                    download={po.poDocumentName}
                    className="text-[#2585be] font-semibold hover:underline"
                  >
                    Download PO File
                  </a>
                )}
              </div>
            )}

            <div className="border border-slate-200 rounded overflow-hidden">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 font-semibold text-slate-700">
                    <th className="py-2 px-3">Product &amp; SKU</th>
                    <th className="py-2 px-3 text-center">Ordered</th>
                    <th className="py-2 px-3 text-center">Dispatched</th>
                    <th className="py-2 px-3 text-center">PO Balance</th>
                    <th className="py-2 px-3 text-center">Live Stock Avail.</th>
                  </tr>
                </thead>
                <tbody>
                  {lineSummaries.map((ln: any) => (
                    <tr key={ln.id} className="border-b border-slate-100">
                      <td className="py-2 px-3">
                        <div className="font-semibold text-slate-800">{ln.productName}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {ln.variantName} • {ln.sku} • GST {ln.gstRate}%
                        </div>
                      </td>
                      <td className="py-2 px-3 text-center">{ln.orderedQty}</td>
                      <td className="py-2 px-3 text-center text-slate-600">{ln.dispatchedQty}</td>
                      <td className="py-2 px-3 text-center font-bold text-[#2585be]">{ln.poRemaining}</td>
                      <td className="py-2 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded font-bold ${
                            ln.availableStock === 0
                              ? 'bg-rose-50 text-rose-700'
                              : ln.shortage
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {ln.availableStock}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* STEP 2: INVOICE NUMBERING & DATES */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 ref={stepHeadingRef} tabIndex={-1} className="text-sm font-bold text-slate-900 outline-none">
              Step 2: Commercial Tax Invoice Numbering &amp; Supply Type
            </h2>

            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-slate-700 mb-1">Invoice Number Mode</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  className={`border rounded p-3 cursor-pointer flex items-start gap-2.5 ${
                    invoiceNumberMode === 'AUTO'
                      ? 'border-[#2585be] bg-blue-50/50'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <input
                    type="radio"
                    name="invMode"
                    checked={invoiceNumberMode === 'AUTO'}
                    onChange={() => setInvoiceNumberMode('AUTO')}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-bold text-slate-900">Auto-Generate Sequential #</div>
                    <div className="text-[11px] text-slate-500">
                      Next number: <strong className="font-mono text-[#2585be]">{previewAutoNumber}</strong>
                    </div>
                  </div>
                </label>

                <label
                  className={`border rounded p-3 cursor-pointer flex items-start gap-2.5 ${
                    invoiceNumberMode === 'MANUAL'
                      ? 'border-[#2585be] bg-blue-50/50'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <input
                    type="radio"
                    name="invMode"
                    checked={invoiceNumberMode === 'MANUAL'}
                    onChange={() => setInvoiceNumberMode('MANUAL')}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-bold text-slate-900">Manual Pre-Printed / ERP Invoice #</div>
                    <div className="text-[11px] text-slate-500">Enter an external/custom commercial invoice #</div>
                  </div>
                </label>
              </div>
            </fieldset>

            {invoiceNumberMode === 'MANUAL' && (
              <div>
                <label htmlFor="wiz-manual-inv" className="block font-semibold text-slate-700 mb-1">
                  Manual Invoice Number *
                </label>
                <input
                  id="wiz-manual-inv"
                  type="text"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="e.g. AGM/26-27/0991"
                  value={manualInvoiceNumber}
                  onChange={(e) => setManualInvoiceNumber(e.target.value)}
                  className="w-full border border-[#d2d6de] rounded px-3 py-2 font-mono font-bold"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="wiz-inv-date" className="block font-semibold text-slate-700 mb-1">
                  Invoice Date *
                </label>
                <input
                  id="wiz-inv-date"
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
                />
              </div>
              <div>
                <label htmlFor="wiz-due-date" className="block font-semibold text-slate-700 mb-1">
                  Payment Due Date
                </label>
                <input
                  id="wiz-due-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
                />
              </div>
              <div>
                <label htmlFor="wiz-supply" className="block font-semibold text-slate-700 mb-1">
                  GST Supply Type
                </label>
                <select
                  id="wiz-supply"
                  value={supplyType}
                  onChange={(e) => setSupplyType(e.target.value as any)}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                >
                  <option value="B2B">B2B (Business-to-Business)</option>
                  <option value="B2C">B2C (Retail / Direct)</option>
                  <option value="SEZ">SEZ (Special Economic Zone)</option>
                  <option value="DEEMED_EXPORT">Deemed Export</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: ACTUAL DISPATCH QUANTITIES (STOCK-CAPPED) & FLEET */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 ref={stepHeadingRef} tabIndex={-1} className="text-sm font-bold text-slate-900 outline-none">
                Step 3: Dispatch Quantities (Hard-Capped at Physical Stock) &amp; Fleet Details
              </h2>
              <div className="flex items-center gap-1.5">
                <WmsButton type="button" size="sm" variant="primary" onClick={() => applyPreset('ALL')}>
                  Dispatch All Balances
                </WmsButton>
                <WmsButton type="button" size="sm" variant="secondary" onClick={() => applyPreset('HALF')}>
                  50%
                </WmsButton>
                <WmsButton type="button" size="sm" variant="secondary" onClick={() => applyPreset('ZERO')}>
                  Clear (0)
                </WmsButton>
              </div>
            </div>

            <div className="border border-slate-200 rounded overflow-hidden">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 font-semibold text-slate-700">
                    <th className="py-2 px-3">SKU</th>
                    <th className="py-2 px-3 text-center">PO Bal.</th>
                    <th className="py-2 px-3 text-center">In Hand Avail.</th>
                    <th className="py-2 px-3 text-center">Dispatch Now *</th>
                    <th className="py-2 px-3 text-right">Line Total (incl. GST)</th>
                  </tr>
                </thead>
                <tbody>
                  {lineSummaries.map((ln: any) => (
                    <tr key={ln.id} className="border-b border-slate-100">
                      <td className="py-2 px-3">
                        <div className="font-semibold text-slate-800">{ln.productName}</div>
                        <div className="text-[10px] text-slate-500">
                          ₹{Number(ln.unitPrice).toLocaleString('en-IN')} • GST {ln.gstRate}%
                        </div>
                        {ln.availableStock === 0 && ln.poRemaining > 0 && (
                          <div className="text-[10px] text-rose-700 font-bold">0 stock available — cannot dispatch</div>
                        )}
                        {ln.availableStock > 0 && ln.shortage && (
                          <div className="text-[10px] text-amber-700 font-semibold">
                            Partial stock: capped at {ln.maxAllowed} (PO balance {ln.poRemaining})
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 text-center font-semibold">{ln.poRemaining}</td>
                      <td className="py-2 px-3 text-center font-bold text-emerald-700">{ln.availableStock}</td>
                      <td className="py-2 px-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={ln.maxAllowed}
                          disabled={ln.maxAllowed === 0}
                          value={dispatchQtys[ln.id] ?? 0}
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(ln.maxAllowed, Math.floor(Number(e.target.value) || 0)));
                            setDispatchQtys((prev) => ({ ...prev, [ln.id]: val }));
                          }}
                          className="w-24 text-center border border-[#d2d6de] rounded px-2 py-1 font-bold disabled:bg-slate-100"
                        />
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold">
                        ₹{ln.lineTotal.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Fleet & Driver Master */}
            <fieldset className="border border-slate-200 rounded p-3 bg-slate-50/60 space-y-3">
              <legend className="text-[11px] font-bold uppercase tracking-wider text-slate-600 px-1 flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-[#2585be]" /> Fleet &amp; Part-B Transport (Optional)
              </legend>

              {drivers.length > 0 && (
                <div>
                  <label htmlFor="wiz-drv-pick" className="block font-semibold text-slate-700 mb-1">
                    Quick-Select from Warehouse Driver Master
                  </label>
                  <select
                    id="wiz-drv-pick"
                    value={selectedDriverId}
                    onChange={(e) => handleDriverPick(e.target.value)}
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                  >
                    <option value="">-- Choose Registered Driver (auto-fills phone &amp; vehicle) --</option>
                    {drivers.map((d: any) => (
                      <option key={d.id} value={d.id}>
                        {d.name} • {d.phone} {d.vehicleNo ? `(${d.vehicleNo})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="wiz-veh" className="block font-semibold text-slate-700 mb-1">Vehicle Reg. No.</label>
                  <input
                    id="wiz-veh"
                    type="text"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="e.g. KA-25-AB-4421"
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="wiz-drv" className="block font-semibold text-slate-700 mb-1">Driver Name</label>
                  <input
                    id="wiz-drv"
                    type="text"
                    placeholder="Driver full name"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="wiz-dph" className="block font-semibold text-slate-700 mb-1">Driver Mobile</label>
                  <input
                    id="wiz-dph"
                    type="tel"
                    inputMode="numeric"
                    placeholder="10-digit mobile"
                    value={driverPhone}
                    onChange={(e) => setDriverPhone(e.target.value)}
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="wiz-dc" className="block font-semibold text-slate-700 mb-1">Delivery Challan / DC #</label>
                  <input
                    id="wiz-dc"
                    type="text"
                    placeholder="Auto-assigned if blank"
                    value={dcNumber}
                    onChange={(e) => setDcNumber(e.target.value)}
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="wiz-thru" className="block font-semibold text-slate-700 mb-1">Dispatched Through</label>
                  <input
                    id="wiz-thru"
                    type="text"
                    value={dispatchedThrough}
                    onChange={(e) => setDispatchedThrough(e.target.value)}
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="wiz-dist" className="block font-semibold text-slate-700 mb-1">Approx Distance (km)</label>
                  <input
                    id="wiz-dist"
                    type="text"
                    inputMode="numeric"
                    value={approxDistanceKm}
                    onChange={(e) => setApproxDistanceKm(e.target.value.replace(/[^0-9]/g, ''))}
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white font-mono"
                  />
                </div>
              </div>
            </fieldset>
          </div>
        )}

        {/* STEP 4: STATUTORY E-WAY BILL MODE */}
        {step === 4 && (
          <div className="space-y-4">
            <h2 ref={stepHeadingRef} tabIndex={-1} className="text-sm font-bold text-slate-900 outline-none">
              Step 4: Statutory e-Way Bill (Form GST EWB-01) Mode
            </h2>

            <div className="bg-blue-50 border border-blue-200 rounded p-2.5 text-xs text-blue-900">
              Consignment Value: <strong>₹{totals.grandTotal.toLocaleString('en-IN')}</strong>{' '}
              {totals.grandTotal >= 50000
                ? '— Exceeds ₹50,000 threshold (e-Way Bill recommended under GST Rule 138).'
                : '— Below ₹50,000 threshold (eligible to Skip e-Way Bill for intra-city / exempt dispatch).'}
            </div>

            <fieldset className="space-y-2.5">
              <legend className="sr-only">Choose e-Way Bill Generation Mode</legend>

              <label
                className={`block border rounded p-3 cursor-pointer ${
                  ewayBillMode === 'AUTO' ? 'border-emerald-600 bg-emerald-50/50' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="radio"
                    name="ewbMode"
                    checked={ewayBillMode === 'AUTO'}
                    onChange={() => setEwayBillMode('AUTO')}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-bold text-slate-900">Auto-Generate 12-Digit e-Way Bill + IRN + Part-B</div>
                    <div className="text-[11px] text-slate-500">
                      Automatically generates Form GST EWB-01, 64-char IRN, Ack No., and printable QR/Barcode sheet.
                    </div>
                  </div>
                </div>
              </label>

              <label
                className={`block border rounded p-3 cursor-pointer ${
                  ewayBillMode === 'MANUAL' ? 'border-[#2585be] bg-blue-50/50' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="radio"
                    name="ewbMode"
                    checked={ewayBillMode === 'MANUAL'}
                    onChange={() => setEwayBillMode('MANUAL')}
                    className="mt-0.5"
                  />
                  <div className="flex-1">
                    <div className="font-bold text-slate-900">Manual Entry (NIC / GST Portal 12-Digit EWB #)</div>
                    <div className="text-[11px] text-slate-500">
                      Enter the 12-digit e-Way Bill Number already generated on ewaybillgst.gov.in.
                    </div>
                    {ewayBillMode === 'MANUAL' && (
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={12}
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder="12-digit e-Way Bill # (e.g. 572065457371)"
                        value={manualEwayBillNumber}
                        onChange={(e) => setManualEwayBillNumber(e.target.value.replace(/[^0-9]/g, '').slice(0, 12))}
                        className="mt-2 w-full sm:w-72 border border-[#2585be] rounded px-3 py-1.5 font-mono font-bold bg-white"
                      />
                    )}
                  </div>
                </div>
              </label>

              <label
                className={`block border rounded p-3 cursor-pointer ${
                  ewayBillMode === 'SKIPPED' ? 'border-amber-600 bg-amber-50/50' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="radio"
                    name="ewbMode"
                    checked={ewayBillMode === 'SKIPPED'}
                    onChange={() => setEwayBillMode('SKIPPED')}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-bold text-slate-900">Skip e-Way Bill (Exempt / &lt; ₹50,000 / Local Delivery)</div>
                    <div className="text-[11px] text-slate-500">
                      Generates Tax Invoice only and jumps directly to Step 6 Review. Standard 24-hour edit cutoff still applies.
                    </div>
                  </div>
                </div>
              </label>
            </fieldset>
          </div>
        )}

        {/* STEP 5: VALIDITY CUTOFF (NEXT CALENDAR DAY 11:59 PM) */}
        {step === 5 && (
          <div className="space-y-4">
            <h2 ref={stepHeadingRef} tabIndex={-1} className="text-sm font-bold text-slate-900 outline-none flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#2585be]" />
              Step 5: e-Way Bill Validity &amp; Invoice Edit Lockout Cutoff
            </h2>

            <div className="bg-amber-50 border border-amber-200 rounded p-3 space-y-1 text-xs text-amber-900">
              <div className="font-bold">Strict 24-Hour / Next-Day 11:59 PM Lockout Rule:</div>
              <p>
                By default, validity expires at <strong>Tomorrow 11:59 PM</strong>. Until this cutoff, authorized staff can
                adjust dispatch quantities via <strong>Stock Correction</strong> (with mandatory reason &amp; atomic stock delta).
                After this timestamp, the invoice is <strong>permanently locked</strong> and any returning stock must use{' '}
                <strong>Manage Returns (2-Stage Return Buffer)</strong>.
              </p>
            </div>

            <div className="max-w-sm">
              <label htmlFor="wiz-valid-upto" className="block font-semibold text-slate-700 mb-1">
                e-Way Bill Valid Until (Edit Lockout Cutoff) *
              </label>
              <input
                id="wiz-valid-upto"
                type="datetime-local"
                value={validUptoLocal}
                onChange={(e) => setValidUptoLocal(e.target.value)}
                className="w-full border border-[#d2d6de] rounded px-3 py-2 font-mono font-semibold"
              />
              <button
                type="button"
                onClick={() => setValidUptoLocal(toDatetimeLocalValue(calculateDefaultEwayBillValidity()))}
                className="mt-1.5 text-[11px] text-[#2585be] hover:underline font-semibold cursor-pointer"
              >
                Reset to Default (Next Day 11:59 PM)
              </button>
            </div>
          </div>
        )}

        {/* STEP 6: FINAL REVIEW & ATOMIC SUBMIT */}
        {step === 6 && (
          <div className="space-y-4">
            <h2 ref={stepHeadingRef} tabIndex={-1} className="text-sm font-bold text-slate-900 outline-none flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              Step 6: Final Review &amp; Atomic Tax Invoice Commit
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="border border-slate-200 rounded p-3 bg-slate-50">
                <div className="text-[10px] uppercase font-bold text-slate-500">Invoice &amp; PO</div>
                <div className="font-mono font-bold text-[#2585be] mt-0.5">
                  {invoiceNumberMode === 'AUTO' ? `${previewAutoNumber} (Auto)` : manualInvoiceNumber}
                </div>
                <div className="text-slate-600">PO: {po.poNumber} • {supplyType}</div>
                <div className="text-slate-600">Date: {invoiceDate} (Due: {dueDate})</div>
              </div>
              <div className="border border-slate-200 rounded p-3 bg-slate-50">
                <div className="text-[10px] uppercase font-bold text-slate-500">Fleet / Part-B</div>
                <div className="font-bold text-slate-800 mt-0.5">{vehicleNumber || 'No Vehicle Specified'}</div>
                <div className="text-slate-600">{driverName ? `${driverName} (${driverPhone || '—'})` : 'Driver optional'}</div>
                <div className="text-slate-600">Through: {dispatchedThrough}</div>
              </div>
              <div className="border border-slate-200 rounded p-3 bg-emerald-50/50">
                <div className="text-[10px] uppercase font-bold text-emerald-700">Statutory e-Way Bill</div>
                <div className="font-mono font-bold text-slate-900 mt-0.5">
                  {ewayBillMode === 'AUTO'
                    ? 'Auto 12-Digit + IRN'
                    : ewayBillMode === 'MANUAL'
                    ? manualEwayBillNumber
                    : 'Skipped (Exempt)'}
                </div>
                <div className="text-[11px] text-slate-600">
                  Edit Cutoff: {validUptoLocal ? new Date(validUptoLocal).toLocaleString('en-IN') : 'Next Day 11:59 PM'}
                </div>
              </div>
            </div>

            <div className="border border-slate-200 rounded overflow-hidden">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 font-semibold text-slate-700">
                    <th className="py-2 px-3">Product</th>
                    <th className="py-2 px-3 text-center">Qty</th>
                    <th className="py-2 px-3 text-right">Rate</th>
                    <th className="py-2 px-3 text-right">Taxable</th>
                    <th className="py-2 px-3 text-right">{interState ? 'IGST' : 'CGST + SGST'}</th>
                    <th className="py-2 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {lineSummaries
                    .filter((l: any) => l.dispatchQty > 0)
                    .map((ln: any) => (
                      <tr key={ln.id} className="border-b border-slate-100">
                        <td className="py-2 px-3 font-semibold text-slate-800">
                          {ln.productName} <span className="font-normal text-slate-500">({ln.variantName})</span>
                        </td>
                        <td className="py-2 px-3 text-center font-bold">{ln.dispatchQty}</td>
                        <td className="py-2 px-3 text-right font-mono">₹{ln.unitPrice.toLocaleString('en-IN')}</td>
                        <td className="py-2 px-3 text-right font-mono">₹{ln.taxableAmount.toLocaleString('en-IN')}</td>
                        <td className="py-2 px-3 text-right font-mono text-[11px]">
                          {interState
                            ? `₹${ln.igstAmount.toLocaleString('en-IN')} (${ln.igstRate}%)`
                            : `₹${(ln.cgstAmount + ln.sgstAmount).toLocaleString('en-IN')} (${ln.cgstRate}%+${ln.sgstRate}%)`}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold">
                          ₹{ln.lineTotal.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <div>
                <label htmlFor="wiz-notes" className="block font-semibold text-slate-700 mb-1">
                  Invoice / Dispatch Remarks
                </label>
                <input
                  id="wiz-notes"
                  type="text"
                  placeholder="Optional delivery instructions"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
                />
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded p-3 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Total Units Dispatched:</span>
                  <strong>{totals.totalUnits}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Taxable Sub-Total:</span>
                  <span className="font-mono">₹{totals.subTotal.toLocaleString('en-IN')}</span>
                </div>
                {interState ? (
                  <div className="flex justify-between">
                    <span className="text-slate-600">IGST:</span>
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
                <div className="flex justify-between font-bold text-sm text-slate-900 border-t border-slate-200 pt-1.5">
                  <span>Grand Invoice Total:</span>
                  <span className="font-mono text-emerald-700">₹{totals.grandTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Wizard Footer Controls */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-200">
          <div>
            {step > 1 ? (
              <WmsButton type="button" variant="secondary" onClick={goBack} icon={<ChevronLeft className="w-3.5 h-3.5" />}>
                Back
              </WmsButton>
            ) : (
              <WmsButton type="button" variant="secondary" onClick={onClose}>
                Cancel
              </WmsButton>
            )}
          </div>
          <div className="flex items-center gap-2">
            {step < 6 ? (
              <WmsButton type="button" variant="primary" onClick={goNext}>
                <span className="inline-flex items-center gap-1">
                  Continue <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </WmsButton>
            ) : (
              <WmsButton
                type="submit"
                variant="success"
                disabled={submitting}
                icon={<CheckCircle2 className="w-4 h-4" />}
              >
                {submitting ? 'Generating Tax Invoice...' : 'Generate Tax Invoice & Deduct Stock'}
              </WmsButton>
            )}
          </div>
        </div>
      </form>
    </WmsDialog>
  );
}
