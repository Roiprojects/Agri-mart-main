'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { Search, Factory, Printer, Truck, PlusCircle, FileText } from 'lucide-react';
import { useWmsContext } from '@/components/wms/WmsContext';
import { WmsLoadingState } from '@/components/wms/WmsLoadingState';
import { WmsEmptyState } from '@/components/wms/WmsEmptyState';
import { WmsButton } from '@/components/wms/WmsButton';
import { DeliveryChallanModal, PrintableChallanData } from '@/components/wms/DeliveryChallanModal';
import { RecordInwardInvoiceModal } from '@/components/wms/RecordInwardInvoiceModal';

export default function IncomingModulePage() {
  const { loading, portalData, accessibleLocations, activeLocationId, isCentralAdmin, assignedLocationIds, activeStaff, postAction } = useWmsContext();
  const [incomingSearch, setIncomingSearch] = useState('');
  const [inwardModalOpen, setInwardModalOpen] = useState(false);
  const [receiveModal, setReceiveModal] = useState<{ transfer: any; group: any } | null>(null);
  const [recvCounts, setRecvCounts] = useState<Record<string, { goodQty: number; damagedQty: number }>>({});
  const [recvNotes, setRecvNotes] = useState('');
  const [recvOtpInput, setRecvOtpInput] = useState('');
  const [recvSignedFile, setRecvSignedFile] = useState('');
  const [reassignStaffId, setReassignStaffId] = useState('');

  // Factory GRN modal state
  const [factoryRecvModal, setFactoryRecvModal] = useState<any>(null);
  const [factoryCounts, setFactoryCounts] = useState<Record<string, { goodQty: number; damagedQty: number }>>({});
  const [factoryOtp, setFactoryOtp] = useState('');
  const [factoryNotes, setFactoryNotes] = useState('');
  const [printableChallan, setPrintableChallan] = useState<PrintableChallanData | null>(null);
  const [signedCopyModal, setSignedCopyModal] = useState<{ transfer: any; group: any } | null>(null);
  const [signedCopyFile, setSignedCopyFile] = useState('');

  const incomingFactoryShipments = useMemo(() => {
    return (portalData?.factoryRequests || []).filter((fr: any) => {
      if (!isCentralAdmin && !assignedLocationIds.includes(fr.warehouseId)) return false;
      if (activeLocationId !== 'ALL' && fr.warehouseId !== activeLocationId) return false;
      if (!['DISPATCHED', 'RECEIVED'].includes(fr.status)) return false;
      if (incomingSearch.trim()) {
        const q = incomingSearch.toLowerCase();
        const match =
          (fr.requestNumber || '').toLowerCase().includes(q) ||
          (fr.challanNumber || '').toLowerCase().includes(q) ||
          (fr.batchNumber || '').toLowerCase().includes(q) ||
          (fr.grnNumber || '').toLowerCase().includes(q) ||
          (fr.items || []).some((i: any) => (i.productName || '').toLowerCase().includes(q) || (i.sku || '').toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [portalData, activeLocationId, isCentralAdmin, assignedLocationIds, incomingSearch]);

  const incomingGroups = useMemo(() => {
    const list: { transfer: any; group: any }[] = [];
    for (const t of portalData?.transfers || []) {
      for (const g of t.groups || []) {
        if (!isCentralAdmin && !assignedLocationIds.includes(g.destinationId)) continue;
        if (activeLocationId !== 'ALL' && g.destinationId !== activeLocationId) continue;
        if (['DRAFT', 'PREPARED', 'CANCELLED'].includes(g.status)) continue;
        if (incomingSearch.trim()) {
          const q = incomingSearch.toLowerCase();
          const match =
            t.transferNumber.toLowerCase().includes(q) ||
            (g.challan?.challanNumber || '').toLowerCase().includes(q) ||
            g.items.some((i: any) => (i.packageId || '').toLowerCase().includes(q) || i.productName.toLowerCase().includes(q));
          if (!match) continue;
        }
        list.push({ transfer: t, group: g });
      }
    }
    return list;
  }, [portalData, activeLocationId, isCentralAdmin, assignedLocationIds, incomingSearch]);

  const accessibleWarehouses = useMemo(
    () => (accessibleLocations || []).filter((l: any) => l.kind === 'WAREHOUSE'),
    [accessibleLocations]
  );

  const scopedInwardInvoices = useMemo(() => {
    return (portalData?.inwardInvoices || []).filter((inv: any) => {
      if (!isCentralAdmin && !assignedLocationIds.includes(inv.warehouseId)) return false;
      if (activeLocationId !== 'ALL' && inv.warehouseId !== activeLocationId) return false;
      if (incomingSearch.trim()) {
        const q = incomingSearch.toLowerCase();
        const match =
          (inv.invoiceNumber || '').toLowerCase().includes(q) ||
          (inv.grnNumber || '').toLowerCase().includes(q) ||
          (inv.supplierName || '').toLowerCase().includes(q) ||
          (inv.items || []).some((it: any) => (it.productName || '').toLowerCase().includes(q) || (it.sku || '').toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [portalData, activeLocationId, isCentralAdmin, assignedLocationIds, incomingSearch]);

  if (loading && !portalData) {
    return <WmsLoadingState label="Loading Incoming Shipments..." />;
  }

  const openFactoryChallan = (fr: any) => {
    setPrintableChallan({
      documentTitle: 'Factory Dispatch Challan',
      challanNumber: fr.challanNumber || fr.requestNumber,
      issuedAt: fr.dispatchedAt || fr.updatedAt,
      referenceNumber: fr.requestNumber,
      ewayBillNo: fr.ewayBillNo,
      destinationType: 'WAREHOUSE',
      sourceName: 'Agri-Mart Factory HQ / Central Production',
      sourceGstin: '29AABCA1234F1Z5',
      destinationName: fr.warehouseName,
      transportMethod: 'OWN_VEHICLE',
      driverName: fr.driverName,
      driverMobile: fr.driverMobile,
      vehicleNumber: fr.vehicleNumber,
      notes: [
        fr.batchNumber ? `Batch: ${fr.batchNumber}` : '',
        fr.manufacturingDate ? `Mfg: ${fr.manufacturingDate}` : '',
        fr.expiryDate ? `Exp: ${fr.expiryDate}` : '',
        fr.factoryNote || '',
      ]
        .filter(Boolean)
        .join(' | '),
      items: (fr.items || [])
        .filter((it: any) => (it.dispatchedQty || it.requestedQty) > 0)
        .map((it: any) => ({
          productName: it.productName,
          variantName: it.variantName,
          sku: it.sku,
          quantity: it.dispatchedQty || it.requestedQty,
        })),
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#d2d6de] rounded shadow-2xs p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="search"
            value={incomingSearch}
            onChange={(e) => setIncomingSearch(e.target.value)}
            placeholder="Search incoming load by Inward Invoice #, Factory PR #, Transfer #, Challan #, Batch #, or product..."
            className="flex-1 text-xs text-slate-700 outline-none"
          />
        </div>
        {accessibleWarehouses.length > 0 && (
          <WmsButton
            variant="success"
            size="sm"
            icon={<PlusCircle className="w-3.5 h-3.5" />}
            onClick={() => setInwardModalOpen(true)}
          >
            Record Inward Invoice (Factory / Vendor)
          </WmsButton>
        )}
      </div>

      {/* 0. Official DMS Inward Invoices (Billed + Bonus + 4-Tier Batch/Shelf-Life) */}
      {scopedInwardInvoices.length > 0 && (
        <section className="bg-white border border-emerald-200 rounded shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-emerald-100 bg-emerald-50/40 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-700" />
              <h2 className="text-sm font-semibold text-slate-800">
                Posted Official Inward Invoices ({scopedInwardInvoices.length})
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">Billed + Bonus/Credit Stock &amp; 4-Tier Batch Tracking</span>
          </div>
          <div className="p-4 space-y-2.5">
            {scopedInwardInvoices.slice(0, 10).map((inv: any) => (
              <div key={inv.id} className="bg-[#f4f6f9] border border-[#d2d6de] rounded p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/warehouse/invoices/inward/${inv.id}`}
                      className="font-mono font-bold text-[#2585be] hover:underline"
                    >
                      {inv.invoiceNumber}
                    </Link>
                    <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                      {inv.sourceType}
                    </span>
                    <span className="text-slate-700">
                      {inv.supplierName} → <strong>{inv.warehouseName}</strong>
                    </span>
                    <span className="font-mono text-[11px] text-emerald-700 font-semibold">{inv.grnNumber}</span>
                    <span className="font-mono font-bold text-slate-800">₹{Number(inv.grandTotal || 0).toLocaleString('en-IN')}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      inv.paymentStatus === 'PAID'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : inv.paymentStatus === 'PARTIAL'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}>
                      {inv.paymentStatus}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(inv.items || []).map((it: any) => (
                      <span key={it.id} className="bg-white border border-[#e5e7eb] px-2 py-0.5 rounded text-[11px]">
                        <strong>{it.productName}</strong> — Billed: <strong>{it.billedQty}</strong>
                        {it.bonusQty > 0 && <span className="text-emerald-700 font-semibold"> + Bonus {it.bonusQty}</span>}
                        <span className="text-slate-500"> ({(it.batches || []).length} batch)</span>
                      </span>
                    ))}
                  </div>
                </div>
                <Link
                  href={`/warehouse/invoices/inward/${inv.id}`}
                  className="px-2.5 py-1 rounded bg-white border border-[#d2d6de] text-[#2585be] hover:bg-blue-50 font-semibold text-xs"
                >
                  View Inward Document →
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 1. Incoming Shipments from Factory HQ */}
      {incomingFactoryShipments.length > 0 && (
        <section className="bg-white border border-indigo-200 rounded shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-indigo-100 bg-indigo-50/40 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Factory className="w-4 h-4 text-indigo-700" />
              <h2 className="text-sm font-semibold text-slate-800">
                Incoming Shipments from Factory HQ ({incomingFactoryShipments.filter((f: any) => f.status === 'DISPATCHED').length} Awaiting GRN)
              </h2>
            </div>
          </div>
          <div className="p-4 space-y-3">
            {incomingFactoryShipments.map((fr: any) => (
              <div key={fr.id} className="bg-[#f4f6f9] border border-[#d2d6de] rounded p-3.5 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-indigo-700">{fr.requestNumber}</span>
                    <span className="font-mono text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                      Challan: {fr.challanNumber}
                    </span>
                    <span className="text-slate-600">
                      Factory HQ → <strong className="text-slate-800">{fr.warehouseName}</strong>
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${fr.status === 'RECEIVED' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                      {fr.status}
                    </span>
                    {fr.grnNumber && (
                      <span className="font-mono text-[11px] font-bold text-emerald-700">GRN: {fr.grnNumber}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <WmsButton variant="secondary" size="sm" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => openFactoryChallan(fr)}>
                      View Challan
                    </WmsButton>
                    {fr.status === 'DISPATCHED' && (
                      <WmsButton
                        variant="success"
                        size="sm"
                        onClick={() => {
                          const init: Record<string, { goodQty: number; damagedQty: number }> = {};
                          for (const it of fr.items || []) {
                            init[it.id] = { goodQty: it.dispatchedQty || it.requestedQty, damagedQty: 0 };
                          }
                          setFactoryCounts(init);
                          setFactoryOtp('');
                          setFactoryNotes('');
                          setFactoryRecvModal(fr);
                        }}
                      >
                        Receive Factory Load (GRN)
                      </WmsButton>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 text-[11px] text-slate-600">
                  {fr.batchNumber && <span>Batch: <strong className="font-mono">{fr.batchNumber}</strong></span>}
                  {fr.manufacturingDate && <span>Mfg: <strong>{fr.manufacturingDate}</strong></span>}
                  {fr.expiryDate && <span>Exp: <strong>{fr.expiryDate}</strong></span>}
                  {fr.vehicleNumber && <span>Vehicle: <strong className="font-mono">{fr.vehicleNumber}</strong> ({fr.driverName})</span>}
                  {fr.status === 'DISPATCHED' && fr.receiptOtpCode && (
                    <span className="text-emerald-700 font-semibold">
                      Receipt OTP: <strong className="font-mono">{fr.receiptOtpCode}</strong>
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(fr.items || []).map((it: any) => (
                    <span key={it.id} className="bg-white border border-[#d2d6de] px-2 py-0.5 rounded">
                      <strong>{it.productName}</strong> ({it.variantName}) — Dispatched: <strong>{it.dispatchedQty}</strong>
                      {fr.status === 'RECEIVED' && (
                        <span className="text-emerald-700 ml-1">
                          (Good: {it.receivedGoodQty}{it.receivedDamagedQty > 0 ? `, Damaged: ${it.receivedDamagedQty}` : ''})
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2. Incoming Warehouse-to-Warehouse / Branch Transfers */}
      {incomingGroups.length === 0 && incomingFactoryShipments.length === 0 ? (
        <WmsEmptyState
          title="No incoming loads pending"
          description="Dispatched Factory shipments and inter-warehouse transfers in transit to this location will appear here for counting, GRN posting, and Receipt OTP verification."
        />
      ) : incomingGroups.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 uppercase tracking-wider px-1">
            <Truck className="w-3.5 h-3.5 text-[#2585be]" />
            <span>Inter-Warehouse &amp; Franchisee Transfer Shipments ({incomingGroups.length})</span>
          </div>
          {incomingGroups.map(({ transfer: t, group: g }) => (
            <div key={g.id} className="bg-white border border-[#d2d6de] rounded shadow-2xs p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-semibold text-[#2585be]">{t.transferNumber}</span>
                  <span className="text-slate-600">{t.sourceWarehouseName} → <strong className="text-slate-800">{g.destinationName}</strong></span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                    g.status === 'RECEIVED'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : g.status === 'PENDING_SIGNED_COPY'
                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                      : 'bg-amber-50 border-amber-200 text-amber-700'
                  }`}>{g.status}</span>
                  {g.challan?.challanNumber && <span className="font-mono text-[11px] text-amber-700">Challan: {g.challan.challanNumber}</span>}
                  {g.awbNumber && <span className="font-mono text-[11px] text-[#2585be]">AWB: {g.awbNumber}</span>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {g.status === 'PENDING_SIGNED_COPY' && (
                    <WmsButton
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setSignedCopyFile('');
                        setSignedCopyModal({ transfer: t, group: g });
                      }}
                    >
                      Upload Signed Copy &amp; Release Stock
                    </WmsButton>
                  )}
                  {g.status !== 'RECEIVED' && g.status !== 'PENDING_SIGNED_COPY' && (
                    <WmsButton
                      variant="success"
                      size="sm"
                      onClick={() => {
                        const initCounts: Record<string, { goodQty: number; damagedQty: number }> = {};
                        for (const it of g.items) {
                          const rem = Math.max(0, it.packedQty - (it.receivedGoodQty + it.receivedDamagedQty));
                          initCounts[it.id] = { goodQty: rem, damagedQty: 0 };
                        }
                        setRecvCounts(initCounts);
                        setRecvNotes('');
                        setRecvOtpInput('');
                        setRecvSignedFile(g.challan?.signedCopyAttachment || '');
                        setReassignStaffId(activeStaff?.id || '');
                        setReceiveModal({ transfer: t, group: g });
                      }}
                    >
                      Receive &amp; Post Receipt
                    </WmsButton>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(g.items || []).map((it: any) => (
                  <span key={it.id} className="bg-[#f4f6f9] border border-[#e5e7eb] px-2 py-0.5 rounded text-[11px]">
                    <strong>{it.productName}</strong> ({it.variantName}) — Packed: <strong>{it.packedQty}</strong>
                    {(it.receivedGoodQty > 0 || it.receivedDamagedQty > 0) && (
                      <span className="text-emerald-700 ml-1">
                        | Recv: {it.receivedGoodQty}{it.receivedDamagedQty > 0 ? `, Dmg: ${it.receivedDamagedQty}` : ''}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {/* Factory Load GRN Receive Modal */}
      {factoryRecvModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-2xl p-5 space-y-4 text-xs my-8">
            <h3 className="text-sm font-semibold text-slate-800">
              Receive Factory Shipment (GRN) — {factoryRecvModal.requestNumber} ({factoryRecvModal.challanNumber}) → {factoryRecvModal.warehouseName}
            </h3>
            <div className="bg-indigo-50/50 border border-indigo-200 rounded p-2.5 flex flex-wrap gap-4 text-[11px] text-slate-700">
              <span>Batch: <strong className="font-mono">{factoryRecvModal.batchNumber || '—'}</strong></span>
              <span>Vehicle: <strong className="font-mono">{factoryRecvModal.vehicleNumber}</strong></span>
              <span>Driver: <strong>{factoryRecvModal.driverName}</strong></span>
              {factoryRecvModal.receiptOtpCode && (
                <span className="text-emerald-700">Factory Receipt OTP: <strong className="font-mono">{factoryRecvModal.receiptOtpCode}</strong></span>
              )}
            </div>
            <div className="space-y-2">
              {(factoryRecvModal.items || []).filter((it: any) => it.dispatchedQty > 0).map((it: any) => {
                const cur = factoryCounts[it.id] || { goodQty: it.dispatchedQty, damagedQty: 0 };
                return (
                  <div key={it.id} className="bg-[#f4f6f9] border border-[#e5e7eb] rounded p-2.5 grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-6">
                      <div className="font-semibold text-slate-800">{it.productName} ({it.variantName})</div>
                      <div className="text-[11px] text-slate-500">Dispatched from Factory: <strong>{it.dispatchedQty}</strong></div>
                    </div>
                    <div className="col-span-3">
                      <label className="text-[10px] text-[#00a65a] font-semibold block">Good Qty (→ On Hand)</label>
                      <input
                        type="number"
                        min={0}
                        max={it.dispatchedQty}
                        value={cur.goodQty}
                        onChange={(e) => setFactoryCounts({ ...factoryCounts, [it.id]: { ...cur, goodQty: Number(e.target.value) } })}
                        className="w-full bg-white border border-[#d2d6de] rounded px-2 py-1"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="text-[10px] text-[#dd4b39] font-semibold block">Damaged Qty (→ Held)</label>
                      <input
                        type="number"
                        min={0}
                        max={it.dispatchedQty}
                        value={cur.damagedQty}
                        onChange={(e) => setFactoryCounts({ ...factoryCounts, [it.id]: { ...cur, damagedQty: Number(e.target.value) } })}
                        className="w-full bg-white border border-[#d2d6de] rounded px-2 py-1"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <input
              placeholder="Inspection / GRN notes (optional)"
              value={factoryNotes}
              onChange={(e) => setFactoryNotes(e.target.value)}
              className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded p-3">
              <div className="flex items-center gap-2">
                <label className="font-semibold text-slate-700">Enter Factory Receipt OTP *</label>
                <input
                  placeholder="6-digit OTP"
                  value={factoryOtp}
                  onChange={(e) => setFactoryOtp(e.target.value)}
                  className="bg-white border border-[#d2d6de] rounded px-2.5 py-1 w-32 font-mono"
                />
              </div>
              <div className="flex items-center gap-2">
                <WmsButton onClick={() => setFactoryRecvModal(null)}>Cancel</WmsButton>
                <WmsButton
                  variant="success"
                  onClick={async () => {
                    const counts = Object.entries(factoryCounts).map(([lineId, val]) => ({ lineId, ...val }));
                    const r = await postAction({
                      action: 'RECEIVE_FACTORY_REQUEST',
                      requestId: factoryRecvModal.id,
                      otpCode: factoryOtp,
                      counts,
                      receiptNotes: factoryNotes,
                      receivedBy: activeStaff?.name,
                    });
                    if (r) setFactoryRecvModal(null);
                  }}
                >
                  Confirm GRN &amp; Credit Warehouse Stock
                </WmsButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Receive Modal */}
      {receiveModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-2xl p-5 space-y-4 text-xs my-8">
            <h3 className="text-sm font-semibold text-slate-800">
              Receive Load — {receiveModal.transfer.transferNumber} → {receiveModal.group.destinationName}
            </h3>
            <div className="space-y-2">
              {receiveModal.group.items.map((it: any) => {
                const rem = Math.max(0, it.packedQty - (it.receivedGoodQty + it.receivedDamagedQty));
                const cur = recvCounts[it.id] || { goodQty: rem, damagedQty: 0 };
                return (
                  <div key={it.id} className="bg-[#f4f6f9] border border-[#e5e7eb] rounded p-2.5 grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-6">
                      <div className="font-semibold text-slate-800">{it.productName} ({it.variantName})</div>
                      <div className="text-[11px] text-slate-500">Expected remaining: {rem}</div>
                    </div>
                    <div className="col-span-3">
                      <label className="text-[10px] text-[#00a65a] font-semibold block">Good Qty</label>
                      <input type="number" min={0} max={rem} value={cur.goodQty} onChange={(e) => setRecvCounts({ ...recvCounts, [it.id]: { ...cur, goodQty: Number(e.target.value) } })} className="w-full bg-white border border-[#d2d6de] rounded px-2 py-1" />
                    </div>
                    <div className="col-span-3">
                      <label className="text-[10px] text-[#dd4b39] font-semibold block">Damaged/Refused</label>
                      <input type="number" min={0} max={rem} value={cur.damagedQty} onChange={(e) => setRecvCounts({ ...recvCounts, [it.id]: { ...cur, damagedQty: Number(e.target.value) } })} className="w-full bg-white border border-[#d2d6de] rounded px-2 py-1" />
                    </div>
                  </div>
                );
              })}
            </div>
            <input placeholder="Notes for missing packages or damage..." value={recvNotes} onChange={(e) => setRecvNotes(e.target.value)} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5" />
            {receiveModal.group.transportMethod === 'OWN_VEHICLE' && (
              <div className="bg-[#f4f6f9] border border-[#d2d6de] rounded p-3 space-y-1.5">
                <div className="font-semibold text-slate-700">Own Vehicle: Signed Acknowledgment Copy Upload</div>
                <input type="file" accept="image/*,.pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) setRecvSignedFile(f.name); }} />
                {recvSignedFile && <div className="text-[11px] text-[#00a65a]">Attached: {recvSignedFile}</div>}
              </div>
            )}
            <div className="bg-[#f4f6f9] border border-[#d2d6de] rounded p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <select value={reassignStaffId} onChange={(e) => setReassignStaffId(e.target.value)} className="bg-white border border-[#d2d6de] rounded px-2 py-1">
                  {(portalData?.staffUsers || []).map((u: any) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
                <WmsButton
                  variant="primary"
                  size="sm"
                  onClick={async () => {
                    const r = await postAction({ action: 'REQUEST_RECEIPT_OTP', transferId: receiveModal.transfer.id, groupId: receiveModal.group.id, receiverUserId: reassignStaffId });
                    if (r?.receiptOtpCode) setReceiveModal({ ...receiveModal, group: { ...receiveModal.group, receiptOtpCode: r.receiptOtpCode } });
                  }}
                >
                  Request Receipt OTP
                </WmsButton>
                {receiveModal.group.receiptOtpCode && <span className="font-mono text-[#00a65a] font-semibold">OTP: {receiveModal.group.receiptOtpCode}</span>}
              </div>
              <div className="flex items-center gap-2">
                <input placeholder="Enter Receipt OTP" value={recvOtpInput} onChange={(e) => setRecvOtpInput(e.target.value)} className="bg-white border border-[#d2d6de] rounded px-2 py-1 w-32" />
                <WmsButton
                  variant="success"
                  size="sm"
                  onClick={async () => {
                    const receiver = portalData?.staffUsers?.find((u: any) => u.id === reassignStaffId) || activeStaff;
                    const counts = Object.entries(recvCounts).map(([lineId, val]) => ({ lineId, ...val }));
                    const r = await postAction({
                      action: 'ACCEPT_RECEIPT',
                      transferId: receiveModal.transfer.id,
                      groupId: receiveModal.group.id,
                      receiverUserId: receiver?.id,
                      receiverName: receiver?.name,
                      receiverRole: receiver?.assignments?.[0]?.roles?.[0] || 'RECEIVING_STAFF',
                      otpCode: recvOtpInput,
                      signedCopyAttachment: recvSignedFile,
                      notes: recvNotes,
                      counts,
                    });
                    if (r) setReceiveModal(null);
                  }}
                >
                  Accept Receipt
                </WmsButton>
              </div>
            </div>
            <div className="flex justify-end"><WmsButton onClick={() => setReceiveModal(null)}>Close</WmsButton></div>
          </div>
        </div>
      )}

      {/* Upload Signed Copy Modal (Releases Pending Signed Copy Stock) */}
      {signedCopyModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-md p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-slate-800">
              Upload Signed Acknowledgment Copy — {signedCopyModal.group.challan?.challanNumber || signedCopyModal.transfer.transferNumber}
            </h3>
            <p className="text-slate-600">
              Uploading the signed delivery acknowledgment copy will immediately release the received units into available warehouse stock and resolve the pending exception.
            </p>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setSignedCopyFile(f.name);
              }}
              className="w-full border border-[#d2d6de] rounded p-2 bg-[#f4f6f9]"
            />
            {signedCopyFile && <div className="text-emerald-700 font-semibold">Selected: {signedCopyFile}</div>}
            <div className="flex justify-end gap-2 pt-2">
              <WmsButton onClick={() => setSignedCopyModal(null)}>Cancel</WmsButton>
              <WmsButton
                variant="success"
                onClick={async () => {
                  const r = await postAction({
                    action: 'UPLOAD_SIGNED_COPY',
                    transferId: signedCopyModal.transfer.id,
                    groupId: signedCopyModal.group.id,
                    signedCopyAttachment: signedCopyFile || 'signed-ack-copy.pdf',
                    signedByName: activeStaff?.name,
                    signedByRole: activeStaff?.assignments?.[0]?.roles?.[0] || 'RECEIVING_STAFF',
                  });
                  if (r) setSignedCopyModal(null);
                }}
              >
                Upload &amp; Release Stock
              </WmsButton>
            </div>
          </div>
        </div>
      )}

      <DeliveryChallanModal challan={printableChallan} onClose={() => setPrintableChallan(null)} />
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
