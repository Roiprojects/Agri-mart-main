'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ShoppingBag,
  User,
  Phone,
  MapPin,
  Package,
  ShieldCheck,
  Warehouse,
  FileText,
  RefreshCw,
  CheckCircle2,
  ExternalLink,
  Sprout,
  XCircle,
} from 'lucide-react';

interface PopOrderLineItem {
  name: string;
  category: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  cropName?: string;
}

interface UnifiedPopOrder {
  id: string;
  orderNumber: string;
  sourceType: 'CHECKOUT_ORDER' | 'POP_SUBMISSION';
  trackingCode: string;
  customerName: string;
  customerMobile: string;
  customerEmail?: string;
  address: string;
  village: string;
  taluk: string;
  district: string;
  state: string;
  pinCode: string;
  crop: string;
  items: PopOrderLineItem[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  routingTarget: 'PENDING' | 'SUPER_ADMIN' | 'WAREHOUSE';
  orderType?: 'PRODUCT' | 'RENTAL' | 'SERVICE';
  assignedWarehouseId?: string;
  assignedWarehouseName?: string;
  linkedOrderId?: string;
  createdAt: string;
}

interface WarehouseOption {
  id: string;
  name: string;
  district: string;
}

export default function ProcurementPopOrdersPage() {
  const [orders, setOrders] = useState<UnifiedPopOrder[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [selectedWhMap, setSelectedWhMap] = useState<Record<string, string>>({});
  const [orderTypeMap, setOrderTypeMap] = useState<Record<string, 'PRODUCT' | 'RENTAL' | 'SERVICE'>>({});
  const [loading, setLoading] = useState(true);
  const [routingId, setRoutingId] = useState<string | null>(null);
  const [reassigningId, setReassigningId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/procurement/pop-orders', { cache: 'no-store' });
      const json = await res.json();
      if (json.success) {
        setOrders(Array.isArray(json.orders) ? json.orders : []);
        const whList = Array.isArray(json.warehouses) ? json.warehouses : [];
        setWarehouses(whList);
        if (whList.length > 0) {
          setSelectedWhMap((prev) => {
            const next = { ...prev };
            for (const o of json.orders || []) {
              if (!next[o.id]) {
                next[o.id] = o.assignedWarehouseId || whList[0].id;
              }
            }
            return next;
          });
        }
        setOrderTypeMap((prev) => {
          const next = { ...prev };
          for (const o of json.orders || []) {
            if (!next[o.id]) {
              next[o.id] = o.orderType || 'PRODUCT';
            }
          }
          return next;
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleRouteOrder = async (
    order: UnifiedPopOrder,
    target: 'SUPER_ADMIN' | 'WAREHOUSE' | 'CANCEL'
  ) => {
    setRoutingId(order.id);
    setToast(null);
    try {
      const res = await fetch('/api/procurement/pop-orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: order.id,
          target,
          orderType: target !== 'CANCEL' ? (orderTypeMap[order.id] || order.orderType || 'PRODUCT') : undefined,
          warehouseId: target === 'WAREHOUSE' ? selectedWhMap[order.id] : undefined,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setToast(json.message);
        setReassigningId(null);
        await loadOrders();
      } else {
        setToast(json.error || 'Could not route order.');
      }
    } finally {
      setRoutingId(null);
    }
  };

  const pendingCount = orders.filter((o) => o.routingTarget === 'PENDING').length;
  const adminCount = orders.filter((o) => o.routingTarget === 'SUPER_ADMIN').length;
  const whCount = orders.filter((o) => o.routingTarget === 'WAREHOUSE').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 text-slate-800">
      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/procurement"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-extrabold shadow-2xs transition"
        >
          <ArrowLeft className="w-4 h-4 text-emerald-700" />
          <span>Back to Procurement Portal</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
            <span>Super Admin Orders</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
          <Link
            href="/warehouse/orders"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition"
          >
            <Warehouse className="w-3.5 h-3.5 text-amber-300" />
            <span>Warehouse Orders</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
          <button
            type="button"
            onClick={loadOrders}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-[#183526] to-slate-900 text-white rounded-2xl p-6 shadow-lg border border-emerald-900/40 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-bold bg-amber-400 text-slate-950 uppercase tracking-wide">
            POP-Only Fulfillment Queue
          </span>
          <h1 className="text-2xl font-black mt-2 flex items-center gap-2.5">
            <ShoppingBag className="w-6 h-6 text-amber-400" />
            <span>Procurement — Package of Practice Orders</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Displays exclusively products, equipment, and services ordered from Package of Practice (POP) submissions, with customer details, Super Admin / Warehouse routing, and customer invoice generation.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 shrink-0 text-center">
          <div className="bg-white/10 rounded-xl px-3.5 py-2 border border-white/10">
            <div className="text-lg font-black text-amber-300">{orders.length}</div>
            <div className="text-[10px] uppercase tracking-wider text-slate-300 font-bold">Total POP</div>
          </div>
          <div className="bg-white/10 rounded-xl px-3.5 py-2 border border-white/10">
            <div className="text-lg font-black text-sky-300">{adminCount}</div>
            <div className="text-[10px] uppercase tracking-wider text-slate-300 font-bold">Super Admin</div>
          </div>
          <div className="bg-white/10 rounded-xl px-3.5 py-2 border border-white/10">
            <div className="text-lg font-black text-emerald-300">{whCount}</div>
            <div className="text-[10px] uppercase tracking-wider text-slate-300 font-bold">Warehouse</div>
          </div>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-bold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Orders List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading Package of Practice orders &amp; services...
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700">No Package of Practice orders yet.</p>
          <p className="text-xs text-slate-500">
            When a farmer selects products, materials, or equipment in Package of Practice, those orders appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const invoiceHref = order.linkedOrderId && order.sourceType === 'CHECKOUT_ORDER'
              ? `/account/orders/${order.linkedOrderId}/invoice`
              : `/procurement/orders/${encodeURIComponent(order.id)}/invoice`;

            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border-2 border-slate-200 shadow-xs overflow-hidden"
              >
                {/* Order Card Header */}
                <div className="bg-slate-50 px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono font-black text-sm text-emerald-800">
                      {order.orderNumber}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                      POP Order ({order.items.length} {order.items.length === 1 ? 'Item' : 'Items'})
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900">
                      <Sprout className="w-3 h-3" />
                      {order.crop}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800">
                      {order.orderType === 'RENTAL'
                        ? 'Rental Product'
                        : order.orderType === 'SERVICE'
                          ? 'Rental Service'
                          : 'Shop Product'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {order.routingTarget === 'SUPER_ADMIN' && (
                      <span className="px-3 py-1 rounded-full font-extrabold bg-slate-900 text-amber-300">
                        Routed → Super Admin
                      </span>
                    )}
                    {order.routingTarget === 'WAREHOUSE' && (
                      <span className="px-3 py-1 rounded-full font-extrabold bg-emerald-700 text-white">
                        Routed → {order.assignedWarehouseName || 'Warehouse Portal'}
                      </span>
                    )}
                    {order.routingTarget === 'PENDING' && (
                      <span className="px-3 py-1 rounded-full font-extrabold bg-amber-100 text-amber-900">
                        Pending Routing ({pendingCount})
                      </span>
                    )}

                    <Link
                      href={invoiceHref}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition shadow-2xs"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Customer Invoice</span>
                    </Link>
                  </div>
                </div>

                {/* Customer Details + Ordered Products & Services */}
                <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Left: Customer Details */}
                  <div className="lg:col-span-4 bg-emerald-50/50 rounded-xl border border-emerald-200/80 p-4 space-y-2 text-xs">
                    <div className="text-[11px] font-black uppercase tracking-wider text-emerald-900 border-b border-emerald-200 pb-1.5">
                      Customer / Farmer Details
                    </div>
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <User className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span>{order.customerName}</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-slate-700">
                      <Phone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span>{order.customerMobile || '—'}</span>
                    </div>
                    <div className="flex items-start gap-2 text-slate-700">
                      <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                      <span>
                        {[order.address, order.village, order.taluk, order.district, order.state, order.pinCode]
                          .filter(Boolean)
                          .join(', ') || '—'}
                      </span>
                    </div>
                    <div className="pt-1 text-[11px] text-slate-500">
                      POP Ref: <strong className="font-mono text-slate-800">{order.trackingCode}</strong>
                    </div>
                  </div>

                  {/* Right: Multiple Ordered Products & Services */}
                  <div className="lg:col-span-8 space-y-3">
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-100 text-slate-700 font-extrabold uppercase text-[10px]">
                          <tr>
                            <th className="px-3.5 py-2">#</th>
                            <th className="px-3.5 py-2">Product / Service</th>
                            <th className="px-3.5 py-2">Category</th>
                            <th className="px-3.5 py-2">Crop</th>
                            <th className="px-3.5 py-2 text-center">Qty</th>
                            <th className="px-3.5 py-2 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {order.items.map((item, idx) => (
                            <tr key={idx} className="hover:bg-slate-50">
                              <td className="px-3.5 py-2 font-mono text-slate-500">{idx + 1}</td>
                              <td className="px-3.5 py-2 font-bold text-slate-900 flex items-center gap-1.5">
                                <Package className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                <span>{item.name}</span>
                              </td>
                              <td className="px-3.5 py-2 text-slate-600">{item.category}</td>
                              <td className="px-3.5 py-2 text-slate-600">{item.cropName || order.crop}</td>
                              <td className="px-3.5 py-2 text-center font-bold">{item.quantity}</td>
                              <td className="px-3.5 py-2 text-right font-mono font-bold text-slate-900">
                                {item.totalPrice > 0 ? `₹${item.totalPrice.toLocaleString('en-IN')}` : 'Quote / POP'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Redirect Controls: Super Admin OR Warehouse Portal */}
                    <div className="bg-slate-50 rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs font-bold text-slate-700">
                        Total:{' '}
                        <span className="text-sm font-black text-emerald-800">
                          {order.totalAmount > 0 ? `₹${order.totalAmount.toLocaleString('en-IN')}` : 'POP Fulfillment'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {order.routingTarget !== 'PENDING' && reassigningId !== order.id ? (
                          <>
                            <button
                              type="button"
                              disabled
                              className="px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 opacity-90 cursor-default"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-200" />
                              <span>Assigned</span>
                            </button>

                            <button
                              type="button"
                              disabled={routingId === order.id}
                              onClick={() => setReassigningId(order.id)}
                              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                            >
                              <RefreshCw className="w-3.5 h-3.5 text-amber-300" />
                              <span>Reassign</span>
                            </button>

                            <button
                              type="button"
                              disabled={routingId === order.id}
                              onClick={() => handleRouteOrder(order, 'CANCEL')}
                              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5 text-rose-100" />
                              <span>Cancel Assignment</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <select
                              value={orderTypeMap[order.id] || order.orderType || 'PRODUCT'}
                              onChange={(e) =>
                                setOrderTypeMap((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value as 'PRODUCT' | 'RENTAL' | 'SERVICE',
                                }))
                              }
                              className="px-2.5 py-2 rounded-xl border border-indigo-300 bg-indigo-50 text-xs font-bold text-indigo-900 outline-none"
                            >
                              <option value="PRODUCT">Assign as: Shop Product</option>
                              <option value="RENTAL">Assign as: Rental Product</option>
                              <option value="SERVICE">Assign as: Rental Service</option>
                            </select>

                            <button
                              type="button"
                              disabled={routingId === order.id}
                              onClick={() => handleRouteOrder(order, 'SUPER_ADMIN')}
                              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                              <span>{reassigningId === order.id ? 'Reassign to Super Admin' : 'Redirect to Super Admin'}</span>
                            </button>

                            {warehouses.length > 0 && (
                              <select
                                value={selectedWhMap[order.id] || warehouses[0].id}
                                onChange={(e) =>
                                  setSelectedWhMap((prev) => ({ ...prev, [order.id]: e.target.value }))
                                }
                                className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 outline-none"
                              >
                                {warehouses.map((wh) => (
                                  <option key={wh.id} value={wh.id}>
                                    {wh.name}{wh.district ? ` (${wh.district})` : ''}
                                  </option>
                                ))}
                              </select>
                            )}

                            <button
                              type="button"
                              disabled={routingId === order.id}
                              onClick={() => handleRouteOrder(order, 'WAREHOUSE')}
                              className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                            >
                              <Warehouse className="w-3.5 h-3.5 text-amber-300" />
                              <span>{reassigningId === order.id ? 'Reassign to Warehouse' : 'Redirect to Warehouse'}</span>
                            </button>

                            {reassigningId === order.id && (
                              <button
                                type="button"
                                onClick={() => setReassigningId(null)}
                                className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition cursor-pointer"
                              >
                                Back
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
