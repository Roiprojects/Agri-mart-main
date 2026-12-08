'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Plus, Printer, Factory, Store, Trash2 } from 'lucide-react';
import { useWmsContext } from '@/components/wms/WmsContext';
import { WmsLoadingState } from '@/components/wms/WmsLoadingState';
import { WmsEmptyState } from '@/components/wms/WmsEmptyState';
import { WmsButton } from '@/components/wms/WmsButton';
import { DeliveryChallanModal, PrintableChallanData } from '@/components/wms/DeliveryChallanModal';

export default function TransfersModulePage() {
  const { loading, portalData, allLocations, isCentralAdmin, assignedLocationIds, activeStaff, postAction } = useWmsContext();
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [trfSourceId, setTrfSourceId] = useState('');
  const [trfNotes, setTrfNotes] = useState('');
  const [trfGroups, setTrfGroups] = useState<any[]>([]);
  const [challanModal, setChallanModal] = useState<{ transfer: any; group: any } | null>(null);
  const [assignedDriverId, setAssignedDriverId] = useState('');
  const [vehReg, setVehReg] = useState('');
  const [vehType, setVehType] = useState('');
  const [drvName, setDrvName] = useState('');
  const [drvRef, setDrvRef] = useState('');
  const [drvMobile, setDrvMobile] = useState('');
  const [pickupOtpInput, setPickupOtpInput] = useState('');
  const [printableChallan, setPrintableChallan] = useState<PrintableChallanData | null>(null);
  const [whRequestModal, setWhRequestModal] = useState<any>(null);

  // Factory Stock Request modals
  const [factoryReqModal, setFactoryReqModal] = useState<any>(null);
  const [factoryDispatchModal, setFactoryDispatchModal] = useState<any>(null);

  // Vendor Outbound Dispatch modal
  const [vendorOutboundModal, setVendorOutboundModal] = useState<any>(null);

  // Channel Partner Transfer Dispatch modal
  const [partnerModal, setPartnerModal] = useState<{ transfer: any; group: any } | null>(null);
  const [partnerCarrierId, setPartnerCarrierId] = useState('');
  const [partnerAwb, setPartnerAwb] = useState('');
  const [partnerRepName, setPartnerRepName] = useState('');
  const [partnerOtpInput, setPartnerOtpInput] = useState('');

  if (loading && !portalData) {
    return <WmsLoadingState label="Loading Stock Transfers, Factory Requests & Vendor Outbounds..." />;
  }

  const myWarehouses = isCentralAdmin
    ? portalData?.warehouses || []
    : (portalData?.warehouses || []).filter((w: any) => assignedLocationIds.includes(w.id));

  const activeVendors = (portalData?.vendors || []).filter((v: any) => v.isActive !== false);
  const carriers = (portalData?.carriers || []).filter((c: any) => c.isActive !== false);

  const getAvailableStock = (locId: string, productId: string, variantId: string) => {
    const row = (portalData?.stocks || []).find(
      (s: any) => s.locationId === locId && s.productId === productId && s.variantId === variantId
    );
    return row ? Math.max(0, (row.onHand || 0) - (row.reserved || 0)) : 0;
  };

  const openTransferBuilder = () => {
    const defaultSrc = myWarehouses[0]?.id || portalData?.warehouses?.[0]?.id || '';
    const firstDest =
      (portalData?.warehouses || []).find((w: any) => w.id !== defaultSrc)?.id ||
      portalData?.franchisees?.[0]?.id ||
      defaultSrc;
    const firstVar = portalData?.catalogVariants?.[0];
    setTrfSourceId(defaultSrc);
    setTrfNotes('');
    setTrfGroups([
      {
        destinationId: firstDest,
        transportMethod: 'OWN_VEHICLE',
        items: firstVar
          ? [
              {
                productId: firstVar.productId,
                variantId: firstVar.variantId,
                productName: firstVar.productName,
                variantName: firstVar.variantName,
                sku: firstVar.sku,
                requestedQty: 1,
                orderId: '',
              },
            ]
          : [],
      },
    ]);
    setTransferModalOpen(true);
  };

  const openFactoryRequestModal = () => {
    const firstVar = portalData?.catalogVariants?.[0];
    setFactoryReqModal({
      warehouseId: myWarehouses[0]?.id || portalData?.warehouses?.[0]?.id || '',
      priority: 'NORMAL',
      notes: '',
      items: firstVar
        ? [
            {
              productId: firstVar.productId,
              variantId: firstVar.variantId,
              productName: firstVar.productName,
              variantName: firstVar.variantName,
              sku: firstVar.sku,
              requestedQty: 25,
            },
          ]
        : [],
    });
  };

  const openVendorOutboundModal = () => {
    const defaultSrc = myWarehouses[0]?.id || portalData?.warehouses?.[0]?.id || '';
    const firstVar = portalData?.catalogVariants?.[0];
    setVendorOutboundModal({
      sourceWarehouseId: defaultSrc,
      vendorId: activeVendors[0]?.id || '',
      dispatchType: 'B2B_SALE',
      transportMethod: 'OWN_VEHICLE',
      vehicleNumber: '',
      driverName: '',
      driverMobile: '',
      carrierId: carriers[0]?.id || '',
      waybillNumber: '',
      ewayBillNo: '',
      invoiceReference: '',
      notes: '',
      items: firstVar
        ? [
            {
              productId: firstVar.productId,
              variantId: firstVar.variantId,
              productName: firstVar.productName,
              variantName: firstVar.variantName,
              sku: firstVar.sku,
              quantity: 1,
              unitPrice: firstVar.price || 0,
            },
          ]
        : [],
    });
  };

  const openFactoryChallanPreview = (fr: any) => {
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

  const openVendorChallanPreview = (disp: any) => {
    const srcWh = (portalData?.warehouses || []).find((w: any) => w.id === disp.sourceWarehouseId);
    setPrintableChallan({
      documentTitle:
        disp.dispatchType === 'RETURN_TO_VENDOR'
          ? 'Return-to-Vendor (RTV) Challan'
          : 'Vendor Outbound Delivery Challan',
      challanNumber: disp.challanNumber,
      issuedAt: disp.dispatchedAt || disp.createdAt,
      referenceNumber: disp.dispatchNumber,
      ewayBillNo: disp.ewayBillNo,
      destinationType: 'VENDOR',
      sourceName: disp.sourceWarehouseName,
      sourceAddress: srcWh?.address || '',
      sourceGstin: srcWh?.gstin || '',
      destinationName: disp.vendorName,
      destinationAddress: disp.vendorAddress || '',
      destinationPhone: disp.vendorPhone || '',
      destinationGstin: disp.vendorGstin || '',
      transportMethod: disp.transportMethod || 'OWN_VEHICLE',
      driverName: disp.driverName,
      driverMobile: disp.driverMobile,
      vehicleNumber: disp.vehicleNumber,
      carrierName: disp.carrierName,
      waybillNumber: disp.waybillNumber,
      notes: [
        disp.dispatchType === 'RETURN_TO_VENDOR' ? 'Return to Supplier (RTV)' : 'B2B Outbound Supply',
        disp.invoiceReference ? `Ref: ${disp.invoiceReference}` : '',
        disp.notes || '',
      ]
        .filter(Boolean)
        .join(' • '),
      items: (disp.items || []).map((it: any) => ({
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
  };

  const factoryRequests = (portalData?.factoryRequests || []).filter((r: any) => {
    if (isCentralAdmin) return true;
    return assignedLocationIds.includes(r.warehouseId);
  });

  const vendorOutbounds = (portalData?.vendorOutbounds || []).filter((d: any) => {
    if (isCentralAdmin) return true;
    return assignedLocationIds.includes(d.sourceWarehouseId);
  });

  const transfers = (portalData?.transfers || []).filter((t: any) => {
    if (isCentralAdmin) return true;
    return (
      assignedLocationIds.includes(t.sourceWarehouseId) ||
      (t.groups || []).some((g: any) => assignedLocationIds.includes(g.destinationId))
    );
  });

  const stockRequests = (portalData?.stockRequests || []).filter((r: any) => {
    if (isCentralAdmin) return true;
    return assignedLocationIds.includes(r.targetWarehouseId) || assignedLocationIds.includes(r.franchiseeId);
  });

  return (
    <div className="space-y-4">
      {/* Top Action Bar — Clean STR / STO & Incoming Stock Flow (No Vendor PO Clutter) */}
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs p-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-600">
          Raise <strong>STR (Stock Transfer Requests)</strong> from Factory HQ or another Warehouse, approve Franchisee &amp; Branch STRs, dispatch STO trips via registered drivers, or receive incoming stock.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <WmsButton
            variant="success"
            size="md"
            onClick={openFactoryRequestModal}
            icon={<Factory className="w-3.5 h-3.5" />}
          >
            Request Stock from Factory
          </WmsButton>
          <WmsButton
            variant="primary"
            size="md"
            onClick={() => {
              const firstVar = portalData?.catalogVariants?.[0];
              setWhRequestModal({
                requestingWarehouseId: myWarehouses[0]?.id || portalData?.warehouses?.[0]?.id || '',
                targetWarehouseId:
                  (portalData?.warehouses || []).find((w: any) => w.id !== (myWarehouses[0]?.id || ''))?.id ||
                  portalData?.warehouses?.[0]?.id || '',
                productId: firstVar?.productId || '',
                variantId: firstVar?.variantId || '',
                productName: firstVar?.productName || '',
                variantName: firstVar?.variantName || 'Standard',
                sku: firstVar?.sku || '',
                requestedQty: 50,
                note: 'Inter-warehouse Stock Transfer Request (STR)',
              });
            }}
            icon={<Plus className="w-3.5 h-3.5" />}
          >
            Create STR (WH → WH)
          </WmsButton>
          <WmsButton variant="secondary" size="md" onClick={openTransferBuilder} icon={<Plus className="w-3.5 h-3.5" />}>
            New STO / Bulk Transfer Trip
          </WmsButton>
          <Link
            href="/warehouse/incoming"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 transition-colors"
          >
            <span>Receive Incoming Stock →</span>
          </Link>
        </div>
      </div>

      {/* 1. Factory Stock Requests Queue */}
      {factoryRequests.length > 0 && (
        <section className="bg-white border border-indigo-200 rounded shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-indigo-100 bg-indigo-50/40 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Factory className="w-4 h-4 text-indigo-700" />
              <h2 className="text-sm font-semibold text-slate-800">
                Factory HQ Stock Requests ({factoryRequests.filter((r: any) => r.status === 'PENDING').length} Pending • {factoryRequests.filter((r: any) => r.status === 'DISPATCHED').length} In Transit)
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">
              Flow: Warehouse Requests → Factory HQ (Central Admin) Dispatches → Warehouse Posts GRN in 04. Incoming
            </span>
          </div>
          <div className="p-4 space-y-2.5">
            {factoryRequests.map((fr: any) => (
              <div key={fr.id} className="bg-[#f4f6f9] border border-[#d2d6de] rounded p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-indigo-700">{fr.requestNumber}</span>
                    <strong className="text-slate-800">{fr.warehouseName}</strong>
                    <span className="text-slate-500">← Agri-Mart Factory HQ</span>
                    {fr.priority === 'URGENT' && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">URGENT</span>
                    )}
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      fr.status === 'PENDING'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : fr.status === 'DISPATCHED'
                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                        : fr.status === 'RECEIVED'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}>
                      {fr.status}
                    </span>
                    {fr.challanNumber && (
                      <span className="font-mono text-[11px] text-amber-700 font-semibold">Challan: {fr.challanNumber}</span>
                    )}
                    {fr.grnNumber && (
                      <span className="font-mono text-[11px] text-emerald-700 font-semibold">GRN: {fr.grnNumber}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(fr.items || []).map((it: any) => (
                      <span key={it.id} className="bg-white border border-[#d2d6de] px-2 py-0.5 rounded">
                        <strong>{it.productName}</strong> ({it.variantName}) × Req <strong>{it.requestedQty}</strong>
                        {fr.status !== 'PENDING' && fr.status !== 'REJECTED' && (
                          <span className="text-indigo-700 ml-1">| Sent: {it.dispatchedQty}</span>
                        )}
                        {fr.status === 'RECEIVED' && (
                          <span className="text-emerald-700 ml-1">| GRN Good: {it.receivedGoodQty}</span>
                        )}
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                    <span>Requested by: {fr.requestedByName}</span>
                    {fr.batchNumber && <span>Batch: <strong className="font-mono text-slate-700">{fr.batchNumber}</strong></span>}
                    {fr.vehicleNumber && <span>Vehicle: <strong className="font-mono text-slate-700">{fr.vehicleNumber}</strong> ({fr.driverName})</span>}
                    {fr.status === 'DISPATCHED' && fr.receiptOtpCode && (
                      <span className="text-emerald-700 font-semibold">
                        GRN OTP: <strong className="font-mono">{fr.receiptOtpCode}</strong>
                      </span>
                    )}
                    {fr.notes && <span>Note: {fr.notes}</span>}
                    {fr.factoryNote && <span className="text-indigo-700">Factory Note: {fr.factoryNote}</span>}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {fr.status === 'PENDING' && isCentralAdmin && (
                    <>
                      <WmsButton
                        variant="success"
                        size="sm"
                        onClick={() =>
                          setFactoryDispatchModal({
                            request: fr,
                            dispatchedItems: (fr.items || []).map((it: any) => ({
                              id: it.id,
                              productName: it.productName,
                              variantName: it.variantName,
                              requestedQty: it.requestedQty,
                              dispatchedQty: it.requestedQty,
                            })),
                            batchNumber: `FAC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`,
                            manufacturingDate: new Date().toISOString().slice(0, 10),
                            expiryDate: '',
                            vehicleNumber: '',
                            driverName: '',
                            driverMobile: '',
                            ewayBillNo: '',
                            factoryNote: '',
                          })
                        }
                      >
                        Approve &amp; Dispatch from Factory
                      </WmsButton>
                      <WmsButton
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          const reason = window.prompt('Reason for rejecting factory stock request:') || 'Production schedule unavailable';
                          postAction({ action: 'REJECT_FACTORY_REQUEST', requestId: fr.id, factoryNote: reason });
                        }}
                      >
                        Reject
                      </WmsButton>
                    </>
                  )}
                  {fr.status === 'PENDING' && !isCentralAdmin && (
                    <span className="text-[11px] text-amber-700 font-medium">Awaiting Factory HQ Approval</span>
                  )}
                  {(fr.status === 'DISPATCHED' || fr.status === 'RECEIVED') && (
                    <WmsButton variant="secondary" size="sm" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => openFactoryChallanPreview(fr)}>
                      Print Factory Challan
                    </WmsButton>
                  )}
                  {fr.status === 'DISPATCHED' && (
                    <Link
                      href="/warehouse/incoming"
                      className="px-2.5 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 font-semibold text-xs"
                    >
                      Receive GRN in 04. Incoming →
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2. Outbound Dispatches to Vendors (B2B Sale / RTV) */}
      {vendorOutbounds.length > 0 && (
        <section className="bg-white border border-amber-200 rounded shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-amber-100 bg-amber-50/40 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Store className="w-4 h-4 text-amber-700" />
              <h2 className="text-sm font-semibold text-slate-800">
                Outbound Dispatches to Vendors ({vendorOutbounds.length})
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">
              B2B Dealer Supply &amp; Supplier Returns (RTV) — Synced live to Vendor Portal (/vendor) &amp; Stock Ledger
            </span>
          </div>
          <div className="p-4 space-y-2.5">
            {vendorOutbounds.map((disp: any) => (
              <div key={disp.id} className="bg-[#f4f6f9] border border-[#d2d6de] rounded p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#2585be]">{disp.dispatchNumber}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      disp.dispatchType === 'RETURN_TO_VENDOR'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-blue-50 text-blue-700 border border-blue-200'
                    }`}>
                      {disp.dispatchType === 'RETURN_TO_VENDOR' ? 'Return to Vendor (RTV)' : 'B2B Outbound Supply'}
                    </span>
                    <span className="text-slate-600">
                      <strong>{disp.sourceWarehouseName}</strong> → <strong className="text-slate-900">{disp.vendorName}</strong>
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      disp.status === 'DELIVERED'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : disp.status === 'CANCELLED'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}>
                      {disp.status}
                    </span>
                    <span className="font-mono text-[11px] text-amber-700 font-semibold">Challan: {disp.challanNumber}</span>
                    {disp.totalAmount > 0 && (
                      <span className="font-semibold text-slate-700">₹{Number(disp.totalAmount).toLocaleString('en-IN')}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(disp.items || []).map((it: any) => (
                      <span key={it.id} className="bg-white border border-[#d2d6de] px-2 py-0.5 rounded">
                        <strong>{it.productName}</strong> ({it.variantName}) × <strong>{it.quantity}</strong>
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                    <span>
                      Transport:{' '}
                      {disp.transportMethod === 'OWN_VEHICLE'
                        ? `Own Vehicle (${disp.vehicleNumber} • ${disp.driverName})`
                        : `Channel Partner (${disp.carrierName} • ${disp.waybillNumber})`}
                    </span>
                    {disp.ewayBillNo && <span className="font-mono text-emerald-700">E-Way: {disp.ewayBillNo}</span>}
                    {disp.invoiceReference && <span className="font-mono">Ref: {disp.invoiceReference}</span>}
                    {disp.deliveredBy && <span className="text-emerald-700">Confirmed: {disp.deliveredBy}</span>}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <WmsButton variant="secondary" size="sm" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => openVendorChallanPreview(disp)}>
                    Print GST Challan
                  </WmsButton>
                  {disp.status === 'DISPATCHED' && (
                    <>
                      <WmsButton
                        variant="success"
                        size="sm"
                        onClick={() =>
                          postAction({
                            action: 'CONFIRM_VENDOR_OUTBOUND_DELIVERY',
                            dispatchId: disp.id,
                            deliveredBy: activeStaff?.name,
                          })
                        }
                      >
                        Mark Delivered
                      </WmsButton>
                      <WmsButton
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          const reason = window.prompt('Reason for cancelling vendor outbound (stock will be restored):') || 'Cancelled before delivery';
                          postAction({
                            action: 'CANCEL_VENDOR_OUTBOUND',
                            dispatchId: disp.id,
                            reason,
                            performedBy: activeStaff?.name,
                          });
                        }}
                      >
                        Cancel &amp; Restock
                      </WmsButton>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Franchisee & WH-to-WH Stock Transfer Requests (STR) Queue */}
      {stockRequests.length > 0 && (
        <section className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e5e7eb] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">
              Stock Transfer Requests — STR (WH ↔ WH &amp; Franchisee) ({stockRequests.filter((r: any) => r.status === 'PENDING').length} Pending)
            </h2>
          </div>
          <div className="p-4 space-y-2.5">
            {stockRequests.map((req: any) => (
              <div key={req.id} className="bg-[#f4f6f9] border border-[#e5e7eb] rounded p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold text-[#2585be]">{req.requestNumber}</span>
                    <strong className="text-slate-800">{req.franchiseeName}</strong>
                    {req.paymentTag && (
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          req.paymentTag === 'PAID'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {req.paymentTag}
                      </span>
                    )}
                    <span className="text-slate-500">
                      → Requested from{' '}
                      <strong>
                        [{req.sourceTier === 'MAIN' ? 'MAIN HQ' : req.sourceTier === 'FRANCHISEE' ? 'NEARBY FRANCHISEE' : 'WAREHOUSE'}] {req.targetWarehouseName}
                      </strong>
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${req.status === 'PENDING' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                        req.status === 'REJECTED' ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                          'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}>
                      {req.status}
                    </span>
                    {req.linkedTransferNumber && (
                      <span className="font-mono text-[11px] text-[#00a65a] font-semibold">Transfer: {req.linkedTransferNumber}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {req.items.map((it: any, idx: number) => (
                      <span key={idx} className="bg-white border border-[#d2d6de] px-2 py-0.5 rounded">
                        {it.productName} ({it.variantName}) × <strong>{it.requestedQty}</strong>
                      </span>
                    ))}
                  </div>
                  {(req.notes || req.note) && <div className="text-[11px] text-slate-500">Request Note: {req.notes || req.note}</div>}
                  {req.warehouseNote && <div className="text-[11px] text-[#2585be]">Warehouse Response: {req.warehouseNote}</div>}
                </div>

                {req.status === 'PENDING' && (isCentralAdmin || assignedLocationIds.includes(req.targetWarehouseId)) && (
                  <div className="flex items-center gap-2">
                    <WmsButton
                      variant="success"
                      size="sm"
                      onClick={() =>
                        postAction({
                          action: 'APPROVE_STOCK_REQUEST',
                          requestId: req.id,
                          approvedBy: activeStaff?.name,
                          warehouseNote: `Approved by ${activeStaff?.name || 'Warehouse'} — preparing dispatch`,
                        })
                      }
                    >
                      Approve &amp; Prepare Transfer
                    </WmsButton>
                    <WmsButton
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        const reason = window.prompt('Reason for rejecting request:') || 'Out of stock';
                        postAction({ action: 'REJECT_STOCK_REQUEST', requestId: req.id, warehouseNote: reason });
                      }}
                    >
                      Reject
                    </WmsButton>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Stock Transfers & Bulk Trips */}
      {transfers.length === 0 ? (
        <WmsEmptyState
          title="No inter-warehouse or franchisee transfers yet"
          description="Create a single or multi-stop transfer, request stock from Factory HQ, or outbound stock to Vendors above."
          action={<WmsButton variant="primary" size="sm" onClick={openTransferBuilder}>Create Transfer</WmsButton>}
        />
      ) : (
        <div className="space-y-4">
          {transfers.map((t: any) => (
            <div key={t.id} className="bg-white border border-[#d2d6de] rounded shadow-2xs p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-2.5">
                <div>
                  <span className="font-mono text-sm font-semibold text-[#2585be]">{t.transferNumber}</span>
                  <span className="ml-2 text-xs text-slate-600">From: <strong>{t.sourceWarehouseName}</strong></span>
                  {t.isBulkTrip && (
                    <span className="ml-2 px-2 py-0.5 rounded bg-purple-50 border border-purple-200 text-purple-700 text-[10px] font-semibold">
                      Multi-Stop Bulk Trip ({t.groups.length} stops)
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-500">{t.notes}</span>
              </div>

              {t.groups.map((g: any, gIdx: number) => (
                <div key={g.id} className="bg-[#f4f6f9] border border-[#e5e7eb] rounded p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-800">Stop {gIdx + 1}: → {g.destinationName}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] text-slate-700">{g.purpose}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] text-[#2585be]">{g.transportMethod}</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">{g.status}</span>
                      {g.challan?.challanNumber && <span className="font-mono text-[11px] text-amber-700">Challan: {g.challan.challanNumber}</span>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {g.status === 'DRAFT' && (
                        <WmsButton variant="primary" size="sm" onClick={() => postAction({ action: 'PREPARE_TRANSFER_GROUP', transferId: t.id, groupId: g.id })}>
                          Prepare (Reserve Stock)
                        </WmsButton>
                      )}
                      {g.status === 'PREPARED' && g.transportMethod === 'OWN_VEHICLE' && (
                        <WmsButton
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setAssignedDriverId(g.assignedDriverId || '');
                            setVehReg(g.vehicleRegistration || '');
                            setVehType(g.vehicleType || '');
                            setDrvName(g.driverName || '');
                            setDrvRef(g.driverReference || '');
                            setDrvMobile(g.driverMobile || '');
                            setPickupOtpInput('');
                            setChallanModal({ transfer: t, group: g });
                          }}
                        >
                          Own Vehicle &amp; 2-Copy Challan
                        </WmsButton>
                      )}
                      {g.status === 'PREPARED' && g.transportMethod === 'DELIVERY_PARTNER' && (
                        <WmsButton
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setPartnerCarrierId(g.carrierId || carriers[0]?.id || '');
                            setPartnerAwb(g.awbNumber || '');
                            setPartnerRepName(g.courierRepName || '');
                            setPartnerOtpInput('');
                            setPartnerModal({ transfer: t, group: g });
                          }}
                        >
                          Channel Partner &amp; Courier OTP
                        </WmsButton>
                      )}
                      {g.awbNumber && !g.challan && (
                        <WmsButton
                          variant="secondary"
                          size="sm"
                          icon={<Printer className="w-3.5 h-3.5" />}
                          onClick={() =>
                            setPrintableChallan({
                              documentTitle: 'Channel Partner Dispatch Challan',
                              challanNumber: g.awbNumber,
                              issuedAt: g.dispatchedAt || t.updatedAt,
                              referenceNumber: t.transferNumber,
                              destinationType: g.destinationKind === 'FRANCHISEE' ? 'FRANCHISEE' : 'WAREHOUSE',
                              sourceName: t.sourceWarehouseName,
                              destinationName: g.destinationName,
                              transportMethod: 'DELIVERY_PARTNER',
                              carrierName: g.carrierName,
                              waybillNumber: g.awbNumber,
                              items: (g.items || []).map((it: any) => ({
                                productName: it.productName,
                                variantName: it.variantName,
                                sku: it.sku,
                                quantity: it.packedQty || it.requestedQty,
                              })),
                            })
                          }
                        >
                          Print Waybill Challan
                        </WmsButton>
                      )}
                      {g.challan && (
                        <WmsButton
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setAssignedDriverId(g.assignedDriverId || '');
                            setVehReg(g.vehicleRegistration || '');
                            setVehType(g.vehicleType || '');
                            setDrvName(g.driverName || '');
                            setDrvRef(g.driverReference || '');
                            setDrvMobile(g.driverMobile || '');
                            setPickupOtpInput('');
                            setChallanModal({ transfer: t, group: g });
                          }}
                        >
                          View Challan Copies
                        </WmsButton>
                      )}
                      {(g.status === 'DRAFT' || g.status === 'PREPARED') && (
                        <WmsButton variant="danger" size="sm" onClick={() => postAction({ action: 'CANCEL_TRANSFER_GROUP', transferId: t.id, groupId: g.id })}>
                          Cancel
                        </WmsButton>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1 text-xs">
                    {g.items.map((it: any) => (
                      <div key={it.id} className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#e5e7eb] px-2.5 py-1.5 rounded">
                        <div>
                          <span className="font-mono text-slate-500 mr-2">{it.packageId}</span>
                          <strong className="text-slate-800">{it.productName}</strong> ({it.variantName})
                        </div>
                        <div className="text-slate-600">
                          Packed: <strong>{it.packedQty}</strong> | Recv Good: <strong>{it.receivedGoodQty}</strong> | Damaged: <strong>{it.receivedDamagedQty}</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* MODAL A: Request Stock from Factory HQ */}
      {factoryReqModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-xl p-5 space-y-4 text-xs my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                <Factory className="w-4 h-4 text-indigo-700" />
                Request Stock from Factory HQ
              </h3>
              <button type="button" onClick={() => setFactoryReqModal(null)} className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer">✕</button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Requesting Warehouse *</label>
                <select
                  value={factoryReqModal.warehouseId}
                  onChange={(e) => setFactoryReqModal({ ...factoryReqModal, warehouseId: e.target.value })}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                >
                  {myWarehouses.map((w: any) => (
                    <option key={w.id} value={w.id}>{w.name} ({w.tier})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Priority</label>
                <select
                  value={factoryReqModal.priority}
                  onChange={(e) => setFactoryReqModal({ ...factoryReqModal, priority: e.target.value })}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                >
                  <option value="NORMAL">Normal Replenishment</option>
                  <option value="URGENT">Urgent / Stockout</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">Requested Products &amp; Quantities *</span>
                <button
                  type="button"
                  onClick={() => {
                    const firstVar = portalData?.catalogVariants?.[0];
                    if (!firstVar) return;
                    setFactoryReqModal({
                      ...factoryReqModal,
                      items: [
                        ...factoryReqModal.items,
                        {
                          productId: firstVar.productId,
                          variantId: firstVar.variantId,
                          productName: firstVar.productName,
                          variantName: firstVar.variantName,
                          sku: firstVar.sku,
                          requestedQty: 10,
                        },
                      ],
                    });
                  }}
                  className="text-[#2585be] hover:underline font-semibold cursor-pointer"
                >
                  + Add Another Product
                </button>
              </div>
              {factoryReqModal.items.map((it: any, idx: number) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-[#f4f6f9] p-2 rounded border border-[#e5e7eb]">
                  <select
                    value={`${it.productId}::${it.variantId}`}
                    onChange={(e) => {
                      const [pid, vid] = e.target.value.split('::');
                      const cv = (portalData?.catalogVariants || []).find((c: any) => c.productId === pid && c.variantId === vid);
                      if (!cv) return;
                      const copy = [...factoryReqModal.items];
                      copy[idx] = { ...copy[idx], productId: cv.productId, variantId: cv.variantId, productName: cv.productName, variantName: cv.variantName, sku: cv.sku };
                      setFactoryReqModal({ ...factoryReqModal, items: copy });
                    }}
                    className="col-span-8 bg-white border border-[#d2d6de] rounded px-2 py-1"
                  >
                    {(portalData?.catalogVariants || []).map((cv: any) => (
                      <option key={`${cv.productId}::${cv.variantId}`} value={`${cv.productId}::${cv.variantId}`}>
                        {cv.productName} ({cv.variantName}) — {cv.sku}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={it.requestedQty}
                    onChange={(e) => {
                      const copy = [...factoryReqModal.items];
                      copy[idx].requestedQty = Number(e.target.value);
                      setFactoryReqModal({ ...factoryReqModal, items: copy });
                    }}
                    className="col-span-3 bg-white border border-[#d2d6de] rounded px-2 py-1"
                  />
                  <div className="col-span-1 text-right">
                    {factoryReqModal.items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setFactoryReqModal({ ...factoryReqModal, items: factoryReqModal.items.filter((_: any, i: number) => i !== idx) })}
                        className="text-rose-600 hover:text-rose-800 cursor-pointer"
                        title="Remove line"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <input
              placeholder="Justification / Production Note (optional)"
              value={factoryReqModal.notes}
              onChange={(e) => setFactoryReqModal({ ...factoryReqModal, notes: e.target.value })}
              className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <WmsButton onClick={() => setFactoryReqModal(null)}>Cancel</WmsButton>
              <WmsButton
                variant="success"
                onClick={async () => {
                  const r = await postAction({
                    action: 'REQUEST_FACTORY_STOCK',
                    warehouseId: factoryReqModal.warehouseId,
                    priority: factoryReqModal.priority,
                    notes: factoryReqModal.notes,
                    items: factoryReqModal.items,
                    requestedByUserId: activeStaff?.id,
                    requestedByName: activeStaff?.name,
                  });
                  if (r) setFactoryReqModal(null);
                }}
              >
                Submit Factory Stock Request
              </WmsButton>
            </div>
          </div>
        </div>
      )}

      {/* MODAL B: Central Admin Approve & Dispatch from Factory HQ */}
      {factoryDispatchModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-2xl p-5 space-y-4 text-xs my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-semibold text-slate-800">
                Approve &amp; Dispatch from Factory HQ — {factoryDispatchModal.request.requestNumber} → {factoryDispatchModal.request.warehouseName}
              </h3>
              <button type="button" onClick={() => setFactoryDispatchModal(null)} className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer">✕</button>
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-slate-700">Approved Dispatch Quantities:</div>
              {factoryDispatchModal.dispatchedItems.map((it: any, idx: number) => (
                <div key={it.id} className="grid grid-cols-12 gap-2 items-center bg-[#f4f6f9] border border-[#e5e7eb] rounded p-2">
                  <div className="col-span-7">
                    <strong>{it.productName}</strong> ({it.variantName})
                    <span className="ml-2 text-slate-500">Requested: {it.requestedQty}</span>
                  </div>
                  <div className="col-span-5 flex items-center gap-2">
                    <label className="text-[11px] text-slate-600">Dispatch Qty:</label>
                    <input
                      type="number"
                      min={0}
                      value={it.dispatchedQty}
                      onChange={(e) => {
                        const copy = [...factoryDispatchModal.dispatchedItems];
                        copy[idx].dispatchedQty = Number(e.target.value);
                        setFactoryDispatchModal({ ...factoryDispatchModal, dispatchedItems: copy });
                      }}
                      className="w-24 bg-white border border-[#d2d6de] rounded px-2 py-1"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Batch No.</label>
                <input value={factoryDispatchModal.batchNumber} onChange={(e) => setFactoryDispatchModal({ ...factoryDispatchModal, batchNumber: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Mfg Date</label>
                <input type="date" value={factoryDispatchModal.manufacturingDate} onChange={(e) => setFactoryDispatchModal({ ...factoryDispatchModal, manufacturingDate: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Expiry Date (optional)</label>
                <input type="date" value={factoryDispatchModal.expiryDate} onChange={(e) => setFactoryDispatchModal({ ...factoryDispatchModal, expiryDate: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Vehicle No. *</label>
                <input placeholder="e.g. KA-25-AG-9090" value={factoryDispatchModal.vehicleNumber} onChange={(e) => setFactoryDispatchModal({ ...factoryDispatchModal, vehicleNumber: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Driver Name *</label>
                <input placeholder="Driver Full Name" value={factoryDispatchModal.driverName} onChange={(e) => setFactoryDispatchModal({ ...factoryDispatchModal, driverName: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Driver Mobile</label>
                <input placeholder="10-digit mobile" value={factoryDispatchModal.driverMobile} onChange={(e) => setFactoryDispatchModal({ ...factoryDispatchModal, driverMobile: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">E-Way Bill No. (optional)</label>
                <input placeholder="12-digit E-Way Bill" value={factoryDispatchModal.ewayBillNo} onChange={(e) => setFactoryDispatchModal({ ...factoryDispatchModal, ewayBillNo: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Factory Dispatch Notes</label>
                <input placeholder="Dispatch remarks..." value={factoryDispatchModal.factoryNote} onChange={(e) => setFactoryDispatchModal({ ...factoryDispatchModal, factoryNote: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5" />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <WmsButton onClick={() => setFactoryDispatchModal(null)}>Cancel</WmsButton>
              <WmsButton
                variant="success"
                onClick={async () => {
                  const r = await postAction({
                    action: 'DISPATCH_FACTORY_REQUEST',
                    requestId: factoryDispatchModal.request.id,
                    dispatchedItems: factoryDispatchModal.dispatchedItems,
                    batchNumber: factoryDispatchModal.batchNumber,
                    manufacturingDate: factoryDispatchModal.manufacturingDate,
                    expiryDate: factoryDispatchModal.expiryDate,
                    vehicleNumber: factoryDispatchModal.vehicleNumber,
                    driverName: factoryDispatchModal.driverName,
                    driverMobile: factoryDispatchModal.driverMobile,
                    ewayBillNo: factoryDispatchModal.ewayBillNo,
                    factoryNote: factoryDispatchModal.factoryNote,
                    dispatchedBy: activeStaff?.name,
                  });
                  if (r) {
                    setFactoryDispatchModal(null);
                    if (r.challan) setPrintableChallan(r.challan);
                  }
                }}
              >
                Dispatch from Factory &amp; Generate Challan
              </WmsButton>
            </div>
          </div>
        </div>
      )}

      {/* MODAL C: Outbound Dispatch to Vendor (B2B Sale / RTV) */}
      {vendorOutboundModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-2xl p-5 space-y-4 text-xs my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                <Store className="w-4 h-4 text-amber-700" />
                Outbound Dispatch to Vendor / Dealer
              </h3>
              <button type="button" onClick={() => setVendorOutboundModal(null)} className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer">✕</button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Source Warehouse *</label>
                <select
                  value={vendorOutboundModal.sourceWarehouseId}
                  onChange={(e) => setVendorOutboundModal({ ...vendorOutboundModal, sourceWarehouseId: e.target.value })}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                >
                  {myWarehouses.map((w: any) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Vendor / Dealer *</label>
                <select
                  value={vendorOutboundModal.vendorId}
                  onChange={(e) => setVendorOutboundModal({ ...vendorOutboundModal, vendorId: e.target.value })}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                >
                  {activeVendors.length === 0 && <option value="">No active vendors registered</option>}
                  {activeVendors.map((v: any) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.code} • {v.vendorType || 'PROCUREMENT'})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Outbound Purpose *</label>
                <select
                  value={vendorOutboundModal.dispatchType}
                  onChange={(e) => setVendorOutboundModal({ ...vendorOutboundModal, dispatchType: e.target.value })}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                >
                  <option value="B2B_SALE">B2B Outbound Supply (Dealer / Vendor)</option>
                  <option value="RETURN_TO_VENDOR">Return to Supplier Vendor (RTV)</option>
                </select>
              </div>
            </div>

            {/* Items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">Items to Dispatch (Stock deducted immediately) *</span>
                <button
                  type="button"
                  onClick={() => {
                    const firstVar = portalData?.catalogVariants?.[0];
                    if (!firstVar) return;
                    setVendorOutboundModal({
                      ...vendorOutboundModal,
                      items: [
                        ...vendorOutboundModal.items,
                        {
                          productId: firstVar.productId,
                          variantId: firstVar.variantId,
                          productName: firstVar.productName,
                          variantName: firstVar.variantName,
                          sku: firstVar.sku,
                          quantity: 1,
                          unitPrice: firstVar.price || 0,
                        },
                      ],
                    });
                  }}
                  className="text-[#2585be] hover:underline font-semibold cursor-pointer"
                >
                  + Add Item
                </button>
              </div>
              {vendorOutboundModal.items.map((it: any, idx: number) => {
                const avail = getAvailableStock(vendorOutboundModal.sourceWarehouseId, it.productId, it.variantId);
                return (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-[#f4f6f9] p-2 rounded border border-[#e5e7eb]">
                    <select
                      value={`${it.productId}::${it.variantId}`}
                      onChange={(e) => {
                        const [pid, vid] = e.target.value.split('::');
                        const cv = (portalData?.catalogVariants || []).find((c: any) => c.productId === pid && c.variantId === vid);
                        if (!cv) return;
                        const copy = [...vendorOutboundModal.items];
                        copy[idx] = { ...copy[idx], productId: cv.productId, variantId: cv.variantId, productName: cv.productName, variantName: cv.variantName, sku: cv.sku, unitPrice: cv.price || 0 };
                        setVendorOutboundModal({ ...vendorOutboundModal, items: copy });
                      }}
                      className="col-span-5 bg-white border border-[#d2d6de] rounded px-2 py-1"
                    >
                      {(portalData?.catalogVariants || []).map((cv: any) => (
                        <option key={`${cv.productId}::${cv.variantId}`} value={`${cv.productId}::${cv.variantId}`}>
                          {cv.productName} ({cv.variantName})
                        </option>
                      ))}
                    </select>
                    <div className="col-span-2 text-center text-[11px]">
                      <span className={avail >= it.quantity ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-bold'}>
                        Avail: {avail}
                      </span>
                    </div>
                    <input
                      type="number"
                      min={1}
                      placeholder="Qty"
                      value={it.quantity}
                      onChange={(e) => {
                        const copy = [...vendorOutboundModal.items];
                        copy[idx].quantity = Number(e.target.value);
                        setVendorOutboundModal({ ...vendorOutboundModal, items: copy });
                      }}
                      className="col-span-2 bg-white border border-[#d2d6de] rounded px-2 py-1"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="Unit ₹"
                      value={it.unitPrice}
                      onChange={(e) => {
                        const copy = [...vendorOutboundModal.items];
                        copy[idx].unitPrice = Number(e.target.value);
                        setVendorOutboundModal({ ...vendorOutboundModal, items: copy });
                      }}
                      className="col-span-2 bg-white border border-[#d2d6de] rounded px-2 py-1"
                    />
                    <div className="col-span-1 text-right">
                      {vendorOutboundModal.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setVendorOutboundModal({ ...vendorOutboundModal, items: vendorOutboundModal.items.filter((_: any, i: number) => i !== idx) })}
                          className="text-rose-600 hover:text-rose-800 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Transport & Tax Reference */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Transport Mode *</label>
                <select
                  value={vendorOutboundModal.transportMethod}
                  onChange={(e) => setVendorOutboundModal({ ...vendorOutboundModal, transportMethod: e.target.value })}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                >
                  <option value="OWN_VEHICLE">Own Vehicle / In-House Fleet</option>
                  <option value="DELIVERY_PARTNER">Channel Partner / Courier</option>
                </select>
              </div>

              {vendorOutboundModal.transportMethod === 'OWN_VEHICLE' ? (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Vehicle Number *</label>
                    <input placeholder="e.g. KA-25-TR-4421" value={vendorOutboundModal.vehicleNumber} onChange={(e) => setVendorOutboundModal({ ...vendorOutboundModal, vehicleNumber: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Driver Name *</label>
                    <input placeholder="Driver Name" value={vendorOutboundModal.driverName} onChange={(e) => setVendorOutboundModal({ ...vendorOutboundModal, driverName: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Driver Mobile</label>
                    <input placeholder="10-digit mobile" value={vendorOutboundModal.driverMobile} onChange={(e) => setVendorOutboundModal({ ...vendorOutboundModal, driverMobile: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5" />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Channel Partner *</label>
                    <select value={vendorOutboundModal.carrierId} onChange={(e) => setVendorOutboundModal({ ...vendorOutboundModal, carrierId: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white">
                      {carriers.map((c: any) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Waybill / AWB No.</label>
                    <input placeholder="Auto if blank" value={vendorOutboundModal.waybillNumber} onChange={(e) => setVendorOutboundModal({ ...vendorOutboundModal, waybillNumber: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
                  </div>
                </>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">E-Way Bill No. (optional)</label>
                <input placeholder="12-digit E-Way Bill" value={vendorOutboundModal.ewayBillNo} onChange={(e) => setVendorOutboundModal({ ...vendorOutboundModal, ewayBillNo: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Sales Inv / Debit Note Ref</label>
                <input placeholder="Optional Ref #" value={vendorOutboundModal.invoiceReference} onChange={(e) => setVendorOutboundModal({ ...vendorOutboundModal, invoiceReference: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              </div>
              <div className="sm:col-span-3">
                <input placeholder="Dispatch Notes / Reason (optional)" value={vendorOutboundModal.notes} onChange={(e) => setVendorOutboundModal({ ...vendorOutboundModal, notes: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5" />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <WmsButton onClick={() => setVendorOutboundModal(null)}>Cancel</WmsButton>
              <WmsButton
                variant="primary"
                onClick={async () => {
                  const r = await postAction({
                    action: 'CREATE_VENDOR_OUTBOUND',
                    ...vendorOutboundModal,
                    createdBy: activeStaff?.name,
                  });
                  if (r) {
                    setVendorOutboundModal(null);
                    if (r.challan) setPrintableChallan(r.challan);
                  }
                }}
              >
                Dispatch to Vendor &amp; Print GST Challan
              </WmsButton>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Builder Modal */}
      {transferModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-2xl p-5 space-y-4 text-xs my-8">
            <h3 className="text-sm font-semibold text-slate-800">New Single or Multi-Stop Bulk Transfer</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-600 font-semibold block mb-1">Source Warehouse</label>
                <select
                  value={trfSourceId}
                  onChange={(e) => {
                    const nextSrc = e.target.value;
                    setTrfSourceId(nextSrc);
                    const fallbackDest = allLocations.find((l: any) => l.id !== nextSrc)?.id || '';
                    setTrfGroups((prev) =>
                      prev.map((grp) => (grp.destinationId === nextSrc ? { ...grp, destinationId: fallbackDest } : grp))
                    );
                  }}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
                >
                  {myWarehouses.map((w: any) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-slate-600 font-semibold block mb-1">Trip Notes</label>
                <input value={trfNotes} onChange={(e) => setTrfNotes(e.target.value)} placeholder="e.g. Morning Bulk Trip" className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5" />
              </div>
            </div>

            {trfGroups.map((g, gIdx) => (
              <div key={gIdx} className="bg-[#f4f6f9] border border-[#d2d6de] rounded p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#2585be]">Dispatch Group / Stop #{gIdx + 1}</span>
                  {trfGroups.length > 1 && (
                    <button type="button" onClick={() => setTrfGroups(trfGroups.filter((_, i) => i !== gIdx))} className="text-[#dd4b39] hover:underline cursor-pointer">
                      Remove Stop
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={g.destinationId}
                    onChange={(e) => {
                      const copy = [...trfGroups];
                      copy[gIdx].destinationId = e.target.value;
                      setTrfGroups(copy);
                    }}
                    className="bg-white border border-[#d2d6de] rounded px-2 py-1.5"
                  >
                    {allLocations
                      .filter((l: any) => l.id !== trfSourceId)
                      .map((l: any) => (
                        <option key={l.id} value={l.id}>[{l.kind}] {l.name}</option>
                      ))}
                  </select>
                  <select
                    value={g.transportMethod}
                    onChange={(e) => {
                      const copy = [...trfGroups];
                      copy[gIdx].transportMethod = e.target.value;
                      setTrfGroups(copy);
                    }}
                    className="bg-white border border-[#d2d6de] rounded px-2 py-1.5"
                  >
                    <option value="OWN_VEHICLE">Own Vehicle (2-Copy Challan)</option>
                    <option value="DELIVERY_PARTNER">Delivery Channel Partner</option>
                  </select>
                </div>

                {g.items.map((it: any, iIdx: number) => (
                  <div key={iIdx} className="grid grid-cols-12 gap-2 items-center">
                    <select
                      value={`${it.productId}::${it.variantId}`}
                      onChange={(e) => {
                        const [pid, vid] = e.target.value.split('::');
                        const cv = portalData?.catalogVariants?.find((c: any) => c.productId === pid && c.variantId === vid);
                        if (!cv) return;
                        const copy = [...trfGroups];
                        copy[gIdx].items[iIdx] = { ...copy[gIdx].items[iIdx], productId: cv.productId, variantId: cv.variantId, productName: cv.productName, variantName: cv.variantName, sku: cv.sku };
                        setTrfGroups(copy);
                      }}
                      className="col-span-5 bg-white border border-[#d2d6de] rounded px-2 py-1"
                    >
                      {(portalData?.catalogVariants || []).map((cv: any) => (
                        <option key={`${cv.productId}::${cv.variantId}`} value={`${cv.productId}::${cv.variantId}`}>
                          {cv.productName} ({cv.variantName})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={it.requestedQty}
                      onChange={(e) => {
                        const copy = [...trfGroups];
                        copy[gIdx].items[iIdx].requestedQty = Number(e.target.value);
                        setTrfGroups(copy);
                      }}
                      className="col-span-2 bg-white border border-[#d2d6de] rounded px-2 py-1"
                    />
                    <select
                      value={it.orderId || ''}
                      onChange={(e) => {
                        const ord = portalData?.orders?.find((o: any) => o.id === e.target.value);
                        const copy = [...trfGroups];
                        copy[gIdx].items[iIdx].orderId = ord?.id || '';
                        copy[gIdx].items[iIdx].orderNumber = ord?.orderNumber || '';
                        setTrfGroups(copy);
                      }}
                      className="col-span-4 bg-white border border-[#d2d6de] rounded px-2 py-1"
                    >
                      <option value="">Replenishment Stock</option>
                      {(portalData?.orders || []).map((o: any) => (
                        <option key={o.id} value={o.id}>Order #{o.orderNumber}</option>
                      ))}
                    </select>
                    <div className="col-span-1 text-right">
                      {g.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const copy = [...trfGroups];
                            copy[gIdx].items = copy[gIdx].items.filter((_: any, idx: number) => idx !== iIdx);
                            setTrfGroups(copy);
                          }}
                          className="text-rose-600 hover:text-rose-800 cursor-pointer"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const firstVar = portalData?.catalogVariants?.[0];
                    if (!firstVar) return;
                    const copy = [...trfGroups];
                    copy[gIdx].items.push({
                      productId: firstVar.productId,
                      variantId: firstVar.variantId,
                      productName: firstVar.productName,
                      variantName: firstVar.variantName,
                      sku: firstVar.sku,
                      requestedQty: 1,
                      orderId: '',
                    });
                    setTrfGroups(copy);
                  }}
                  className="text-[11px] text-[#2585be] hover:underline font-semibold cursor-pointer"
                >
                  + Add Product to Stop #{gIdx + 1}
                </button>
              </div>
            ))}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  const firstVar = portalData?.catalogVariants?.[0];
                  setTrfGroups([
                    ...trfGroups,
                    {
                      destinationId: allLocations.find((l: any) => l.id !== trfSourceId)?.id || allLocations[0]?.id || '',
                      transportMethod: 'OWN_VEHICLE',
                      items: firstVar
                        ? [{ productId: firstVar.productId, variantId: firstVar.variantId, productName: firstVar.productName, variantName: firstVar.variantName, sku: firstVar.sku, requestedQty: 1, orderId: '' }]
                        : [],
                    },
                  ]);
                }}
                className="text-[#2585be] hover:underline font-semibold cursor-pointer"
              >
                + Add Another Stop (Bulk Trip)
              </button>
              <div className="flex gap-2">
                <WmsButton onClick={() => setTransferModalOpen(false)}>Cancel</WmsButton>
                <WmsButton
                  variant="primary"
                  onClick={async () => {
                    const r = await postAction({
                      action: 'CREATE_TRANSFER',
                      sourceWarehouseId: trfSourceId,
                      notes: trfNotes,
                      groups: trfGroups,
                      createdBy: activeStaff?.name,
                      prepareNow: true,
                    });
                    if (r) setTransferModalOpen(false);
                  }}
                >
                  Prepare &amp; Reserve Stock
                </WmsButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Two-Copy Challan Modal */}
      {challanModal && (() => {
        const srcWh = (portalData?.warehouses || []).find((w: any) => w.id === challanModal.transfer.sourceWarehouseId);
        const whDrivers = (srcWh?.drivers || []).filter((d: any) => d.isActive !== false);
        return (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-2xl p-5 space-y-4 text-xs my-8">
            <div>
              <h3 className="text-sm font-semibold text-slate-800">
                Own Vehicle Dispatch &amp; Two-Copy Delivery Challan ({challanModal.transfer.transferNumber})
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Assign a registered warehouse driver so this trip immediately appears in their standalone <span className="font-mono text-emerald-700">/driver</span> portal for signed challan upload.
              </p>
            </div>

            {whDrivers.length > 0 && (
              <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200">
                <label htmlFor="trf-reg-driver" className="block text-[11px] font-semibold text-emerald-900 mb-1">
                  Assign Registered Warehouse Driver (Links to /driver Portal)
                </label>
                <select
                  id="trf-reg-driver"
                  value={assignedDriverId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setAssignedDriverId(id);
                    const drv = whDrivers.find((d: any) => d.id === id);
                    if (drv) {
                      setDrvName(drv.name || '');
                      setDrvMobile(drv.phone || '');
                      setDrvRef(drv.licenseNo || '');
                      setVehReg(drv.vehicleNo || '');
                      if (!vehType) setVehType('Warehouse Fleet Vehicle');
                    }
                  }}
                  className="w-full border border-emerald-300 bg-white rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-800"
                >
                  <option value="">-- Select Registered Driver (or enter manually below) --</option>
                  {whDrivers.map((d: any) => (
                    <option key={d.id} value={d.id}>
                      {d.name} • {d.phone} {d.vehicleNo ? `(${d.vehicleNo})` : ''} — Login: {d.loginId || d.phone}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <input placeholder="Vehicle Registration" value={vehReg} onChange={(e) => setVehReg(e.target.value)} className="border border-slate-200 rounded-lg px-2.5 py-1.5" />
              <input placeholder="Vehicle Type" value={vehType} onChange={(e) => setVehType(e.target.value)} className="border border-slate-200 rounded-lg px-2.5 py-1.5" />
              <input placeholder="Driver Name" value={drvName} onChange={(e) => setDrvName(e.target.value)} className="border border-slate-200 rounded-lg px-2.5 py-1.5" />
              <input placeholder="Driver License / Reference" value={drvRef} onChange={(e) => setDrvRef(e.target.value)} className="border border-slate-200 rounded-lg px-2.5 py-1.5" />
              <input placeholder="Driver Mobile" value={drvMobile} onChange={(e) => setDrvMobile(e.target.value)} className="border border-slate-200 rounded-lg px-2.5 py-1.5" />
              <WmsButton
                variant="primary"
                onClick={async () => {
                  const r = await postAction({
                    action: 'ISSUE_CHALLAN',
                    transferId: challanModal.transfer.id,
                    groupId: challanModal.group.id,
                    assignedDriverId: assignedDriverId || undefined,
                    vehicleRegistration: vehReg,
                    vehicleType: vehType,
                    driverName: drvName,
                    driverReference: drvRef,
                    driverMobile: drvMobile,
                  });
                  if (r?.challan) {
                    setChallanModal({ ...challanModal, group: { ...challanModal.group, assignedDriverId, challan: r.challan, pickupOtpCode: r.pickupOtpCode } });
                  }
                }}
              >
                Issue 2 Challan Copies &amp; Gen Pickup OTP
              </WmsButton>
            </div>

            {challanModal.group.challan && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {['DELIVERY COPY (Receiver Keeps)', 'ACKNOWLEDGMENT COPY (Signed & Returned)'].map((copyTitle) => (
                  <div key={copyTitle} className="bg-slate-50 rounded-lg p-3 space-y-1 border border-slate-200">
                    <div className="font-bold text-slate-800">{challanModal.group.challan.challanNumber}</div>
                    <div className="text-[10px] font-semibold uppercase text-emerald-700">{copyTitle}</div>
                    <div><strong>From:</strong> {challanModal.group.challan.sourceName}</div>
                    <div><strong>To:</strong> {challanModal.group.challan.destinationName}</div>
                    <div><strong>Driver:</strong> {challanModal.group.challan.driverName} ({challanModal.group.challan.vehicleRegistration})</div>
                  </div>
                ))}
              </div>
            )}

            {challanModal.group.pickupOtpCode && challanModal.group.status === 'PREPARED' && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
                <div>Driver Pickup OTP: <strong className="font-mono text-emerald-700">{challanModal.group.pickupOtpCode}</strong></div>
                <div className="flex items-center gap-2">
                  <input placeholder="Enter Pickup OTP" value={pickupOtpInput} onChange={(e) => setPickupOtpInput(e.target.value)} className="border border-slate-300 bg-white rounded-lg px-2.5 py-1 w-32" />
                  <WmsButton
                    variant="success"
                    onClick={async () => {
                      const r = await postAction({
                        action: 'CONFIRM_OWN_VEHICLE_DISPATCH',
                        transferId: challanModal.transfer.id,
                        groupId: challanModal.group.id,
                        otpCode: pickupOtpInput,
                      });
                      if (r) setChallanModal(null);
                    }}
                  >
                    Verify &amp; Confirm Dispatch
                  </WmsButton>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <WmsButton
                variant="primary"
                onClick={async () => {
                  const r = await postAction({
                    action: 'ISSUE_CHALLAN',
                    transferId: challanModal.transfer.id,
                    groupId: challanModal.group.id,
                    assignedDriverId: assignedDriverId || undefined,
                    vehicleRegistration: vehReg,
                    vehicleType: vehType,
                    driverName: drvName,
                    driverReference: drvRef,
                    driverMobile: drvMobile,
                  });
                  if (r?.challan) {
                    setChallanModal({
                      ...challanModal,
                      group: {
                        ...challanModal.group,
                        assignedDriverId,
                        vehicleRegistration: vehReg,
                        vehicleType: vehType,
                        driverName: drvName,
                        driverReference: drvRef,
                        driverMobile: drvMobile,
                        challan: r.challan,
                        pickupOtpCode: r.pickupOtpCode,
                      },
                    });
                  }
                }}
              >
                Save
              </WmsButton>
              <WmsButton
                onClick={() => {
                  const g = challanModal.group;
                  const ch = g.challan;
                  setPrintableChallan({
                    challanNumber: ch?.challanNumber || `DC-${challanModal.transfer.transferNumber}`,
                    issuedAt: ch?.issuedAt,
                    referenceNumber: challanModal.transfer.transferNumber,
                    destinationType: g.destinationKind === 'FRANCHISEE' ? 'FRANCHISEE' : 'WAREHOUSE',
                    sourceName: ch?.sourceName || challanModal.transfer.sourceWarehouseName,
                    destinationName: ch?.destinationName || g.destinationName,
                    transportMethod: g.transportMethod || 'OWN_VEHICLE',
                    driverName: ch?.driverName || drvName,
                    driverMobile: ch?.driverMobile || drvMobile,
                    vehicleNumber: ch?.vehicleRegistration || vehReg,
                    carrierName: g.carrierName,
                    waybillNumber: g.awbNumber,
                    items: (g.items || []).map((it: any) => ({
                      productName: it.productName,
                      variantName: it.variantName,
                      sku: it.sku,
                      quantity: it.packedQty || it.requestedQty,
                    })),
                  });
                }}
                icon={<Printer className="w-3.5 h-3.5" />}
              >
                Print GST Challan
              </WmsButton>
              <WmsButton onClick={() => setChallanModal(null)}>Close</WmsButton>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Warehouse-to-Warehouse STR Modal */}
      {whRequestModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-md p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-slate-800">Create Stock Transfer Request — STR (WH → WH)</h3>
            <div className="space-y-2">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Requesting Warehouse (Receiver) *</label>
                <select
                  value={whRequestModal.requestingWarehouseId}
                  onChange={(e) => setWhRequestModal({ ...whRequestModal, requestingWarehouseId: e.target.value })}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                >
                  {myWarehouses.map((w: any) => (
                    <option key={w.id} value={w.id}>{w.name} ({w.tier})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Warehouse (Supplier) *</label>
                <select
                  value={whRequestModal.targetWarehouseId}
                  onChange={(e) => setWhRequestModal({ ...whRequestModal, targetWarehouseId: e.target.value })}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                >
                  {(portalData?.warehouses || [])
                    .filter((w: any) => w.id !== whRequestModal.requestingWarehouseId)
                    .map((w: any) => (
                      <option key={w.id} value={w.id}>{w.name} ({w.tier})</option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Product / Variant *</label>
                <select
                  value={`${whRequestModal.productId}::${whRequestModal.variantId}`}
                  onChange={(e) => {
                    const [pid, vid] = e.target.value.split('::');
                    const cv = (portalData?.catalogVariants || []).find((x: any) => x.productId === pid && x.variantId === vid);
                    if (cv) {
                      setWhRequestModal({
                        ...whRequestModal,
                        productId: cv.productId,
                        variantId: cv.variantId,
                        productName: cv.productName,
                        variantName: cv.variantName,
                        sku: cv.sku,
                      });
                    }
                  }}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                >
                  {(portalData?.catalogVariants || []).map((cv: any) => (
                    <option key={`${cv.productId}::${cv.variantId}`} value={`${cv.productId}::${cv.variantId}`}>
                      {cv.productName} ({cv.variantName}) — {cv.sku}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Requested Quantity *</label>
                <input
                  type="number"
                  min={1}
                  value={whRequestModal.requestedQty}
                  onChange={(e) => setWhRequestModal({ ...whRequestModal, requestedQty: Number(e.target.value) })}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
                />
              </div>
              <input
                placeholder="Note (optional)"
                value={whRequestModal.note}
                onChange={(e) => setWhRequestModal({ ...whRequestModal, note: e.target.value })}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <WmsButton onClick={() => setWhRequestModal(null)}>Cancel</WmsButton>
              <WmsButton
                variant="primary"
                onClick={async () => {
                  const r = await postAction({
                    action: 'REQUEST_WAREHOUSE_STOCK',
                    requestingWarehouseId: whRequestModal.requestingWarehouseId,
                    targetWarehouseId: whRequestModal.targetWarehouseId,
                    note: whRequestModal.note,
                    items: [
                      {
                        productId: whRequestModal.productId,
                        variantId: whRequestModal.variantId,
                        productName: whRequestModal.productName,
                        variantName: whRequestModal.variantName,
                        sku: whRequestModal.sku,
                        requestedQty: whRequestModal.requestedQty,
                      },
                    ],
                  });
                  if (r) setWhRequestModal(null);
                }}
              >
                Submit Stock Request
              </WmsButton>
            </div>
          </div>
        </div>
      )}

      {/* Channel Partner Transfer Dispatch Modal */}
      {partnerModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-lg p-5 space-y-4 text-xs">
            <h3 className="text-sm font-semibold text-slate-800">
              Channel Partner Handover ({partnerModal.transfer.transferNumber} → {partnerModal.group.destinationName})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Channel Partner / Carrier *</label>
                <select value={partnerCarrierId} onChange={(e) => setPartnerCarrierId(e.target.value)} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white">
                  {carriers.map((c: any) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Waybill / AWB # (auto if blank)</label>
                <input value={partnerAwb} onChange={(e) => setPartnerAwb(e.target.value)} placeholder="e.g. AWB-90012345" className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Courier Representative Name</label>
                <input value={partnerRepName} onChange={(e) => setPartnerRepName(e.target.value)} placeholder="Pickup agent name" className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5" />
              </div>
            </div>

            <div className="flex items-center justify-between bg-[#f4f6f9] border border-[#d2d6de] rounded p-3">
              <WmsButton
                variant="primary"
                size="sm"
                onClick={async () => {
                  const r = await postAction({
                    action: 'DISPATCH_PARTNER_GROUP',
                    transferId: partnerModal.transfer.id,
                    groupId: partnerModal.group.id,
                    carrierId: partnerCarrierId,
                    awbNumber: partnerAwb,
                    courierRepName: partnerRepName,
                    generateCourierOtp: true,
                  });
                  if (r?.courierOtpCode) {
                    setPartnerAwb(r.awbNumber || partnerAwb);
                    setPartnerModal({
                      ...partnerModal,
                      group: { ...partnerModal.group, courierOtpCode: r.courierOtpCode, awbNumber: r.awbNumber },
                    });
                  }
                }}
              >
                Assign Waybill &amp; Gen Courier OTP
              </WmsButton>
              {partnerModal.group.courierOtpCode && (
                <span className="font-mono font-bold text-emerald-700">
                  OTP: {partnerModal.group.courierOtpCode}
                </span>
              )}
            </div>

            {partnerModal.group.courierOtpCode && (
              <div className="bg-emerald-50 border border-emerald-200 rounded p-3 flex flex-wrap items-center justify-between gap-2">
                <input
                  placeholder="Enter Courier OTP"
                  value={partnerOtpInput}
                  onChange={(e) => setPartnerOtpInput(e.target.value)}
                  className="bg-white border border-[#d2d6de] rounded px-2.5 py-1.5 w-36 font-mono"
                />
                <WmsButton
                  variant="success"
                  size="sm"
                  onClick={async () => {
                    const r = await postAction({
                      action: 'DISPATCH_PARTNER_GROUP',
                      transferId: partnerModal.transfer.id,
                      groupId: partnerModal.group.id,
                      carrierId: partnerCarrierId,
                      otpCode: partnerOtpInput,
                    });
                    if (r) setPartnerModal(null);
                  }}
                >
                  Verify OTP &amp; Handover to Carrier
                </WmsButton>
              </div>
            )}

            <div className="flex justify-end">
              <WmsButton onClick={() => setPartnerModal(null)}>Close</WmsButton>
            </div>
          </div>
        </div>
      )}

      <DeliveryChallanModal challan={printableChallan} onClose={() => setPrintableChallan(null)} />
    </div>
  );
}
