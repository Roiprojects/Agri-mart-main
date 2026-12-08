'use client';

import React from 'react';
import { Printer, X } from 'lucide-react';
import { WmsButton } from './WmsButton';

export interface PrintableChallanData {
  documentTitle?: string;
  challanNumber: string;
  issuedAt?: string;
  referenceNumber?: string;
  ewayBillNo?: string;
  destinationType: 'WAREHOUSE' | 'FRANCHISEE' | 'CUSTOMER' | 'VENDOR';
  sourceName: string;
  sourceAddress?: string;
  sourceGstin?: string;
  destinationName: string;
  destinationAddress?: string;
  destinationPhone?: string;
  destinationGstin?: string;
  transportMethod: 'OWN_VEHICLE' | 'DELIVERY_PARTNER';
  driverName?: string;
  driverMobile?: string;
  driverLicenseNo?: string;
  vehicleNumber?: string;
  carrierName?: string;
  waybillNumber?: string;
  items: {
    productName: string;
    variantName?: string;
    sku?: string;
    hsnCode?: string;
    unit?: string;
    gstRate?: number;
    quantity: number;
    unitPrice?: number;
  }[];
  notes?: string;
}

export function DeliveryChallanModal({
  challan,
  onClose,
}: {
  challan: PrintableChallanData | null;
  onClose: () => void;
}) {
  if (!challan) return null;

  const totalQty = challan.items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
  const totalValue = challan.items.reduce(
    (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0),
    0
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0">
      <div className="bg-white border border-[#d2d6de] rounded-lg shadow-2xl w-full max-w-3xl my-6 print:border-0 print:shadow-none print:my-0">
        {/* Top Action Bar (hidden when printing) */}
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50 rounded-t-lg print:hidden">
          <div className="text-sm font-bold text-slate-800">
            Delivery Challan Preview — {challan.challanNumber}
          </div>
          <div className="flex items-center gap-2">
            <WmsButton
              variant="primary"
              size="sm"
              onClick={() => window.print()}
              icon={<Printer className="w-3.5 h-3.5" />}
            >
              Print / Save PDF
            </WmsButton>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Challan Sheet */}
        <div className="p-6 space-y-5 text-xs text-slate-800">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-800 pb-4">
            <div>
              <div className="text-lg font-black tracking-tight text-emerald-800 uppercase">
                Agri-Mart Logistics &amp; Supply Chain
              </div>
              <div className="text-[11px] text-slate-600">
                GSTIN: 29AABCA1234F1Z5 • State Code: 29 (Karnataka)
              </div>
              <div className="text-[11px] text-slate-600">
                Central Operations &amp; Warehouse Network, Hubballi / Bengaluru
              </div>
            </div>
            <div className="text-right">
              <div className="inline-block px-3 py-1 bg-slate-900 text-white font-bold uppercase tracking-wider text-[11px] rounded">
                {challan.documentTitle || 'Delivery Challan'}
              </div>
              <div className="mt-1.5 font-mono font-bold text-sm text-slate-900">
                {challan.challanNumber}
              </div>
              <div className="text-[11px] text-slate-500">
                Date:{' '}
                {challan.issuedAt
                  ? new Date(challan.issuedAt).toLocaleString('en-IN')
                  : new Date().toLocaleString('en-IN')}
              </div>
              {challan.referenceNumber && (
                <div className="text-[11px] text-slate-600 font-mono">
                  Ref: {challan.referenceNumber}
                </div>
              )}
              {challan.ewayBillNo && (
                <div className="text-[11px] text-emerald-700 font-mono font-bold">
                  E-Way Bill: {challan.ewayBillNo}
                </div>
              )}
            </div>
          </div>

          {/* Consignor & Consignee */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border border-slate-300 rounded p-3 bg-slate-50/50">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                From (Consignor / Source)
              </div>
              <div className="font-bold text-slate-900 text-sm">{challan.sourceName}</div>
              {challan.sourceAddress && (
                <div className="text-[11px] text-slate-600 mt-0.5">{challan.sourceAddress}</div>
              )}
              {challan.sourceGstin && (
                <div className="text-[11px] font-mono text-slate-600 mt-0.5">GSTIN: {challan.sourceGstin}</div>
              )}
            </div>
            <div className="border border-slate-300 rounded p-3 bg-slate-50/50">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                To (Consignee — {challan.destinationType})
              </div>
              <div className="font-bold text-slate-900 text-sm">{challan.destinationName}</div>
              {challan.destinationAddress && (
                <div className="text-[11px] text-slate-600 mt-0.5">{challan.destinationAddress}</div>
              )}
              {challan.destinationPhone && (
                <div className="text-[11px] text-slate-600 mt-0.5">Phone: {challan.destinationPhone}</div>
              )}
              {challan.destinationGstin && (
                <div className="text-[11px] font-mono text-slate-600 mt-0.5">GSTIN: {challan.destinationGstin}</div>
              )}
            </div>
          </div>

          {/* Transport Details */}
          <div className="border border-slate-300 rounded p-3 flex flex-wrap items-center justify-between gap-3 bg-emerald-50/30">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                Transport Mode
              </span>
              <span className="font-bold text-slate-900">
                {challan.transportMethod === 'OWN_VEHICLE'
                  ? 'In-House Transport (Own Vehicle)'
                  : `Channel Partner (${challan.carrierName || 'Logistics Partner'})`}
              </span>
            </div>
            {challan.transportMethod === 'OWN_VEHICLE' ? (
              <div className="flex flex-wrap gap-5 text-[11px]">
                <div>
                  <span className="text-slate-500">Vehicle No:</span>{' '}
                  <strong className="font-mono">{challan.vehicleNumber || '—'}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Driver:</span>{' '}
                  <strong>{challan.driverName || '—'}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Mobile:</span>{' '}
                  <strong>{challan.driverMobile || '—'}</strong>
                </div>
              </div>
            ) : (
              <div className="text-[11px]">
                <span className="text-slate-500">Waybill / E-Way Bill No:</span>{' '}
                <strong className="font-mono">{challan.waybillNumber || '—'}</strong>
              </div>
            )}
          </div>

          {/* Itemized Table */}
          <div className="border border-slate-300 rounded overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 text-[11px] font-bold text-slate-700">
                  <th className="py-2 px-3 border-r border-slate-300 w-10">#</th>
                  <th className="py-2 px-3 border-r border-slate-300">Product / Description</th>
                  <th className="py-2 px-3 border-r border-slate-300">SKU / HSN</th>
                  <th className="py-2 px-3 border-r border-slate-300 text-center">Qty / Unit</th>
                  <th className="py-2 px-3 border-r border-slate-300 text-right">Unit Price</th>
                  <th className="py-2 px-3 border-r border-slate-300 text-center">GST %</th>
                  <th className="py-2 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {challan.items.map((it, idx) => {
                  const qty = Number(it.quantity) || 0;
                  const price = Number(it.unitPrice) || 0;
                  const gst = Number(it.gstRate) || 0;
                  return (
                    <tr key={idx} className="border-b border-slate-200">
                      <td className="py-2 px-3 border-r border-slate-200 text-slate-500">{idx + 1}</td>
                      <td className="py-2 px-3 border-r border-slate-200">
                        <div className="font-semibold text-slate-800">{it.productName}</div>
                        {it.variantName && <div className="text-[10px] text-slate-500">{it.variantName}</div>}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-200 font-mono text-[11px]">
                        <div>{it.sku || '—'}</div>
                        {it.hsnCode && <div className="text-[10px] text-slate-500">HSN: {it.hsnCode}</div>}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-200 text-center font-bold">
                        {qty} {it.unit || 'pc'}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-200 text-right">
                        {price > 0 ? `₹${price.toLocaleString('en-IN')}` : '—'}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-200 text-center text-[11px]">
                        {gst > 0 ? `${gst}%` : '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold">
                        {price > 0 ? `₹${(qty * price).toLocaleString('en-IN')}` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 font-bold text-slate-900">
                  <td colSpan={3} className="py-2 px-3 border-r border-slate-300 text-right">
                    Total
                  </td>
                  <td className="py-2 px-3 border-r border-slate-300 text-center">{totalQty}</td>
                  <td className="py-2 px-3 border-r border-slate-300"></td>
                  <td className="py-2 px-3 border-r border-slate-300"></td>
                  <td className="py-2 px-3 text-right">
                    {totalValue > 0 ? `₹${totalValue.toLocaleString('en-IN')}` : '—'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {challan.notes && (
            <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded p-2.5">
              <strong>Notes:</strong> {challan.notes}
            </div>
          )}

          {/* Signatures */}
          <div className="grid grid-cols-3 gap-6 pt-8 text-center text-[11px] text-slate-600">
            <div className="border-t border-slate-400 pt-1.5">Authorized Signatory (Warehouse)</div>
            <div className="border-t border-slate-400 pt-1.5">Driver / Carrier Signature</div>
            <div className="border-t border-slate-400 pt-1.5">Receiver Signature &amp; Stamp</div>
          </div>
        </div>
      </div>
    </div>
  );
}
