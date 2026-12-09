'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAuth } from '@/lib/auth-client';
import { AuthRequiredGate } from '@/components/auth/AuthRequiredGate';
import {
  Search,
  Package,
  Tractor,
  Wrench,
  Printer,
  XCircle,
  RotateCcw,
  CheckCircle2,
  ChevronRight,
  MapPin,
  Phone,
  AlertTriangle,
  X,
  Bell,
  KeyRound,
  Truck,
} from 'lucide-react';

const ON_THE_WAY_STATUSES = new Set([
  'PLACED',
  'CONFIRMED',
  'PACKED',
  'DISPATCHED',
  'OUT_FOR_DELIVERY',
  'PENDING_APPROVAL',
  'APPROVED',
  'ACTIVE',
  'REQUESTED',
  'ASSIGNED',
  'IN_PROGRESS',
]);

const DELIVERED_STATUSES = new Set(['DELIVERED', 'COMPLETED', 'RETURNED_ON_TIME']);
const CANCELLED_STATUSES = new Set(['CANCELLED']);
const RETURNED_STATUSES = new Set(['RETURNED', 'RETURNED_LATE', 'RETURNED_DAMAGED']);

export default function CustomerOrdersPage() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string>('');

  // Cancel Order Pop-up Modal State
  const [cancelTarget, setCancelTarget] = useState<any | null>(null);
  const [cancelReason, setCancelReason] = useState('Ordered by mistake');
  const [cancelSummary, setCancelSummary] = useState('');
  const [cancelError, setCancelError] = useState('');

  // Return Order Pop-up Modal State
  const [returnTarget, setReturnTarget] = useState<any | null>(null);
  const [returnReason, setReturnReason] = useState('Product not as expected / Wrong size');
  const [returnSummary, setReturnSummary] = useState('');
  const [returnAddress, setReturnAddress] = useState('');
  const [returnPhone, setReturnPhone] = useState('');
  const [returnError, setReturnError] = useState('');

  // Search & Filter State (Flipkart My Orders layout)
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [originFilters, setOriginFilters] = useState<string[]>([]);
  const [statusFilters, setStatusFilters] = useState<string[]>([]);
  const [timeFilters, setTimeFilters] = useState<string[]>([]);

  const fetchOrders = () => {
    fetch('/api/customer/orders', { credentials: 'include', cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.data)) {
          setOrders(data.data);
        } else {
          setOrders([]);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    if (authLoading) return;
    if (!isLoggedIn) {
      setOrders([]);
      setLoading(false);
      return;
    }
    fetchOrders();
    fetch('/api/customer/notifications', { credentials: 'include', cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.data)) {
          setNotifications(data.data);
        }
      })
      .catch(() => {});
  }, [authLoading, isLoggedIn]);

  const toggleFilter = (list: string[], setList: React.Dispatch<React.SetStateAction<string[]>>, val: string) => {
    setList(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const origin = order.originLabel || 'Shop Product';
      if (originFilters.length > 0 && !originFilters.includes(origin)) return false;

      const st = String(order.status || '').toUpperCase();
      if (statusFilters.length > 0) {
        const matchesStatus =
          (statusFilters.includes('ON_THE_WAY') && ON_THE_WAY_STATUSES.has(st)) ||
          (statusFilters.includes('DELIVERED') && DELIVERED_STATUSES.has(st)) ||
          (statusFilters.includes('CANCELLED') && CANCELLED_STATUSES.has(st)) ||
          (statusFilters.includes('RETURNED') && RETURNED_STATUSES.has(st));
        if (!matchesStatus) return false;
      }

      if (timeFilters.length > 0) {
        const created = new Date(order.createdAt || Date.now());
        const ageDays = (Date.now() - created.getTime()) / (1000 * 60 * 60 * 24);
        const year = created.getFullYear();
        const matchesTime =
          (timeFilters.includes('LAST_30') && ageDays <= 30) ||
          (timeFilters.includes('2026') && year === 2026) ||
          (timeFilters.includes('OLDER') && year < 2026);
        if (!matchesTime) return false;
      }

      if (appliedSearch.trim()) {
        const q = appliedSearch.trim().toLowerCase();
        const itemMatch = (order.items || []).some((it: any) =>
          String(it.productName || it.name || '').toLowerCase().includes(q)
        );
        const numMatch = String(order.orderNumber || order.id || '').toLowerCase().includes(q);
        const origMatch = origin.toLowerCase().includes(q);
        if (!itemMatch && !numMatch && !origMatch) return false;
      }

      return true;
    });
  }, [orders, originFilters, statusFilters, timeFilters, appliedSearch]);

  const openCancelModal = (order: any) => {
    setCancelTarget(order);
    setCancelReason('Ordered by mistake');
    setCancelSummary('');
    setCancelError('');
  };

  const confirmCancelOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    const orderId = cancelTarget.id;
    const orderNumber = cancelTarget.orderNumber || orderId;
    setActionId(orderId);
    setCancelError('');
    const fullReason = cancelSummary.trim()
      ? `${cancelReason.trim()} — ${cancelSummary.trim()}`
      : cancelReason.trim() || 'Customer cancelled from My Orders';
    try {
      const res = await fetch(`/api/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ reason: fullReason }),
      });
      const data = await res.json();
      if (data.success) {
        setCancelTarget(null);
        setNotice(data.message || `Order #${orderNumber} cancelled and amount refunded.`);
        fetchOrders();
      } else {
        setCancelError(data.message || 'Failed to cancel order.');
      }
    } catch (err: any) {
      setCancelError('Error cancelling order: ' + err.message);
    } finally {
      setActionId(null);
      setTimeout(() => setNotice(''), 6000);
    }
  };

  const openReturnModal = (order: any) => {
    const addrParts = [
      order.shippingAddress?.addressLine,
      order.shippingAddress?.city,
      order.shippingAddress?.state,
      order.shippingAddress?.pincode,
    ].filter(Boolean);
    setReturnTarget(order);
    setReturnReason('Product not as expected / Wrong size');
    setReturnSummary('');
    setReturnAddress(addrParts.join(', '));
    setReturnPhone(String(order.shippingAddress?.mobile || '').replace(/\D/g, '').slice(-10));
    setReturnError('');
  };

  const confirmReturnOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    const cleanAddr = returnAddress.trim();
    const cleanPhone = returnPhone.replace(/\D/g, '').slice(-10);
    if (cleanAddr.length < 5) {
      setReturnError('Please enter a complete pickup address.');
      return;
    }
    if (cleanPhone.length !== 10) {
      setReturnError('Please enter a valid 10-digit phone number.');
      return;
    }

    const orderId = returnTarget.id;
    const orderNumber = returnTarget.orderNumber || orderId;
    setActionId(orderId);
    setReturnError('');
    try {
      const res = await fetch(`/api/orders/${orderId}/return`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          reason: returnReason.trim() || 'Customer requested return',
          returnSummary: returnSummary.trim(),
          pickupAddress: cleanAddr,
          pickupPhone: cleanPhone,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setReturnTarget(null);
        setNotice(data.message || `Return scheduled for Order #${orderNumber}.`);
        fetchOrders();
      } else {
        setReturnError(data.message || 'Failed to submit return.');
      }
    } catch (err: any) {
      setReturnError('Error returning order: ' + err.message);
    } finally {
      setActionId(null);
      setTimeout(() => setNotice(''), 6000);
    }
  };

  if (!authLoading && !isLoggedIn) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <AuthRequiredGate
          title="Login required to view your orders"
          description="Your order history is private to your account. Please log in or sign in to view your orders."
          redirectPath="/account/orders"
        />
      </div>
    );
  }

  const getOriginBadge = (origin: string) => {
    if (origin === 'Rent Equipment') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-teal-100 text-teal-800 border border-teal-200">
          <Tractor className="w-3.5 h-3.5" /> Ordered from: Rent Equipment
        </span>
      );
    }
    if (origin === 'Rent Service') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-200">
          <Wrench className="w-3.5 h-3.5" /> Ordered from: Rent Service
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
        <Package className="w-3.5 h-3.5" /> Ordered from: Shop Product
      </span>
    );
  };

  const getStatusDisplay = (order: any) => {
    const st = String(order.status || '').toUpperCase();
    if (RETURNED_STATUSES.has(st)) {
      const pickupInfo = order.returnPickupAddress
        ? ` • Pickup: ${order.returnPickupAddress}${order.returnPickupPhone ? ` (${order.returnPickupPhone})` : ''}`
        : '';
      const summaryInfo = order.returnSummary ? ` • Summary: ${order.returnSummary}` : '';
      return {
        dotClass: 'bg-amber-500',
        title: 'Return & Refund Initiated',
        desc: order.refundId
          ? `Refund Reference: ${order.refundId} • ${order.returnReason || 'Return requested'}${summaryInfo}${pickupInfo}`
          : `Your return request has been recorded.${summaryInfo}${pickupInfo}`,
      };
    }
    if (CANCELLED_STATUSES.has(st)) {
      const amt = Number(order.refundAmount || order.totalAmount || 0).toLocaleString('en-IN');
      return {
        dotClass: 'bg-rose-500',
        title: 'Order Cancelled',
        desc: order.refundId
          ? `₹${amt} Refunded (Ref: ${order.refundId})${order.cancellationReason ? ` • ${order.cancellationReason}` : ''}`
          : `₹${amt} Refunded to original payment method.`,
      };
    }
    if (DELIVERED_STATUSES.has(st)) {
      return {
        dotClass: 'bg-emerald-600',
        title: 'Delivered / Completed',
        desc: 'Your item has been delivered.',
      };
    }
    return {
      dotClass: 'bg-emerald-500',
      title: st.replace(/_/g, ' '),
      desc: order.assignedWarehouseName
        ? `Fulfilling via ${order.assignedWarehouseName}`
        : 'In progress and tracked.',
    };
  };

  return (
    <div className="bg-slate-100 min-h-[80vh] py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4 text-xs">
        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 text-slate-500">
          <Link href="/" className="hover:text-agri-green">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link href="/account" className="hover:text-agri-green">My Account</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="font-bold text-slate-800">My Orders</span>
        </div>

        {notice && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {notifications.length > 0 && (
          <div className="p-3.5 bg-blue-50 border border-blue-200 text-blue-950 rounded-xl flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="w-4 h-4 text-blue-700 shrink-0" />
              <span className="font-bold text-blue-900 shrink-0">Latest Update:</span>
              <span className="truncate">{notifications[0].message}</span>
            </div>
            <Link
              href="/account/notifications"
              className="text-blue-700 font-extrabold hover:underline shrink-0"
            >
              View All Notifications ({notifications.length}) &rarr;
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Filters Sidebar */}
          <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-slate-900">Filters</h2>
              {(originFilters.length > 0 || statusFilters.length > 0 || timeFilters.length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setOriginFilters([]);
                    setStatusFilters([]);
                    setTimeFilters([]);
                  }}
                  className="text-[11px] font-bold text-agri-green hover:underline cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              <div className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider">
                Order Origin
              </div>
              {['Shop Product', 'Rent Equipment', 'Rent Service'].map((orig) => (
                <label key={orig} className="flex items-center gap-2.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={originFilters.includes(orig)}
                    onChange={() => toggleFilter(originFilters, setOriginFilters, orig)}
                    className="rounded text-agri-green"
                  />
                  <span>{orig}</span>
                </label>
              ))}
            </div>

            <div className="space-y-2.5 border-t border-slate-100 pt-4">
              <div className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider">
                Order Status
              </div>
              {[
                { key: 'ON_THE_WAY', label: 'On the way' },
                { key: 'DELIVERED', label: 'Delivered' },
                { key: 'CANCELLED', label: 'Cancelled' },
                { key: 'RETURNED', label: 'Returned' },
              ].map((st) => (
                <label key={st.key} className="flex items-center gap-2.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={statusFilters.includes(st.key)}
                    onChange={() => toggleFilter(statusFilters, setStatusFilters, st.key)}
                    className="rounded text-agri-green"
                  />
                  <span>{st.label}</span>
                </label>
              ))}
            </div>

            <div className="space-y-2.5 border-t border-slate-100 pt-4">
              <div className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider">
                Order Time
              </div>
              {[
                { key: 'LAST_30', label: 'Last 30 days' },
                { key: '2026', label: '2026' },
                { key: 'OLDER', label: 'Older' },
              ].map((t) => (
                <label key={t.key} className="flex items-center gap-2.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={timeFilters.includes(t.key)}
                    onChange={() => toggleFilter(timeFilters, setTimeFilters, t.key)}
                    className="rounded text-agri-green"
                  />
                  <span>{t.label}</span>
                </label>
              ))}
            </div>
          </aside>

          {/* Right Orders Feed */}
          <div className="lg:col-span-9 space-y-4">
            {/* Search Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setAppliedSearch(searchInput);
              }}
              className="flex gap-0 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs"
            >
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  if (!e.target.value) setAppliedSearch('');
                }}
                placeholder="Search your orders here"
                className="flex-1 px-4 py-3 text-sm outline-none"
              />
              <button
                type="submit"
                className="px-5 py-3 bg-agri-green hover:bg-agri-green-dark text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition"
              >
                <Search className="w-4 h-4" />
                <span>Search Orders</span>
              </button>
            </form>

            {filteredOrders.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filteredOrders.length > 0 && filteredOrders.every((o) => selectedOrderIds.includes(o.id))}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedOrderIds(filteredOrders.map((o) => o.id));
                        } else {
                          setSelectedOrderIds([]);
                        }
                      }}
                      className="rounded text-agri-green"
                    />
                    <span>Select All ({filteredOrders.length}) for Consolidated Bill</span>
                  </label>
                </div>
                {selectedOrderIds.length > 0 && (
                  <Link
                    href={`/account/orders/${selectedOrderIds[0]}/invoice?ids=${selectedOrderIds.join(',')}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-xs transition"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Consolidated Bill / Invoice ({selectedOrderIds.length} Orders)
                  </Link>
                )}
              </div>
            )}

            {loading ? (
              <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-slate-500">
                Loading your orders...
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
                <Package className="w-10 h-10 text-slate-300 mx-auto" />
                <div className="text-sm font-bold text-slate-800">No orders found</div>
                <p className="text-slate-500">
                  Orders from Shop Products, Rent Equipment, and Rent Services will all appear here.
                </p>
                <div className="flex justify-center gap-3 pt-2">
                  <Link href="/shop" className="px-4 py-2 rounded-lg bg-agri-green text-white font-bold">
                    Shop Products
                  </Link>
                  <Link href="/rentals" className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-bold">
                    Rent Equipment
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredOrders.map((order) => {
                  const firstItem = (order.items && order.items[0]) || {};
                  const extraCount = Math.max(0, (order.items?.length || 1) - 1);
                  const statusInfo = getStatusDisplay(order);
                  const st = String(order.status || '').toUpperCase();
                  const isProduct = order.orderType === 'PRODUCT';
                  const canCancel = !CANCELLED_STATUSES.has(st) && !RETURNED_STATUSES.has(st) && !DELIVERED_STATUSES.has(st);
                  const canReturn = isProduct && !CANCELLED_STATUSES.has(st) && !RETURNED_STATUSES.has(st);

                  return (
                    <div
                      key={`${order.orderType}-${order.id}`}
                      className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden hover:border-slate-300 transition"
                    >
                      {/* Top Heading: Checkbox + Origin + Order ID + Date */}
                      <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={selectedOrderIds.includes(order.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedOrderIds((prev) => Array.from(new Set([...prev, order.id])));
                              } else {
                                setSelectedOrderIds((prev) => prev.filter((id) => id !== order.id));
                              }
                            }}
                            aria-label={`Select order ${order.orderNumber || order.id} for consolidated bill`}
                            className="rounded text-agri-green cursor-pointer"
                          />
                          {getOriginBadge(order.originLabel || 'Shop Product')}
                          <span className="font-bold text-slate-700">#{order.orderNumber || order.id}</span>
                        </div>
                        <span className="text-[11px] text-slate-500">
                          {order.createdAt
                            ? new Date(order.createdAt).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : ''}
                        </span>
                      </div>

                      {/* Card Body */}
                      <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                        {/* Thumbnail + Item Title */}
                        <div className="md:col-span-5 flex items-center gap-3.5">
                          <div className="relative w-16 h-16 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0">
                            <Image
                              src={firstItem.image || '/images/products/agrimart/product_1646_2.jpg'}
                              alt={firstItem.productName || 'Order Item'}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-slate-900 truncate">
                              {firstItem.productName || firstItem.name || `Order #${order.orderNumber}`}
                              {extraCount > 0 ? ` (+${extraCount} more)` : ''}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {firstItem.variantTitle
                                ? firstItem.variantTitle
                                : `Qty: ${firstItem.quantity || 1} • ${order.paymentMethod || 'UPI'}`}
                            </div>
                            {Array.isArray(order.items) && order.items.length > 1 && (
                              <div className="mt-1 space-y-0.5 text-[10px] text-slate-500">
                                {order.items.map((it: any, iIdx: number) => (
                                  <div key={it.id || iIdx} className="truncate">
                                    • {it.productName || it.name} {it.variantTitle ? `(${it.variantTitle})` : ''} ×{it.quantity || 1} — ₹{Number(it.totalPrice || 0).toLocaleString('en-IN')}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Price */}
                        <div className="md:col-span-2 font-extrabold text-sm text-slate-900">
                          ₹{Number(order.totalAmount || 0).toLocaleString('en-IN')}
                        </div>

                        {/* Status + Actions */}
                        <div className="md:col-span-5 space-y-2">
                          <div className="flex items-center gap-2 font-bold text-slate-900">
                            <span className={`w-2.5 h-2.5 rounded-full ${statusInfo.dotClass}`} />
                            <span>{statusInfo.title}</span>
                          </div>
                          <div className="text-[11px] text-slate-500">{statusInfo.desc}</div>

                          {order.customerOtpCode && !CANCELLED_STATUSES.has(st) && !['DELIVERED', 'COMPLETED'].includes(st) && (
                            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-amber-900 text-xs">
                                <KeyRound className="w-4 h-4 text-amber-600 shrink-0" />
                                <span>
                                  <strong>Delivery Verification OTP:</strong> Share this 6-digit code with your delivery rider upon handover
                                </span>
                              </div>
                              <span className="px-3 py-1 rounded-lg bg-white border border-amber-300 font-mono font-black text-sm tracking-[0.2em] text-amber-900 shadow-xs">
                                {order.customerOtpCode}
                              </span>
                            </div>
                          )}

                          {(order.driverName || order.carrierName || order.awbNumber) && (
                            <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-700 flex flex-wrap items-center gap-x-4 gap-y-1">
                              <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                                <Truck className="w-3.5 h-3.5 text-emerald-700" />
                                {order.driverName ? `Driver: ${order.driverName}` : `Carrier: ${order.carrierName || 'Courier'}`}
                              </span>
                              {order.driverMobile && <span>Phone: {order.driverMobile}</span>}
                              {order.vehicleNumber && <span>Vehicle: {order.vehicleNumber}</span>}
                              {order.awbNumber && <span>AWB: {order.awbNumber}</span>}
                            </div>
                          )}

                          {CANCELLED_STATUSES.has(st) && order.cancellationReason && (
                            <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-900">
                              <strong>Cancellation / Denial Summary:</strong> {order.cancellationReason}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {(isProduct ||
                              order.invoiceGenerated ||
                              CANCELLED_STATUSES.has(st) ||
                              ['APPROVED', 'ACTIVE', 'ASSIGNED', 'IN_PROGRESS', 'CONFIRMED', 'COMPLETED', 'DELIVERED'].includes(st)) ? (
                              <Link
                                href={`/account/orders/${order.id}/invoice`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold"
                              >
                                <Printer className="w-3.5 h-3.5" /> {CANCELLED_STATUSES.has(st) ? 'Denial / Refund Invoice' : 'Invoice'}
                              </Link>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 font-semibold">
                                Awaiting Admin Stock Approval (Invoice locked)
                              </span>
                            )}
                            {CANCELLED_STATUSES.has(st) && (
                              order.paymentStatus === 'REFUNDED' || order.refundId ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 font-bold">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> ₹{Number(order.refundAmount || order.totalAmount || 0).toLocaleString('en-IN')} Refunded
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-100 text-slate-700 font-bold">
                                  Payment: {order.paymentStatus || 'UNPAID'}
                                </span>
                              )
                            )}
                            {Array.isArray(order.billHistory) && order.billHistory.length > 0 && (
                              <div className="w-full flex flex-wrap items-center gap-1.5 pt-1">
                                <span className="text-[10px] font-bold text-slate-400 uppercase">Bills:</span>
                                {order.billHistory.map((b: any) => (
                                  <Link
                                    key={b.id}
                                    href={`/account/orders/${order.id}/invoice?bill=${b.id}`}
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${
                                      b.status === 'CANCELLED'
                                        ? 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                                        : String(b.status || '').startsWith('RETURNED')
                                        ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                        : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                    }`}
                                  >
                                    #{b.version} {b.title} ({b.billNumber})
                                  </Link>
                                ))}
                              </div>
                            )}
                            {canCancel && (
                              <button
                                type="button"
                                disabled={actionId === order.id}
                                onClick={() => openCancelModal(order)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold cursor-pointer disabled:opacity-50"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Cancel Order
                              </button>
                            )}
                            {canReturn && (
                              <button
                                type="button"
                                disabled={actionId === order.id}
                                onClick={() => openReturnModal(order)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold cursor-pointer disabled:opacity-50"
                              >
                                <RotateCcw className="w-3.5 h-3.5" /> Return Order
                              </button>
                            )}
                            {order.orderType === 'RENTAL' && (
                              <Link
                                href="/account/rentals"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold"
                              >
                                View Rental Details
                              </Link>
                            )}
                            {order.orderType === 'SERVICE' && (
                              <Link
                                href="/account/services"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 font-semibold"
                              >
                                View Service Details
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cancel Order Confirmation Pop-up Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={confirmCancelOrder}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden text-xs"
          >
            <div className="px-5 py-4 bg-rose-50 border-b border-rose-100 flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-800 font-extrabold text-sm">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>Cancel Order #{cancelTarget.orderNumber || cancelTarget.id}</span>
              </div>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close cancel modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <div className="font-bold text-slate-900">
                  {cancelTarget.items?.[0]?.productName || `Order #${cancelTarget.orderNumber}`}
                </div>
                <div className="text-slate-600">
                  Refundable Amount:{' '}
                  <strong className="text-emerald-700">
                    ₹{Number(cancelTarget.totalAmount || 0).toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Reason for Cancellation</label>
                <select
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-xs outline-none focus:border-agri-green"
                >
                  <option value="Ordered by mistake">Ordered by mistake</option>
                  <option value="Found a better price or alternative">Found a better price or alternative</option>
                  <option value="Delivery taking too long">Delivery taking too long</option>
                  <option value="Need to change delivery address">Need to change delivery address</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Summary of Why You&apos;re Cancelling
                </label>
                <textarea
                  rows={2}
                  value={cancelSummary}
                  onChange={(e) => setCancelSummary(e.target.value)}
                  placeholder="Share any additional details for cancelling this order..."
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-xs outline-none focus:border-agri-green resize-none"
                />
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] text-emerald-900">
                Your order details will remain visible in My Orders marked as <strong>Order Cancelled</strong>, and{' '}
                <strong>₹{Number(cancelTarget.totalAmount || 0).toLocaleString('en-IN')}</strong> will be refunded immediately.
              </div>

              {cancelError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg font-medium">
                  {cancelError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Keep Order
                </button>
                <button
                  type="submit"
                  disabled={actionId === cancelTarget.id}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {actionId === cancelTarget.id ? 'Cancelling...' : 'Confirm Cancel & Refund'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Return Order Pickup Details Pop-up Modal */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={confirmReturnOrder}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden text-xs"
          >
            <div className="px-5 py-4 bg-amber-50 border-b border-amber-100 flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm">
                <RotateCcw className="w-4 h-4 text-amber-700" />
                <span>Return Order #{returnTarget.orderNumber || returnTarget.id}</span>
              </div>
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close return modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Reason for Return *</label>
                <input
                  type="text"
                  required
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="e.g. Product damaged / Wrong specification"
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-xs outline-none focus:border-agri-green"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Summary of Why You&apos;re Returning
                </label>
                <textarea
                  rows={2}
                  value={returnSummary}
                  onChange={(e) => setReturnSummary(e.target.value)}
                  placeholder="Describe the issue or details (e.g. nozzle leak, wrong capacity, damaged seal)..."
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-xs outline-none focus:border-agri-green resize-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-agri-green" /> Pickup Address *
                </label>
                <textarea
                  required
                  rows={3}
                  value={returnAddress}
                  onChange={(e) => setReturnAddress(e.target.value)}
                  placeholder="Enter full pickup address, village/city, and pincode"
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-xs outline-none focus:border-agri-green resize-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-agri-green" /> Pickup Phone Number *
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  maxLength={10}
                  value={returnPhone}
                  onChange={(e) => setReturnPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit mobile number"
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-xs outline-none focus:border-agri-green"
                />
              </div>

              {returnError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg font-medium">
                  {returnError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReturnTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionId === returnTarget.id}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {actionId === returnTarget.id ? 'Submitting...' : 'Confirm Pickup & Return'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
