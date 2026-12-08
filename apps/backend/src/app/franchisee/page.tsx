'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Store,
  Package,
  Send,
  Inbox,
  Truck,
  LogOut,
  RefreshCw,
  Search,
  Plus,
  CheckCircle2,
  XCircle,
  KeyRound,
  Warehouse,
} from 'lucide-react';
import { WmsButton } from '@/components/wms/WmsButton';
import { WmsBadge } from '@/components/wms/WmsBadge';
import { WmsEmptyState } from '@/components/wms/WmsEmptyState';
import { WmsLoadingState } from '@/components/wms/WmsLoadingState';

type FranchiseeTab = 'catalog' | 'requests' | 'incoming' | 'orders';

export default function GlobalFranchiseePortalPage() {
  const [session, setSession] = useState<{
    staff: any;
    assignedFranchisees: any[];
    activeFranchisee: any;
  } | null>(null);
  const [directory, setDirectory] = useState<any[]>([]);
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [portalState, setPortalState] = useState<any>(null);
  const [loadingState, setLoadingState] = useState(false);
  const [activeTab, setActiveTab] = useState<FranchiseeTab>('catalog');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Request Stock (STR) Modal — Simple Paid / Unpaid tag (NO wallet)
  const [requestModal, setRequestModal] = useState<{
    targetWarehouseId: string;
    paymentTag: 'PAID' | 'UNPAID';
    notes: string;
    items: {
      productId: string;
      variantId: string;
      productName: string;
      variantName: string;
      sku: string;
      requestedQty: number;
    }[];
  } | null>(null);

  // Simple Franchisee Stock In (or One-Time Opening Stock) Modal
  const [stockInModal, setStockInModal] = useState<{
    productId: string;
    variantId: string;
    productName: string;
    variantName: string;
    sku: string;
    openingStockSet: boolean;
    isOpening: boolean;
    quantity: number;
    note: string;
  } | null>(null);

  // Simple Franchisee Direct / Walk-in Sale Stock-Out Modal
  const [saleModal, setSaleModal] = useState<{
    productId: string;
    variantId: string;
    productName: string;
    variantName: string;
    sku: string;
    available: number;
    quantity: number;
    customerName: string;
    note: string;
  } | null>(null);

  // Receive & Delivery OTP Modals
  const [receiveModal, setReceiveModal] = useState<{ transfer: any; group: any } | null>(null);
  const [recvCounts, setRecvCounts] = useState<Record<string, { goodQty: number; damagedQty: number }>>({});
  const [recvOtpInput, setRecvOtpInput] = useState('');
  const [recvSignedFile, setRecvSignedFile] = useState('');
  const [recvNotes, setRecvNotes] = useState('');

  const [deliveryOtpModal, setDeliveryOtpModal] = useState<any>(null);
  const [custOtpInput, setCustOtpInput] = useState('');

  const notify = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  useEffect(() => {
    fetch('/api/franchisee/portal')
      .then((r) => r.json())
      .then((j) => {
        if (j.success && j.directory) setDirectory(j.directory);
      })
      .catch(() => {});
  }, []);

  const loadFranchiseeState = useCallback(async (franchiseeId: string) => {
    setLoadingState(true);
    try {
      const res = await fetch(`/api/franchisee/portal?franchiseeId=${encodeURIComponent(franchiseeId)}`);
      const json = await res.json();
      if (json.success) {
        setPortalState(json);
      } else {
        notify('err', json.error || 'Failed to load franchisee data');
      }
    } catch (err: any) {
      notify('err', err.message || 'Network error');
    } finally {
      setLoadingState(false);
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      const res = await fetch('/api/franchisee/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'LOGIN', loginId, password }),
      });
      const json = await res.json();
      if (!json.success) {
        notify('err', json.error || 'Login failed');
        return;
      }
      setSession({
        staff: json.staff,
        assignedFranchisees: json.assignedFranchisees,
        activeFranchisee: json.activeFranchisee,
      });
      if (json.activeFranchisee?.id) {
        await loadFranchiseeState(json.activeFranchisee.id);
      }
    } catch (err: any) {
      notify('err', err.message || 'Login error');
    } finally {
      setAuthLoading(false);
    }
  };

  const postWarehouseAction = async (payload: any) => {
    try {
      const res = await fetch('/api/warehouse/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.success) {
        notify('err', json.error || 'Action failed');
        return null;
      }
      if (json.message) notify('ok', json.message);
      if (session?.activeFranchisee?.id) {
        await loadFranchiseeState(session.activeFranchisee.id);
      }
      return json;
    } catch (err: any) {
      notify('err', err.message || 'Request failed');
      return null;
    }
  };

  const openQuickRequest = (cv?: any) => {
    const sources = portalState?.supplySources || portalState?.linkedWarehouses || portalState?.warehouses || [];
    const targetVar = cv || portalState?.catalogVariants?.[0];
    setRequestModal({
      targetWarehouseId: sources[0]?.id || '',
      paymentTag: 'UNPAID',
      notes: '',
      items: targetVar
        ? [
            {
              productId: targetVar.productId,
              variantId: targetVar.variantId,
              productName: targetVar.productName,
              variantName: targetVar.variantName,
              sku: targetVar.sku,
              requestedQty: 10,
            },
          ]
        : [],
    });
  };

  const submitStockRequest = async () => {
    if (!requestModal || !session?.activeFranchisee) return;
    try {
      const res = await fetch('/api/franchisee/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE_STOCK_REQUEST',
          franchiseeId: session.activeFranchisee.id,
          targetWarehouseId: requestModal.targetWarehouseId,
          requestedByUserId: session.staff.id,
          requestedByName: session.staff.name,
          paymentTag: requestModal.paymentTag,
          items: requestModal.items,
          notes: requestModal.notes,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        notify('err', json.error || 'Failed to submit STR');
        return;
      }
      notify('ok', json.message);
      setRequestModal(null);
      await loadFranchiseeState(session.activeFranchisee.id);
    } catch (err: any) {
      notify('err', err.message || 'Request error');
    }
  };

  const submitFranchiseeStockIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockInModal || !session?.activeFranchisee) return;
    try {
      const res = await fetch('/api/franchisee/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'FRANCHISEE_STOCK_IN',
          franchiseeId: session.activeFranchisee.id,
          productId: stockInModal.productId,
          variantId: stockInModal.variantId,
          productName: stockInModal.productName,
          variantName: stockInModal.variantName,
          sku: stockInModal.sku,
          quantity: stockInModal.quantity,
          isOpening: stockInModal.isOpening,
          note: stockInModal.note,
          performedBy: session.staff.name,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        notify('err', json.error || 'Stock In failed');
        return;
      }
      notify('ok', json.message);
      setStockInModal(null);
      await loadFranchiseeState(session.activeFranchisee.id);
    } catch (err: any) {
      notify('err', err.message || 'Stock In error');
    }
  };

  const submitFranchiseeDirectSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleModal || !session?.activeFranchisee) return;
    try {
      const res = await fetch('/api/franchisee/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RECORD_FRANCHISEE_SALE',
          franchiseeId: session.activeFranchisee.id,
          productId: saleModal.productId,
          variantId: saleModal.variantId,
          productName: saleModal.productName,
          variantName: saleModal.variantName,
          sku: saleModal.sku,
          quantity: saleModal.quantity,
          customerName: saleModal.customerName,
          note: saleModal.note,
          performedBy: session.staff.name,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        notify('err', json.error || 'Direct sale failed');
        return;
      }
      notify('ok', json.message);
      setSaleModal(null);
      await loadFranchiseeState(session.activeFranchisee.id);
    } catch (err: any) {
      notify('err', err.message || 'Direct sale error');
    }
  };

  // ==================== LOGIN SCREEN ====================
  if (!session) {
    return (
      <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center p-4">
        {toast && (
          <div className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded border shadow-lg text-xs font-medium flex items-center gap-2 ${toast.type === 'ok' ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-rose-50 border-rose-300 text-rose-800'}`}>
            {toast.type === 'ok' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
            <span>{toast.text}</span>
          </div>
        )}

        <div className="w-full max-w-md bg-white border border-[#d2d6de] rounded shadow-sm p-6 space-y-5">
          <div className="flex items-center gap-3 border-b border-[#e5e7eb] pb-4">
            <div className="p-2.5 rounded bg-[#e8f4fa] border border-[#b8dcf0] text-[#2585be]">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-800">Franchisee &amp; Local Hub Portal</h1>
              <p className="text-xs text-slate-500">Sign in with your User ID &amp; Password to manage your stock, requests &amp; orders</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">User ID (Email or Mobile)</label>
              <input
                type="text"
                required
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="Enter your User ID / Email / Mobile"
                className="w-full border border-[#d2d6de] rounded px-3 py-2 text-slate-800 outline-none focus:border-[#3c8dbc]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full border border-[#d2d6de] rounded px-3 py-2 text-slate-800 outline-none focus:border-[#3c8dbc]"
              />
            </div>
            <WmsButton type="submit" variant="primary" loading={authLoading} className="w-full py-2" icon={<KeyRound className="w-3.5 h-3.5" />}>
              Sign In to Franchisee Portal
            </WmsButton>
          </form>
        </div>
      </div>
    );
  }

  // ==================== AUTHENTICATED FRANCHISEE DASHBOARD ====================
  const stocks = portalState?.stocks || [];
  const stockRequests = portalState?.stockRequests || [];
  const incomingTransfers = portalState?.incomingTransfers || [];
  const orders = portalState?.orders || [];
  const catalogVariants = (portalState?.catalogVariants || []).filter((cv: any) => {
    if (categoryFilter !== 'ALL' && cv.categoryId !== categoryFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        cv.productName.toLowerCase().includes(q) ||
        cv.variantName.toLowerCase().includes(q) ||
        cv.sku.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const pendingIncomingCount = incomingTransfers.filter((x: any) => x.group.status !== 'RECEIVED').length;

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-800 p-4 sm:p-6">
      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded border shadow-lg text-xs font-medium flex items-center gap-2 ${toast.type === 'ok' ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-rose-50 border-rose-300 text-rose-800'}`}>
          {toast.type === 'ok' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="max-w-[1500px] mx-auto space-y-4">
        {/* Header */}
        <header className="bg-white border border-[#d2d6de] rounded shadow-2xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded bg-[#e8f4fa] border border-[#b8dcf0] text-[#2585be]">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-800">
                {session.activeFranchisee?.name || 'Franchisee Portal'}
              </h1>
              <p className="text-xs text-slate-500">
                Signed in as <strong>{session.staff.name}</strong> ({session.staff.email || session.staff.mobile}) • Scoped to your location data
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {session.assignedFranchisees.length > 1 && (
              <select
                value={session.activeFranchisee?.id}
                onChange={(e) => {
                  const next = session.assignedFranchisees.find((f) => f.id === e.target.value);
                  if (next) {
                    setSession({ ...session, activeFranchisee: next });
                    loadFranchiseeState(next.id);
                  }
                }}
                className="border border-[#d2d6de] rounded px-2.5 py-1.5 text-xs bg-white"
              >
                {session.assignedFranchisees.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            )}

            <WmsButton variant="primary" size="md" onClick={() => openQuickRequest()} icon={<Send className="w-3.5 h-3.5" />}>
              Request Stock from Warehouse
            </WmsButton>

            <WmsButton
              variant="secondary"
              size="md"
              loading={loadingState}
              onClick={() => loadFranchiseeState(session.activeFranchisee.id)}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Refresh
            </WmsButton>

            <WmsButton
              variant="danger"
              size="md"
              onClick={() => {
                setSession(null);
                setPortalState(null);
                setPassword('');
              }}
              icon={<LogOut className="w-3.5 h-3.5" />}
            >
              Sign Out
            </WmsButton>
          </div>
        </header>

        {/* Navigation Bar */}
        <nav className="bg-white border border-[#d2d6de] rounded shadow-2xs p-2 flex flex-wrap gap-1.5">
          {[
            { id: 'catalog', label: '01. All Products & My Stock', icon: Package, count: catalogVariants.length },
            { id: 'requests', label: '02. My Stock Requests', icon: Send, count: stockRequests.length },
            { id: 'incoming', label: '03. Incoming from Warehouse', icon: Inbox, count: pendingIncomingCount },
            { id: 'orders', label: '04. My Orders & Deliveries', icon: Truck, count: orders.length },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as FranchiseeTab)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded text-xs font-semibold transition cursor-pointer ${
                  active ? 'bg-[#2585be] text-white' : 'bg-[#f4f6f9] text-slate-700 border border-[#e5e7eb] hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                <WmsBadge count={tab.count} active={active} />
              </button>
            );
          })}
        </nav>

        {loadingState && !portalState ? (
          <WmsLoadingState label="Loading your franchisee data..." />
        ) : (
          <>
            {/* TAB 1: ALL PRODUCTS & MY STOCK */}
            {activeTab === 'catalog' && (
              <div className="space-y-4">
                <div className="bg-white border border-[#d2d6de] rounded shadow-2xs p-3 flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search all products, variants, or SKU..."
                      className="w-full border border-[#d2d6de] rounded pl-8 pr-2.5 py-1.5 text-xs outline-none"
                    />
                  </div>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="border border-[#d2d6de] rounded px-2.5 py-1.5 text-xs bg-white"
                  >
                    <option value="ALL">All Categories</option>
                    {(portalState?.categories || []).map((c: any) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                          <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Product &amp; Variant</th>
                          <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Category</th>
                          <th className="py-2.5 px-3 border-r border-[#e5e7eb]">SKU</th>
                          <th className="py-2.5 px-3 border-r border-[#e5e7eb] text-center">My On Hand</th>
                          <th className="py-2.5 px-3 border-r border-[#e5e7eb] text-center">Reserved</th>
                          <th className="py-2.5 px-3 border-r border-[#e5e7eb] text-center">Available</th>
                          <th className="py-2.5 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {catalogVariants.map((cv: any) => {
                          const row = stocks.find((s: any) => s.productId === cv.productId && s.variantId === cv.variantId);
                          const onHand = row?.onHand || 0;
                          const reserved = row?.reserved || 0;
                          const available = Math.max(0, onHand - reserved);
                          return (
                            <tr key={`${cv.productId}-${cv.variantId}`} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                              <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                                <div className="font-semibold text-slate-800">{cv.productName}</div>
                                <div className="text-[11px] text-slate-500">{cv.variantName}</div>
                              </td>
                              <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-slate-600">{cv.categoryName}</td>
                              <td className="py-2.5 px-3 border-r border-[#f0f0f0] font-mono text-slate-600">{cv.sku}</td>
                              <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-center font-semibold">{onHand}</td>
                              <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-center text-amber-600">{reserved}</td>
                              <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-center">
                                <span className={`font-bold ${available === 0 ? 'text-[#dd4b39]' : 'text-[#00a65a]'}`}>
                                  {available === 0 ? '0 (Empty)' : available}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <WmsButton
                                    variant="success"
                                    size="sm"
                                    onClick={() =>
                                      setStockInModal({
                                        productId: cv.productId,
                                        variantId: cv.variantId,
                                        productName: cv.productName,
                                        variantName: cv.variantName,
                                        sku: cv.sku,
                                        openingStockSet: Boolean(row?.openingStockSet),
                                        isOpening: false,
                                        quantity: 10,
                                        note: '',
                                      })
                                    }
                                    icon={<Plus className="w-3 h-3" />}
                                  >
                                    Stock In
                                  </WmsButton>
                                  <WmsButton
                                    variant="secondary"
                                    size="sm"
                                    disabled={available <= 0}
                                    onClick={() =>
                                      setSaleModal({
                                        productId: cv.productId,
                                        variantId: cv.variantId,
                                        productName: cv.productName,
                                        variantName: cv.variantName,
                                        sku: cv.sku,
                                        available,
                                        quantity: 1,
                                        customerName: '',
                                        note: '',
                                      })
                                    }
                                  >
                                    Direct Sale
                                  </WmsButton>
                                  <WmsButton variant="primary" size="sm" onClick={() => openQuickRequest(cv)}>
                                    Request STR
                                  </WmsButton>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: MY STOCK REQUESTS & PEER REQUESTS */}
            {activeTab === 'requests' && (
              <div className="space-y-4">
                {/* Incoming Requests from Nearby Franchisees */}
                {(portalState?.incomingRequests || []).length > 0 && (
                  <div className="bg-white border border-[#d2d6de] rounded shadow-2xs p-4 space-y-2.5 text-xs">
                    <h3 className="text-sm font-semibold text-slate-800">
                      Incoming Stock Requests from Nearby Franchisees ({(portalState?.incomingRequests || []).filter((r: any) => r.status === 'PENDING').length} Pending)
                    </h3>
                    {(portalState?.incomingRequests || []).map((req: any) => (
                      <div key={req.id} className="bg-[#f4f6f9] border border-[#e5e7eb] rounded p-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-semibold text-[#2585be]">{req.requestNumber}</span>
                            <span>From Nearby Franchisee: <strong>{req.franchiseeName}</strong></span>
                            <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-semibold">{req.status}</span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {req.items.map((it: any, idx: number) => (
                              <span key={idx} className="bg-white border border-[#d2d6de] px-2 py-0.5 rounded">
                                {it.productName} ({it.variantName}) × <strong>{it.requestedQty}</strong>
                              </span>
                            ))}
                          </div>
                        </div>
                        {req.status === 'PENDING' && (
                          <div className="flex items-center gap-2">
                            <WmsButton
                              variant="success"
                              size="sm"
                              onClick={() =>
                                postWarehouseAction({
                                  action: 'APPROVE_STOCK_REQUEST',
                                  requestId: req.id,
                                  approvedBy: session.staff.name,
                                  warehouseNote: `Approved by nearby franchisee ${session.activeFranchisee?.name}`,
                                })
                              }
                            >
                              Approve &amp; Prepare
                            </WmsButton>
                            <WmsButton
                              variant="danger"
                              size="sm"
                              onClick={() =>
                                postWarehouseAction({
                                  action: 'REJECT_STOCK_REQUEST',
                                  requestId: req.id,
                                  warehouseNote: `Rejected by ${session.activeFranchisee?.name}`,
                                })
                              }
                            >
                              Reject
                            </WmsButton>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {stockRequests.length === 0 ? (
                  <WmsEmptyState
                    title="No stock requests sent yet"
                    description="If any product is empty or low, click Request Stock to ask Main HQ, a Sub-Warehouse, or a Nearby Franchisee."
                    action={<WmsButton variant="primary" size="sm" onClick={() => openQuickRequest()}>New Stock Request</WmsButton>}
                  />
                ) : (
                  stockRequests.map((req: any) => {
                    const tierLabel =
                      req.sourceTier === 'MAIN'
                        ? 'MAIN HQ'
                        : req.sourceTier === 'FRANCHISEE'
                        ? 'NEARBY FRANCHISEE'
                        : 'SUB-WAREHOUSE';
                    return (
                      <div key={req.id} className="bg-white border border-[#d2d6de] rounded shadow-2xs p-4 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-semibold text-[#2585be]">{req.requestNumber}</span>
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
                            <span className="px-1.5 py-0.5 rounded bg-[#e8f4fa] border border-[#b8dcf0] text-[#1f72a3] text-[10px] font-semibold">
                              Origin: {tierLabel}
                            </span>
                            <span>
                              Requested from: <strong>{req.targetWarehouseName}</strong>
                            </span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              req.status === 'PENDING' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                              req.status === 'REJECTED' ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                              'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}>
                              {req.status}
                            </span>
                            {req.linkedTransferNumber && (
                              <span className="font-mono text-[#00a65a] font-semibold">
                                Transfer: {req.linkedTransferNumber} (From {tierLabel}: {req.targetWarehouseName})
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-500">Requested by {req.requestedByName}</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {req.items.map((it: any, idx: number) => (
                            <span key={idx} className="bg-[#f4f6f9] border border-[#e5e7eb] px-2 py-0.5 rounded">
                              {it.productName} ({it.variantName}) × <strong>{it.requestedQty}</strong>
                            </span>
                          ))}
                        </div>
                        {req.warehouseNote && (
                          <div className="bg-[#e8f4fa] border border-[#b8dcf0] rounded px-3 py-1.5 text-[#1f72a3]">
                            <strong>Response from {req.targetWarehouseName} ({tierLabel}):</strong> {req.warehouseNote}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* TAB 3: INCOMING FROM WAREHOUSE */}
            {activeTab === 'incoming' && (
              <div className="space-y-3">
                {incomingTransfers.length === 0 ? (
                  <WmsEmptyState
                    title="No incoming shipments from warehouse"
                    description="Approved stock requests and order shipments dispatched to your franchisee will appear here."
                  />
                ) : (
                  incomingTransfers.map(({ transfer: t, group: g }: any) => (
                    <div key={g.id} className="bg-white border border-[#d2d6de] rounded shadow-2xs p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-[#2585be]">{t.transferNumber}</span>
                          <span>From: <strong>{t.sourceWarehouseName}</strong></span>
                          <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-semibold">{g.status}</span>
                        </div>
                        <div className="text-slate-600">
                          {g.items.map((it: any) => `${it.productName} (${it.variantName}) × ${it.packedQty}`).join(', ')}
                        </div>
                      </div>
                      {g.status === 'IN_TRANSIT' && (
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
                            setRecvOtpInput('');
                            setRecvSignedFile(g.challan?.signedCopyAttachment || '');
                            setRecvNotes('');
                            setReceiveModal({ transfer: t, group: g });
                          }}
                        >
                          Receive &amp; Verify OTP
                        </WmsButton>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB 4: MY ORDERS & DELIVERIES */}
            {activeTab === 'orders' && (
              <div className="space-y-3">
                {orders.length === 0 ? (
                  <WmsEmptyState
                    title="No customer orders assigned to your franchisee"
                    description="Only orders routed to your franchisee appear here."
                  />
                ) : (
                  orders.map((o: any) => {
                    const ful = o.fulfillment;
                    return (
                      <div key={o.id} className="bg-white border border-[#d2d6de] rounded shadow-2xs p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="font-mono font-semibold text-[#2585be] mr-2">#{o.orderNumber}</span>
                          <strong className="text-slate-800">{o.shippingAddress?.fullName}</strong>
                          <span className="text-slate-500 ml-2">• {o.shippingAddress?.addressLine}</span>
                          <span className="ml-2 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                            {ful.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {ful.status === 'READY_FOR_DELIVERY' && (
                            <WmsButton
                              variant="primary"
                              size="sm"
                              onClick={() =>
                                postWarehouseAction({
                                  action: 'MARK_OUT_FOR_DELIVERY',
                                  orderId: o.id,
                                  staffId: session.staff.id,
                                  staffName: session.staff.name,
                                })
                              }
                            >
                              Mark Out for Delivery
                            </WmsButton>
                          )}
                          {ful.status === 'OUT_FOR_DELIVERY' && (
                            <WmsButton
                              variant="success"
                              size="sm"
                              onClick={() => {
                                setCustOtpInput('');
                                setDeliveryOtpModal(o);
                              }}
                            >
                              Enter Customer OTP
                            </WmsButton>
                          )}
                          {ful.status === 'DELIVERED' && (
                            <span className="font-semibold text-[#00a65a]">Delivered • {ful.deliveryReceiptNumber}</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Request Stock (STR) Modal — Simple Paid / Unpaid Tag */}
      {requestModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-slate-800">Create Stock Request — STR (Warehouse / Nearby Hub)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Target Supply Source</label>
                <select
                  value={requestModal.targetWarehouseId}
                  onChange={(e) => setRequestModal({ ...requestModal, targetWarehouseId: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5"
                >
                  {(portalState?.supplySources || portalState?.linkedWarehouses || []).map((src: any) => {
                    const tag =
                      src.tier === 'MAIN'
                        ? 'MAIN HQ'
                        : src.tier === 'FRANCHISEE'
                        ? 'NEARBY FRANCHISEE'
                        : 'SUB-WAREHOUSE';
                    return (
                      <option key={src.id} value={src.id}>
                        [{tag}] {src.name} {src.distanceKm ? `(${src.distanceKm} km)` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Payment Status Tag</label>
                <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-lg">
                  {(['UNPAID', 'PAID'] as const).map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setRequestModal({ ...requestModal, paymentTag: tag })}
                      className={`py-1 rounded-md text-xs font-semibold cursor-pointer ${
                        requestModal.paymentTag === tag
                          ? tag === 'PAID'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-500 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="space-y-2">
              {requestModal.items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={`${it.productId}::${it.variantId}`}
                    onChange={(e) => {
                      const [pid, vid] = e.target.value.split('::');
                      const cv = portalState?.catalogVariants?.find((c: any) => c.productId === pid && c.variantId === vid);
                      if (!cv) return;
                      const copy = [...requestModal.items];
                      copy[idx] = { ...copy[idx], productId: cv.productId, variantId: cv.variantId, productName: cv.productName, variantName: cv.variantName, sku: cv.sku };
                      setRequestModal({ ...requestModal, items: copy });
                    }}
                    className="col-span-8 border border-[#d2d6de] rounded px-2 py-1.5"
                  >
                    {(portalState?.catalogVariants || []).map((cv: any) => (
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
                      const copy = [...requestModal.items];
                      copy[idx].requestedQty = Number(e.target.value);
                      setRequestModal({ ...requestModal, items: copy });
                    }}
                    className="col-span-4 border border-[#d2d6de] rounded px-2 py-1.5"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  const first = portalState?.catalogVariants?.[0];
                  if (!first) return;
                  setRequestModal({
                    ...requestModal,
                    items: [
                      ...requestModal.items,
                      { productId: first.productId, variantId: first.variantId, productName: first.productName, variantName: first.variantName, sku: first.sku, requestedQty: 5 },
                    ],
                  });
                }}
                className="text-[#2585be] hover:underline font-semibold cursor-pointer"
              >
                + Add Another Product
              </button>
            </div>
            <input
              placeholder="Note to warehouse (e.g. Stock is empty, please send urgently)"
              value={requestModal.notes}
              onChange={(e) => setRequestModal({ ...requestModal, notes: e.target.value })}
              className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
            />
            <div className="flex justify-end gap-2 pt-2">
              <WmsButton onClick={() => setRequestModal(null)}>Cancel</WmsButton>
              <WmsButton variant="primary" onClick={submitStockRequest}>Send Request to Warehouse</WmsButton>
            </div>
          </div>
        </div>
      )}

      {/* Receive Modal */}
      {receiveModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-lg p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-slate-800">Receive Shipment {receiveModal.transfer.transferNumber}</h3>
            {receiveModal.group.items.map((it: any) => {
              const rem = Math.max(0, it.packedQty - (it.receivedGoodQty + it.receivedDamagedQty));
              const cur = recvCounts[it.id] || { goodQty: rem, damagedQty: 0 };
              return (
                <div key={it.id} className="bg-[#f4f6f9] p-2.5 rounded border border-[#e5e7eb] flex items-center justify-between gap-2">
                  <div><strong>{it.productName}</strong> ({it.variantName})</div>
                  <div className="flex items-center gap-2">
                    <input type="number" min={0} max={rem} value={cur.goodQty} onChange={(e) => setRecvCounts({ ...recvCounts, [it.id]: { ...cur, goodQty: Number(e.target.value) } })} className="w-16 border border-[#d2d6de] rounded px-2 py-1 bg-white" />
                    <input type="number" min={0} max={rem} value={cur.damagedQty} onChange={(e) => setRecvCounts({ ...recvCounts, [it.id]: { ...cur, damagedQty: Number(e.target.value) } })} className="w-16 border border-[#d2d6de] rounded px-2 py-1 bg-white" />
                  </div>
                </div>
              );
            })}
            <input type="file" accept="image/*,.pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) setRecvSignedFile(f.name); }} />
            <div className="flex items-center gap-2">
              <WmsButton
                variant="primary"
                size="sm"
                onClick={async () => {
                  const r = await postWarehouseAction({
                    action: 'REQUEST_RECEIPT_OTP',
                    transferId: receiveModal.transfer.id,
                    groupId: receiveModal.group.id,
                    receiverUserId: session.staff.id,
                  });
                  if (r?.receiptOtpCode) setReceiveModal({ ...receiveModal, group: { ...receiveModal.group, receiptOtpCode: r.receiptOtpCode } });
                }}
              >
                Request Receipt OTP
              </WmsButton>
              {receiveModal.group.receiptOtpCode && <span className="font-mono text-[#00a65a] font-semibold">OTP: {receiveModal.group.receiptOtpCode}</span>}
              <input placeholder="Enter OTP" value={recvOtpInput} onChange={(e) => setRecvOtpInput(e.target.value)} className="border border-[#d2d6de] rounded px-2 py-1 w-28" />
            </div>
            <div className="flex justify-end gap-2">
              <WmsButton onClick={() => setReceiveModal(null)}>Close</WmsButton>
              <WmsButton
                variant="success"
                onClick={async () => {
                  const counts = Object.entries(recvCounts).map(([lineId, val]) => ({ lineId, ...val }));
                  const r = await postWarehouseAction({
                    action: 'ACCEPT_RECEIPT',
                    transferId: receiveModal.transfer.id,
                    groupId: receiveModal.group.id,
                    receiverUserId: session.staff.id,
                    receiverName: session.staff.name,
                    receiverRole: session.staff.roles?.[0] || 'FRANCHISEE_MANAGER',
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
        </div>
      )}

      {/* Simple Franchisee Stock In / One-Time Opening Modal */}
      {stockInModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={submitFranchiseeStockIn} className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-md p-5 space-y-3 text-xs">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Stock In — {stockInModal.productName}</h3>
              <p className="text-[11px] text-slate-500">{stockInModal.variantName} • SKU: {stockInModal.sku}</p>
            </div>

            <label className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs ${stockInModal.openingStockSet ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed' : 'bg-amber-50/70 border-amber-200 text-amber-900 cursor-pointer'}`}>
              <input
                type="checkbox"
                disabled={stockInModal.openingStockSet}
                checked={stockInModal.isOpening}
                onChange={(e) => setStockInModal({ ...stockInModal, isOpening: e.target.checked })}
              />
              <span>
                {stockInModal.openingStockSet
                  ? 'One-Time Opening Stock already set (locked)'
                  : 'Record as One-Time Opening Stock (locks after saving once)'}
              </span>
            </label>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Quantity to Add *</label>
              <input
                type="number"
                min={1}
                required
                value={stockInModal.quantity}
                onChange={(e) => setStockInModal({ ...stockInModal, quantity: Number(e.target.value) })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Notes (Optional)</label>
              <input
                value={stockInModal.note}
                onChange={(e) => setStockInModal({ ...stockInModal, note: e.target.value })}
                placeholder="e.g. Received physical stock"
                className="w-full border border-slate-200 rounded-lg px-3 py-2"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <WmsButton type="button" onClick={() => setStockInModal(null)}>Cancel</WmsButton>
              <WmsButton type="submit" variant="success">Confirm Stock In</WmsButton>
            </div>
          </form>
        </div>
      )}

      {/* Simple Franchisee Direct / Walk-in Sale Stock-Out Modal */}
      {saleModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={submitFranchiseeDirectSale} className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-md p-5 space-y-3 text-xs">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Direct Walk-in Sale (Stock Out)</h3>
              <p className="text-[11px] text-slate-500">
                {saleModal.productName} ({saleModal.variantName}) • Available: <strong className="text-emerald-700">{saleModal.available}</strong>
              </p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Customer / Farmer Name *</label>
              <input
                required
                value={saleModal.customerName}
                onChange={(e) => setSaleModal({ ...saleModal, customerName: e.target.value })}
                placeholder="e.g. Basavaraj Patil (Counter Sale)"
                className="w-full border border-slate-200 rounded-lg px-3 py-2"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Quantity Sold *</label>
              <input
                type="number"
                min={1}
                max={saleModal.available}
                required
                value={saleModal.quantity}
                onChange={(e) => setSaleModal({ ...saleModal, quantity: Number(e.target.value) })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Receipt / Payment Note</label>
              <input
                value={saleModal.note}
                onChange={(e) => setSaleModal({ ...saleModal, note: e.target.value })}
                placeholder="e.g. Paid via UPI / Cash"
                className="w-full border border-slate-200 rounded-lg px-3 py-2"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <WmsButton type="button" onClick={() => setSaleModal(null)}>Cancel</WmsButton>
              <WmsButton type="submit" variant="primary">Confirm Sale &amp; Deduct Stock</WmsButton>
            </div>
          </form>
        </div>
      )}

      {/* Verify Customer OTP Modal */}
      {deliveryOtpModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-sm p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-slate-800">Verify Customer OTP (#{deliveryOtpModal.orderNumber})</h3>
            <p className="text-[11px] text-slate-500">
              Ask the customer for the 6-digit Delivery Verification OTP displayed on their My Orders page.
            </p>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="Enter 6-digit Customer OTP"
              value={custOtpInput}
              onChange={(e) => setCustOtpInput(e.target.value.replace(/[^0-9]/g, ''))}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-center font-mono text-base tracking-widest font-bold"
            />
            <div className="flex justify-end gap-2">
              <WmsButton onClick={() => setDeliveryOtpModal(null)}>Cancel</WmsButton>
              <WmsButton
                variant="success"
                onClick={async () => {
                  const r = await postWarehouseAction({ action: 'VERIFY_CUSTOMER_OTP', orderId: deliveryOtpModal.id, otpCode: custOtpInput });
                  if (r) setDeliveryOtpModal(null);
                }}
              >
                Verify &amp; Deliver
              </WmsButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
