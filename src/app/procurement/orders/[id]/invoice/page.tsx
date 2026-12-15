'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Printer, Sprout, CheckCircle2 } from 'lucide-react';

export default function ProcurementPopOrderInvoicePage() {
  const params = useParams();
  const id = decodeURIComponent(String(params?.id || ''));
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`/api/procurement/pop-orders?id=${encodeURIComponent(id)}`, {
          cache: 'no-store',
        });
        const json = await res.json();
        if (json.success && json.order) {
          setOrder(json.order);
        } else {
          setError(json.error || 'Invoice not found.');
        }
      } catch {
        setError('Unable to load invoice.');
      } finally {
        setLoading(false);
      }
    };
    if (id) load();
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto p-10 text-center text-sm text-slate-500">
        Generating Customer Invoice...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-3xl mx-auto p-10 text-center space-y-4">
        <p className="text-sm font-bold text-rose-600">{error || 'Invoice not found.'}</p>
        <Link
          href="/procurement/orders"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Procurement Orders</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/procurement/orders"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50"
        >
          <ArrowLeft className="w-4 h-4 text-emerald-700" />
          <span>Back to POP Orders</span>
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer shadow-xs"
        >
          <Printer className="w-4 h-4" />
          <span>Print Customer Invoice</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border-2 border-slate-200 p-6 sm:p-8 shadow-sm space-y-6 text-slate-800">
        {/* Invoice Brand Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="flex items-center gap-2 text-emerald-800 font-black text-xl">
              <Sprout className="w-6 h-6 text-emerald-700" />
              <span>AGRI MART MEGA</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Customer Tax &amp; Fulfillment Invoice (Package of Practice Order)
            </p>
          </div>
          <div className="text-right text-xs space-y-1">
            <div className="font-mono font-black text-base text-slate-900">
              INV-{order.orderNumber}
            </div>
            <div className="text-slate-500">
              Date: {new Date(order.createdAt).toLocaleDateString('en-IN')}
            </div>
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
              <CheckCircle2 className="w-3 h-3" />
              <span>{order.routingTarget === 'PENDING' ? 'POP Confirmed' : `Routed: ${order.routingTarget}`}</span>
            </div>
          </div>
        </div>

        {/* Billing & Shipping Customer Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 rounded-xl p-4 border border-slate-200">
          <div className="space-y-1">
            <div className="font-black uppercase text-[10px] tracking-wider text-slate-500">
              Customer Billing &amp; Shipping To
            </div>
            <div className="font-bold text-sm text-slate-900">{order.customerName}</div>
            <div>Mobile: <span className="font-mono font-semibold">{order.customerMobile}</span></div>
            {order.customerEmail && <div>Email: {order.customerEmail}</div>}
            <div className="text-slate-600">
              {[order.address, order.village, order.taluk, order.district, order.state, order.pinCode]
                .filter(Boolean)
                .join(', ')}
            </div>
          </div>
          <div className="space-y-1 sm:text-right">
            <div className="font-black uppercase text-[10px] tracking-wider text-slate-500">
              POP Order Summary
            </div>
            <div>POP Reference: <strong className="font-mono">{order.trackingCode}</strong></div>
            <div>Crop(s): <strong>{order.crop}</strong></div>
            <div>Payment Mode: <strong>{order.paymentMethod}</strong></div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-xs text-left">
            <thead className="bg-emerald-950 text-white uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Product / Service</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Crop</th>
                <th className="px-4 py-3 text-center">Qty</th>
                <th className="px-4 py-3 text-right">Unit Price</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(order.items || []).map((item: any, idx: number) => (
                <tr key={idx}>
                  <td className="px-4 py-3 font-mono text-slate-500">{idx + 1}</td>
                  <td className="px-4 py-3 font-bold text-slate-900">{item.name}</td>
                  <td className="px-4 py-3 text-slate-600">{item.category}</td>
                  <td className="px-4 py-3 text-slate-600">{item.cropName || order.crop}</td>
                  <td className="px-4 py-3 text-center font-bold">{item.quantity}</td>
                  <td className="px-4 py-3 text-right font-mono">
                    {item.unitPrice > 0 ? `₹${item.unitPrice.toLocaleString('en-IN')}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                    {item.totalPrice > 0 ? `₹${item.totalPrice.toLocaleString('en-IN')}` : 'POP Request'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="flex justify-end">
          <div className="w-full sm:w-72 bg-emerald-50 rounded-xl p-4 border border-emerald-200 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-mono font-bold">₹{Number(order.subtotal || 0).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Delivery Fee</span>
              <span className="font-mono font-bold">₹{Number(order.deliveryFee || 0).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-emerald-200 text-sm font-black text-emerald-950">
              <span>Grand Total</span>
              <span className="font-mono">₹{Number(order.totalAmount || 0).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
