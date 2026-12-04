'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Printer, ArrowLeft, ShieldCheck, CheckCircle2 } from 'lucide-react';
import Image from 'next/image';

export default function OrderInvoicePage() {
  const params = useParams();
  const router = useRouter();
  const orderId = params?.id as string;
  const [order, setOrder] = useState<any>(null);
  const [consolidatedOrders, setConsolidatedOrders] = useState<any[]>([]);
  const [selectedBillId, setSelectedBillId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const requestedBill = searchParams.get('bill') || '';
    const idsParam = searchParams.get('ids') || '';
    const uniqueIds = Array.from(
      new Set(
        (idsParam ? idsParam.split(',') : [orderId])
          .map((x) => x.trim())
          .filter(Boolean)
      )
    );
    if (uniqueIds.length === 0 && orderId) uniqueIds.push(orderId);

    Promise.all(
      uniqueIds.map((id) =>
        fetch(`/api/customer/orders?id=${encodeURIComponent(id)}`)
          .then((res) => res.json())
          .then((d) => (d.success && d.data ? d.data : null))
          .catch(() => null)
      )
    )
      .then((results) => {
        const valid = results.filter(Boolean);
        if (valid.length > 0) {
          setConsolidatedOrders(valid);
          const primary = valid[0];
          setOrder(primary);
          const history = Array.isArray(primary.billHistory) ? primary.billHistory : [];
          if (requestedBill && history.some((b: any) => b.id === requestedBill || b.billNumber === requestedBill)) {
            const match = history.find((b: any) => b.id === requestedBill || b.billNumber === requestedBill);
            setSelectedBillId(match.id);
          } else if (history.length > 0) {
            setSelectedBillId(history[history.length - 1].id);
          }
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [orderId]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-xs text-slate-500">
        Loading Tax Invoice...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800">Invoice Not Found</h2>
        <p className="text-xs text-slate-500">The requested order invoice could not be located.</p>
        <button
          onClick={() => router.back()}
          className="text-xs font-bold text-agri-green hover:underline"
        >
          &larr; Return to Orders
        </button>
      </div>
    );
  }

  const isConsolidated = consolidatedOrders.length > 1;
  const activeOrders = isConsolidated ? consolidatedOrders : [order];
  const shipping = order.shippingAddress || {};
  const combinedSubtotal = activeOrders.reduce((s, o) => s + Number(o.subtotalAmount || 0), 0);
  const combinedDiscount = activeOrders.reduce((s, o) => s + Number(o.discountAmount || 0), 0);
  const combinedTax = activeOrders.reduce((s, o) => s + Number(o.taxAmount || 0), 0);
  const combinedDelivery = activeOrders.reduce((s, o) => s + Number(o.deliveryFee || 0), 0);
  const combinedTotal = activeOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
  const combinedItems = activeOrders.flatMap((o) =>
    (o.items || []).map((item: any) => ({
      ...item,
      _orderNumber: o.orderNumber || o.id,
      _originLabel:
        o.orderType === 'RENTAL'
          ? 'Rent Equipment'
          : o.orderType === 'SERVICE'
          ? 'Rent Service'
          : 'Shop Product',
    }))
  );
  const cgst = Math.round(combinedTax / 2);
  const sgst = combinedTax - cgst;
  const billHistory: any[] = Array.isArray(order.billHistory) && order.billHistory.length > 0
    ? order.billHistory
    : [
        {
          id: 'bill-1',
          version: 1,
          billNumber: order.invoiceNumber || order.orderNumber.replace(/^(AGM|RNT|SRV)/i, 'INV'),
          billType: 'ORDER_PLACED',
          title: 'Order Placed Bill',
          status: String(order.status || 'CONFIRMED').toUpperCase(),
          paymentStatus: order.paymentStatus || 'PENDING',
          totalAmount: order.totalAmount,
          refundAmount: order.refundAmount,
          refundId: order.refundId,
          reason: order.cancellationReason || order.returnReason,
          updatedBy: 'System',
          generatedAt: order.createdAt,
        },
      ];
  const activeBill = billHistory.find((b) => b.id === selectedBillId) || billHistory[billHistory.length - 1];
  const orderStatus = String(activeBill?.status || order.status || '').toUpperCase();
  const activePaymentStatus = activeBill?.paymentStatus || order.paymentStatus || 'PENDING';
  const activeRefundId = activeBill?.refundId ?? (orderStatus === 'CANCELLED' || orderStatus.startsWith('RETURNED') ? order.refundId : undefined);
  const activeRefundAmount = activeBill?.refundAmount ?? order.refundAmount ?? order.totalAmount;
  const activeReason = activeBill?.reason ?? (orderStatus === 'CANCELLED' ? order.cancellationReason : order.returnReason);
  const isCancelled = orderStatus === 'CANCELLED';
  const isReturned = orderStatus.startsWith('RETURNED');

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6 text-slate-800">
      {/* Top Action Bar (hidden when printing) */}
      <div className="flex justify-between items-center print:hidden border-b border-slate-200 pb-4">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Orders
        </button>

        <button
          onClick={() => window.print()}
          className="bg-agri-green hover:bg-agri-green-dark text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-sm transition"
        >
          <Printer className="w-4 h-4" /> Print / Save This Bill PDF
        </button>
      </div>

      {/* Distinct Generated Bills Selector (hidden when printing) */}
      <div className="print:hidden bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
            Generated Bills for Order #{order.orderNumber} ({billHistory.length} {billHistory.length === 1 ? 'Bill' : 'Distinct Bills'})
          </div>
          <span className="text-[11px] text-slate-500">Select any bill revision to view or print separately</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {billHistory.map((b: any) => {
            const isActive = b.id === activeBill.id;
            const bStatus = String(b.status || '').toUpperCase();
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedBillId(b.id)}
                className={`text-left px-3 py-2 rounded-xl border text-[11px] transition cursor-pointer ${
                  isActive
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                    : bStatus === 'CANCELLED'
                    ? 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100'
                    : bStatus.startsWith('RETURNED')
                    ? 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                    : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="font-extrabold">
                  #{b.version} &bull; {b.title}
                </div>
                <div className={`font-mono text-[10px] ${isActive ? 'text-emerald-100' : 'text-slate-500'}`}>
                  {b.billNumber} &bull; {bStatus.replace(/_/g, ' ')} &bull; {b.paymentStatus}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Invoice Printable Sheet */}
      <div className="bg-white border border-slate-300 p-8 rounded-2xl shadow-sm space-y-6 text-xs print:border-none print:shadow-none print:p-0">
        {/* Header */}
        <div className="flex justify-between items-start border-b border-slate-200 pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Image
                src="/images/agrimart_logo_en_transparent.png"
                alt="Agri Mart Mega"
                width={160}
                height={40}
                className="h-10 w-auto object-contain"
              />
            </div>
            <div className="text-[10px] text-slate-500">
              AGRI MART MEGA &bull; ROI E-Commerce Hubs Pvt Ltd
            </div>
            <div className="text-[10px] text-slate-500">
              GSTIN: <strong>29AAACA1234F1Z8</strong> &bull; PAN: AAACA1234F
            </div>
            <div className="text-[10px] text-slate-500">
              Dark Warehouse Origin: {order.warehouse?.name || 'Hubballi Central Fulfillment Hub'}
            </div>
          </div>

          <div className="text-right space-y-1">
            <div className="text-sm font-black text-slate-950 uppercase tracking-wider">
              {isConsolidated
                ? 'CONSOLIDATED TAX INVOICE'
                : isCancelled
                ? 'CANCELLATION & REFUND BILL'
                : isReturned
                ? 'RETURN & REFUND BILL'
                : 'TAX INVOICE'}
            </div>
            <div className="text-[11px] font-bold text-slate-700">
              {isConsolidated
                ? `Combined Bill (${consolidatedOrders.length} Orders: ${consolidatedOrders.map((o) => o.orderNumber || o.id).join(', ')})`
                : `Bill #${activeBill.version}: ${activeBill.title}`}
            </div>
            <div className="font-mono text-xs font-bold text-agri-green-dark">
              Bill No: {isConsolidated ? `CON-${consolidatedOrders.map((o) => String(o.orderNumber || o.id).slice(-4)).join('-')}` : activeBill.billNumber}
            </div>
            <div className="text-[11px] text-slate-500">
              Bill Generated: {new Date(activeBill.generatedAt || order.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </div>
            <div className="text-[11px] text-slate-500">
              Order Status:{' '}
              <strong className={isCancelled ? 'text-rose-700' : isReturned ? 'text-amber-700' : 'text-emerald-700'}>
                {orderStatus.replace(/_/g, ' ')}
              </strong>
            </div>
            <div className="text-[11px] text-slate-500">
              Payment Status:{' '}
              <strong className={activePaymentStatus === 'REFUNDED' || activePaymentStatus === 'PAID' ? 'text-emerald-700' : 'text-amber-700'}>
                {activePaymentStatus}
              </strong>{' '}
              ({order.paymentMethod})
            </div>
          </div>
        </div>

        {/* Approved Rental / Service Booking Confirmation Banner */}
        {(order.orderType === 'RENTAL' || order.orderType === 'SERVICE') && !isCancelled && !isReturned && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                {['PENDING_APPROVAL', 'REQUESTED'].includes(orderStatus)
                  ? `Order Placed Bill — Your ${order.orderType === 'RENTAL' ? 'equipment rental' : 'farm service'} request is logged and awaiting warehouse stock verification.`
                  : `Booking Confirmed & Approved — Your ${order.orderType === 'RENTAL' ? 'equipment rental' : 'farm service'} has been verified in stock and officially booked.`}
              </span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-extrabold text-[10px] uppercase">
              {orderStatus.replace(/_/g, ' ')}
            </span>
          </div>
        )}

        {/* Cancelled / Returned Status & Refund Banner */}
        {(isCancelled || isReturned) && (
          <div
            className={`p-4 rounded-xl border space-y-1.5 ${
              isCancelled
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-extrabold text-xs uppercase tracking-wide">
                {isCancelled
                  ? order.orderType === 'RENTAL' || order.orderType === 'SERVICE'
                    ? 'Booking Denied / Cancelled — Official Refund Bill'
                    : 'Order Cancelled — Official Refund Bill'
                  : 'Return & Refund Bill'}
              </div>
              {activePaymentStatus === 'REFUNDED' || activeRefundId ? (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 font-extrabold text-[11px]">
                  ₹{Number(activeRefundAmount || 0).toLocaleString('en-IN')} Refunded
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300 font-extrabold text-[11px]">
                  Payment: {activePaymentStatus || 'UNPAID'}
                </span>
              )}
            </div>
            {activeRefundId && (
              <div className="text-[11px]">
                Refund Reference: <strong className="font-mono">{activeRefundId}</strong>
              </div>
            )}
            {isCancelled && activeReason && (
              <div className="text-[11px] bg-white/70 border border-rose-200 rounded-lg px-3 py-2 mt-1">
                Cancellation / Denial Reason Summary: <strong>{activeReason}</strong>
              </div>
            )}
            {isReturned && (
              <div className="text-[11px] space-y-0.5">
                {order.returnReason && (
                  <div>
                    Return Reason: <strong>{order.returnReason}</strong>
                    {order.returnSummary ? ` — ${order.returnSummary}` : ''}
                  </div>
                )}
                {order.returnPickupAddress && (
                  <div>
                    Pickup Address: <strong>{order.returnPickupAddress}</strong>
                    {order.returnPickupPhone ? ` (Phone: ${order.returnPickupPhone})` : ''}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Addresses */}
        <div className="grid grid-cols-2 gap-8 py-2">
          <div className="space-y-1">
            <div className="font-bold text-[11px] uppercase tracking-wider text-slate-400">Sold & Dispatched By:</div>
            <div className="font-bold text-slate-900">{order.warehouse?.name || 'Hubballi Central Dark Warehouse'}</div>
            <div className="text-slate-600 text-[11px] leading-relaxed">
              {order.warehouse?.address || 'Plot 44-B, KIADB Industrial Area, Tarihal, Hubballi, Karnataka - 580026'}
            </div>
            <div className="text-slate-600 text-[11px]">Kisan Helpline: 1800-425-AGRI</div>
          </div>

          <div className="space-y-1">
            <div className="font-bold text-[11px] uppercase tracking-wider text-slate-400">Bill To / Deliver To:</div>
            <div className="font-bold text-slate-900">{shipping.fullName || 'Farmer Partner'}</div>
            <div className="text-slate-600 text-[11px] leading-relaxed">
              {shipping.addressLine}, {shipping.taluk ? shipping.taluk + ' Taluk,' : ''} {shipping.village ? shipping.village + ',' : ''}
              <br />
              {shipping.district}, Karnataka - {shipping.pincode}
            </div>
            <div className="text-slate-600 text-[11px]">Mobile: +91 {shipping.mobile}</div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[10px] uppercase">
              <tr>
                <th className="py-2.5 px-3">#</th>
                <th className="py-2.5 px-3">Description of Goods</th>
                <th className="py-2.5 px-3">HSN Code</th>
                <th className="py-2.5 px-3 text-center">Qty</th>
                <th className="py-2.5 px-3 text-right">Unit Price</th>
                <th className="py-2.5 px-3 text-right">Taxable Value</th>
                <th className="py-2.5 px-3 text-right">GST Rate</th>
                <th className="py-2.5 px-3 text-right">Total (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[11px]">
              {combinedItems.map((item: any, idx: number) => (
                <tr key={`${item._orderNumber}-${item.id}-${idx}`}>
                  <td className="py-2.5 px-3 text-slate-400 font-mono">{idx + 1}</td>
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-slate-900">
                      {item.productName}{' '}
                      {isConsolidated && (
                        <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[9px] font-extrabold uppercase">
                          {item._originLabel} #{item._orderNumber}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Specs: {item.variantTitle || 'Standard'} &bull; SKU: {item.sku || 'AGRI-ITEM'}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-500 font-mono">8432.29</td>
                  <td className="py-2.5 px-3 text-center font-bold">{item.quantity}</td>
                  <td className="py-2.5 px-3 text-right">₹{Number(item.unitPrice || 0).toLocaleString('en-IN')}</td>
                  <td className="py-2.5 px-3 text-right">₹{(Number(item.unitPrice || 0) * Number(item.quantity || 1)).toLocaleString('en-IN')}</td>
                  <td className="py-2.5 px-3 text-right">5%</td>
                  <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                    ₹{Number(item.totalPrice || 0).toLocaleString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Calculation Summary */}
        <div className="flex justify-end pt-2">
          <div className="w-72 space-y-1.5 text-[11px]">
            <div className="flex justify-between text-slate-600">
              <span>Taxable Subtotal:</span>
              <span className="font-semibold">₹{combinedSubtotal.toLocaleString('en-IN')}</span>
            </div>
            {combinedDiscount > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Coupon Discount ({order.couponCode || 'PROMO'}):</span>
                <span>- ₹{combinedDiscount.toLocaleString('en-IN')}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>CGST (2.5%):</span>
              <span>₹{cgst.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>SGST (2.5%):</span>
              <span>₹{sgst.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Fulfillment & Delivery Freight:</span>
              <span>{combinedDelivery === 0 ? 'FREE (Express Subsidy)' : `₹${combinedDelivery.toLocaleString('en-IN')}`}</span>
            </div>
            <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-black text-slate-950">
              <span>Net Invoice Total:</span>
              <span className="text-agri-green-dark">₹{combinedTotal.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        {/* Footer Notes */}
        <div className="border-t border-slate-200 pt-4 text-[10px] text-slate-500 space-y-1">
          <p>
            <strong>Declaration:</strong> This is a computer-generated tax invoice issued in accordance with Section 31 of the CGST Act 2017. All machinery covered by comprehensive 1-Year AMC warrantied by authorized Agri Mart Mega service networks.
          </p>
          <p>
            For support or warranty claims, contact Hubballi Support Desk at support@agrimart.in or call toll-free 1800-425-AGRI.
          </p>
        </div>
      </div>
    </div>
  );
}
