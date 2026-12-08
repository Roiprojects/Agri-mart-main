'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  ChevronDown,
  ChevronRight,
  FileText,
  Truck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Trash2,
  ExternalLink,
  Upload,
  Lock,
} from 'lucide-react';
import { useWmsContext } from '@/components/wms/WmsContext';
import { WmsLoadingState } from '@/components/wms/WmsLoadingState';
import { WmsEmptyState } from '@/components/wms/WmsEmptyState';
import { WmsButton } from '@/components/wms/WmsButton';
import { WmsDialog } from '@/components/wms/WmsDialog';
import { GenerateSalesInvoiceWizard } from '@/components/wms/GenerateSalesInvoiceWizard';
import { RecordInwardInvoiceModal } from '@/components/wms/RecordInwardInvoiceModal';
import {
  calculatePoSla,
  formatRemainingCountdown,
  getInvoiceEditRemainingMs,
  isInvoiceEditLocked,
} from '@/lib/dms-utils';

type OutboundTab = 'POS' | 'SALES_INVOICES' | 'INWARD_INVOICES';
type PoStatusFilter = 'ALL' | 'PENDING' | 'PARTIAL' | 'COMPLETED' | 'SLA_OVERDUE';

export default function OutboundModulePage() {
  const {
    loading,
    portalData,
    accessibleLocations,
    activeLocationId,
    isCentralAdmin,
    assignedLocationIds,
    activeStaff,
    postAction,
  } = useWmsContext();

  const [activeTab, setActiveTab] = useState<OutboundTab>('POS');
  const [poFilter, setPoFilter] = useState<PoStatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedPoIds, setExpandedPoIds] = useState<Set<string>>(new Set());

  // Stage-1 Create PO Modal State
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [poWarehouseId, setPoWarehouseId] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [poDate, setPoDate] = useState(new Date().toISOString().slice(0, 10));
  const [buyerType, setBuyerType] = useState<'VENDOR' | 'FRANCHISEE' | 'CHANNEL_PARTNER'>('VENDOR');
  const [buyerId, setBuyerId] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [sameAsBilling, setSameAsBilling] = useState(true);
  const [destWhName, setDestWhName] = useState('');
  const [poDocName, setPoDocName] = useState('');
  const [poDocDataUrl, setPoDocDataUrl] = useState('');
  const [poNotes, setPoNotes] = useState('');
  const [poLines, setPoLines] = useState<
    { productId: string; variantId: string; orderedQty: number; unitPrice: number }[]
  >([]);
  const [poFormError, setPoFormError] = useState('');

  // Stage-2 6-Step Wizard State
  const [wizardPo, setWizardPo] = useState<any>(null);
  const [inwardModalOpen, setInwardModalOpen] = useState(false);

  const accessibleWarehouses = useMemo(
    () => (accessibleLocations || []).filter((l: any) => l.kind === 'WAREHOUSE'),
    [accessibleLocations]
  );

  const matchesScope = (whId?: string) => {
    if (isCentralAdmin) {
      return activeLocationId === 'ALL' || !whId || whId === activeLocationId;
    }
    return Boolean(whId && assignedLocationIds.includes(whId));
  };

  const scopedPOs = useMemo(() => {
    return (portalData?.outboundPOs || [])
      .filter((po: any) => matchesScope(po.warehouseId))
      .map((po: any) => {
        const orderedTotal = (po.items || []).reduce((s: number, it: any) => s + (Number(it.orderedQty) || 0), 0);
        const dispatchedTotal = (po.items || []).reduce((s: number, it: any) => s + (Number(it.dispatchedQty) || 0), 0);
        const balanceTotal = Math.max(0, orderedTotal - dispatchedTotal);
        const sla = calculatePoSla(po.poDate || po.createdAt, po.status);
        const linkedInvoices = (portalData?.salesInvoices || []).filter((inv: any) => inv.poId === po.id);
        return { ...po, orderedTotal, dispatchedTotal, balanceTotal, sla, linkedInvoices };
      });
  }, [portalData, isCentralAdmin, assignedLocationIds, activeLocationId]);

  const filteredPOs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedPOs.filter((po: any) => {
      if (poFilter === 'SLA_OVERDUE' && !po.sla.isOverdue) return false;
      if (poFilter !== 'ALL' && poFilter !== 'SLA_OVERDUE' && po.status !== poFilter) return false;
      if (!q) return true;
      return (
        (po.poNumber || '').toLowerCase().includes(q) ||
        (po.buyerName || '').toLowerCase().includes(q) ||
        (po.warehouseName || '').toLowerCase().includes(q) ||
        (po.items || []).some(
          (it: any) => (it.productName || '').toLowerCase().includes(q) || (it.sku || '').toLowerCase().includes(q)
        )
      );
    });
  }, [scopedPOs, poFilter, searchQuery]);

  const scopedSalesInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (portalData?.salesInvoices || []).filter((inv: any) => {
      if (!matchesScope(inv.warehouseId)) return false;
      if (!q) return true;
      return (
        (inv.invoiceNumber || '').toLowerCase().includes(q) ||
        (inv.poNumber || '').toLowerCase().includes(q) ||
        (inv.buyerName || '').toLowerCase().includes(q) ||
        (inv.ewayBillNumber || '').toLowerCase().includes(q) ||
        (inv.vehicleNumber || '').toLowerCase().includes(q)
      );
    });
  }, [portalData, isCentralAdmin, assignedLocationIds, activeLocationId, searchQuery]);

  const scopedInwardInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (portalData?.inwardInvoices || []).filter((inv: any) => {
      if (!matchesScope(inv.warehouseId)) return false;
      if (!q) return true;
      return (
        (inv.invoiceNumber || '').toLowerCase().includes(q) ||
        (inv.grnNumber || '').toLowerCase().includes(q) ||
        (inv.supplierName || '').toLowerCase().includes(q)
      );
    });
  }, [portalData, isCentralAdmin, assignedLocationIds, activeLocationId, searchQuery]);

  if (loading && !portalData) {
    return <WmsLoadingState label="Loading Outbound Purchase Orders & Invoices..." />;
  }

  const vendors = (portalData?.vendors || []).filter((v: any) => v.isActive !== false);
  const franchisees = (portalData?.franchisees || []).filter((f: any) => f.isActive !== false);
  const carriers = (portalData?.carriers || []).filter((c: any) => c.isActive !== false);
  const catalogVariants = portalData?.catalogVariants || [];

  const buyerList =
    buyerType === 'FRANCHISEE' ? franchisees : buyerType === 'CHANNEL_PARTNER' ? carriers : vendors;

  const autoFillBuyerAddresses = (type: string, id: string) => {
    if (type === 'FRANCHISEE') {
      const fr = franchisees.find((f: any) => f.id === id);
      if (fr) {
        const addr = [fr.address, fr.city || fr.district, fr.state, fr.pincode].filter(Boolean).join(', ');
        setBillingAddress(addr);
        if (sameAsBilling) setShippingAddress(addr);
        setDestWhName(fr.name);
      }
    } else if (type === 'CHANNEL_PARTNER') {
      const cp = carriers.find((c: any) => c.id === id);
      if (cp) {
        const addr = [cp.city, cp.state, cp.pincode].filter(Boolean).join(', ') || cp.name;
        setBillingAddress(addr);
        if (sameAsBilling) setShippingAddress(addr);
        setDestWhName(cp.name);
      }
    } else {
      const ven = vendors.find((v: any) => v.id === id);
      if (ven) {
        const addr = [ven.address, ven.city, ven.state, ven.pincode].filter(Boolean).join(', ');
        setBillingAddress(addr);
        if (sameAsBilling) setShippingAddress(addr);
        setDestWhName(ven.name);
      }
    }
  };

  const openCreatePoModal = () => {
    const defWh = activeLocationId !== 'ALL' ? activeLocationId : accessibleWarehouses[0]?.id || '';
    const defBuyer = vendors[0]?.id || '';
    const firstVar = catalogVariants[0];
    setPoWarehouseId(defWh);
    setPoNumber(`PO-${new Date().getFullYear()}-${String((portalData?.outboundPOs?.length || 0) + 1001)}`);
    setPoDate(new Date().toISOString().slice(0, 10));
    setBuyerType('VENDOR');
    setBuyerId(defBuyer);
    setSameAsBilling(true);
    if (defBuyer) autoFillBuyerAddresses('VENDOR', defBuyer);
    setPoDocName('');
    setPoDocDataUrl('');
    setPoNotes('');
    setPoFormError('');
    setPoLines(
      firstVar
        ? [
            {
              productId: firstVar.productId,
              variantId: firstVar.variantId,
              orderedQty: 10,
              unitPrice: Number(firstVar.price) || 0,
            },
          ]
        : []
    );
    setPoModalOpen(true);
  };

  const handlePoDocFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPoDocName(file.name);
    if (file.size <= 1500000) {
      const reader = new FileReader();
      reader.onload = () => setPoDocDataUrl(String(reader.result || ''));
      reader.readAsDataURL(file);
    } else {
      setPoDocDataUrl('');
    }
  };

  const handleCreatePoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPoFormError('');
    if (!poWarehouseId || !poNumber.trim() || !buyerId || poLines.length === 0) {
      setPoFormError('Fill Warehouse, PO Number, Buyer, and at least one SKU line.');
      return;
    }
    const items = poLines.map((ln) => {
      const cv = catalogVariants.find((c: any) => c.productId === ln.productId && c.variantId === ln.variantId);
      return {
        productId: ln.productId,
        variantId: ln.variantId,
        productName: cv?.productName || ln.productId,
        variantName: cv?.variantName || 'Standard',
        sku: cv?.sku || '',
        hsnCode: cv?.hsnCode || '',
        unit: cv?.unit || 'piece',
        gstRate: Number(cv?.gstRate) || 0,
        orderedQty: Math.max(1, Number(ln.orderedQty) || 1),
        unitPrice: Math.max(0, Number(ln.unitPrice) || 0),
      };
    });

    const res = await postAction({
      action: 'CREATE_OUTBOUND_PO',
      warehouseId: poWarehouseId,
      poNumber: poNumber.trim(),
      buyerType,
      buyerId,
      billingAddress,
      shippingAddress: sameAsBilling ? billingAddress : shippingAddress,
      destinationWarehouseName: destWhName,
      poDocumentName: poDocName,
      poDocumentDataUrl: poDocDataUrl,
      poDate,
      notes: poNotes,
      items,
      createdBy: activeStaff?.name,
    });
    if (res?.success) {
      setPoModalOpen(false);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedPoIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const overdueCount = scopedPOs.filter((p: any) => p.sla.isOverdue).length;

  return (
    <div className="space-y-4">
      {/* Header Action Bar */}
      <div className="bg-white border border-[#d2d6de] rounded shadow-2xs p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            DMS Outbound Purchase Orders &amp; Commercial Tax Invoices
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Stage 1: Register Buyer PO (No Invoice / No Stock Deduction, 4-Day SLA) → Stage 2: Generate Tax Invoice &amp; Form GST EWB-01 in 1 or more Partial Tranches.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {accessibleWarehouses.length > 0 && (
            <>
              <WmsButton
                variant="secondary"
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setInwardModalOpen(true)}
              >
                Record Inward Invoice
              </WmsButton>
              <WmsButton
                variant="primary"
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={openCreatePoModal}
              >
                Create Purchase Order (PO)
              </WmsButton>
            </>
          )}
        </div>
      </div>

      {/* Top Module Tabs + Search */}
      <div className="bg-white border border-[#d2d6de] rounded shadow-2xs p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('POS')}
            className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
              activeTab === 'POS'
                ? 'bg-[#2585be] text-white'
                : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            Stage 1: Outbound POs ({scopedPOs.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('SALES_INVOICES')}
            className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
              activeTab === 'SALES_INVOICES'
                ? 'bg-[#2585be] text-white'
                : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            Stage 2: Sales Tax Invoices &amp; e-Way Bills ({scopedSalesInvoices.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('INWARD_INVOICES')}
            className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
              activeTab === 'INWARD_INVOICES'
                ? 'bg-[#2585be] text-white'
                : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            Official Inward Invoices ({scopedInwardInvoices.length})
          </button>
        </div>

        <div className="relative min-w-[230px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search PO #, Invoice #, EWB #, buyer, SKU..."
            aria-label="Search POs and invoices"
            className="w-full border border-[#d2d6de] rounded pl-8 pr-2.5 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* TAB 1: OUTBOUND PURCHASE ORDERS */}
      {activeTab === 'POS' && (
        <div className="space-y-3">
          {/* Status / 4-Day SLA Filter Strip */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {[
              { id: 'ALL', label: `All POs (${scopedPOs.length})` },
              { id: 'PENDING', label: `Pending (${scopedPOs.filter((p: any) => p.status === 'PENDING').length})` },
              { id: 'PARTIAL', label: `Partial (${scopedPOs.filter((p: any) => p.status === 'PARTIAL').length})` },
              { id: 'COMPLETED', label: `Completed (${scopedPOs.filter((p: any) => p.status === 'COMPLETED').length})` },
              { id: 'SLA_OVERDUE', label: `4-Day SLA Overdue (${overdueCount})`, danger: true },
            ].map((f: any) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPoFilter(f.id)}
                className={`px-3 py-1 rounded border font-semibold cursor-pointer ${
                  poFilter === f.id
                    ? f.danger
                      ? 'bg-rose-600 text-white border-rose-700'
                      : 'bg-slate-900 text-white border-slate-900'
                    : f.danger
                    ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                    : 'bg-white text-slate-700 border-[#d2d6de] hover:bg-slate-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredPOs.length === 0 ? (
            <WmsEmptyState
              title="No Purchase Orders match this filter"
              description="Register a Channel Partner, Dealer, or Franchisee PO in Stage 1, then fulfill it in one or more Tax Invoice + e-Way Bill tranches."
              action={
                accessibleWarehouses.length > 0 ? (
                  <WmsButton variant="primary" size="sm" onClick={openCreatePoModal}>
                    + Create Purchase Order (PO)
                  </WmsButton>
                ) : undefined
              }
            />
          ) : (
            <div className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
              <div tabIndex={0} role="region" aria-label="Outbound Purchase Orders" className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                      <th className="py-2.5 px-3 w-8"></th>
                      <th className="py-2.5 px-3 border-r border-[#e5e7eb]">PO # &amp; Date</th>
                      <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Buyer &amp; Consignee</th>
                      <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Warehouse</th>
                      <th className="py-2.5 px-3 border-r border-[#e5e7eb] text-center">Ordered / Sent / Bal</th>
                      <th className="py-2.5 px-3 border-r border-[#e5e7eb] text-center">4-Day SLA</th>
                      <th className="py-2.5 px-3 border-r border-[#e5e7eb] text-center">Status</th>
                      <th className="py-2.5 px-3 text-right">Stage-2 Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPOs.map((po: any) => {
                      const expanded = expandedPoIds.has(po.id);
                      return (
                        <React.Fragment key={po.id}>
                          <tr className="border-b border-[#f0f0f0] hover:bg-slate-50">
                            <td className="py-2.5 px-2 text-center">
                              <button
                                type="button"
                                aria-expanded={expanded}
                                aria-label={`Toggle details for ${po.poNumber}`}
                                onClick={() => toggleExpand(po.id)}
                                className="p-1 rounded hover:bg-slate-200 cursor-pointer"
                              >
                                {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                              </button>
                            </td>
                            <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                              <div className="font-mono font-bold text-[#2585be]">{po.poNumber}</div>
                              <div className="text-[10px] text-slate-500">
                                {new Date(po.poDate || po.createdAt).toLocaleDateString('en-IN')}
                                {po.poDocumentName && (
                                  <span className="ml-1.5 text-emerald-700 font-semibold">• 📎 PO Attached</span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                              <div className="font-semibold text-slate-800">{po.buyerName}</div>
                              <div className="text-[10px] text-slate-500">
                                {po.buyerType} {po.buyerGstin ? `• ${po.buyerGstin}` : ''}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-slate-700">{po.warehouseName}</td>
                            <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-center font-mono">
                              <span className="font-semibold">{po.orderedTotal}</span> /{' '}
                              <span className="text-emerald-700 font-bold">{po.dispatchedTotal}</span> /{' '}
                              <span className={po.balanceTotal > 0 ? 'text-amber-700 font-bold' : 'text-slate-400'}>
                                {po.balanceTotal}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-center">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${
                                  po.sla.isOverdue
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : po.status === 'COMPLETED'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-blue-50 text-[#2585be] border-blue-200'
                                }`}
                              >
                                {po.sla.isOverdue ? <AlertTriangle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                                {po.sla.label}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-center">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                  po.status === 'COMPLETED'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : po.status === 'PARTIAL'
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : po.status === 'CANCELLED'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-slate-100 text-slate-700 border-slate-200'
                                }`}
                              >
                                {po.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                              {(po.status === 'PENDING' || po.status === 'PARTIAL') && (
                                <WmsButton
                                  variant="success"
                                  size="sm"
                                  icon={<Truck className="w-3 h-3" />}
                                  onClick={() => setWizardPo(po)}
                                >
                                  Generate Invoice &amp; Dispatch
                                </WmsButton>
                              )}
                              {po.status === 'PENDING' && (
                                <WmsButton
                                  variant="danger"
                                  size="sm"
                                  onClick={() =>
                                    postAction({
                                      action: 'CANCEL_OUTBOUND_PO',
                                      poId: po.id,
                                      reason: 'Cancelled before dispatch',
                                    })
                                  }
                                >
                                  Cancel
                                </WmsButton>
                              )}
                            </td>
                          </tr>

                          {/* Expanded PO Details & Generated Tranche Invoices */}
                          {expanded && (
                            <tr className="bg-slate-50/90 border-b border-slate-200">
                              <td colSpan={8} className="p-4 space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                                  <div className="bg-white border border-slate-200 rounded p-2.5">
                                    <div className="font-bold text-slate-500 uppercase text-[10px]">Bill To Address</div>
                                    <div className="text-slate-800">{po.billingAddress}</div>
                                  </div>
                                  <div className="bg-white border border-slate-200 rounded p-2.5">
                                    <div className="font-bold text-[#2585be] uppercase text-[10px]">Ship To (Consignee)</div>
                                    <div className="text-slate-800">{po.shippingAddress}</div>
                                  </div>
                                </div>

                                <div className="space-y-1">
                                  <div className="text-[11px] font-bold text-slate-700">PO SKU Lines:</div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                    {(po.items || []).map((it: any) => (
                                      <div
                                        key={it.id}
                                        className="bg-white border border-slate-200 rounded px-2.5 py-1.5 flex items-center justify-between text-[11px]"
                                      >
                                        <div>
                                          <strong className="text-slate-800">{it.productName}</strong>{' '}
                                          <span className="text-slate-500">({it.variantName}) • ₹{it.unitPrice}</span>
                                        </div>
                                        <div className="font-mono">
                                          Ord: <strong>{it.orderedQty}</strong> | Sent: <strong className="text-emerald-700">{it.dispatchedQty}</strong> | Bal:{' '}
                                          <strong className="text-amber-700">{Math.max(0, it.orderedQty - it.dispatchedQty)}</strong>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                {po.linkedInvoices.length > 0 && (
                                  <div className="space-y-1.5">
                                    <div className="text-[11px] font-bold text-slate-700">
                                      Generated Commercial Tax Invoices ({po.linkedInvoices.length} Tranche{po.linkedInvoices.length > 1 ? 's' : ''}):
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                      {po.linkedInvoices.map((inv: any) => (
                                        <Link
                                          key={inv.id}
                                          href={`/warehouse/invoices/sales/${inv.id}`}
                                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#2585be] rounded text-[#2585be] hover:bg-blue-50 font-mono text-[11px] font-semibold"
                                        >
                                          <FileText className="w-3 h-3" />
                                          Tranche {inv.trancheNumber}: {inv.invoiceNumber} — ₹{Number(inv.grandTotal).toLocaleString('en-IN')}
                                          {inv.ewayBillNumber && <span className="text-emerald-700">(EWB: {inv.ewayBillNumber})</span>}
                                          <ExternalLink className="w-3 h-3" />
                                        </Link>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SALES TAX INVOICES REGISTER */}
      {activeTab === 'SALES_INVOICES' && (
        <div className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
          {scopedSalesInvoices.length === 0 ? (
            <div className="p-6">
              <WmsEmptyState
                title="No Commercial Sales Tax Invoices generated yet"
                description="Generate an invoice against any open Outbound PO using the 6-Step Tax Invoice & Form GST EWB-01 Wizard."
              />
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-label="Sales Tax Invoices Register" className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                    <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Invoice # &amp; PO Ref</th>
                    <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Buyer / Consignee</th>
                    <th className="py-2.5 px-3 border-r border-[#e5e7eb]">e-Way Bill &amp; Fleet</th>
                    <th className="py-2.5 px-3 border-r border-[#e5e7eb] text-right">Grand Total / Paid</th>
                    <th className="py-2.5 px-3 border-r border-[#e5e7eb] text-center">Edit Window &amp; GST</th>
                    <th className="py-2.5 px-3 text-right">Documents</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedSalesInvoices.map((inv: any) => {
                    const locked = isInvoiceEditLocked(inv.createdAt, inv.ewayBillValidUpto);
                    const remMs = getInvoiceEditRemainingMs(inv.createdAt, inv.ewayBillValidUpto);
                    return (
                      <tr key={inv.id} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                        <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                          <Link
                            href={`/warehouse/invoices/sales/${inv.id}`}
                            className="font-mono font-bold text-[#2585be] hover:underline"
                          >
                            {inv.invoiceNumber}
                          </Link>
                          <div className="text-[10px] text-slate-500">
                            PO: {inv.poNumber || '—'} • {new Date(inv.invoiceDate).toLocaleDateString('en-IN')}
                            {inv.isEdited && (
                              <span className="ml-1 px-1 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">CORRECTED</span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                          <div className="font-semibold text-slate-800">{inv.buyerName}</div>
                          <div className="text-[10px] text-slate-500">
                            {inv.warehouseName} → {inv.consigneeName}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 border-r border-[#f0f0f0] font-mono text-[11px]">
                          <div className={inv.ewayBillNumber ? 'text-emerald-700 font-bold' : 'text-slate-500'}>
                            {inv.ewayBillNumber ? `EWB: ${inv.ewayBillNumber}` : 'EWB Skipped'}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {inv.vehicleNumber || 'No vehicle'} {inv.driverName ? `• ${inv.driverName}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-right font-mono">
                          <div className="font-bold text-slate-900">₹{Number(inv.grandTotal).toLocaleString('en-IN')}</div>
                          <div className="text-[10px]">
                            <span
                              className={`font-bold ${
                                inv.paymentStatus === 'PAID'
                                  ? 'text-emerald-700'
                                  : inv.paymentStatus === 'PARTIAL'
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                              }`}
                            >
                              {inv.paymentStatus}
                            </span>{' '}
                            (Paid ₹{Number(inv.amountPaid || 0).toLocaleString('en-IN')})
                          </div>
                        </td>
                        <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-center space-y-1">
                          <div>
                            {locked ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-300 text-[10px] font-bold">
                                <Lock className="w-2.5 h-2.5" /> Edit Locked (&gt;24h)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                                <Clock className="w-2.5 h-2.5" /> {formatRemainingCountdown(remMs)}
                              </span>
                            )}
                          </div>
                          {inv.gstSynced && (
                            <div className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-bold">
                              <CheckCircle2 className="w-2.5 h-2.5" /> GST Synced
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                          <Link
                            href={`/warehouse/invoices/sales/${inv.id}?doc=invoice`}
                            className="px-2 py-1 rounded bg-[#2585be] text-white hover:bg-[#1f72a3] font-semibold text-[11px]"
                          >
                            Tax Invoice
                          </Link>
                          <Link
                            href={`/warehouse/invoices/sales/${inv.id}?doc=eway`}
                            className="px-2 py-1 rounded bg-slate-100 border border-slate-300 text-slate-700 hover:bg-slate-200 font-semibold text-[11px]"
                          >
                            EWB-01
                          </Link>
                          <Link
                            href={`/warehouse/invoices/sales/${inv.id}?doc=both`}
                            className="px-2 py-1 rounded bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100 font-semibold text-[11px]"
                          >
                            Dual Print
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: INWARD INVOICES REGISTER */}
      {activeTab === 'INWARD_INVOICES' && (
        <div className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
          {scopedInwardInvoices.length === 0 ? (
            <div className="p-6">
              <WmsEmptyState
                title="No Official Inward Invoices recorded yet"
                description="Use Record Inward Invoice to ingest Factory HQ or Vendor supplies with Billed + Bonus quantities and 4-Tier Batch/Shelf-Life tracking."
              />
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-label="Inward Invoices Register" className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                    <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Invoice # &amp; GRN</th>
                    <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Source Supplier → Warehouse</th>
                    <th className="py-2.5 px-3 border-r border-[#e5e7eb] text-center">Billed / Bonus Qty</th>
                    <th className="py-2.5 px-3 border-r border-[#e5e7eb] text-right">Payable Total</th>
                    <th className="py-2.5 px-3 border-r border-[#e5e7eb] text-center">Payment</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedInwardInvoices.map((inv: any) => {
                    const billed = (inv.items || []).reduce((s: number, it: any) => s + (Number(it.billedQty) || 0), 0);
                    const bonus = (inv.items || []).reduce((s: number, it: any) => s + (Number(it.bonusQty) || 0), 0);
                    return (
                      <tr key={inv.id} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                        <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                          <Link
                            href={`/warehouse/invoices/inward/${inv.id}`}
                            className="font-mono font-bold text-[#2585be] hover:underline"
                          >
                            {inv.invoiceNumber}
                          </Link>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {inv.grnNumber} • {inv.invoiceDate}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold mr-1.5">
                            {inv.sourceType}
                          </span>
                          <strong>{inv.supplierName}</strong> → {inv.warehouseName}
                        </td>
                        <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-center font-mono">
                          <strong>{billed}</strong>
                          {bonus > 0 && <span className="text-emerald-700 font-bold"> +{bonus} free</span>}
                        </td>
                        <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-right font-mono font-bold">
                          ₹{Number(inv.grandTotal).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                              inv.paymentStatus === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : inv.paymentStatus === 'PARTIAL'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {inv.paymentStatus}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <Link
                            href={`/warehouse/invoices/inward/${inv.id}`}
                            className="px-2.5 py-1 rounded bg-slate-100 border border-slate-300 text-slate-700 hover:bg-slate-200 font-semibold text-[11px]"
                          >
                            Official Inward Doc →
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* STAGE-1 CREATE PURCHASE ORDER MODAL */}
      <WmsDialog
        open={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        title="Stage 1: Create Outbound Purchase Order (PO)"
        subtitle="Registers ordered quantities & 4-Day SLA without deducting stock or creating an invoice. Fulfill later in Stage 2."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleCreatePoSubmit} className="space-y-4">
          {poFormError && (
            <div role="alert" className="bg-rose-50 border border-rose-300 text-rose-800 rounded p-2.5 text-xs font-medium">
              {poFormError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="po-wh" className="block font-semibold text-slate-700 mb-1">Dispatching Warehouse *</label>
              <select
                id="po-wh"
                value={poWarehouseId}
                onChange={(e) => setPoWarehouseId(e.target.value)}
                required
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
              >
                {accessibleWarehouses.map((w: any) => (
                  <option key={w.id} value={w.id}>{w.name} ({w.tier})</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="po-num" className="block font-semibold text-slate-700 mb-1">Buyer PO Number *</label>
              <input
                id="po-num"
                type="text"
                autoCorrect="off"
                spellCheck={false}
                required
                value={poNumber}
                onChange={(e) => setPoNumber(e.target.value)}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono font-bold"
              />
            </div>
            <div>
              <label htmlFor="po-date" className="block font-semibold text-slate-700 mb-1">PO Date (Starts 4-Day SLA) *</label>
              <input
                id="po-date"
                type="date"
                required
                value={poDate}
                onChange={(e) => setPoDate(e.target.value)}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="po-btype" className="block font-semibold text-slate-700 mb-1">Buyer Category *</label>
              <select
                id="po-btype"
                value={buyerType}
                onChange={(e) => {
                  const nextType = e.target.value as any;
                  setBuyerType(nextType);
                  const list = nextType === 'FRANCHISEE' ? franchisees : nextType === 'CHANNEL_PARTNER' ? carriers : vendors;
                  const firstId = list[0]?.id || '';
                  setBuyerId(firstId);
                  if (firstId) autoFillBuyerAddresses(nextType, firstId);
                }}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
              >
                <option value="VENDOR">Vendor / B2B Dealer</option>
                <option value="FRANCHISEE">Franchisee Store</option>
                <option value="CHANNEL_PARTNER">Channel Partner / Aggregator</option>
              </select>
            </div>
            <div>
              <label htmlFor="po-buyer" className="block font-semibold text-slate-700 mb-1">Select Buyer *</label>
              <select
                id="po-buyer"
                value={buyerId}
                onChange={(e) => {
                  setBuyerId(e.target.value);
                  autoFillBuyerAddresses(buyerType, e.target.value);
                }}
                required
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
              >
                <option value="">-- Choose Buyer --</option>
                {buyerList.map((b: any) => (
                  <option key={b.id} value={b.id}>
                    {b.name} {b.code ? `(${b.code})` : ''} {b.gstin ? `• ${b.gstin}` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Separate Bill To & Ship To */}
          <fieldset className="border border-slate-200 rounded p-3 bg-slate-50/60 space-y-2.5">
            <legend className="text-[11px] font-bold uppercase tracking-wider text-slate-600 px-1">
              Separate Billing (Bill To) &amp; Shipping (Ship To / Consignee) Addresses
            </legend>
            <div>
              <label htmlFor="po-bill" className="block font-semibold text-slate-700 mb-1">Billing Address (Bill To) *</label>
              <textarea
                id="po-bill"
                rows={2}
                required
                value={billingAddress}
                onChange={(e) => {
                  setBillingAddress(e.target.value);
                  if (sameAsBilling) setShippingAddress(e.target.value);
                }}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
              />
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={sameAsBilling}
                onChange={(e) => {
                  setSameAsBilling(e.target.checked);
                  if (e.target.checked) setShippingAddress(billingAddress);
                }}
              />
              Shipping Address same as Billing Address
            </label>
            {!sameAsBilling && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="po-destwh" className="block font-semibold text-slate-700 mb-1">Consignee / Destination Warehouse</label>
                  <input
                    id="po-destwh"
                    type="text"
                    value={destWhName}
                    onChange={(e) => setDestWhName(e.target.value)}
                    placeholder="e.g. BigBasket Peenya Hub"
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="po-ship" className="block font-semibold text-slate-700 mb-1">Shipping Address (Ship To) *</label>
                  <textarea
                    id="po-ship"
                    rows={2}
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                  />
                </div>
              </div>
            )}
          </fieldset>

          {/* PO Document Upload */}
          <div className="border border-slate-200 rounded p-3 bg-slate-50/40 flex flex-wrap items-center justify-between gap-2">
            <div>
              <label htmlFor="po-doc-file" className="font-semibold text-slate-700 flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-[#2585be]" /> Upload Buyer PO Document (PDF / Image, Optional)
              </label>
              {poDocName && <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">Attached: {poDocName}</div>}
            </div>
            <input id="po-doc-file" type="file" accept=".pdf,image/*" onChange={handlePoDocFile} className="text-xs" />
          </div>

          {/* Multi-SKU PO Lines */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-700">Ordered SKU Lines *</span>
              <WmsButton
                type="button"
                variant="secondary"
                size="sm"
                icon={<Plus className="w-3 h-3" />}
                onClick={() => {
                  const first = catalogVariants[0];
                  if (first) {
                    setPoLines((prev) => [
                      ...prev,
                      { productId: first.productId, variantId: first.variantId, orderedQty: 5, unitPrice: Number(first.price) || 0 },
                    ]);
                  }
                }}
              >
                Add SKU
              </WmsButton>
            </div>
            {poLines.map((ln, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-slate-50 border border-slate-200 rounded p-2">
                <div className="col-span-6">
                  <select
                    value={`${ln.productId}::${ln.variantId}`}
                    onChange={(e) => {
                      const cv = catalogVariants.find((c: any) => `${c.productId}::${c.variantId}` === e.target.value);
                      if (!cv) return;
                      setPoLines((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, productId: cv.productId, variantId: cv.variantId, unitPrice: Number(cv.price) || 0 } : row
                        )
                      );
                    }}
                    className="w-full border border-[#d2d6de] rounded px-2 py-1 bg-white"
                  >
                    {catalogVariants.map((cv: any) => (
                      <option key={`${cv.productId}::${cv.variantId}`} value={`${cv.productId}::${cv.variantId}`}>
                        {cv.productName} ({cv.variantName}) [{cv.sku}]
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    min={1}
                    placeholder="Qty"
                    value={ln.orderedQty}
                    onChange={(e) =>
                      setPoLines((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, orderedQty: Math.max(1, Number(e.target.value) || 1) } : row))
                      )
                    }
                    className="w-full border border-[#d2d6de] rounded px-2 py-1 bg-white font-bold"
                  />
                </div>
                <div className="col-span-3">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Unit ₹"
                    value={ln.unitPrice}
                    onChange={(e) =>
                      setPoLines((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, unitPrice: Math.max(0, Number(e.target.value) || 0) } : row))
                      )
                    }
                    className="w-full border border-[#d2d6de] rounded px-2 py-1 bg-white font-mono"
                  />
                </div>
                <div className="col-span-1 flex justify-end">
                  {poLines.length > 1 && (
                    <button
                      type="button"
                      aria-label="Remove PO line"
                      onClick={() => setPoLines((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-rose-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div>
            <label htmlFor="po-notes" className="block font-semibold text-slate-700 mb-1">PO Remarks</label>
            <input
              id="po-notes"
              type="text"
              value={poNotes}
              onChange={(e) => setPoNotes(e.target.value)}
              placeholder="Delivery slot, special packing instructions..."
              className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <WmsButton type="button" onClick={() => setPoModalOpen(false)}>Cancel</WmsButton>
            <WmsButton type="submit" variant="primary">Save Purchase Order (Stage 1)</WmsButton>
          </div>
        </form>
      </WmsDialog>

      {/* STAGE-2 6-STEP TAX INVOICE & E-WAY BILL WIZARD */}
      {wizardPo && (
        <GenerateSalesInvoiceWizard
          open={Boolean(wizardPo)}
          onClose={() => setWizardPo(null)}
          po={wizardPo}
          portalData={portalData}
          activeStaff={activeStaff}
          postAction={postAction}
        />
      )}

      {/* INWARD INVOICE MODAL */}
      {inwardModalOpen && (
        <RecordInwardInvoiceModal
          open={inwardModalOpen}
          onClose={() => setInwardModalOpen(false)}
          defaultWarehouseId={activeLocationId !== 'ALL' ? activeLocationId : accessibleWarehouses[0]?.id || ''}
          portalData={portalData}
          accessibleWarehouses={accessibleWarehouses}
          activeStaff={activeStaff}
          postAction={postAction}
        />
      )}
    </div>
  );
}
