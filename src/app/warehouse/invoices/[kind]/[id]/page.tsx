'use client';

import React, { useState, useMemo, useEffect, Suspense } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Printer,
  Mail,
  Lock,
  Clock,
  Edit3,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  AlertTriangle,
  History,
  FileText,
  Truck,
  RotateCcw,
} from 'lucide-react';
import { useWmsContext } from '@/components/wms/WmsContext';
import { WmsLoadingState } from '@/components/wms/WmsLoadingState';
import { WmsButton } from '@/components/wms/WmsButton';
import { WmsDialog } from '@/components/wms/WmsDialog';
import { EwayBillDocument } from '@/components/wms/EwayBillDocument';
import {
  amountToIndianWords,
  computeLineGst,
  formatRemainingCountdown,
  getInvoiceEditRemainingMs,
  isInvoiceEditLocked,
  round2,
} from '@/lib/dms-utils';

type DocMode = 'invoice' | 'eway' | 'both';
type CopyMode = 'ORIGINAL FOR RECIPIENT' | 'DUPLICATE FOR TRANSPORTER' | 'TRIPLICATE FOR SUPPLIER';

function WarehouseInvoiceViewContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { loading, portalData, isCentralAdmin, assignedLocationIds, activeStaff, postAction } = useWmsContext();

  const kind = String(params?.kind || 'sales').toLowerCase();
  const id = String(params?.id || '');
  const isSales = kind === 'sales';

  const initialDoc = (searchParams.get('doc') as DocMode) || 'invoice';
  const [docMode, setDocMode] = useState<DocMode>(['invoice', 'eway', 'both'].includes(initialDoc) ? initialDoc : 'invoice');
  const [copyMode, setCopyMode] = useState<CopyMode>('ORIGINAL FOR RECIPIENT');
  const [tick, setTick] = useState(0);

  // Stock Correction Modal State (Strict 24h / Validity Cutoff!)
  const [corrOpen, setCorrOpen] = useState(false);
  const [corrQtys, setCorrQtys] = useState<Record<string, number>>({});
  const [corrReason, setCorrReason] = useState('');
  const [corrError, setCorrError] = useState('');

  // Record Payment Modal State
  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'CASH' | 'UPI' | 'NEFT' | 'CHEQUE'>('UPI');
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const invoice = useMemo(() => {
    if (!portalData) return null;
    const list = isSales ? portalData.salesInvoices || [] : portalData.inwardInvoices || [];
    return list.find((inv: any) => inv.id === id) || null;
  }, [portalData, isSales, id]);

  const payments = useMemo(() => {
    if (!portalData || !invoice) return [];
    const targetKind = isSales ? 'SALES' : 'INWARD';
    return (portalData.paymentEvents || []).filter(
      (p: any) => p.invoiceKind === targetKind && p.invoiceId === invoice.id
    );
  }, [portalData, invoice, isSales]);

  if (loading && !portalData) {
    return <WmsLoadingState label="Loading Official Invoice & Statutory Documents..." />;
  }

  if (!invoice) {
    return (
      <div className="bg-white border border-[#d2d6de] rounded p-8 text-center space-y-3">
        <div className="text-sm font-bold text-slate-800">Invoice Not Found</div>
        <p className="text-xs text-slate-500">The requested document does not exist or has been removed.</p>
        <WmsButton onClick={() => router.push('/warehouse/outbound')}>← Back to Outbound POs &amp; Invoices</WmsButton>
      </div>
    );
  }

  // Strict Warehouse Scoping on Invoice Viewer
  if (!isCentralAdmin && !assignedLocationIds.includes(invoice.warehouseId)) {
    return (
      <div className="bg-rose-50 border border-rose-300 rounded p-6 text-center space-y-2 text-xs text-rose-800">
        <div className="font-bold text-sm">Access Denied (403)</div>
        <p>You do not have permission to view invoices belonging to another warehouse.</p>
        <WmsButton onClick={() => router.push('/warehouse/outbound')}>← Back</WmsButton>
      </div>
    );
  }

  const editLocked = isSales ? isInvoiceEditLocked(invoice.createdAt, invoice.ewayBillValidUpto) : true;
  const remainingMs = isSales ? getInvoiceEditRemainingMs(invoice.createdAt, invoice.ewayBillValidUpto) : 0;
  const remainingBalance = round2(Math.max(0, (Number(invoice.grandTotal) || 0) - (Number(invoice.amountPaid) || 0)));
  void tick;

  const openStockCorrection = () => {
    const map: Record<string, number> = {};
    for (const it of invoice.items || []) {
      map[it.id] = it.quantity;
    }
    setCorrQtys(map);
    setCorrReason('');
    setCorrError('');
    setCorrOpen(true);
  };

  const handleStockCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCorrError('');
    if (!corrReason.trim() || corrReason.trim().length < 4) {
      setCorrError('Please provide a clear audit reason (min 4 characters).');
      return;
    }
    const updates = Object.entries(corrQtys).map(([itemId, newQty]) => ({ itemId, newQty: Number(newQty) }));
    const res = await postAction({
      action: 'CORRECT_SALES_INVOICE_QTY',
      invoiceId: invoice.id,
      reason: corrReason.trim(),
      updates,
      performedBy: activeStaff?.name,
    });
    if (res?.success) {
      setCorrOpen(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await postAction({
      action: 'RECORD_INVOICE_PAYMENT',
      invoiceKind: isSales ? 'SALES' : 'INWARD',
      invoiceId: invoice.id,
      amount: Number(payAmount),
      paymentMode: payMode,
      paymentDate: payDate,
      referenceNo: payRef,
      note: payNote,
      recordedBy: activeStaff?.name,
    });
    if (res?.success) {
      setPayOpen(false);
    }
  };

  const mailtoHref = isSales
    ? `mailto:${encodeURIComponent(invoice.buyerEmail || '')}?subject=${encodeURIComponent(
        `Tax Invoice #${invoice.invoiceNumber} (PO #${invoice.poNumber || 'Direct'}) — ${invoice.sellerName}`
      )}&body=${encodeURIComponent(
        `Dear ${invoice.buyerName},\n\nPlease find your dispatch details:\nInvoice #: ${invoice.invoiceNumber}\nPO Ref: ${invoice.poNumber || '—'}\nGrand Total: ₹${Number(invoice.grandTotal).toLocaleString('en-IN')}\ne-Way Bill #: ${invoice.ewayBillNumber || 'Exempt'}\nVehicle #: ${invoice.vehicleNumber || '—'}\nValid Until: ${invoice.ewayBillValidUpto ? new Date(invoice.ewayBillValidUpto).toLocaleString('en-IN') : '—'}\n\nRegards,\n${invoice.sellerName}`
      )}`
    : `mailto:?subject=${encodeURIComponent(`Official Inward Document #${invoice.invoiceNumber}`)}`;

  const showInvoice = !isSales || docMode === 'invoice' || docMode === 'both';
  const showEway = isSales && (docMode === 'eway' || docMode === 'both');

  return (
    <div className="space-y-4">
      {/* ACTION TOOLBAR (Hidden when printing) */}
      <div className="bg-white border border-[#d2d6de] rounded shadow-2xs p-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <WmsButton size="sm" variant="secondary" icon={<ArrowLeft className="w-3.5 h-3.5" />} onClick={() => router.back()}>
            Back
          </WmsButton>

          {isSales && (
            <div className="inline-flex rounded border border-[#d2d6de] overflow-hidden text-xs font-semibold">
              {[
                { id: 'invoice', label: 'Tax Invoice' },
                { id: 'eway', label: 'e-Way Bill (EWB-01)' },
                { id: 'both', label: 'Dual View (Both)' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDocMode(m.id as DocMode)}
                  className={`px-2.5 py-1.5 cursor-pointer ${
                    docMode === m.id ? 'bg-[#2585be] text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {showInvoice && isSales && (
            <select
              aria-label="Statutory Copy Mode"
              value={copyMode}
              onChange={(e) => setCopyMode(e.target.value as CopyMode)}
              className="border border-[#d2d6de] rounded px-2 py-1.5 text-xs bg-white font-semibold text-slate-700"
            >
              <option value="ORIGINAL FOR RECIPIENT">Original (Recipient)</option>
              <option value="DUPLICATE FOR TRANSPORTER">Duplicate (Transporter)</option>
              <option value="TRIPLICATE FOR SUPPLIER">Triplicate (Supplier)</option>
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={mailtoHref}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#d2d6de] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <Mail className="w-3.5 h-3.5" /> Email
          </a>

          {isSales && (
            <>
              {editLocked ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-100 border border-slate-300 text-slate-600 text-xs font-bold">
                  <Lock className="w-3.5 h-3.5" /> Edit Locked (&gt;24h)
                </span>
              ) : (
                <WmsButton
                  variant="secondary"
                  size="sm"
                  icon={<Edit3 className="w-3.5 h-3.5 text-amber-700" />}
                  onClick={openStockCorrection}
                >
                  Stock Correction ({formatRemainingCountdown(remainingMs)})
                </WmsButton>
              )}

              {invoice.gstSynced ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Synced to GST Portal
                </span>
              ) : (
                <WmsButton
                  variant="secondary"
                  size="sm"
                  icon={<ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />}
                  onClick={() => postAction({ action: 'SYNC_INVOICE_GST', invoiceId: invoice.id })}
                >
                  Push to GST
                </WmsButton>
              )}

              <Link
                href={`/warehouse/exceptions?returnInvoiceId=${invoice.id}`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-purple-300 bg-purple-50 text-purple-800 hover:bg-purple-100 text-xs font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Manage Return
              </Link>
            </>
          )}

          {remainingBalance > 0 && (
            <WmsButton
              variant="success"
              size="sm"
              icon={<CreditCard className="w-3.5 h-3.5" />}
              onClick={() => {
                setPayAmount(String(remainingBalance));
                setPayRef('');
                setPayNote('');
                setPayOpen(true);
              }}
            >
              Record Payment (Due ₹{remainingBalance.toLocaleString('en-IN')})
            </WmsButton>
          )}

          <WmsButton variant="primary" size="sm" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>
            Print / Save PDF
          </WmsButton>
        </div>
      </div>

      {/* DOCUMENT 1: OFFICIAL TAX INVOICE OR INWARD DOCUMENT */}
      {showInvoice && (
        <article className="bg-white border-2 border-slate-900 p-6 text-xs text-slate-900 space-y-5 print:border print:p-4">
          {/* Header Banner */}
          <div className="border-b-2 border-slate-900 pb-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                {isSales ? 'Official Commercial GST Document' : 'Official Inward Stock Document'}
              </div>
              <h1 className="text-xl font-black uppercase tracking-tight text-slate-900">
                {isSales ? 'Tax Invoice' : `Inward Receipt Invoice (${invoice.sourceType})`}
              </h1>
              <div className="font-bold text-sm text-emerald-800 mt-1">
                {isSales ? invoice.sellerName : invoice.supplierName}
              </div>
              {isSales && invoice.sellerAddress && (
                <div className="text-[11px] text-slate-600 max-w-md">{invoice.sellerAddress}</div>
              )}
              <div className="text-[11px] font-mono text-slate-700 mt-0.5">
                GSTIN: <strong>{isSales ? invoice.sellerGstin : invoice.supplierGstin || '—'}</strong>
                {isSales && invoice.sellerPan && <> • PAN: <strong>{invoice.sellerPan}</strong></>} • State Code:{' '}
                <strong>{isSales ? invoice.sellerStateCode || '29' : invoice.supplierStateCode || '29'}</strong>
              </div>
            </div>

            <div className="text-right space-y-1">
              {isSales && (
                <div className="inline-block px-2.5 py-0.5 border border-slate-900 text-[10px] font-black uppercase tracking-wider">
                  {copyMode}
                </div>
              )}
              <div className="font-mono text-base font-black text-slate-900">{invoice.invoiceNumber}</div>
              <div className="text-[11px] text-slate-600">
                Date: <strong>{new Date(invoice.invoiceDate).toLocaleDateString('en-IN')}</strong> • Due:{' '}
                <strong>{new Date(invoice.dueDate).toLocaleDateString('en-IN')}</strong>
              </div>
              {isSales && invoice.poNumber && (
                <div className="text-[11px] font-mono text-slate-700">
                  Buyer PO: <strong>{invoice.poNumber}</strong> (Tranche #{invoice.trancheNumber || 1})
                </div>
              )}
              {!isSales && invoice.grnNumber && (
                <div className="text-[11px] font-mono text-emerald-800 font-bold">GRN: {invoice.grnNumber}</div>
              )}
              <div>
                <span
                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    invoice.paymentStatus === 'PAID'
                      ? 'bg-emerald-100 text-emerald-800'
                      : invoice.paymentStatus === 'PARTIAL'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  Payment: {invoice.paymentStatus}
                </span>
              </div>
            </div>
          </div>

          {/* IRN / Ack / e-Way Bill Bar (Sales Only) */}
          {isSales && (invoice.irn || invoice.ewayBillNumber) && (
            <div className="bg-slate-50 border border-slate-300 p-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] font-mono">
              <div className="sm:col-span-3 break-all">
                <strong className="text-slate-600">IRN:</strong> {invoice.irn || '—'}
              </div>
              <div>
                <strong className="text-slate-600">Ack No:</strong> {invoice.ackNo || '—'}
              </div>
              <div>
                <strong className="text-slate-600">e-Way Bill #:</strong>{' '}
                <strong className="text-emerald-800">{invoice.ewayBillNumber || 'Exempt / Skipped'}</strong>
              </div>
              <div>
                <strong className="text-slate-600">Valid Until:</strong>{' '}
                {invoice.ewayBillValidUpto ? new Date(invoice.ewayBillValidUpto).toLocaleString('en-IN') : '—'}
              </div>
            </div>
          )}

          {/* Parties: Billed To & Shipped To */}
          {isSales ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="border border-slate-400 p-3 space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Billed To (Buyer)</div>
                <div className="font-bold text-sm">{invoice.buyerName}</div>
                <div className="text-slate-700">{invoice.billingAddress}</div>
                <div className="font-mono text-[11px]">
                  GSTIN: <strong>{invoice.buyerGstin || 'URP'}</strong> • State Code: {invoice.buyerStateCode || '29'}
                </div>
                {invoice.buyerPhone && <div className="text-[11px]">Phone: {invoice.buyerPhone}</div>}
              </div>
              <div className="border border-slate-400 p-3 space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Shipped To (Consignee)</div>
                <div className="font-bold text-sm">{invoice.consigneeName || invoice.buyerName}</div>
                <div className="text-slate-700">{invoice.shippingAddress}</div>
                <div className="text-[11px] pt-1 border-t border-slate-200 mt-1 flex flex-wrap gap-3">
                  <span>Vehicle: <strong className="font-mono">{invoice.vehicleNumber || '—'}</strong></span>
                  <span>DC #: <strong className="font-mono">{invoice.dcNumber || '—'}</strong></span>
                  <span>Driver: <strong>{invoice.driverName || '—'}</strong></span>
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-slate-400 p-3 flex flex-wrap justify-between gap-3 bg-slate-50/50">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Receiving Warehouse</div>
                <div className="font-bold text-sm">{invoice.warehouseName}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Supply Regime</div>
                <div className="font-bold">{invoice.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Posted By</div>
                <div className="font-bold">{invoice.createdBy}</div>
              </div>
            </div>
          )}

          {/* Itemized GST Table */}
          <div className="border border-slate-400 overflow-x-auto">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-400 font-bold text-slate-800">
                  <th className="py-2 px-2.5 border-r border-slate-300 w-8">#</th>
                  <th className="py-2 px-2.5 border-r border-slate-300">Description of Goods &amp; SKU</th>
                  <th className="py-2 px-2.5 border-r border-slate-300">HSN</th>
                  <th className="py-2 px-2.5 border-r border-slate-300 text-center">
                    {isSales ? 'Qty' : 'Billed / Bonus'}
                  </th>
                  <th className="py-2 px-2.5 border-r border-slate-300 text-right">Rate (₹)</th>
                  <th className="py-2 px-2.5 border-r border-slate-300 text-right">Taxable (₹)</th>
                  {invoice.isInterState ? (
                    <th className="py-2 px-2.5 border-r border-slate-300 text-right">IGST</th>
                  ) : (
                    <>
                      <th className="py-2 px-2.5 border-r border-slate-300 text-right">CGST</th>
                      <th className="py-2 px-2.5 border-r border-slate-300 text-right">SGST</th>
                    </>
                  )}
                  <th className="py-2 px-2.5 text-right">Total (₹)</th>
                </tr>
              </thead>
              <tbody>
                {(invoice.items || []).map((it: any, idx: number) => (
                  <tr key={it.id} className="border-b border-slate-200">
                    <td className="py-2 px-2.5 border-r border-slate-200">{idx + 1}</td>
                    <td className="py-2 px-2.5 border-r border-slate-200">
                      <div className="font-bold text-slate-900">{it.productName}</div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {it.variantName} • {it.sku}
                      </div>
                      {!isSales && Array.isArray(it.batches) && it.batches.length > 0 && (
                        <div className="text-[10px] text-indigo-700 font-mono mt-0.5">
                          Batches: {it.batches.map((b: any) => `${b.batchNumber}(${b.quantity})`).join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-2.5 border-r border-slate-200 font-mono">{it.hsnCode || '—'}</td>
                    <td className="py-2 px-2.5 border-r border-slate-200 text-center font-bold">
                      {isSales ? (
                        <>
                          {it.quantity} {it.unit || 'pc'}
                        </>
                      ) : (
                        <>
                          {it.billedQty}
                          {it.bonusQty > 0 && <span className="text-emerald-700"> +{it.bonusQty} free</span>}
                        </>
                      )}
                    </td>
                    <td className="py-2 px-2.5 border-r border-slate-200 text-right font-mono">
                      {Number(it.unitPrice).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2 px-2.5 border-r border-slate-200 text-right font-mono">
                      {Number(it.taxableAmount).toLocaleString('en-IN')}
                    </td>
                    {invoice.isInterState ? (
                      <td className="py-2 px-2.5 border-r border-slate-200 text-right font-mono">
                        {Number(it.igstAmount).toLocaleString('en-IN')} ({it.gstRate}%)
                      </td>
                    ) : (
                      <>
                        <td className="py-2 px-2.5 border-r border-slate-200 text-right font-mono">
                          {Number(it.cgstAmount).toLocaleString('en-IN')} ({round2((it.gstRate || 0) / 2)}%)
                        </td>
                        <td className="py-2 px-2.5 border-r border-slate-200 text-right font-mono">
                          {Number(it.sgstAmount).toLocaleString('en-IN')} ({round2((it.gstRate || 0) / 2)}%)
                        </td>
                      </>
                    )}
                    <td className="py-2 px-2.5 text-right font-mono font-bold">
                      {Number(it.lineTotal).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals + Amount in Words */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
            <div className="sm:col-span-7 space-y-3">
              <div className="border border-slate-300 p-3 bg-slate-50">
                <div className="text-[10px] font-bold uppercase text-slate-500">Amount Chargeable (in Words)</div>
                <div className="font-bold text-slate-900 mt-0.5">{amountToIndianWords(invoice.grandTotal)}</div>
              </div>

              {isSales && invoice.sellerBank && (invoice.sellerBank.bankName || invoice.sellerBank.accountNumber) && (
                <div className="border border-slate-300 p-3 text-[11px] space-y-0.5">
                  <div className="text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Seller Bank Details for RTGS / NEFT Remittance
                  </div>
                  <div><strong>Bank:</strong> {invoice.sellerBank.bankName || '—'} {invoice.sellerBank.branch ? `(${invoice.sellerBank.branch})` : ''}</div>
                  <div><strong>Account Name:</strong> {invoice.sellerBank.accountName || invoice.sellerName}</div>
                  <div className="font-mono">
                    <strong>A/C No:</strong> {invoice.sellerBank.accountNumber || 'Configure in Settings'} •{' '}
                    <strong>IFSC:</strong> {invoice.sellerBank.ifsc || '—'}
                  </div>
                </div>
              )}

              {invoice.notes && (
                <div className="text-[11px] text-slate-600">
                  <strong>Remarks:</strong> {invoice.notes}
                </div>
              )}
            </div>

            <div className="sm:col-span-5 border border-slate-400 p-3 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Taxable Sub-Total:</span>
                <span className="font-mono">₹{Number(invoice.subTotal).toLocaleString('en-IN')}</span>
              </div>
              {invoice.isInterState ? (
                <div className="flex justify-between">
                  <span className="text-slate-600">IGST:</span>
                  <span className="font-mono">₹{Number(invoice.igstTotal).toLocaleString('en-IN')}</span>
                </div>
              ) : (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-600">CGST:</span>
                    <span className="font-mono">₹{Number(invoice.cgstTotal).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">SGST:</span>
                    <span className="font-mono">₹{Number(invoice.sgstTotal).toLocaleString('en-IN')}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-sm font-black border-t-2 border-slate-900 pt-2 mt-1">
                <span>Grand Total:</span>
                <span className="font-mono">₹{Number(invoice.grandTotal).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-[11px] text-emerald-800 pt-1">
                <span>Amount Paid:</span>
                <span className="font-mono font-bold">₹{Number(invoice.amountPaid || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-[11px] font-bold text-rose-700">
                <span>Balance Due:</span>
                <span className="font-mono">₹{remainingBalance.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {/* Declaration & Signatory */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-slate-300 text-[11px]">
            <div className="text-slate-600">
              <strong className="text-slate-800">Declaration:</strong> We declare that this invoice shows the actual price of
              the goods described and that all particulars are true and correct. Goods once sold and past the 24-hour dispatch
              cutoff are governed by our Return Buffer inspection policy.
            </div>
            <div className="text-right flex flex-col justify-between items-end">
              <div className="font-bold text-slate-800">For {isSales ? invoice.sellerName : invoice.warehouseName}</div>
              <div className="mt-8 border-t border-slate-500 pt-1 px-6 text-slate-600">Authorized Signatory</div>
            </div>
          </div>

          {/* Quick Jump to e-Way Bill Card (hidden on print) */}
          {isSales && docMode === 'invoice' && invoice.ewayBillNumber && (
            <div className="bg-emerald-50 border border-emerald-200 rounded p-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
              <div className="flex items-center gap-2 text-xs text-emerald-900">
                <Truck className="w-4 h-4 text-emerald-700" />
                <span>
                  Statutory e-Way Bill <strong className="font-mono">{invoice.ewayBillNumber}</strong> attached (Valid until{' '}
                  {new Date(invoice.ewayBillValidUpto).toLocaleString('en-IN')})
                </span>
              </div>
              <WmsButton size="sm" variant="success" onClick={() => setDocMode('both')}>
                Open Dual View (Tax Invoice + EWB-01)
              </WmsButton>
            </div>
          )}
        </article>
      )}

      {/* DOCUMENT 2: FORM GST EWB-01 */}
      {showEway && (
        <div className={docMode === 'both' ? 'dms-page-break' : ''}>
          <EwayBillDocument invoice={invoice} />
        </div>
      )}

      {/* PAYMENT SETTLEMENT LEDGER (Hidden when printing) */}
      <section className="bg-white border border-[#d2d6de] rounded shadow-2xs p-4 space-y-2.5 print:hidden">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <CreditCard className="w-3.5 h-3.5 text-emerald-700" />
            Payment History ({payments.length})
          </h2>
          {remainingBalance > 0 && (
            <WmsButton
              size="sm"
              variant="success"
              onClick={() => {
                setPayAmount(String(remainingBalance));
                setPayRef('');
                setPayNote('');
                setPayOpen(true);
              }}
            >
              + Record Payment
            </WmsButton>
          )}
        </div>
        {payments.length === 0 ? (
          <p className="text-xs text-slate-500">No payments recorded against this invoice yet.</p>
        ) : (
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-1.5 px-2.5">Receipt #</th>
                <th className="py-1.5 px-2.5">Date</th>
                <th className="py-1.5 px-2.5">Mode</th>
                <th className="py-1.5 px-2.5 text-right">Amount (₹)</th>
                <th className="py-1.5 px-2.5">UTR / Ref</th>
                <th className="py-1.5 px-2.5">Note</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p: any) => (
                <tr key={p.id} className="border-b border-slate-100">
                  <td className="py-1.5 px-2.5 font-mono font-semibold text-[#2585be]">{p.receiptNumber}</td>
                  <td className="py-1.5 px-2.5">{p.paymentDate}</td>
                  <td className="py-1.5 px-2.5 font-bold">{p.paymentMode}</td>
                  <td className="py-1.5 px-2.5 text-right font-mono font-bold text-emerald-700">
                    ₹{Number(p.amount).toLocaleString('en-IN')}
                  </td>
                  <td className="py-1.5 px-2.5 font-mono">{p.referenceNo || '—'}</td>
                  <td className="py-1.5 px-2.5 text-slate-600">{p.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* IMMUTABLE STOCK CORRECTION AUDIT HISTORY (Sales Invoices Only, hidden on print) */}
      {isSales && Array.isArray(invoice.editHistory) && invoice.editHistory.length > 0 && (
        <section className="bg-amber-50/60 border border-amber-300 rounded shadow-2xs p-4 space-y-2.5 print:hidden">
          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" />
            Stock Correction Audit History ({invoice.editHistory.length})
          </h2>
          <div className="space-y-2">
            {invoice.editHistory.map((ed: any) => (
              <div key={ed.id} className="bg-white border border-amber-200 rounded p-3 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-slate-800">
                    {ed.editedBy} • {new Date(ed.editedAt).toLocaleString('en-IN')}
                  </div>
                  <div className="font-mono text-[11px]">
                    Total: ₹{Number(ed.oldGrandTotal).toLocaleString('en-IN')} →{' '}
                    <strong className="text-[#2585be]">₹{Number(ed.newGrandTotal).toLocaleString('en-IN')}</strong>
                  </div>
                </div>
                <div className="text-slate-700">
                  <strong>Reason:</strong> {ed.reason}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(ed.changes || []).map((ch: any, idx: number) => (
                    <span key={idx} className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 font-mono text-[11px]">
                      {ch.productName}: <strong>{ch.oldQty} → {ch.newQty}</strong>{' '}
                      <span className={ch.diffQty < 0 ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                        ({ch.diffQty < 0 ? `+${Math.abs(ch.diffQty)} stock returned` : `-${ch.diffQty} extra deducted`})
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* STRICT 24-HOUR STOCK CORRECTION MODAL */}
      <WmsDialog
        open={corrOpen}
        onClose={() => setCorrOpen(false)}
        title={`Stock Correction — Invoice #${invoice.invoiceNumber}`}
        subtitle={`Pre-Cutoff Dispatch Reconciliation (${formatRemainingCountdown(remainingMs)}). Changes atomically update warehouse stock, PO balance, GST totals & STOCK_CORRECTION ledger.`}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleStockCorrectionSubmit} className="space-y-4">
          {corrError && (
            <div role="alert" className="bg-rose-50 border border-rose-300 text-rose-800 rounded p-2.5 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{corrError}</span>
            </div>
          )}

          <div className="border border-slate-200 rounded overflow-hidden">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 font-semibold">
                  <th className="py-2 px-3">SKU</th>
                  <th className="py-2 px-3 text-center">Current Qty</th>
                  <th className="py-2 px-3 text-center">Corrected Qty</th>
                  <th className="py-2 px-3 text-center">Stock Impact</th>
                  <th className="py-2 px-3 text-right">New Line Total</th>
                </tr>
              </thead>
              <tbody>
                {(invoice.items || []).map((it: any) => {
                  const newQ = Math.max(0, Math.floor(Number(corrQtys[it.id] ?? it.quantity)));
                  const diff = newQ - it.quantity;
                  const stockImpact = -diff;
                  const newTax = computeLineGst(newQ, it.unitPrice, it.gstRate, invoice.isInterState);
                  return (
                    <tr key={it.id} className="border-b border-slate-100">
                      <td className="py-2 px-3 font-semibold">{it.productName}</td>
                      <td className="py-2 px-3 text-center font-mono">{it.quantity}</td>
                      <td className="py-2 px-3 text-center">
                        <input
                          type="number"
                          min={0}
                          value={corrQtys[it.id] ?? it.quantity}
                          onChange={(e) =>
                            setCorrQtys((prev) => ({ ...prev, [it.id]: Math.max(0, Math.floor(Number(e.target.value) || 0)) }))
                          }
                          className="w-24 text-center border border-[#d2d6de] rounded px-2 py-1 font-bold"
                        />
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-bold">
                        {stockImpact === 0 ? (
                          <span className="text-slate-400">0</span>
                        ) : stockImpact > 0 ? (
                          <span className="text-emerald-700">+{stockImpact} to On Hand</span>
                        ) : (
                          <span className="text-rose-700">{stockImpact} from On Hand</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold">
                        ₹{newTax.lineTotal.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div>
            <label htmlFor="corr-reason" className="block font-semibold text-slate-700 mb-1">
              Mandatory Audit Reason *
            </label>
            <textarea
              id="corr-reason"
              rows={2}
              required
              placeholder="e.g. Short loading at dock: truck space capped at 490 units instead of 500"
              value={corrReason}
              onChange={(e) => setCorrReason(e.target.value)}
              className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <WmsButton type="button" onClick={() => setCorrOpen(false)}>Cancel</WmsButton>
            <WmsButton type="submit" variant="primary">Apply Stock Correction</WmsButton>
          </div>
        </form>
      </WmsDialog>

      {/* RECORD PAYMENT MODAL */}
      <WmsDialog
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={`Record Payment — ${invoice.invoiceNumber}`}
        subtitle={`Remaining Balance: ₹${remainingBalance.toLocaleString('en-IN')}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleRecordPayment} className="space-y-3">
          <div>
            <label htmlFor="pay-amt" className="block font-semibold text-slate-700 mb-1">Payment Amount (₹) *</label>
            <input
              id="pay-amt"
              type="number"
              min="0.01"
              max={remainingBalance}
              step="0.01"
              required
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono font-bold"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pay-mode" className="block font-semibold text-slate-700 mb-1">Mode *</label>
              <select
                id="pay-mode"
                value={payMode}
                onChange={(e) => setPayMode(e.target.value as any)}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
              >
                <option value="UPI">UPI</option>
                <option value="NEFT">NEFT / RTGS</option>
                <option value="CASH">Cash</option>
                <option value="CHEQUE">Cheque</option>
              </select>
            </div>
            <div>
              <label htmlFor="pay-date" className="block font-semibold text-slate-700 mb-1">Payment Date *</label>
              <input
                id="pay-date"
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
              />
            </div>
          </div>
          <div>
            <label htmlFor="pay-ref" className="block font-semibold text-slate-700 mb-1">UTR / Transaction ID / Cheque #</label>
            <input
              id="pay-ref"
              type="text"
              autoCorrect="off"
              spellCheck={false}
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              placeholder="e.g. UTR4029182736"
              className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono"
            />
          </div>
          <div>
            <label htmlFor="pay-note" className="block font-semibold text-slate-700 mb-1">Remarks</label>
            <input
              id="pay-note"
              type="text"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder="Optional settlement note"
              className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <WmsButton type="button" onClick={() => setPayOpen(false)}>Cancel</WmsButton>
            <WmsButton type="submit" variant="success">Save Payment</WmsButton>
          </div>
        </form>
      </WmsDialog>
    </div>
  );
}

export default function WarehouseInvoiceViewPage() {
  return (
    <Suspense fallback={<WmsLoadingState label="Loading Official Invoice & Statutory Documents..." />}>
      <WarehouseInvoiceViewContent />
    </Suspense>
  );
}
