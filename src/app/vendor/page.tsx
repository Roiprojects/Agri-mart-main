'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Store, Package, FileText, Truck, LogOut, RefreshCw, Lock, KeyRound } from 'lucide-react';
import { WmsButton } from '@/components/wms/WmsButton';
import { WmsLoadingState } from '@/components/wms/WmsLoadingState';

export default function VendorPortalPage() {
  const [directory, setDirectory] = useState<any[]>([]);
  const [vendorSession, setVendorSession] = useState<any>(null);
  const [portalState, setPortalState] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'PRODUCTS' | 'INVOICES' | 'ORDERS' | 'DISPATCHES'>('PRODUCTS');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [toast, setToast] = useState('');
  const [dispatchOrder, setDispatchOrder] = useState<any>(null);
  const [trackingNo, setTrackingNo] = useState('');
  const [carrierName, setCarrierName] = useState('');

  const loadVendorState = useCallback(async (vendorId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/vendor/portal?vendorId=${encodeURIComponent(vendorId)}`);
      const json = await res.json();
      if (json.success) {
        setPortalState(json);
        setVendorSession(json.vendor);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const savedId = typeof window !== 'undefined' ? window.localStorage.getItem('agrimart_vendor_id') : null;
    fetch('/api/vendor/portal')
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setDirectory(json.vendors || []);
      })
      .finally(() => {
        if (savedId) loadVendorState(savedId);
        else setLoading(false);
      });
  }, [loadVendorState]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const res = await fetch('/api/vendor/portal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'LOGIN', username, password }),
    });
    const json = await res.json();
    if (!json.success) {
      setLoginError(json.error || 'Login failed');
      return;
    }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('agrimart_vendor_id', json.vendor.id);
    }
    await loadVendorState(json.vendor.id);
  };

  const handleLogout = () => {
    setVendorSession(null);
    setPortalState(null);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('agrimart_vendor_id');
    }
  };

  if (loading && !vendorSession) {
    return (
      <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center p-6">
        <WmsLoadingState label="Loading Vendor Portal..." />
      </div>
    );
  }

  if (!vendorSession) {
    return (
      <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center p-4">
        <div className="bg-white border border-[#d2d6de] rounded-lg shadow-md w-full max-w-md p-6 space-y-5 text-xs">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-800">Vendor &amp; Supplier Portal</h1>
              <p className="text-[11px] text-slate-500">Sign in with your Vendor Portal Credentials</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Login Username / Email / Code *</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. supply@kisankraft-agro.in"
                className="w-full border border-[#d2d6de] rounded px-3 py-2 outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter vendor password"
                className="w-full border border-[#d2d6de] rounded px-3 py-2 outline-none focus:border-emerald-600"
              />
            </div>
            {loginError && (
              <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                {loginError}
              </div>
            )}
            <WmsButton type="submit" variant="primary" className="w-full justify-center py-2" icon={<Lock className="w-3.5 h-3.5" />}>
              Sign In to Vendor Portal
            </WmsButton>
          </form>
        </div>
      </div>
    );
  }

  const products = portalState?.products || [];
  const invoices = portalState?.invoices || [];
  const directOrders = portalState?.directOrders || [];
  const inboundDispatches = portalState?.inboundDispatches || [];

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-800 p-4 sm:p-6">
      <div className="max-w-[1400px] mx-auto space-y-4 text-xs">
        <header className="bg-white border border-[#d2d6de] rounded shadow-2xs p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-800">{vendorSession.name}</h1>
              <p className="text-[11px] text-slate-500">
                Code: <span className="font-mono">{vendorSession.code}</span> • Type: {vendorSession.vendorType || 'PROCUREMENT'} • GSTIN: {vendorSession.gstin || '—'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <WmsButton variant="secondary" size="sm" onClick={() => loadVendorState(vendorSession.id)} icon={<RefreshCw className="w-3.5 h-3.5" />}>
              Refresh
            </WmsButton>
            <WmsButton variant="danger" size="sm" onClick={handleLogout} icon={<LogOut className="w-3.5 h-3.5" />}>
              Sign Out
            </WmsButton>
          </div>
        </header>

        {toast && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded font-semibold">
            {toast}
          </div>
        )}

        <div className="bg-white border border-[#d2d6de] rounded shadow-2xs p-2 flex flex-wrap gap-2">
          {[
            { id: 'PRODUCTS', label: `Bound Products (${products.length})`, icon: Package },
            { id: 'INVOICES', label: `Supply Invoices & Stock-Ins (${invoices.length})`, icon: FileText },
            { id: 'ORDERS', label: `Direct Dispatch Orders (${directOrders.length})`, icon: Truck },
            { id: 'DISPATCHES', label: `From Warehouse (${inboundDispatches.length})`, icon: Truck },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded font-semibold cursor-pointer ${
                  tab === t.id ? 'bg-emerald-600 text-white' : 'bg-slate-50 text-slate-700 border border-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {tab === 'PRODUCTS' && (
          <div className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                  <th className="py-2.5 px-3 border-r border-[#e5e7eb]">SKU</th>
                  <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Product Name</th>
                  <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Price</th>
                  <th className="py-2.5 px-3">Dispatch Mode</th>
                </tr>
              </thead>
              <tbody>
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      No products bound to this vendor yet. Bind products in Admin or Warehouse Stock.
                    </td>
                  </tr>
                ) : (
                  products.map((p: any) => (
                    <tr key={p.id} className="border-b border-[#f0f0f0]">
                      <td className="py-2.5 px-3 border-r border-[#f0f0f0] font-mono text-[#2585be]">{p.sku}</td>
                      <td className="py-2.5 px-3 border-r border-[#f0f0f0] font-semibold">{p.name}</td>
                      <td className="py-2.5 px-3 border-r border-[#f0f0f0]">₹{Number(p.price || 0).toLocaleString('en-IN')}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold">
                          {p.fulfillmentMode || 'IN_HOUSE'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'INVOICES' && (
          <div className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                  <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Invoice #</th>
                  <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Date</th>
                  <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Product</th>
                  <th className="py-2.5 px-3 border-r border-[#e5e7eb] text-center">Qty</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No Stock-In invoices recorded for this vendor yet.
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv: any) => (
                    <tr key={inv.id} className="border-b border-[#f0f0f0]">
                      <td className="py-2.5 px-3 border-r border-[#f0f0f0] font-mono font-semibold text-[#2585be]">{inv.invoiceNumber || '—'}</td>
                      <td className="py-2.5 px-3 border-r border-[#f0f0f0]">{inv.invoiceDate || new Date(inv.createdAt).toLocaleDateString('en-IN')}</td>
                      <td className="py-2.5 px-3 border-r border-[#f0f0f0] font-semibold">{inv.productName} ({inv.variantName})</td>
                      <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-center font-bold text-emerald-700">+{inv.delta}</td>
                      <td className="py-2.5 px-3 text-right">{inv.invoiceAmount ? `₹${Number(inv.invoiceAmount).toLocaleString('en-IN')}` : '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'ORDERS' && (
          <div className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                  <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Order #</th>
                  <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Customer</th>
                  <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {directOrders.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      No direct-dispatch orders found for your bound products.
                    </td>
                  </tr>
                ) : (
                  directOrders.map((o: any) => (
                    <tr key={o.id} className="border-b border-[#f0f0f0]">
                      <td className="py-2.5 px-3 border-r border-[#f0f0f0] font-mono font-semibold text-[#2585be]">#{o.orderNumber}</td>
                      <td className="py-2.5 px-3 border-r border-[#f0f0f0]">{o.shippingAddress?.fullName || 'Customer'} ({o.shippingAddress?.pincode})</td>
                      <td className="py-2.5 px-3 border-r border-[#f0f0f0]">{o.status}</td>
                      <td className="py-2.5 px-3 text-right">
                        <WmsButton
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setCarrierName('');
                            setTrackingNo('');
                            setDispatchOrder(o);
                          }}
                        >
                          Dispatch Direct
                        </WmsButton>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'DISPATCHES' && (
          <div className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                  <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Dispatch / Challan #</th>
                  <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Type &amp; Source Warehouse</th>
                  <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Items</th>
                  <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Transport</th>
                  <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {inboundDispatches.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No outbound shipments or returns dispatched from Agri-Mart Warehouses yet.
                    </td>
                  </tr>
                ) : (
                  inboundDispatches.map((d: any) => (
                    <tr key={d.id} className="border-b border-[#f0f0f0]">
                      <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                        <div className="font-mono font-semibold text-[#2585be]">{d.dispatchNumber}</div>
                        <div className="font-mono text-[10px] text-slate-500">Challan: {d.challanNumber}</div>
                      </td>
                      <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${d.dispatchType === 'RETURN_TO_VENDOR' ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-blue-50 text-blue-700 border border-blue-200'}`}>
                          {d.dispatchType === 'RETURN_TO_VENDOR' ? 'Return (RTV)' : 'B2B Outbound'}
                        </span>
                        <div className="font-semibold text-slate-800 mt-1">{d.sourceWarehouseName}</div>
                      </td>
                      <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                        {(d.items || []).map((it: any) => (
                          <div key={it.id} className="text-[11px]">
                            <strong>{it.productName}</strong> ({it.variantName}) × <strong>{it.quantity}</strong>
                          </div>
                        ))}
                      </td>
                      <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-[11px]">
                        {d.transportMethod === 'OWN_VEHICLE'
                          ? `${d.driverName || 'Driver'} • ${d.vehicleNumber || 'Own Vehicle'}`
                          : `${d.carrierName || 'Courier'} • ${d.waybillNumber || ''}`}
                      </td>
                      <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${d.status === 'DELIVERED' ? 'bg-emerald-50 text-emerald-700' : d.status === 'CANCELLED' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>
                          {d.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {d.status === 'DISPATCHED' ? (
                          <WmsButton
                            variant="success"
                            size="sm"
                            onClick={async () => {
                              const res = await fetch('/api/vendor/portal', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  action: 'CONFIRM_VENDOR_RECEIPT',
                                  vendorId: vendorSession.id,
                                  dispatchId: d.id,
                                }),
                              });
                              const json = await res.json();
                              if (json.success) {
                                setToast(json.message);
                                loadVendorState(vendorSession.id);
                              }
                            }}
                          >
                            Acknowledge Receipt
                          </WmsButton>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {dispatchOrder && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-md p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-800">Dispatch Order #{dispatchOrder.orderNumber}</h3>
              <input placeholder="Courier / Transport Name" value={carrierName} onChange={(e) => setCarrierName(e.target.value)} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Waybill / Tracking Number *" value={trackingNo} onChange={(e) => setTrackingNo(e.target.value)} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <div className="flex justify-end gap-2 pt-2">
                <WmsButton onClick={() => setDispatchOrder(null)}>Cancel</WmsButton>
                <WmsButton
                  variant="primary"
                  onClick={async () => {
                    const res = await fetch('/api/vendor/portal', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        action: 'DISPATCH_VENDOR_ORDER',
                        vendorId: vendorSession.id,
                        orderId: dispatchOrder.id,
                        carrierName,
                        trackingNumber: trackingNo,
                      }),
                    });
                    const json = await res.json();
                    if (json.success) {
                      setToast(json.message);
                      setDispatchOrder(null);
                      loadVendorState(vendorSession.id);
                    }
                  }}
                >
                  Confirm Dispatch
                </WmsButton>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
