'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  FileText,
  Download,
  Printer,
  Search,
  ArrowDownCircle,
  ArrowUpCircle,
  Factory,
  Store,
  Layers,
  CreditCard,
} from 'lucide-react';
import { useWmsContext } from '@/components/wms/WmsContext';
import { WmsLoadingState } from '@/components/wms/WmsLoadingState';
import { WmsButton } from '@/components/wms/WmsButton';
import { WmsDialog } from '@/components/wms/WmsDialog';
import { DeliveryChallanModal, PrintableChallanData } from '@/components/wms/DeliveryChallanModal';
import { round2 } from '@/lib/dms-utils';

const MOVEMENT_TYPE_LABELS: Record<string, { label: string; color: string }> = {
  INWARD_INVOICE: { label: 'Inward Invoice', color: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  SALES_INVOICE_OUT: { label: 'Sales Invoice Out', color: 'bg-blue-50 text-[#2585be] border-blue-200' },
  STOCK_CORRECTION: { label: 'Stock Correction (<24h)', color: 'bg-amber-50 text-amber-800 border-amber-300' },
  RETURN_BUFFER_IN: { label: 'Return → Buffer', color: 'bg-purple-50 text-purple-800 border-purple-200' },
  RETURN_RESTOCK: { label: 'Return QC Restock', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  RETURN_WRITEOFF: { label: 'Return Write-Off', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  FACTORY_IN: { label: 'Factory GRN In', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  STOCK_IN: { label: 'Stock-In', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  TRANSFER_IN: { label: 'Transfer In', color: 'bg-teal-50 text-teal-700 border-teal-200' },
  TRANSFER_OUT: { label: 'Transfer Out', color: 'bg-orange-50 text-orange-700 border-orange-200' },
  VENDOR_OUT: { label: 'Vendor B2B Out', color: 'bg-amber-50 text-amber-800 border-amber-200' },
  VENDOR_RETURN: { label: 'Return to Vendor', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  ORDER_OUT: { label: 'Order Dispatch', color: 'bg-sky-50 text-sky-700 border-sky-200' },
  OPENING: { label: 'Opening Bal', color: 'bg-slate-100 text-slate-700 border-slate-200' },
  ADJUST: { label: 'Adjustment', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  HELD: { label: 'Damaged / Held', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  RELEASE: { label: 'Held Released', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  RETURN_INSPECT: { label: 'Return Restocked', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

export default function WarehouseReportsPage() {
  const { loading, portalData, isCentralAdmin, assignedLocationIds, activeLocationId, activeStaff, postAction } = useWmsContext();
  const [tab, setTab] = useState<'LEDGER' | 'PAYMENTS' | 'STOCK_IN' | 'STOCK_OUT' | 'FACTORY' | 'VENDOR_OUT' | 'CHALLANS'>('LEDGER');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [directionFilter, setDirectionFilter] = useState<'ALL' | 'IN' | 'OUT'>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [printableChallan, setPrintableChallan] = useState<PrintableChallanData | null>(null);

  // Payment Modal State (supports BOTH Inward Payables & Sales Receivables)
  const [payModal, setPayModal] = useState<{ kind: 'INWARD' | 'SALES'; invoice: any } | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'CASH' | 'UPI' | 'NEFT' | 'CHEQUE'>('UPI');
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search).get('search');
      if (q) setSearchQuery(q);
    }
  }, []);

  const matchesScope = (locId?: string) => {
    if (isCentralAdmin) {
      return activeLocationId === 'ALL' || !locId || locId === activeLocationId;
    }
    return Boolean(locId && assignedLocationIds.includes(locId));
  };

  const scopedLogs = useMemo(() => {
    return (portalData?.adjustmentLogs || []).filter((l: any) => matchesScope(l.locationId));
  }, [portalData, isCentralAdmin, assignedLocationIds, activeLocationId]);

  const filteredLedger = useMemo(() => {
    return scopedLogs.filter((l: any) => {
      if (typeFilter !== 'ALL' && l.type !== typeFilter) return false;
      if (directionFilter === 'IN' && !(l.delta > 0)) return false;
      if (directionFilter === 'OUT' && !(l.delta < 0)) return false;
      if (dateFrom) {
        const logDate = String(l.createdAt || '').slice(0, 10);
        if (logDate < dateFrom) return false;
      }
      if (dateTo) {
        const logDate = String(l.createdAt || '').slice(0, 10);
        if (logDate > dateTo) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = [
          l.productName,
          l.variantName,
          l.sku,
          l.locationName,
          l.type,
          l.stockInMode,
          l.vendorName,
          l.counterpartyName,
          l.invoiceNumber,
          l.challanNumber,
          l.ewayBillNumber,
          l.batchNumber,
          l.referenceId,
          l.reason,
          l.performedBy,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedLogs, typeFilter, directionFilter, dateFrom, dateTo, searchQuery]);

  const stockInLogs = useMemo(
    () => filteredLedger.filter((l: any) => l.delta > 0 && l.type !== 'HELD'),
    [filteredLedger]
  );

  const stockOutLogs = useMemo(
    () =>
      filteredLedger.filter(
        (l: any) =>
          l.delta < 0 ||
          ['SALES_INVOICE_OUT', 'TRANSFER_OUT', 'VENDOR_OUT', 'VENDOR_RETURN', 'ORDER_OUT'].includes(l.type)
      ),
    [filteredLedger]
  );

  const scopedInwardInvoices = useMemo(
    () => (portalData?.inwardInvoices || []).filter((i: any) => matchesScope(i.warehouseId)),
    [portalData, isCentralAdmin, assignedLocationIds, activeLocationId]
  );

  const scopedSalesInvoices = useMemo(
    () => (portalData?.salesInvoices || []).filter((i: any) => matchesScope(i.warehouseId)),
    [portalData, isCentralAdmin, assignedLocationIds, activeLocationId]
  );

  const scopedPayments = useMemo(
    () => (portalData?.paymentEvents || []).filter((p: any) => matchesScope(p.warehouseId)),
    [portalData, isCentralAdmin, assignedLocationIds, activeLocationId]
  );

  const owedToSuppliers = useMemo(
    () =>
      round2(
        scopedInwardInvoices.reduce(
          (sum: number, inv: any) => sum + Math.max(0, (Number(inv.grandTotal) || 0) - (Number(inv.amountPaid) || 0)),
          0
        )
      ),
    [scopedInwardInvoices]
  );

  const owedByBuyers = useMemo(
    () =>
      round2(
        scopedSalesInvoices.reduce(
          (sum: number, inv: any) => sum + Math.max(0, (Number(inv.grandTotal) || 0) - (Number(inv.amountPaid) || 0)),
          0
        )
      ),
    [scopedSalesInvoices]
  );

  const factoryRequests = useMemo(() => {
    return (portalData?.factoryRequests || []).filter((fr: any) => matchesScope(fr.warehouseId));
  }, [portalData, isCentralAdmin, assignedLocationIds, activeLocationId]);

  const vendorOutbounds = useMemo(() => {
    return (portalData?.vendorOutbounds || []).filter((d: any) => matchesScope(d.sourceWarehouseId));
  }, [portalData, isCentralAdmin, assignedLocationIds, activeLocationId]);

  const challanRows = useMemo(() => {
    const rows: PrintableChallanData[] = [];
    for (const t of portalData?.transfers || []) {
      for (const g of t.groups || []) {
        if (!matchesScope(t.sourceWarehouseId) && !matchesScope(g.destinationId)) continue;
        if (g.challan || g.awbNumber) {
          rows.push({
            documentTitle: 'Stock Transfer Delivery Challan',
            challanNumber: g.challan?.challanNumber || g.awbNumber || t.transferNumber,
            issuedAt: g.challan?.issuedAt || t.updatedAt,
            referenceNumber: t.transferNumber,
            destinationType: g.destinationKind === 'FRANCHISEE' ? 'FRANCHISEE' : 'WAREHOUSE',
            sourceName: g.challan?.sourceName || t.sourceWarehouseName,
            destinationName: g.challan?.destinationName || g.destinationName,
            transportMethod: g.transportMethod || 'OWN_VEHICLE',
            driverName: g.challan?.driverName || g.driverName,
            driverMobile: g.challan?.driverMobile || g.driverMobile,
            vehicleNumber: g.challan?.vehicleRegistration || g.vehicleRegistration,
            carrierName: g.carrierName,
            waybillNumber: g.awbNumber,
            items: (g.items || []).map((it: any) => ({
              productName: it.productName,
              variantName: it.variantName,
              sku: it.sku,
              quantity: it.packedQty || it.requestedQty,
            })),
          });
        }
      }
    }
    for (const fr of factoryRequests) {
      if (fr.challanNumber) {
        rows.push({
          documentTitle: 'Factory Dispatch Challan',
          challanNumber: fr.challanNumber,
          issuedAt: fr.dispatchedAt || fr.updatedAt,
          referenceNumber: fr.requestNumber,
          ewayBillNo: fr.ewayBillNo,
          destinationType: 'WAREHOUSE',
          sourceName: 'Agri-Mart Factory HQ',
          sourceGstin: '29AABCA1234F1Z5',
          destinationName: fr.warehouseName,
          transportMethod: 'OWN_VEHICLE',
          driverName: fr.driverName,
          driverMobile: fr.driverMobile,
          vehicleNumber: fr.vehicleNumber,
          notes: fr.batchNumber ? `Batch: ${fr.batchNumber}${fr.grnNumber ? ` | GRN: ${fr.grnNumber}` : ''}` : fr.factoryNote,
          items: (fr.items || [])
            .filter((it: any) => (it.dispatchedQty || it.requestedQty) > 0)
            .map((it: any) => ({
              productName: it.productName,
              variantName: it.variantName,
              sku: it.sku,
              quantity: it.dispatchedQty || it.requestedQty,
            })),
        });
      }
    }
    for (const vo of vendorOutbounds) {
      rows.push({
        documentTitle:
          vo.dispatchType === 'RETURN_TO_VENDOR'
            ? 'Return-to-Vendor (RTV) Challan'
            : 'Vendor Outbound Delivery Challan',
        challanNumber: vo.challanNumber,
        issuedAt: vo.dispatchedAt || vo.createdAt,
        referenceNumber: vo.dispatchNumber,
        ewayBillNo: vo.ewayBillNo,
        destinationType: 'VENDOR',
        sourceName: vo.sourceWarehouseName,
        destinationName: vo.vendorName,
        destinationAddress: vo.vendorAddress,
        destinationPhone: vo.vendorPhone,
        destinationGstin: vo.vendorGstin,
        transportMethod: vo.transportMethod || 'OWN_VEHICLE',
        driverName: vo.driverName,
        driverMobile: vo.driverMobile,
        vehicleNumber: vo.vehicleNumber,
        carrierName: vo.carrierName,
        waybillNumber: vo.waybillNumber,
        notes: vo.notes,
        items: (vo.items || []).map((it: any) => ({
          productName: it.productName,
          variantName: it.variantName,
          sku: it.sku,
          hsnCode: it.hsnCode,
          unit: it.unit,
          gstRate: it.gstRate,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
        })),
      });
    }
    for (const o of portalData?.orders || []) {
      const leg = o.fulfillment?.legs?.[0];
      if (leg && !matchesScope(leg.fromId || o.fulfillment?.sourceLocationId)) continue;
      if (leg && (leg.challanNumber || leg.awbNumber)) {
        rows.push({
          documentTitle: 'Customer Delivery Challan',
          challanNumber: leg.challanNumber || leg.awbNumber,
          issuedAt: o.fulfillment?.updatedAt || o.updatedAt,
          referenceNumber: o.orderNumber,
          ewayBillNo: leg.ewayBillNo,
          destinationType: 'CUSTOMER',
          sourceName: leg.fromName || o.fulfillment?.sourceLocationName || 'Main Warehouse',
          destinationName: leg.toName || o.shippingAddress?.fullName || 'Customer',
          destinationPhone: o.shippingAddress?.mobile || '',
          transportMethod: leg.awbNumber ? 'DELIVERY_PARTNER' : 'OWN_VEHICLE',
          driverName: leg.driverName,
          driverMobile: leg.driverMobile,
          vehicleNumber: leg.vehicleNumber,
          carrierName: leg.carrierName,
          waybillNumber: leg.awbNumber,
          items: (o.items || []).map((it: any) => ({
            productName: it.productName,
            variantName: it.variantName,
            sku: it.sku,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
          })),
        });
      }
    }
    return rows;
  }, [portalData, factoryRequests, vendorOutbounds, isCentralAdmin, assignedLocationIds, activeLocationId]);

  if (loading && !portalData) {
    return <WmsLoadingState label="Loading Stock Movement Ledger & Payments..." />;
  }

  const totalUnitsIn = filteredLedger.reduce((sum: number, l: any) => sum + (l.delta > 0 && l.type !== 'HELD' ? l.delta : 0), 0);
  const totalUnitsOut = filteredLedger.reduce((sum: number, l: any) => sum + (l.delta < 0 ? Math.abs(l.delta) : 0), 0);
  const netUnits = totalUnitsIn - totalUnitsOut;

  const downloadCsv = (filename: string, rows: any[]) => {
    if (rows.length === 0) return;
    const headers = Object.keys(rows[0]);
    const csv = [
      headers.join(','),
      ...rows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderBadge = (type: string, stockInMode?: string) => {
    const meta = MOVEMENT_TYPE_LABELS[type] || { label: type, color: 'bg-slate-100 text-slate-700 border-slate-200' };
    const text = type === 'STOCK_IN' && stockInMode ? `Stock-In (${stockInMode})` : meta.label;
    return (
      <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${meta.color}`}>
        {text}
      </span>
    );
  };

  const openPaymentModal = (kind: 'INWARD' | 'SALES', invoice: any) => {
    const rem = round2(Math.max(0, (Number(invoice.grandTotal) || 0) - (Number(invoice.amountPaid) || 0)));
    setPayModal({ kind, invoice });
    setPayAmount(String(rem));
    setPayMode('UPI');
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayRef('');
    setPayNote('');
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal) return;
    const res = await postAction({
      action: 'RECORD_INVOICE_PAYMENT',
      invoiceKind: payModal.kind,
      invoiceId: payModal.invoice.id,
      amount: Number(payAmount),
      paymentMode: payMode,
      paymentDate: payDate,
      referenceNo: payRef,
      note: payNote,
      recordedBy: activeStaff?.name,
    });
    if (res?.success) setPayModal(null);
  };

  return (
    <div className="space-y-4">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
        <div className="bg-white border border-[#d2d6de] rounded p-3 shadow-2xs">
          <div className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-[#2585be]" /> Ledger Entries
          </div>
          <div className="text-xl font-bold text-slate-800 mt-0.5">{filteredLedger.length}</div>
        </div>
        <div className="bg-emerald-50/70 border border-emerald-200 rounded p-3 shadow-2xs">
          <div className="text-[11px] text-emerald-700 font-medium flex items-center gap-1">
            <ArrowDownCircle className="w-3.5 h-3.5" /> Total Units In
          </div>
          <div className="text-xl font-bold text-emerald-700 mt-0.5">+{totalUnitsIn}</div>
        </div>
        <div className="bg-rose-50/70 border border-rose-200 rounded p-3 shadow-2xs">
          <div className="text-[11px] text-rose-700 font-medium flex items-center gap-1">
            <ArrowUpCircle className="w-3.5 h-3.5" /> Total Units Out
          </div>
          <div className="text-xl font-bold text-rose-700 mt-0.5">-{totalUnitsOut}</div>
        </div>
        <div className="bg-white border border-[#d2d6de] rounded p-3 shadow-2xs">
          <div className="text-[11px] text-slate-500 font-medium">Net Movement</div>
          <div className={`text-xl font-bold mt-0.5 ${netUnits >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            {netUnits >= 0 ? `+${netUnits}` : netUnits}
          </div>
        </div>
        <div className="bg-rose-50/50 border border-rose-200 rounded p-3 shadow-2xs">
          <div className="text-[11px] text-rose-700 font-medium">Payable (Factory/Ven)</div>
          <div className="text-lg font-bold font-mono text-rose-700 mt-0.5">₹{owedToSuppliers.toLocaleString('en-IN')}</div>
        </div>
        <div className="bg-amber-50/60 border border-amber-200 rounded p-3 shadow-2xs">
          <div className="text-[11px] text-amber-800 font-medium">Receivable (Buyers)</div>
          <div className="text-lg font-bold font-mono text-amber-800 mt-0.5">₹{owedByBuyers.toLocaleString('en-IN')}</div>
        </div>
      </div>

      {/* Tabs + Export */}
      <div className="bg-white border border-[#d2d6de] rounded shadow-2xs p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'LEDGER', label: `Full Stock Ledger (${filteredLedger.length})` },
            { id: 'PAYMENTS', label: `Payments & Settlement (${scopedPayments.length})` },
            { id: 'STOCK_IN', label: `Stock-In (${stockInLogs.length})` },
            { id: 'STOCK_OUT', label: `Stock-Out (${stockOutLogs.length})` },
            { id: 'FACTORY', label: `Factory PRs (${factoryRequests.length})` },
            { id: 'VENDOR_OUT', label: `Vendor Outbounds (${vendorOutbounds.length})` },
            { id: 'CHALLANS', label: `Challan Register (${challanRows.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                tab === t.id ? 'bg-[#2585be] text-white' : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <WmsButton
          variant="secondary"
          size="sm"
          icon={<Download className="w-3.5 h-3.5" />}
          onClick={() => {
            if (tab === 'LEDGER') downloadCsv('stock-movement-ledger.csv', filteredLedger);
            else if (tab === 'PAYMENTS') downloadCsv('invoice-payments.csv', scopedPayments);
            else if (tab === 'STOCK_IN') downloadCsv('stock-in-report.csv', stockInLogs);
            else if (tab === 'STOCK_OUT') downloadCsv('stock-out-report.csv', stockOutLogs);
            else if (tab === 'FACTORY') downloadCsv('factory-stock-requests.csv', factoryRequests);
            else if (tab === 'VENDOR_OUT') downloadCsv('vendor-outbound-dispatches.csv', vendorOutbounds);
            else downloadCsv('challan-register.csv', challanRows);
          }}
        >
          Export CSV
        </WmsButton>
      </div>

      {/* TAB: PAYMENTS & SETTLEMENT (BOTH INWARD PAYABLES & SALES RECEIVABLES) */}
      {tab === 'PAYMENTS' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Payables: Inward Invoices (Factory / Vendors) */}
            <div className="bg-white border border-rose-200 rounded shadow-2xs overflow-hidden">
              <div className="px-4 py-3 border-b border-rose-100 bg-rose-50/40 flex items-center justify-between">
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-rose-700" />
                  Owed to Factory / Suppliers ({scopedInwardInvoices.filter((i: any) => i.paymentStatus !== 'PAID').length} Unpaid)
                </div>
                <span className="font-mono font-bold text-xs text-rose-700">₹{owedToSuppliers.toLocaleString('en-IN')}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-[#f4f6f9] border-b border-slate-200 text-slate-700 font-semibold">
                      <th className="py-2 px-3">Invoice #</th>
                      <th className="py-2 px-3">Supplier</th>
                      <th className="py-2 px-3 text-right">Total / Bal</th>
                      <th className="py-2 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scopedInwardInvoices.length === 0 ? (
                      <tr><td colSpan={4} className="py-6 text-center text-slate-500">No inward invoices yet.</td></tr>
                    ) : (
                      scopedInwardInvoices.map((inv: any) => {
                        const bal = round2(Math.max(0, (Number(inv.grandTotal) || 0) - (Number(inv.amountPaid) || 0)));
                        return (
                          <tr key={inv.id} className="border-b border-slate-100">
                            <td className="py-2 px-3">
                              <Link href={`/warehouse/invoices/inward/${inv.id}`} className="font-mono font-bold text-[#2585be] hover:underline">
                                {inv.invoiceNumber}
                              </Link>
                              <div className="text-[10px] text-slate-500">Due: {inv.dueDate}</div>
                            </td>
                            <td className="py-2 px-3">{inv.supplierName}</td>
                            <td className="py-2 px-3 text-right font-mono">
                              <div>₹{Number(inv.grandTotal).toLocaleString('en-IN')}</div>
                              <div className={`text-[10px] font-bold ${bal > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                                {bal > 0 ? `Bal: ₹${bal.toLocaleString('en-IN')}` : 'PAID'}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-right">
                              {bal > 0 ? (
                                <WmsButton size="sm" variant="primary" onClick={() => openPaymentModal('INWARD', inv)}>
                                  Pay
                                </WmsButton>
                              ) : (
                                <span className="text-[10px] font-bold text-emerald-700">Settled</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Receivables: Outbound Sales Tax Invoices */}
            <div className="bg-white border border-amber-200 rounded shadow-2xs overflow-hidden">
              <div className="px-4 py-3 border-b border-amber-100 bg-amber-50/40 flex items-center justify-between">
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-amber-700" />
                  Owed by Buyers / Partners ({scopedSalesInvoices.filter((i: any) => i.paymentStatus !== 'PAID').length} Unpaid)
                </div>
                <span className="font-mono font-bold text-xs text-amber-800">₹{owedByBuyers.toLocaleString('en-IN')}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-[#f4f6f9] border-b border-slate-200 text-slate-700 font-semibold">
                      <th className="py-2 px-3">Invoice #</th>
                      <th className="py-2 px-3">Buyer</th>
                      <th className="py-2 px-3 text-right">Total / Bal</th>
                      <th className="py-2 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scopedSalesInvoices.length === 0 ? (
                      <tr><td colSpan={4} className="py-6 text-center text-slate-500">No outbound sales invoices yet.</td></tr>
                    ) : (
                      scopedSalesInvoices.map((inv: any) => {
                        const bal = round2(Math.max(0, (Number(inv.grandTotal) || 0) - (Number(inv.amountPaid) || 0)));
                        return (
                          <tr key={inv.id} className="border-b border-slate-100">
                            <td className="py-2 px-3">
                              <Link href={`/warehouse/invoices/sales/${inv.id}`} className="font-mono font-bold text-[#2585be] hover:underline">
                                {inv.invoiceNumber}
                              </Link>
                              <div className="text-[10px] text-slate-500">PO: {inv.poNumber || '—'}</div>
                            </td>
                            <td className="py-2 px-3">{inv.buyerName}</td>
                            <td className="py-2 px-3 text-right font-mono">
                              <div>₹{Number(inv.grandTotal).toLocaleString('en-IN')}</div>
                              <div className={`text-[10px] font-bold ${bal > 0 ? 'text-amber-800' : 'text-emerald-700'}`}>
                                {bal > 0 ? `Bal: ₹${bal.toLocaleString('en-IN')}` : 'PAID'}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-right">
                              {bal > 0 ? (
                                <WmsButton size="sm" variant="success" onClick={() => openPaymentModal('SALES', inv)}>
                                  Receive
                                </WmsButton>
                              ) : (
                                <span className="text-[10px] font-bold text-emerald-700">Settled</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* All Payment Receipts Register */}
          <div className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 text-xs font-bold text-slate-800">
              Payment Receipts Ledger ({scopedPayments.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#f4f6f9] border-b border-slate-200 text-slate-700 font-semibold">
                    <th className="py-2 px-3">Receipt #</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Type / Invoice #</th>
                    <th className="py-2 px-3">Counterparty</th>
                    <th className="py-2 px-3">Mode &amp; Ref</th>
                    <th className="py-2 px-3 text-right">Amount</th>
                    <th className="py-2 px-3">Recorded By</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedPayments.length === 0 ? (
                    <tr><td colSpan={7} className="py-6 text-center text-slate-500">No payments recorded yet.</td></tr>
                  ) : (
                    scopedPayments.map((p: any) => (
                      <tr key={p.id} className="border-b border-slate-100">
                        <td className="py-2 px-3 font-mono font-bold text-[#2585be]">{p.receiptNumber}</td>
                        <td className="py-2 px-3">{p.paymentDate}</td>
                        <td className="py-2 px-3">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold mr-1.5 ${p.invoiceKind === 'SALES' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                            {p.invoiceKind === 'SALES' ? 'RECEIVABLE' : 'PAYABLE'}
                          </span>
                          <Link
                            href={`/warehouse/invoices/${p.invoiceKind === 'SALES' ? 'sales' : 'inward'}/${p.invoiceId}`}
                            className="font-mono hover:underline"
                          >
                            {p.invoiceNumber}
                          </Link>
                        </td>
                        <td className="py-2 px-3 font-semibold">{p.counterpartyName}</td>
                        <td className="py-2 px-3 font-mono text-[11px]">
                          <strong>{p.paymentMode}</strong> {p.referenceNo ? `• ${p.referenceNo}` : ''}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                          ₹{Number(p.amount).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2 px-3 text-slate-600">{p.recordedBy}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Ledger Filters Bar (for Ledger, Stock-In, Stock-Out tabs) */}
      {(tab === 'LEDGER' || tab === 'STOCK_IN' || tab === 'STOCK_OUT') && (
        <div className="bg-white border border-[#d2d6de] rounded shadow-2xs p-3 flex flex-wrap items-center gap-2.5 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search product, SKU, challan #, invoice #, e-Way Bill #, batch #, vendor, operator..."
              className="w-full border border-[#d2d6de] rounded pl-8 pr-2.5 py-1.5 text-xs"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
          >
            <option value="ALL">All Movement Types</option>
            <option value="INWARD_INVOICE">Official Inward Invoice (Billed + Bonus)</option>
            <option value="SALES_INVOICE_OUT">Outbound Sales Tax Invoice</option>
            <option value="STOCK_CORRECTION">Stock Correction (&lt;24h Edit)</option>
            <option value="RETURN_BUFFER_IN">Return → Quarantine Buffer (Stage 1)</option>
            <option value="RETURN_RESTOCK">Return QC Pass → Restock (Stage 2)</option>
            <option value="RETURN_WRITEOFF">Return QC Fail → Write-Off (Stage 2)</option>
            <option value="FACTORY_IN">Factory GRN In</option>
            <option value="STOCK_IN">Legacy Stock-In</option>
            <option value="TRANSFER_IN">Transfer In (WH → WH)</option>
            <option value="TRANSFER_OUT">Transfer Out (WH → WH / Fr)</option>
            <option value="VENDOR_OUT">Vendor Outbound (B2B)</option>
            <option value="VENDOR_RETURN">Return to Vendor (RTV)</option>
            <option value="ORDER_OUT">Customer Order Dispatch</option>
            <option value="OPENING">Opening Balance</option>
            <option value="ADJUST">Manual Adjustment / Reversal</option>
            <option value="HELD">Damaged / Held</option>
            <option value="RELEASE">Held Released</option>
          </select>
          <select
            value={directionFilter}
            onChange={(e) => setDirectionFilter(e.target.value as any)}
            className="border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
          >
            <option value="ALL">All Directions</option>
            <option value="IN">Inward (+ Only)</option>
            <option value="OUT">Outward (- Only)</option>
          </select>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">From:</span>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="border border-[#d2d6de] rounded px-2 py-1" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">To:</span>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="border border-[#d2d6de] rounded px-2 py-1" />
          </div>
          {(searchQuery || typeFilter !== 'ALL' || directionFilter !== 'ALL' || dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setTypeFilter('ALL');
                setDirectionFilter('ALL');
                setDateFrom('');
                setDateTo('');
              }}
              className="text-rose-600 hover:underline font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      )}

      {/* TAB 1: FULL STOCK MOVEMENT LEDGER */}
      {tab === 'LEDGER' && (
        <div className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e5e7eb] flex items-center justify-between text-xs font-semibold text-slate-800">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#2585be]" />
              Complete Chronological Stock Movement Ledger (Inward Invoices, Sales Invoices, Stock Corrections, 2-Stage Returns &amp; Orders)
            </div>
            <span className="text-[11px] font-normal text-slate-500">Showing {filteredLedger.length} movements</span>
          </div>
          <div tabIndex={0} role="region" aria-label="Stock Movement Ledger" className="overflow-x-auto max-h-[65vh]">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Date &amp; Time</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Warehouse / Location</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Movement Type</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Product &amp; SKU</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb] text-center">In / Out</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb] text-center">Balance</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Counterparty / Details</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Ref / Invoice / EWB</th>
                  <th className="py-2 px-3">Operator</th>
                </tr>
              </thead>
              <tbody>
                {filteredLedger.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-500">
                      No stock movements match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredLedger.map((l: any) => (
                    <tr key={l.id} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                      <td className="py-2 px-3 border-r border-[#f0f0f0] text-[11px] text-slate-500 whitespace-nowrap">
                        {new Date(l.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] font-medium text-slate-700">
                        {l.locationName || l.locationId}
                      </td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0]">{renderBadge(l.type, l.stockInMode)}</td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0]">
                        <div className="font-semibold text-slate-800">{l.productName}</div>
                        <div className="text-[10px] text-slate-500">
                          {l.variantName} {l.sku ? <span className="font-mono">• {l.sku}</span> : ''}
                        </div>
                      </td>
                      <td
                        className={`py-2 px-3 border-r border-[#f0f0f0] text-center font-bold ${
                          l.delta > 0 ? 'text-emerald-700' : l.delta < 0 ? 'text-rose-700' : 'text-purple-700'
                        }`}
                      >
                        {l.delta > 0 ? `+${l.delta}` : l.delta}
                      </td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] text-center font-mono text-slate-700">
                        {typeof l.balanceAfter === 'number' ? l.balanceAfter : '—'}
                      </td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] text-[11px]">
                        {l.counterpartyName && <div className="font-semibold text-slate-700">{l.counterpartyName}</div>}
                        <div className="text-slate-600">{l.reason}</div>
                        {(l.batchNumber || l.manufacturingDate || l.expiryDate) && (
                          <div className="text-[10px] text-slate-500 font-mono">
                            {l.batchNumber ? `Batch: ${l.batchNumber} ` : ''}
                            {l.manufacturingDate ? `Mfg: ${l.manufacturingDate} ` : ''}
                            {l.expiryDate ? `Exp: ${l.expiryDate}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] font-mono text-[11px] text-[#2585be]">
                        <div>{l.invoiceNumber || l.challanNumber || l.referenceId || '—'}</div>
                        {l.ewayBillNumber && <div className="text-[10px] text-emerald-700">EWB: {l.ewayBillNumber}</div>}
                        {l.invoiceAmount ? <div className="text-[10px] text-slate-500">₹{Number(l.invoiceAmount).toLocaleString('en-IN')}</div> : null}
                      </td>
                      <td className="py-2 px-3 text-[11px] text-slate-600">{l.performedBy}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: STOCK-IN */}
      {tab === 'STOCK_IN' && (
        <div className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e5e7eb] flex items-center gap-2 text-xs font-semibold text-slate-800">
            <FileText className="w-4 h-4 text-emerald-600" />
            Stock-In Report (Official Inward Invoices, Factory GRNs, Return Restocks &amp; Transfers In)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Date</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Location</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Source Type</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Product</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb] text-center">Qty</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Details</th>
                  <th className="py-2 px-3">Operator</th>
                </tr>
              </thead>
              <tbody>
                {stockInLogs.length === 0 ? (
                  <tr><td colSpan={7} className="py-8 text-center text-slate-500">No Stock-In records found.</td></tr>
                ) : (
                  stockInLogs.map((l: any) => (
                    <tr key={l.id} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                      <td className="py-2 px-3 border-r border-[#f0f0f0] text-[11px] text-slate-500">
                        {new Date(l.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0]">{l.locationName || l.locationId}</td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0]">{renderBadge(l.type, l.stockInMode)}</td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] font-semibold">
                        {l.productName} <span className="font-normal text-slate-500">({l.variantName})</span>
                      </td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] text-center font-bold text-emerald-700">+{l.delta}</td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] text-[11px]">{l.reason}</td>
                      <td className="py-2 px-3 text-slate-600">{l.performedBy}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: STOCK-OUT */}
      {tab === 'STOCK_OUT' && (
        <div className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e5e7eb] flex items-center gap-2 text-xs font-semibold text-slate-800">
            <FileText className="w-4 h-4 text-rose-600" />
            Stock-Out &amp; Dispatch Movement Report (Sales Tax Invoices, Transfers, Vendor Outbounds &amp; Customer Orders)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Date</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Source Warehouse</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Type</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Product</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb] text-center">Qty</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Destination / Reason</th>
                  <th className="py-2 px-3">Ref / Invoice</th>
                </tr>
              </thead>
              <tbody>
                {stockOutLogs.length === 0 ? (
                  <tr><td colSpan={7} className="py-8 text-center text-slate-500">No Stock-Out records found.</td></tr>
                ) : (
                  stockOutLogs.map((l: any) => (
                    <tr key={l.id} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                      <td className="py-2 px-3 border-r border-[#f0f0f0] text-[11px] text-slate-500">
                        {new Date(l.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0]">{l.locationName || l.locationId}</td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0]">{renderBadge(l.type)}</td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] font-semibold">
                        {l.productName} <span className="font-normal text-slate-500">({l.variantName})</span>
                      </td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] text-center font-bold text-rose-700">{l.delta}</td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] text-[11px]">{l.reason}</td>
                      <td className="py-2 px-3 font-mono text-[11px] text-[#2585be]">{l.invoiceNumber || l.challanNumber || l.referenceId || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: FACTORY REQUESTS REGISTER */}
      {tab === 'FACTORY' && (
        <div className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e5e7eb] flex items-center gap-2 text-xs font-semibold text-slate-800">
            <Factory className="w-4 h-4 text-indigo-700" />
            Factory HQ Stock Request &amp; GRN Register
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Request #</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Warehouse</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Items (Req / Sent / GRN)</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Batch / Challan / GRN</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {factoryRequests.length === 0 ? (
                  <tr><td colSpan={5} className="py-8 text-center text-slate-500">No factory stock requests recorded yet.</td></tr>
                ) : (
                  factoryRequests.map((fr: any) => (
                    <tr key={fr.id} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                      <td className="py-2 px-3 border-r border-[#f0f0f0] font-mono font-bold text-indigo-700">{fr.requestNumber}</td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] font-semibold">{fr.warehouseName}</td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0]">
                        {(fr.items || []).map((it: any) => (
                          <div key={it.id}>
                            <strong>{it.productName}</strong> ({it.variantName}): {it.requestedQty} / {it.dispatchedQty || 0} / {it.receivedGoodQty || 0}
                          </div>
                        ))}
                      </td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] font-mono text-[11px]">
                        {fr.batchNumber ? `Batch: ${fr.batchNumber}` : '—'}
                        {fr.challanNumber ? ` • ${fr.challanNumber}` : ''}
                        {fr.grnNumber ? ` • ${fr.grnNumber}` : ''}
                      </td>
                      <td className="py-2 px-3 font-semibold">{fr.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: VENDOR OUTBOUNDS REGISTER */}
      {tab === 'VENDOR_OUT' && (
        <div className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e5e7eb] flex items-center gap-2 text-xs font-semibold text-slate-800">
            <Store className="w-4 h-4 text-amber-700" />
            Vendor Outbound &amp; Return-to-Vendor (RTV) Register
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Dispatch / Challan #</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Type</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Route (Warehouse → Vendor)</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb] text-right">Value</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {vendorOutbounds.length === 0 ? (
                  <tr><td colSpan={5} className="py-8 text-center text-slate-500">No vendor outbound dispatches recorded yet.</td></tr>
                ) : (
                  vendorOutbounds.map((vo: any) => (
                    <tr key={vo.id} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                      <td className="py-2 px-3 border-r border-[#f0f0f0] font-mono">
                        <div className="font-bold text-[#2585be]">{vo.dispatchNumber}</div>
                        <div className="text-[10px] text-slate-500">{vo.challanNumber}</div>
                      </td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0]">
                        {vo.dispatchType === 'RETURN_TO_VENDOR' ? 'Return (RTV)' : 'B2B Supply'}
                      </td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0]">
                        <strong>{vo.sourceWarehouseName}</strong> → <strong>{vo.vendorName}</strong>
                      </td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] text-right font-semibold">
                        ₹{Number(vo.totalAmount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 px-3 font-semibold">{vo.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: DELIVERY CHALLAN REGISTER */}
      {tab === 'CHALLANS' && (
        <div className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e5e7eb] flex items-center gap-2 text-xs font-semibold text-slate-800">
            <FileText className="w-4 h-4 text-[#2585be]" />
            Delivery Challan &amp; Waybill Register (Transfers, Factory Dispatches, Vendor Outbounds &amp; Customer Orders)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Challan / Waybill #</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Route (From → To)</th>
                  <th className="py-2 px-3 border-r border-[#e5e7eb]">Transport Mode</th>
                  <th className="py-2 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {challanRows.length === 0 ? (
                  <tr><td colSpan={4} className="py-8 text-center text-slate-500">No challans issued yet.</td></tr>
                ) : (
                  challanRows.map((ch, idx) => (
                    <tr key={idx} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                      <td className="py-2 px-3 border-r border-[#f0f0f0]">
                        <div className="font-mono font-semibold text-[#2585be]">{ch.challanNumber}</div>
                        <div className="text-[10px] text-slate-500">{ch.documentTitle || 'Delivery Challan'}</div>
                      </td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0]">
                        <div className="font-semibold text-slate-800">{ch.sourceName} → {ch.destinationName}</div>
                        <div className="text-[11px] text-slate-500">Target: {ch.destinationType} • Ref: {ch.referenceNumber}</div>
                      </td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] text-[11px]">
                        {ch.transportMethod === 'OWN_VEHICLE'
                          ? `In-House (${ch.vehicleNumber || 'Own Vehicle'})`
                          : `Channel Partner (${ch.carrierName || ''})`}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <WmsButton
                          variant="secondary"
                          size="sm"
                          icon={<Printer className="w-3.5 h-3.5" />}
                          onClick={() => setPrintableChallan(ch)}
                        >
                          View / Print Challan
                        </WmsButton>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PAYMENT RECORDING MODAL */}
      <WmsDialog
        open={Boolean(payModal)}
        onClose={() => setPayModal(null)}
        title={
          payModal
            ? `Record ${payModal.kind === 'SALES' ? 'Buyer Receipt' : 'Supplier Payment'} — ${payModal.invoice.invoiceNumber}`
            : 'Record Payment'
        }
        maxWidthClass="max-w-md"
      >
        {payModal && (
          <form onSubmit={handlePaymentSubmit} className="space-y-3">
            <div>
              <label htmlFor="rep-pay-amt" className="block font-semibold text-slate-700 mb-1">Amount (₹) *</label>
              <input
                id="rep-pay-amt"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono font-bold"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="rep-pay-mode" className="block font-semibold text-slate-700 mb-1">Mode *</label>
                <select
                  id="rep-pay-mode"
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
                <label htmlFor="rep-pay-date" className="block font-semibold text-slate-700 mb-1">Date *</label>
                <input
                  id="rep-pay-date"
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
                />
              </div>
            </div>
            <div>
              <label htmlFor="rep-pay-ref" className="block font-semibold text-slate-700 mb-1">UTR / TxID / Cheque #</label>
              <input
                id="rep-pay-ref"
                type="text"
                autoCorrect="off"
                spellCheck={false}
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono"
              />
            </div>
            <div>
              <label htmlFor="rep-pay-note" className="block font-semibold text-slate-700 mb-1">Note</label>
              <input
                id="rep-pay-note"
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <WmsButton type="button" onClick={() => setPayModal(null)}>Cancel</WmsButton>
              <WmsButton type="submit" variant="success">Save Payment</WmsButton>
            </div>
          </form>
        )}
      </WmsDialog>

      <DeliveryChallanModal challan={printableChallan} onClose={() => setPrintableChallan(null)} />
    </div>
  );
}
