'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Plus, Search, MapPin, Truck, CheckCircle2, Clock, Package } from 'lucide-react';
import { useWmsContext } from '@/components/wms/WmsContext';
import { WmsLoadingState } from '@/components/wms/WmsLoadingState';
import { WmsEmptyState } from '@/components/wms/WmsEmptyState';
import { WmsButton } from '@/components/wms/WmsButton';
import { WmsDialog } from '@/components/wms/WmsDialog';
import { AssignOrderModal } from '@/components/wms/AssignOrderModal';
import { DeliveryChallanModal, PrintableChallanData } from '@/components/wms/DeliveryChallanModal';

export default function OrdersDispatchModulePage() {
  const { loading, portalData, isCentralAdmin, assignedLocationIds, activeStaff, postAction, notify, refreshPortal } = useWmsContext();
  const [activeTab, setActiveTab] = useState<'ECOMMERCE' | 'RENT_SERVICE' | 'RENT_PRODUCT' | 'POP'>('ECOMMERCE');
  const [orderSearch, setOrderSearch] = useState('');

  // GPS Assign Order Modal (Order Movement with Zero-Stock Confirmation Popup)
  const [assignModalOrder, setAssignModalOrder] = useState<any>(null);

  // Dispatch Modals
  const [timelineOrder, setTimelineOrder] = useState<any>(null);
  const [carrierDispatchOrder, setCarrierDispatchOrder] = useState<any>(null);
  const [inHouseDispatchOrder, setInHouseDispatchOrder] = useState<any>(null);
  const [inHouseForm, setInHouseForm] = useState({
    sourceLocationId: '',
    assignedDriverId: '',
    driverName: '',
    driverMobile: '',
    vehicleNumber: '',
    ewayBillNo: '',
    notes: '',
  });
  const [taskDispatchModal, setTaskDispatchModal] = useState<{ taskType: 'RENTAL' | 'SERVICE' | 'POP'; task: any } | null>(null);
  const [taskDriverId, setTaskDriverId] = useState('');
  const [taskAssignModal, setTaskAssignModal] = useState<{ taskType: 'RENTAL' | 'SERVICE'; task: any } | null>(null);
  const [taskOutOfStockConfirm, setTaskOutOfStockConfirm] = useState<{ warehouseId: string; warehouseName: string } | null>(null);
  const [manualDeliverOrder, setManualDeliverOrder] = useState<any>(null);
  const [manualDeliverNote, setManualDeliverNote] = useState('');
  const [cancelModalOrder, setCancelModalOrder] = useState<any>(null);
  const [cancelReasonInput, setCancelReasonInput] = useState('');

  const [printableChallan, setPrintableChallan] = useState<PrintableChallanData | null>(null);
  const [newOrderModalOpen, setNewOrderModalOpen] = useState(false);

  const [carIdInput, setCarIdInput] = useState('');
  const [awbInput, setAwbInput] = useState('');
  const [courierOtpInput, setCourierOtpInput] = useState('');

  const [demoOrderForm, setDemoOrderForm] = useState({
    customerName: '',
    customerMobile: '',
    addressLine: '',
    district: '',
    pincode: '',
    latitude: '15.39',
    longitude: '75.15',
    productId: '',
    variantId: '',
    quantity: 1,
  });

  if (loading && !portalData) {
    return <WmsLoadingState label="Loading Customer Orders & Dispatch Queue..." />;
  }

  const allWarehouses = portalData?.warehouses || [];
  const warehouses = isCentralAdmin
    ? allWarehouses
    : allWarehouses.filter((w: any) => assignedLocationIds.includes(w.id));
  const isMainHubUser = isCentralAdmin || warehouses.some((w: any) => w.tier === 'MAIN');

  const orders = (portalData?.orders || []).filter((o: any) => {
    if (!isCentralAdmin) {
      const assignedWh = o.fulfillment?.sourceLocationId || o.assignedWarehouseId;
      if (assignedWh && !assignedLocationIds.includes(assignedWh)) return false;
      if (!assignedWh && !isMainHubUser) return false;
    }
    if (!orderSearch.trim()) return true;
    const q = orderSearch.toLowerCase();
    return o.orderNumber?.toLowerCase().includes(q) || o.shippingAddress?.fullName?.toLowerCase().includes(q);
  });

  const rentalProducts = portalData?.rentalProducts || [];
  const rentalStocks = portalData?.rentalStocks || [];
  const rentalBookings = (portalData?.rentalBookings || []).filter((rb: any) => {
    if (isCentralAdmin) return true;
    if (rb.assignedWarehouseId) return assignedLocationIds.includes(rb.assignedWarehouseId);
    return isMainHubUser;
  });
  const serviceRequests = (portalData?.serviceRequests || []).filter((sr: any) => {
    if (isCentralAdmin) return true;
    if (sr.assignedWarehouseId) return assignedLocationIds.includes(sr.assignedWarehouseId);
    return isMainHubUser;
  });
  const popDeliverables = (portalData?.popDeliverables || []).filter((p: any) => {
    if (isCentralAdmin) return true;
    if (p.assignedWarehouseId) return assignedLocationIds.includes(p.assignedWarehouseId);
    return isMainHubUser;
  });

  const getDriversForWh = (whId?: string) => {
    const wh = allWarehouses.find((w: any) => w.id === whId);
    return (wh?.drivers || []).filter((d: any) => d.isActive !== false);
  };

  const selectedInHouseDrivers = getDriversForWh(inHouseForm.sourceLocationId);

  return (
    <div className="space-y-4">
      {/* Category Segmented Bar */}
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs p-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'ECOMMERCE', label: `Customer Orders (${orders.length})` },
            { id: 'RENT_PRODUCT', label: `Rent Products (${rentalBookings.length})` },
            { id: 'RENT_SERVICE', label: `Rent Services (${serviceRequests.length})` },
            { id: 'POP', label: `Package of Practice (${popDeliverables.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                activeTab === tab.id
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Link
          href="/driver"
          target="_blank"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-xs font-semibold"
        >
          <Truck className="w-3.5 h-3.5" /> Driver Portal (/driver) ↗
        </Link>
      </div>

      {activeTab === 'ECOMMERCE' && (
        <>
          <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search order # or customer name..."
                className="w-full border border-slate-200 rounded-lg pl-8.5 pr-3 py-1.5 text-xs text-slate-700 bg-slate-50/70 focus:bg-white outline-none"
              />
            </div>
            <WmsButton
              variant="primary"
              size="md"
              onClick={() => {
                const firstVar = portalData?.catalogVariants?.[0];
                setDemoOrderForm({
                  customerName: '',
                  customerMobile: '',
                  addressLine: '',
                  district: '',
                  pincode: '',
                  latitude: '15.39',
                  longitude: '75.15',
                  productId: firstVar?.productId || '',
                  variantId: firstVar?.variantId || '',
                  quantity: 1,
                });
                setNewOrderModalOpen(true);
              }}
              icon={<Plus className="w-3.5 h-3.5" />}
            >
              Create Test Order
            </WmsButton>
          </div>

          {orders.length === 0 ? (
            <WmsEmptyState
              title="No customer orders in this queue"
              description="Orders assigned from Admin or Main Warehouse appear here for Own Driver dispatch, Channel Partner shipping, or Franchisee handoff."
            />
          ) : (
            <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs overflow-hidden">
              <div tabIndex={0} role="region" aria-label="Customer Orders Queue" className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 font-semibold border-b border-slate-200">
                      <th className="py-3 px-4">Order #</th>
                      <th className="py-3 px-3">Customer &amp; GPS Location</th>
                      <th className="py-3 px-3">Items</th>
                      <th className="py-3 px-3">Assigned Hub &amp; Status</th>
                      <th className="py-3 px-4 text-right">Fulfillment Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map((o: any) => {
                      const ful = o.fulfillment;
                      const isDone = ['CANCELLED', 'DELIVERED', 'RETURNED'].includes(String(o.status || '').toUpperCase());
                      const isWaitingStock = ful?.status === 'WAITING_FOR_STOCK';
                      const canAssign = !isDone && (!ful || ['UNALLOCATED', 'ALLOCATION_REVIEW', 'WAITING_FOR_STOCK', 'READY_FOR_DISPATCH'].includes(ful.status));
                      const canDispatchNow = !isDone && (!ful || ['UNALLOCATED', 'ALLOCATION_REVIEW', 'WAITING_FOR_STOCK', 'READY_FOR_DISPATCH'].includes(ful.status));
                      const isCarrierInTransit = ful && ['IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(ful.status) && (ful.routePattern === 'CARRIER_DIRECT' || Boolean(ful.awbNumber));
                      const assignedHubName =
                        (ful?.franchiseeId && (portalData?.franchisees || []).find((f: any) => f.id === ful.franchiseeId)?.name) ||
                        (ful?.sourceLocationId && allWarehouses.find((w: any) => w.id === ful.sourceLocationId)?.name) ||
                        o.assignedWarehouseName ||
                        '';

                      return (
                        <tr key={o.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">
                            #{o.orderNumber}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-900">{o.shippingAddress?.fullName || o.user?.name}</div>
                            <div className="text-[11px] text-slate-500">
                              <span className="font-semibold text-slate-700">Ship:</span> {o.shippingAddress?.addressLine ? `${o.shippingAddress.addressLine}, ` : ''}{o.shippingAddress?.district} {o.shippingAddress?.pincode ? `(${o.shippingAddress.pincode})` : ''}
                            </div>
                            {(o.billingAddress || o.shippingAddress) && (
                              <div className="text-[11px] text-slate-400">
                                <span className="font-semibold text-slate-600">Bill:</span> {(o.billingAddress || o.shippingAddress)?.fullName || o.user?.name} • {(o.billingAddress || o.shippingAddress)?.district} {(o.billingAddress || o.shippingAddress)?.pincode ? `(${(o.billingAddress || o.shippingAddress).pincode})` : ''}
                              </div>
                            )}
                            {o.shippingAddress?.estimatedDistanceKm && (
                              <div className="text-[10px] font-bold text-emerald-700 mt-0.5">
                                Map Distance: {o.shippingAddress.estimatedDistanceKm} km
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex flex-wrap gap-1">
                              {(o.items || []).map((it: any) => (
                                <span
                                  key={it.id}
                                  className="px-2 py-0.5 rounded-md bg-slate-100 text-[11px] text-slate-700"
                                >
                                  {it.productName} × <strong>{it.quantity}</strong>
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="py-3 px-3 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                  ful?.status === 'DELIVERED' || o.status === 'DELIVERED'
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : isWaitingStock
                                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                                    : ful?.status === 'CANCELLED' || o.status === 'CANCELLED'
                                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                                    : 'bg-sky-50 border-sky-200 text-sky-800'
                                }`}
                              >
                                {ful ? ful.status : o.status}
                              </span>
                              {assignedHubName && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700">
                                  <MapPin className="w-3 h-3 text-emerald-600" />
                                  {assignedHubName}
                                </span>
                              )}
                            </div>
                            {ful?.driverName && (
                              <div className="text-[11px] text-slate-500">
                                Driver: <strong className="text-slate-700">{ful.driverName}</strong>
                                {ful.customerOtpCode && ful.status === 'OUT_FOR_DELIVERY' && (
                                  <span className="ml-1.5 font-mono text-emerald-700 font-semibold">
                                    (OTP: {ful.customerOtpCode})
                                  </span>
                                )}
                              </div>
                            )}
                            {ful?.awbNumber && (
                              <div className="text-[11px] font-mono text-slate-500">
                                {ful.carrierName || 'Courier'} • AWB: {ful.awbNumber}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {canAssign && (
                                <WmsButton
                                  variant="secondary"
                                  size="sm"
                                  icon={<MapPin className="w-3 h-3 text-emerald-600" />}
                                  onClick={() => setAssignModalOrder(o)}
                                >
                                  {assignedHubName ? 'Reassign (GPS)' : 'Assign Order (GPS)'}
                                </WmsButton>
                              )}

                              {isWaitingStock && (
                                <Link
                                  href="/warehouse/transfers"
                                  className="px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-800 hover:bg-amber-100 text-xs font-semibold"
                                >
                                  Raise STR →
                                </Link>
                              )}

                              {canDispatchNow && (
                                <>
                                  <WmsButton
                                    variant="success"
                                    size="sm"
                                    icon={<Truck className="w-3 h-3" />}
                                    onClick={() => {
                                      const srcWh = ful?.sourceLocationId || o.assignedWarehouseId || warehouses[0]?.id || '';
                                      const drvs = getDriversForWh(srcWh);
                                      const firstDrv = drvs[0];
                                      setInHouseForm({
                                        sourceLocationId: srcWh,
                                        assignedDriverId: firstDrv?.id || '',
                                        driverName: firstDrv?.name || '',
                                        driverMobile: firstDrv?.phone || '',
                                        vehicleNumber: firstDrv?.vehicleNo || '',
                                        ewayBillNo: '',
                                        notes: '',
                                      });
                                      setInHouseDispatchOrder(o);
                                    }}
                                  >
                                    Own Driver
                                  </WmsButton>

                                  <WmsButton
                                    variant="primary"
                                    size="sm"
                                    onClick={async () => {
                                      // Ensure route record exists for carrier dispatch
                                      if (!ful || ful.routePattern !== 'CARRIER_DIRECT') {
                                        const srcWh = ful?.sourceLocationId || o.assignedWarehouseId || warehouses[0]?.id;
                                        const r = await postAction({
                                          action: 'CONFIRM_ORDER_ROUTE',
                                          orderId: o.id,
                                          routePattern: 'CARRIER_DIRECT',
                                          sourceLocationId: srcWh,
                                          carrierId: portalData?.carriers?.[0]?.id,
                                        });
                                        if (!r) return;
                                      }
                                      setCarIdInput(ful?.carrierId || portalData?.carriers?.[0]?.id || '');
                                      setAwbInput(ful?.awbNumber || '');
                                      setCourierOtpInput('');
                                      setCarrierDispatchOrder(o);
                                    }}
                                  >
                                    Channel Partner
                                  </WmsButton>
                                </>
                              )}

                              {isCarrierInTransit && (
                                <WmsButton
                                  variant="success"
                                  size="sm"
                                  icon={<CheckCircle2 className="w-3 h-3" />}
                                  onClick={() => {
                                    setManualDeliverNote('');
                                    setManualDeliverOrder(o);
                                  }}
                                >
                                  Mark Delivered (Manual)
                                </WmsButton>
                              )}

                              {ful && (
                                <WmsButton variant="ghost" size="sm" onClick={() => setTimelineOrder(o)}>
                                  Timeline
                                </WmsButton>
                              )}
                              {!isDone && (
                                <WmsButton
                                  variant="ghost"
                                  size="sm"
                                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                  onClick={() => {
                                    setCancelReasonInput('');
                                    setCancelModalOrder(o);
                                  }}
                                >
                                  Cancel / Reject
                                </WmsButton>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Rent Product Tab */}
      {activeTab === 'RENT_PRODUCT' && (
        <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <span className="font-semibold text-xs text-slate-800">
              Rent Product Bookings — Per-Warehouse Stock Check, Driver Dispatch &amp; Customer OTP
            </span>
            <Link href="/warehouse/stock" className="text-xs font-medium text-emerald-700 hover:underline">
              Manage Warehouse Rental Stock →
            </Link>
          </div>
          {rentalBookings.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">No rental equipment bookings found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[11px] uppercase text-slate-500 font-semibold border-b border-slate-200">
                    <th className="py-2.5 px-4">Booking #</th>
                    <th className="py-2.5 px-3">Equipment &amp; Customer</th>
                    <th className="py-2.5 px-3">Warehouse Stock &amp; Status</th>
                    <th className="py-2.5 px-4 text-right">Assign &amp; Dispatch</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rentalBookings.map((rb: any) => {
                    const whId = rb.assignedWarehouseId || warehouses[0]?.id || '';
                    const whRentalRow = rentalStocks.find(
                      (rs: any) =>
                        rs.warehouseId === whId &&
                        (rs.rentalProductId === rb.rentalProductId || rs.rentalProductName === (rb.equipmentName || rb.productName))
                    );
                    const eq = rentalProducts.find(
                      (rp: any) => rp.id === rb.rentalProductId || rp.name === (rb.equipmentName || rb.productName)
                    );
                    const availQty = whRentalRow
                      ? Math.max(0, whRentalRow.onHand - whRentalRow.rentedOut)
                      : eq?.availableUnits ?? eq?.stockQuantity ?? 1;
                    return (
                      <tr key={rb.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-800">{rb.bookingNumber || rb.id}</td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900">{rb.equipmentName || rb.productName || 'Rental Equipment'}</div>
                          <div className="text-[11px] text-slate-500">
                            {rb.customerName} • {rb.startDate || ''} to {rb.endDate || ''}
                          </div>
                        </td>
                        <td className="py-3 px-3 space-y-1">
                          <div>
                            <span className="px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-[10px] font-semibold">
                              {rb.status} {rb.assignedWarehouseName ? `(${rb.assignedWarehouseName})` : ''}
                            </span>
                            {rb.customerOtpCode && rb.status === 'ACTIVE' && (
                              <span className="ml-2 text-[11px] text-emerald-700 font-medium">
                                Customer OTP Active
                              </span>
                            )}
                          </div>
                          <div className={`text-[11px] font-medium ${availQty > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                            {availQty > 0 ? `Warehouse Available: ${availQty} unit(s)` : 'Out of Stock at Warehouse'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          <WmsButton
                            variant="secondary"
                            size="sm"
                            icon={<MapPin className="w-3.5 h-3.5" />}
                            onClick={() => {
                              setTaskOutOfStockConfirm(null);
                              setTaskAssignModal({ taskType: 'RENTAL', task: rb });
                            }}
                          >
                            Assign Hub (GPS)
                          </WmsButton>
                          {!['ACTIVE', 'DELIVERED', 'COMPLETED', 'CANCELLED'].includes(String(rb.status || '').toUpperCase()) && (
                            <WmsButton
                              variant="success"
                              size="sm"
                              onClick={() => {
                                const drvs = getDriversForWh(rb.assignedWarehouseId || warehouses[0]?.id);
                                setTaskDriverId(drvs[0]?.id || '');
                                setTaskDispatchModal({ taskType: 'RENTAL', task: rb });
                              }}
                            >
                              Dispatch via Driver
                            </WmsButton>
                          )}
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

      {/* Rent Service Tab */}
      {activeTab === 'RENT_SERVICE' && (
        <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 font-semibold text-xs text-slate-800">
            Rent Service Requests — Assign Warehouse, Dispatch Driver &amp; Customer OTP
          </div>
          {serviceRequests.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">No service requests found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[11px] uppercase text-slate-500 font-semibold border-b border-slate-200">
                    <th className="py-2.5 px-4">Booking #</th>
                    <th className="py-2.5 px-3">Customer &amp; Service</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 text-right">Assign &amp; Dispatch</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {serviceRequests.map((sr: any) => (
                    <tr key={sr.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-800">{sr.bookingNumber || sr.id}</td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900">{sr.serviceName || sr.serviceType || 'Agri Service'}</div>
                        <div className="text-[11px] text-slate-500">{sr.customerName || sr.farmerName} • {sr.village || sr.address || '—'}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
                          {sr.status} {sr.assignedWarehouseName ? `(${sr.assignedWarehouseName})` : ''}
                        </span>
                        {sr.customerOtpCode && sr.status === 'DISPATCHED' && (
                          <span className="ml-2 text-[11px] text-emerald-700 font-medium">
                            Customer OTP Active
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <WmsButton
                          variant="secondary"
                          size="sm"
                          icon={<MapPin className="w-3.5 h-3.5" />}
                          onClick={() => {
                            setTaskOutOfStockConfirm(null);
                            setTaskAssignModal({ taskType: 'SERVICE', task: sr });
                          }}
                        >
                          Assign Hub (GPS)
                        </WmsButton>
                        {!['DISPATCHED', 'COMPLETED', 'CANCELLED'].includes(String(sr.status || '').toUpperCase()) && (
                          <WmsButton
                            variant="success"
                            size="sm"
                            onClick={() => {
                              const drvs = getDriversForWh(sr.assignedWarehouseId || warehouses[0]?.id);
                              setTaskDriverId(drvs[0]?.id || '');
                              setTaskDispatchModal({ taskType: 'SERVICE', task: sr });
                            }}
                          >
                            Dispatch via Driver
                          </WmsButton>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Package of Practice (POP) Tab */}
      {activeTab === 'POP' && (
        <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 font-semibold text-xs text-slate-800">
            Package of Practice (POP) — Scheduled Product &amp; Service Deliverables
          </div>
          {popDeliverables.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">No scheduled POP deliverables found yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[11px] uppercase text-slate-500 font-semibold border-b border-slate-200">
                    <th className="py-2.5 px-4">Farmer &amp; Crop</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Deliverable &amp; Qty</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 text-right">Assign &amp; Dispatch</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {popDeliverables.map((pop: any) => (
                    <tr key={pop.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{pop.farmerName} ({pop.cropName})</div>
                        <div className="text-[11px] text-slate-500">{pop.village} • {pop.farmerPhone}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${pop.itemType === 'SERVICE' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                          {pop.itemType}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-semibold">{pop.itemName} × {pop.quantity}</td>
                      <td className="py-3 px-3 font-mono text-[11px]">{pop.scheduledDate || '—'}</td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold">
                          {pop.status} {pop.assignedWarehouseName ? `(${pop.assignedWarehouseName})` : ''}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <select
                          value={pop.assignedWarehouseId || ''}
                          onChange={(e) => {
                            if (e.target.value) {
                              postAction({ action: 'ASSIGN_WAREHOUSE_TASK', taskType: 'POP', taskId: pop.id, warehouseId: e.target.value });
                            }
                          }}
                          className="border border-slate-200 rounded-lg px-2 py-1 text-xs bg-white"
                        >
                          <option value="">Select Warehouse...</option>
                          {warehouses.map((w: any) => (
                            <option key={w.id} value={w.id}>{w.name}</option>
                          ))}
                        </select>
                        <WmsButton
                          variant="success"
                          size="sm"
                          onClick={async () => {
                            const r = await postAction({
                              action: 'DISPATCH_WAREHOUSE_TASK',
                              taskType: 'POP',
                              taskId: pop.id,
                              warehouseId: pop.assignedWarehouseId || warehouses[0]?.id,
                            });
                            if (r?.challan) setPrintableChallan(r.challan);
                          }}
                        >
                          Dispatch &amp; Challan
                        </WmsButton>
                        {pop.orderId && pop.status !== 'CANCELLED' && (
                          <WmsButton
                            variant="danger"
                            size="sm"
                            onClick={() => {
                              setCancelReasonInput('');
                              setCancelModalOrder({
                                id: pop.orderId,
                                orderNumber: pop.orderNumber || pop.id,
                              });
                            }}
                          >
                            Cancel Order
                          </WmsButton>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* GPS ASSIGN ORDER MODAL */}
      <AssignOrderModal
        open={Boolean(assignModalOrder)}
        onClose={() => setAssignModalOrder(null)}
        order={assignModalOrder}
        actorStaffId={activeStaff?.id}
        isCentralAdmin={isCentralAdmin}
        isMainWarehouse={isMainHubUser}
        assignedLocationIds={assignedLocationIds}
        onAssigned={async (msg) => {
          notify('ok', msg);
          await refreshPortal();
        }}
      />

      {/* WAREHOUSE MANDATORY-REASON CANCELLATION MODAL */}
      <WmsDialog
        open={Boolean(cancelModalOrder)}
        onClose={() => setCancelModalOrder(null)}
        title={cancelModalOrder ? `Cancel / Reject Order #${cancelModalOrder.orderNumber}` : 'Cancel Order'}
        subtitle="Warehouse must specify a clear reason (e.g., Out of stock at branch, Damaged inventory) before cancelling."
        maxWidthClass="max-w-md"
      >
        {cancelModalOrder && (
          <div className="space-y-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Cancellation Reason *</label>
              <textarea
                rows={3}
                value={cancelReasonInput}
                onChange={(e) => setCancelReasonInput(e.target.value)}
                placeholder="Enter exact reason for cancellation (e.g. Stock shortage at branch warehouse)..."
                className="w-full p-2.5 border border-slate-300 rounded-xl text-xs outline-none focus:ring-1 focus:ring-rose-500"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['Out of stock at warehouse', 'Insufficient stock for full order', 'Damaged / expired batch'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCancelReasonInput(preset)}
                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-medium text-slate-700 cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <WmsButton onClick={() => setCancelModalOrder(null)}>Back</WmsButton>
              <WmsButton
                variant="danger"
                disabled={!cancelReasonInput.trim()}
                onClick={async () => {
                  const ok = await postAction({
                    action: 'CANCEL_ORDER_FULFILLMENT',
                    orderId: cancelModalOrder.id,
                    reason: cancelReasonInput.trim(),
                  });
                  if (ok) {
                    setCancelModalOrder(null);
                    setCancelReasonInput('');
                  }
                }}
              >
                Confirm Cancellation
              </WmsButton>
            </div>
          </div>
        )}
      </WmsDialog>

      {/* OWN DRIVER DISPATCH MODAL (SELECT REGISTERED WAREHOUSE DRIVER) */}
      <WmsDialog
        open={Boolean(inHouseDispatchOrder)}
        onClose={() => setInHouseDispatchOrder(null)}
        title={inHouseDispatchOrder ? `Own Driver Dispatch — #${inHouseDispatchOrder.orderNumber}` : 'Own Driver Dispatch'}
        subtitle="Select a registered warehouse driver. Order immediately appears in Driver Portal (/driver) for Customer OTP handover."
        maxWidthClass="max-w-md"
      >
        {inHouseDispatchOrder && (
          <div className="space-y-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Source Warehouse *</label>
              <select
                value={inHouseForm.sourceLocationId}
                onChange={(e) => {
                  const whId = e.target.value;
                  const drvs = getDriversForWh(whId);
                  const first = drvs[0];
                  setInHouseForm({
                    ...inHouseForm,
                    sourceLocationId: whId,
                    assignedDriverId: first?.id || '',
                    driverName: first?.name || '',
                    driverMobile: first?.phone || '',
                    vehicleNumber: first?.vehicleNo || '',
                  });
                }}
                className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
              >
                {warehouses.map((w: any) => (
                  <option key={w.id} value={w.id}>{w.name} ({w.tier})</option>
                ))}
              </select>
            </div>

            {selectedInHouseDrivers.length > 0 && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Registered Driver (Driver Portal)</label>
                <select
                  value={inHouseForm.assignedDriverId}
                  onChange={(e) => {
                    const drv = selectedInHouseDrivers.find((d: any) => d.id === e.target.value);
                    setInHouseForm({
                      ...inHouseForm,
                      assignedDriverId: e.target.value,
                      driverName: drv?.name || inHouseForm.driverName,
                      driverMobile: drv?.phone || inHouseForm.driverMobile,
                      vehicleNumber: drv?.vehicleNo || inHouseForm.vehicleNumber,
                    });
                  }}
                  className="w-full border border-emerald-300 bg-emerald-50/40 rounded-lg px-2.5 py-1.5 font-medium"
                >
                  <option value="">-- Choose Registered Driver --</option>
                  {selectedInHouseDrivers.map((d: any) => (
                    <option key={d.id} value={d.id}>
                      {d.name} • {d.vehicleNo || 'Fleet'} ({d.phone})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <input
              placeholder="Driver Name *"
              value={inHouseForm.driverName}
              onChange={(e) => setInHouseForm({ ...inHouseForm, driverName: e.target.value })}
              className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="Driver Phone"
                value={inHouseForm.driverMobile}
                onChange={(e) => setInHouseForm({ ...inHouseForm, driverMobile: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono"
              />
              <input
                placeholder="Vehicle Number *"
                value={inHouseForm.vehicleNumber}
                onChange={(e) => setInHouseForm({ ...inHouseForm, vehicleNumber: e.target.value.toUpperCase() })}
                className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono"
              />
            </div>
            <input
              placeholder="E-Way Bill Number (optional)"
              value={inHouseForm.ewayBillNo}
              onChange={(e) => setInHouseForm({ ...inHouseForm, ewayBillNo: e.target.value })}
              className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono"
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <WmsButton onClick={() => setInHouseDispatchOrder(null)}>Cancel</WmsButton>
              <WmsButton
                variant="success"
                onClick={async () => {
                  const r = await postAction({
                    action: 'DISPATCH_IN_HOUSE_ORDER',
                    orderId: inHouseDispatchOrder.id,
                    ...inHouseForm,
                  });
                  if (r?.challan) {
                    setInHouseDispatchOrder(null);
                    setPrintableChallan(r.challan);
                  }
                }}
              >
                Dispatch &amp; Send to Driver
              </WmsButton>
            </div>
          </div>
        )}
      </WmsDialog>

      {/* CHANNEL PARTNER DISPATCH MODAL */}
      <WmsDialog
        open={Boolean(carrierDispatchOrder)}
        onClose={() => setCarrierDispatchOrder(null)}
        title={carrierDispatchOrder ? `Channel Partner Shipping — #${carrierDispatchOrder.orderNumber}` : 'Channel Partner'}
        subtitle="Enter Waybill / Courier details. Until live tracking API is integrated, use 'Mark Delivered (Manual)' once delivered."
        maxWidthClass="max-w-md"
      >
        {carrierDispatchOrder && (
          <div className="space-y-3">
            <select
              value={carIdInput}
              onChange={(e) => setCarIdInput(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
            >
              {(portalData?.carriers || []).map((c: any) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input
              placeholder="AWB / Waybill Number (or auto)"
              value={awbInput}
              onChange={(e) => setAwbInput(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono"
            />
            <WmsButton
              variant="primary"
              className="w-full"
              onClick={async () => {
                const r = await postAction({
                  action: 'DISPATCH_CARRIER_ORDER',
                  orderId: carrierDispatchOrder.id,
                  carrierId: carIdInput,
                  awbNumber: awbInput,
                  generateCourierOtp: true,
                });
                if (r?.courierOtpCode) {
                  setCarrierDispatchOrder({
                    ...carrierDispatchOrder,
                    fulfillment: { ...carrierDispatchOrder.fulfillment, courierOtpCode: r.courierOtpCode },
                  });
                }
              }}
            >
              Save Waybill &amp; Generate Handover OTP
            </WmsButton>
            {carrierDispatchOrder.fulfillment?.courierOtpCode && (
              <div className="space-y-2 border-t border-slate-200 pt-2">
                <div className="font-mono text-emerald-700 font-semibold">
                  Courier Handover OTP: {carrierDispatchOrder.fulfillment.courierOtpCode}
                </div>
                <div className="flex gap-2">
                  <input
                    placeholder="Enter Handover OTP"
                    value={courierOtpInput}
                    onChange={(e) => setCourierOtpInput(e.target.value)}
                    className="flex-1 border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono"
                  />
                  <WmsButton
                    variant="success"
                    onClick={async () => {
                      const r = await postAction({
                        action: 'DISPATCH_CARRIER_ORDER',
                        orderId: carrierDispatchOrder.id,
                        otpCode: courierOtpInput,
                      });
                      if (r) setCarrierDispatchOrder(null);
                    }}
                  >
                    Confirm Dispatch
                  </WmsButton>
                </div>
              </div>
            )}
            <div className="flex justify-end"><WmsButton onClick={() => setCarrierDispatchOrder(null)}>Close</WmsButton></div>
          </div>
        )}
      </WmsDialog>

      {/* MANUAL MARK DELIVERED MODAL (CHANNEL PARTNER / POST OFFICE) */}
      <WmsDialog
        open={Boolean(manualDeliverOrder)}
        onClose={() => setManualDeliverOrder(null)}
        title={manualDeliverOrder ? `Confirm Channel Partner Delivery — #${manualDeliverOrder.orderNumber}` : 'Mark Delivered'}
        subtitle="Manual delivery confirmation for courier / postal shipments until live tracking API is connected."
        maxWidthClass="max-w-md"
      >
        {manualDeliverOrder && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await postAction({
                action: 'MARK_CARRIER_ORDER_DELIVERED',
                orderId: manualDeliverOrder.id,
                deliveryNote: manualDeliverNote || 'Verified delivered on partner tracking portal',
                deliveredBy: activeStaff?.name,
              });
              if (r) setManualDeliverOrder(null);
            }}
            className="space-y-3"
          >
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1">
              <div>Carrier: <strong>{manualDeliverOrder.fulfillment?.carrierName || 'Channel Partner'}</strong></div>
              <div>Waybill / AWB: <strong className="font-mono">{manualDeliverOrder.fulfillment?.awbNumber || '—'}</strong></div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tracking / Delivery Verification Note</label>
              <input
                type="text"
                placeholder="e.g. Checked Delhivery/India Post tracking — signed by customer"
                value={manualDeliverNote}
                onChange={(e) => setManualDeliverNote(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-1.5"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <WmsButton type="button" onClick={() => setManualDeliverOrder(null)}>Cancel</WmsButton>
              <WmsButton type="submit" variant="success">Mark Order Delivered</WmsButton>
            </div>
          </form>
        )}
      </WmsDialog>

      {/* RENTAL / SERVICE DRIVER DISPATCH MODAL */}
      <WmsDialog
        open={Boolean(taskDispatchModal)}
        onClose={() => setTaskDispatchModal(null)}
        title={taskDispatchModal ? `Dispatch ${taskDispatchModal.taskType} via Registered Driver` : 'Dispatch Task'}
        subtitle="Generates a 6-digit Customer OTP and assigns delivery to the selected Driver Portal (/driver)."
        maxWidthClass="max-w-md"
      >
        {taskDispatchModal && (
          <div className="space-y-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Assign Registered Driver</label>
              <select
                value={taskDriverId}
                onChange={(e) => setTaskDriverId(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-2.5 py-2 bg-white"
              >
                <option value="">Warehouse Fleet (Unassigned Driver)</option>
                {getDriversForWh(taskDispatchModal.task.assignedWarehouseId || warehouses[0]?.id).map((d: any) => (
                  <option key={d.id} value={d.id}>
                    {d.name} • {d.vehicleNo || 'Fleet'} ({d.phone})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <WmsButton onClick={() => setTaskDispatchModal(null)}>Cancel</WmsButton>
              <WmsButton
                variant="success"
                onClick={async () => {
                  const whId = taskDispatchModal.task.assignedWarehouseId || warehouses[0]?.id;
                  const drv = getDriversForWh(whId).find((d: any) => d.id === taskDriverId);
                  const r = await postAction({
                    action: 'DISPATCH_WAREHOUSE_TASK',
                    taskType: taskDispatchModal.taskType,
                    taskId: taskDispatchModal.task.id,
                    warehouseId: whId,
                    assignedDriverId: drv?.id,
                    driverName: drv?.name,
                    driverMobile: drv?.phone,
                    vehicleNumber: drv?.vehicleNo,
                  });
                  if (r) {
                    setTaskDispatchModal(null);
                    if (r.challan) setPrintableChallan(r.challan);
                  }
                }}
              >
                Confirm Dispatch &amp; Generate OTP
              </WmsButton>
            </div>
          </div>
        )}
      </WmsDialog>

      {/* TIMELINE MODAL */}
      <WmsDialog
        open={Boolean(timelineOrder)}
        onClose={() => setTimelineOrder(null)}
        title={timelineOrder ? `Order #${timelineOrder.orderNumber} Custody Timeline` : 'Timeline'}
        maxWidthClass="max-w-lg"
        closedby="any"
      >
        {timelineOrder && (
          <div className="space-y-2.5">
            {(timelineOrder.fulfillment?.legs || []).map((leg: any) => (
              <div key={leg.legIndex} className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1 text-xs">
                <div className="font-semibold text-slate-900">
                  Leg {leg.legIndex}: {leg.fromName} → {leg.toName}{' '}
                  <span className="ml-1 px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px]">{leg.status}</span>
                </div>
                {leg.transferNumber && <div>Transfer: {leg.transferNumber}</div>}
                {leg.challanNumber && <div className="font-mono">Challan: {leg.challanNumber}</div>}
                {leg.awbNumber && <div className="font-mono">Carrier: {leg.carrierName} • AWB: {leg.awbNumber}</div>}
              </div>
            ))}
            {timelineOrder.fulfillment?.carrierDeliveryNote && (
              <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                <strong>Delivery Confirmation:</strong> {timelineOrder.fulfillment.carrierDeliveryNote}
              </div>
            )}
          </div>
        )}
      </WmsDialog>

      {/* CREATE TEST ORDER MODAL */}
      <WmsDialog
        open={newOrderModalOpen}
        onClose={() => setNewOrderModalOpen(false)}
        title="Create Customer Order (with GPS Coordinates)"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3">
          <input placeholder="Customer Name" value={demoOrderForm.customerName} onChange={(e) => setDemoOrderForm({ ...demoOrderForm, customerName: e.target.value })} className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5" />
          <input placeholder="Customer Mobile" value={demoOrderForm.customerMobile} onChange={(e) => setDemoOrderForm({ ...demoOrderForm, customerMobile: e.target.value })} className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono" />
          <input placeholder="Address Line" value={demoOrderForm.addressLine} onChange={(e) => setDemoOrderForm({ ...demoOrderForm, addressLine: e.target.value })} className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5" />
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="District" value={demoOrderForm.district} onChange={(e) => setDemoOrderForm({ ...demoOrderForm, district: e.target.value })} className="border border-slate-200 rounded-lg px-2.5 py-1.5" />
            <input placeholder="Pincode" value={demoOrderForm.pincode} onChange={(e) => setDemoOrderForm({ ...demoOrderForm, pincode: e.target.value })} className="border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="GPS Latitude" value={demoOrderForm.latitude} onChange={(e) => setDemoOrderForm({ ...demoOrderForm, latitude: e.target.value })} className="border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono" />
            <input placeholder="GPS Longitude" value={demoOrderForm.longitude} onChange={(e) => setDemoOrderForm({ ...demoOrderForm, longitude: e.target.value })} className="border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono" />
          </div>
          <select
            value={`${demoOrderForm.productId}::${demoOrderForm.variantId}`}
            onChange={(e) => {
              const [pid, vid] = e.target.value.split('::');
              setDemoOrderForm({ ...demoOrderForm, productId: pid, variantId: vid });
            }}
            className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
          >
            {(portalData?.catalogVariants || []).map((cv: any) => (
              <option key={`${cv.productId}::${cv.variantId}`} value={`${cv.productId}::${cv.variantId}`}>
                {cv.productName} ({cv.variantName})
              </option>
            ))}
          </select>
          <input type="number" min={1} value={demoOrderForm.quantity} onChange={(e) => setDemoOrderForm({ ...demoOrderForm, quantity: Number(e.target.value) })} className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5" />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <WmsButton onClick={() => setNewOrderModalOpen(false)}>Cancel</WmsButton>
            <WmsButton
              variant="primary"
              onClick={async () => {
                const r = await postAction({ action: 'CREATE_DEMO_ORDER', ...demoOrderForm });
                if (r) setNewOrderModalOpen(false);
              }}
            >
              Create Order
            </WmsButton>
          </div>
        </div>
      </WmsDialog>

      {/* GPS ASSIGN MODAL FOR RENT PRODUCTS & RENT SERVICES */}
      <WmsDialog
        open={Boolean(taskAssignModal)}
        onClose={() => {
          setTaskAssignModal(null);
          setTaskOutOfStockConfirm(null);
        }}
        title={
          taskAssignModal
            ? `Assign ${taskAssignModal.taskType === 'RENTAL' ? 'Rent Equipment' : 'Rent Service'} Hub (GPS Ranked)`
            : 'Assign Hub'
        }
        subtitle={
          taskAssignModal
            ? `${taskAssignModal.task.equipmentName || taskAssignModal.task.serviceName || taskAssignModal.task.id} • Nearest hubs shown at top`
            : undefined
        }
        maxWidthClass="max-w-lg"
      >
        {taskAssignModal && (() => {
          const tLat = Number(taskAssignModal.task.latitude || taskAssignModal.task.gpsLatitude || 15.39);
          const tLng = Number(taskAssignModal.task.longitude || taskAssignModal.task.gpsLongitude || 75.15);
          const ranked = [...allWarehouses]
            .map((w: any) => {
              const dLat = ((Number(w.latitude || 15.3647) - tLat) * Math.PI) / 180;
              const dLng = ((Number(w.longitude || 75.124) - tLng) * Math.PI) / 180;
              const a =
                Math.sin(dLat / 2) ** 2 +
                Math.cos((tLat * Math.PI) / 180) *
                  Math.cos((Number(w.latitude || 15.3647) * Math.PI) / 180) *
                  Math.sin(dLng / 2) ** 2;
              const distKm = Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
              const rRow = rentalStocks.find(
                (rs: any) =>
                  rs.warehouseId === w.id &&
                  (rs.rentalProductId === taskAssignModal.task.rentalProductId ||
                    rs.rentalProductName === (taskAssignModal.task.equipmentName || taskAssignModal.task.productName))
              );
              const avail = rRow ? Math.max(0, rRow.onHand - rRow.rentedOut) : 0;
              return { w, distKm, avail };
            })
            .sort((a, b) => a.distKm - b.distKm);

          return (
            <div className="space-y-3 text-xs">
              {taskOutOfStockConfirm && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                  <div className="font-semibold text-amber-900">
                    {taskOutOfStockConfirm.warehouseName} does not have available stock (0 units). Do you still want to assign this rental booking?
                  </div>
                  <div className="flex justify-end gap-2">
                    <WmsButton size="sm" onClick={() => setTaskOutOfStockConfirm(null)}>
                      Cancel
                    </WmsButton>
                    <WmsButton
                      variant="primary"
                      size="sm"
                      onClick={async () => {
                        const r = await postAction({
                          action: 'ASSIGN_WAREHOUSE_TASK',
                          taskType: taskAssignModal.taskType,
                          taskId: taskAssignModal.task.id,
                          warehouseId: taskOutOfStockConfirm.warehouseId,
                          confirmOutOfStock: true,
                        });
                        if (r) {
                          setTaskOutOfStockConfirm(null);
                          setTaskAssignModal(null);
                        }
                      }}
                    >
                      Yes, Assign Anyway
                    </WmsButton>
                  </div>
                </div>
              )}

              <div className="space-y-2 max-h-80 overflow-y-auto">
                {ranked.map(({ w, distKm, avail }, idx) => (
                  <div
                    key={w.id}
                    className="p-3 rounded-xl border border-slate-200 hover:border-emerald-300 bg-white flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        {idx === 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold">
                            NEAREST #1
                          </span>
                        )}
                        <span>{w.name}</span>
                        <span className="text-[11px] font-normal text-slate-500">({distKm} km)</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {w.address || w.city || 'Karnataka'}
                      </div>
                      {taskAssignModal.taskType === 'RENTAL' && (
                        <div className={`text-[11px] font-semibold mt-1 ${avail > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {avail > 0 ? `Rental Stock Available: ${avail} unit(s)` : 'Out of Stock (0 units)'}
                        </div>
                      )}
                    </div>
                    <WmsButton
                      variant={taskAssignModal.taskType === 'RENTAL' && avail <= 0 ? 'secondary' : 'primary'}
                      size="sm"
                      onClick={async () => {
                        if (taskAssignModal.taskType === 'RENTAL' && avail <= 0) {
                          setTaskOutOfStockConfirm({ warehouseId: w.id, warehouseName: w.name });
                          return;
                        }
                        const r = await postAction({
                          action: 'ASSIGN_WAREHOUSE_TASK',
                          taskType: taskAssignModal.taskType,
                          taskId: taskAssignModal.task.id,
                          warehouseId: w.id,
                          confirmOutOfStock: true,
                        });
                        if (r) setTaskAssignModal(null);
                      }}
                    >
                      Assign
                    </WmsButton>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </WmsDialog>

      <DeliveryChallanModal challan={printableChallan} onClose={() => setPrintableChallan(null)} />
    </div>
  );
}
