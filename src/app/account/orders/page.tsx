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
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string>('');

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

  const handleCancelOrder = async (orderId: string, orderNumber: string) => {
    if (!window.confirm(`Cancel Order #${orderNumber}? Reserved stock will be restored.`)) return;
    setActionId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ reason: 'Customer cancelled from My Orders' }),
      });
      const data = await res.json();
      if (data.success) {
        setNotice(`Order #${orderNumber} cancelled successfully.`);
        fetchOrders();
      } else {
        alert(data.message || 'Failed to cancel order.');
      }
    } catch (err: any) {
      alert('Error cancelling order: ' + err.message);
    } finally {
      setActionId(null);
      setTimeout(() => setNotice(''), 5000);
    }
  };

  const handleReturnOrder = async (orderId: string, orderNumber: string) => {
    const reason = window.prompt(
      `Enter reason for returning Order #${orderNumber}:`,
      'Product not as expected / Wrong size'
    );
    if (reason === null) return;
    setActionId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/return`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ reason: reason.trim() || 'Customer requested return' }),
      });
      const data = await res.json();
      if (data.success) {
        setNotice(data.message || `Return initiated for Order #${orderNumber}.`);
        fetchOrders();
      } else {
        alert(data.message || 'Failed to submit return.');
      }
    } catch (err: any) {
      alert('Error returning order: ' + err.message);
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
      return {
        dotClass: 'bg-amber-500',
        title: 'Return & Refund Initiated',
        desc: order.refundId
          ? `Refund Reference: ${order.refundId} • ${order.returnReason || 'Return requested'}`
          : 'Your return request has been recorded.',
      };
    }
    if (CANCELLED_STATUSES.has(st)) {
      return {
        dotClass: 'bg-rose-500',
        title: 'Cancelled',
        desc: 'This order was cancelled.',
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
                  const canCancel = isProduct && !CANCELLED_STATUSES.has(st) && !RETURNED_STATUSES.has(st) && !DELIVERED_STATUSES.has(st);
                  const canReturn = isProduct && !CANCELLED_STATUSES.has(st) && !RETURNED_STATUSES.has(st);

                  return (
                    <div
                      key={`${order.orderType}-${order.id}`}
                      className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden hover:border-slate-300 transition"
                    >
                      {/* Top Heading: Origin + Order ID + Date */}
                      <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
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

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {isProduct && (
                              <Link
                                href={`/account/orders/${order.id}/invoice`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold"
                              >
                                <Printer className="w-3.5 h-3.5" /> Invoice
                              </Link>
                            )}
                            {canCancel && (
                              <button
                                type="button"
                                disabled={actionId === order.id}
                                onClick={() => handleCancelOrder(order.id, order.orderNumber)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold cursor-pointer disabled:opacity-50"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Cancel Order
                              </button>
                            )}
                            {canReturn && (
                              <button
                                type="button"
                                disabled={actionId === order.id}
                                onClick={() => handleReturnOrder(order.id, order.orderNumber)}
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
    </div>
  );
}
