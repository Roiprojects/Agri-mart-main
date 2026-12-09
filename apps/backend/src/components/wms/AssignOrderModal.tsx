'use client';

import React, { useState, useEffect } from 'react';
import { MapPin, CheckCircle2, AlertTriangle, Warehouse, Store, Loader2 } from 'lucide-react';
import { WmsDialog } from './WmsDialog';
import { WmsButton } from './WmsButton';

interface AssignOrderModalProps {
  open: boolean;
  onClose: () => void;
  order: any;
  actorStaffId?: string;
  isCentralAdmin?: boolean;
  isMainWarehouse?: boolean;
  assignedLocationIds?: string[];
  onAssigned: (message: string) => void;
}

export function AssignOrderModal({
  open,
  onClose,
  order,
  actorStaffId,
  isCentralAdmin = true,
  isMainWarehouse = true,
  assignedLocationIds = [],
  onAssigned,
}: AssignOrderModalProps) {
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<any>(null);
  const [error, setError] = useState('');
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  // Explicit Zero-Stock Confirmation Alert State
  const [confirmOutOfStockTarget, setConfirmOutOfStockTarget] = useState<any>(null);

  useEffect(() => {
    if (!open || !order?.id) return;
    setLoading(true);
    setError('');
    setConfirmOutOfStockTarget(null);
    fetch(`/api/warehouse/portal?routePreviewOrderId=${encodeURIComponent(order.id)}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.preview) {
          setPreview(json.preview);
        } else {
          setError(json.error || 'Could not load warehouses & stock proximity.');
        }
      })
      .catch((err) => setError(err?.message || 'Network error'))
      .finally(() => setLoading(false));
  }, [open, order?.id]);

  const executeAssign = async (loc: any, confirmOutOfStock: boolean) => {
    setSubmittingId(loc.locationId);
    setError('');
    try {
      const res = await fetch('/api/warehouse/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ASSIGN_ORDER_TO_LOCATION',
          actorStaffId,
          orderId: order.id,
          targetLocationId: loc.locationId,
          targetLocationKind: loc.locationKind,
          confirmOutOfStock,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        if (json.requiresOutOfStockConfirm) {
          setConfirmOutOfStockTarget({ loc, shortages: json.shortages || [] });
          return;
        }
        setError(json.error || 'Assignment failed');
        return;
      }
      setConfirmOutOfStockTarget(null);
      onAssigned(json.message || `Assigned Order #${order.orderNumber} to ${loc.name}`);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Request failed');
    } finally {
      setSubmittingId(null);
    }
  };

  if (!order) return null;

  // Combine Warehouses & Franchisees sorted strictly by GPS distance (nearest at top!)
  // Branch/Sub-Warehouses cannot reassign to other Warehouses — only to Franchisees linked to them.
  const isBranchRestricted = !isCentralAdmin && !isMainWarehouse;
  const combinedLocations = preview
    ? [...(isBranchRestricted ? [] : preview.warehousePreviews || []), ...(preview.franchiseePreviews || [])]
        .filter((loc: any) => {
          if (!isBranchRestricted) return true;
          if (loc.locationKind !== 'FRANCHISEE') return false;
          if (!Array.isArray(loc.linkedWarehouseIds) || assignedLocationIds.length === 0) return true;
          return loc.linkedWarehouseIds.some((id: string) => assignedLocationIds.includes(id));
        })
        .sort((a: any, b: any) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999))
    : [];

  return (
    <WmsDialog
      open={open}
      onClose={onClose}
      title={`Assign Order #${order.orderNumber} — Nearest Warehouses & Franchisees`}
      subtitle="Sorted automatically by GPS proximity (nearest at top) with live stock match. Assigning moves the Order (zero premature stock deduction)."
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        {/* Order Summary Strip */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <div className="font-semibold text-slate-900">
              {order.shippingAddress?.fullName || order.customerName || 'Customer'}
            </div>
            <div className="text-[11px] text-slate-500">
              {[order.shippingAddress?.line1, order.shippingAddress?.district, order.shippingAddress?.pincode]
                .filter(Boolean)
                .join(', ') || 'Customer Delivery Address'}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(order.items || []).map((it: any, i: number) => (
              <span
                key={it.id || i}
                className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-700"
              >
                {it.productName} × <strong>{it.quantity}</strong>
              </span>
            ))}
          </div>
        </div>

        {error && (
          <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-700 rounded-lg p-3 text-xs font-medium">
            {error}
          </div>
        )}

        {/* Zero-Stock Confirmation Alert Popup Banner */}
        {confirmOutOfStockTarget && (
          <div
            role="alertdialog"
            aria-label="Confirm out of stock assignment"
            className="bg-amber-50 border-2 border-amber-400 rounded-xl p-4 space-y-3 text-xs"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-amber-950 text-sm">
                  {confirmOutOfStockTarget.loc.name} does not have enough stock. Do you still want to assign this order?
                </div>
                <p className="text-amber-900">
                  Shortage:{' '}
                  <strong>
                    {(confirmOutOfStockTarget.shortages || [])
                      .map((s: any) => `${s.productName} (Avail ${s.available} / Need ${s.needed})`)
                      .join(', ')}
                  </strong>
                  . If you confirm, the order will be placed in <strong>{confirmOutOfStockTarget.loc.name}</strong>&apos;s
                  queue as <strong>WAITING FOR STOCK</strong> so they can raise an <strong>STR (Stock Transfer Request)</strong>{' '}
                  from another warehouse and then fulfill it.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <WmsButton
                variant="secondary"
                size="sm"
                onClick={() => setConfirmOutOfStockTarget(null)}
              >
                Cancel
              </WmsButton>
              <WmsButton
                variant="primary"
                size="sm"
                loading={submittingId === confirmOutOfStockTarget.loc.locationId}
                onClick={() => executeAssign(confirmOutOfStockTarget.loc, true)}
              >
                Yes, Assign Anyway (Waiting for Stock)
              </WmsButton>
            </div>
          </div>
        )}

        {loading ? (
          <div className="py-10 text-center text-slate-500 text-xs flex flex-col items-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>Calculating GPS distances &amp; checking live stock across all warehouses...</span>
          </div>
        ) : (
          <div className="space-y-2 max-h-[52vh] overflow-y-auto pr-1">
            {combinedLocations.map((loc: any, idx: number) => {
              const isFr = loc.locationKind === 'FRANCHISEE';
              const isNearest = idx === 0;
              return (
                <div
                  key={loc.locationId}
                  className={`border rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                    loc.canFulfillAll
                      ? 'bg-white border-emerald-200/90 hover:border-emerald-400'
                      : 'bg-slate-50/70 border-slate-200 hover:border-amber-300'
                  }`}
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {isFr ? (
                        <Store className="w-4 h-4 text-purple-600 shrink-0" />
                      ) : (
                        <Warehouse className="w-4 h-4 text-emerald-700 shrink-0" />
                      )}
                      <span className="font-bold text-slate-900 text-xs">{loc.name}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                        {isFr ? 'Franchisee' : loc.tier === 'MAIN' ? 'Main Warehouse' : 'Warehouse'}
                      </span>
                      {isNearest && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white">
                          Nearest (#1)
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-600">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {Number(loc.distanceKm || 0).toFixed(1)} km away
                      </span>
                    </div>

                    {loc.canFulfillAll ? (
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>All ordered items in stock — ready for immediate dispatch</span>
                        </div>
                        {Array.isArray(loc.itemStocks) && loc.itemStocks.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {loc.itemStocks.map((st: any, sIdx: number) => (
                              <span
                                key={sIdx}
                                className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold"
                              >
                                {st.productName}: Current Stock {st.available} (On Hand {st.onHand} • Need {st.needed})
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Stock Shortage:{' '}
                          {(loc.shortages || [])
                            .map((s: any) => `${s.productName} (Avail: ${s.available} / Need: ${s.needed})`)
                            .join(', ')}
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <WmsButton
                      variant={loc.canFulfillAll ? 'success' : 'secondary'}
                      size="sm"
                      loading={submittingId === loc.locationId}
                      onClick={() => {
                        if (!loc.canFulfillAll) {
                          setConfirmOutOfStockTarget({ loc, shortages: loc.shortages || [] });
                        } else {
                          executeAssign(loc, false);
                        }
                      }}
                    >
                      {loc.canFulfillAll ? 'Assign Order' : 'Assign (Out of Stock)'}
                    </WmsButton>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <WmsButton variant="secondary" onClick={onClose}>
            Close
          </WmsButton>
        </div>
      </div>
    </WmsDialog>
  );
}
