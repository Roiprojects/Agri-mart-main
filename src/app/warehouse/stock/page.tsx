'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Search,
  FileText,
  Layers,
  Plus,
  SlidersHorizontal,
  PackageCheck,
  Boxes,
  ShieldAlert,
  ArrowUpRight,
  Lock,
  Wrench,
  Minus,
} from 'lucide-react';
import { useWmsContext } from '@/components/wms/WmsContext';
import { WmsLoadingState } from '@/components/wms/WmsLoadingState';
import { WmsButton } from '@/components/wms/WmsButton';
import { WmsDialog } from '@/components/wms/WmsDialog';
import { RecordInwardInvoiceModal } from '@/components/wms/RecordInwardInvoiceModal';

const SHELF_BADGE: Record<string, { label: string; cls: string }> = {
  FRESH_GT_90D: { label: 'Fresh >90d', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  MID_30_90D: { label: 'Mid 30–90d', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  NEAR_EXPIRY_LT_30D: { label: 'Near Exp <30d', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  NO_EXPIRY: { label: 'Non-Perishable', cls: 'bg-slate-50 text-slate-600 border-slate-200' },
};

export default function StockModulePage() {
  const { loading, portalData, accessibleLocations, isCentralAdmin, activeStaff, postAction } = useWmsContext();
  const [activeView, setActiveView] = useState<'PRODUCTS' | 'RENTALS'>('PRODUCTS');
  const [locationId, setLocationId] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [balanceFilter, setBalanceFilter] = useState<'ALL' | 'ON_HAND' | 'RESERVED' | 'AVAILABLE' | 'RETURN_BUFFER' | 'HELD' | 'INCOMING'>('ALL');
  const [stockModal, setStockModal] = useState<any>(null);
  const [rentalModal, setRentalModal] = useState<{
    mode: 'OPENING' | 'IN' | 'OUT';
    warehouseId: string;
    rentalProductId: string;
    rentalProductName: string;
    quantity: number;
    isReturnFromCustomer: boolean;
    reason: string;
  } | null>(null);
  const [inwardModalState, setInwardModalState] = useState<{ open: boolean; product?: any }>({ open: false });
  const [batchInspector, setBatchInspector] = useState<any>(null);
  const [bindVendorModal, setBindVendorModal] = useState<any>(null);

  const vendors = portalData?.vendors || [];
  const accessibleWarehouses = accessibleLocations.filter((l: any) => l.kind === 'WAREHOUSE');

  useEffect(() => {
    if (accessibleLocations.length > 0 && !accessibleLocations.some((l: any) => l.id === locationId)) {
      setLocationId(accessibleLocations[0].id);
    }
  }, [accessibleLocations, locationId]);

  const computeIncomingQty = (locId: string, productId: string, variantId: string) => {
    let total = 0;
    for (const t of portalData?.transfers || []) {
      for (const g of t.groups || []) {
        if (g.destinationId === locId && ['IN_TRANSIT', 'PARTIAL_RECEIPT', 'PENDING_SIGNED_COPY'].includes(g.status)) {
          for (const it of g.items || []) {
            if (it.productId === productId && it.variantId === variantId) {
              total += Math.max(0, it.packedQty - (it.receivedGoodQty + it.receivedDamagedQty));
            }
          }
        }
      }
    }
    for (const fr of portalData?.factoryRequests || []) {
      if (fr.warehouseId === locId && fr.status === 'DISPATCHED') {
        for (const it of fr.items || []) {
          if (it.productId === productId && it.variantId === variantId) {
            total += Math.max(0, (it.dispatchedQty || it.requestedQty) - ((it.receivedGoodQty || 0) + (it.receivedDamagedQty || 0)));
          }
        }
      }
    }
    return total;
  };

  const allEnrichedRows = useMemo(() => {
    return (portalData?.catalogVariants || []).map((cv: any) => {
      const row = (portalData?.stocks || []).find(
        (s: any) => s.locationId === locationId && s.productId === cv.productId && s.variantId === cv.variantId
      );
      const batches = (portalData?.stockBatches || []).filter(
        (b: any) => b.locationId === locationId && b.productId === cv.productId && b.variantId === cv.variantId
      );
      const onHand = row?.onHand || 0;
      const reserved = row?.reserved || 0;
      const available = Math.max(0, onHand - reserved);
      const returnedBuffer = row?.returnedBuffer || 0;
      const held = row?.held || 0;
      const openingStockSet = Boolean(row?.openingStockSet);
      const incoming = computeIncomingQty(locationId, cv.productId, cv.variantId);
      return { cv, onHand, reserved, available, returnedBuffer, held, incoming, batches, openingStockSet };
    });
  }, [portalData, locationId]);

  const rentalRows = useMemo(() => {
    const whId = accessibleWarehouses.some((w: any) => w.id === locationId)
      ? locationId
      : accessibleWarehouses[0]?.id || locationId;
    const list = (portalData?.rentalProducts || []).map((rp: any) => {
      const stk = (portalData?.rentalStocks || []).find(
        (rs: any) => rs.warehouseId === whId && rs.rentalProductId === rp.id
      );
      const onHand = stk?.onHand ?? 0;
      const rentedOut = stk?.rentedOut ?? 0;
      const available = Math.max(0, onHand - rentedOut);
      const openingStockSet = Boolean(stk?.openingStockSet);
      return { rp, warehouseId: whId, onHand, rentedOut, available, openingStockSet };
    });
    if (!searchQuery.trim()) return list;
    const q = searchQuery.trim().toLowerCase();
    return list.filter(({ rp }: any) =>
      `${rp.name || rp.title || ''} ${rp.category || ''} ${rp.sku || ''} ${rp.id || ''}`.toLowerCase().includes(q)
    );
  }, [portalData, locationId, accessibleWarehouses, searchQuery]);

  const kpis = useMemo(() => {
    let totalOnHand = 0;
    let totalAvailable = 0;
    let totalQuarantined = 0;
    let totalIncoming = 0;
    let inStockSkus = 0;
    for (const r of allEnrichedRows) {
      totalOnHand += r.onHand;
      totalAvailable += r.available;
      totalQuarantined += r.returnedBuffer + r.held;
      totalIncoming += r.incoming;
      if (r.onHand > 0) inStockSkus++;
    }
    return {
      totalSkus: allEnrichedRows.length,
      inStockSkus,
      totalOnHand,
      totalAvailable,
      totalQuarantined,
      totalIncoming,
    };
  }, [allEnrichedRows]);

  const rows = useMemo(() => {
    return allEnrichedRows
      .filter(({ cv }: any) => {
        if (categoryFilter !== 'ALL' && cv.categoryId !== categoryFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          const hay = `${cv.productName || ''} ${cv.variantName || ''} ${cv.sku || ''} ${cv.categoryName || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .filter((item: any) => {
        if (balanceFilter === 'ON_HAND') return item.onHand > 0;
        if (balanceFilter === 'RESERVED') return item.reserved > 0;
        if (balanceFilter === 'AVAILABLE') return item.available > 0;
        if (balanceFilter === 'RETURN_BUFFER') return item.returnedBuffer > 0;
        if (balanceFilter === 'HELD') return item.held > 0;
        if (balanceFilter === 'INCOMING') return item.incoming > 0;
        return true;
      });
  }, [allEnrichedRows, categoryFilter, searchQuery, balanceFilter]);

  if (loading && !portalData) {
    return <WmsLoadingState label="Loading Product, Variant & Batch Stock..." />;
  }

  const isSelectedLocationWarehouse = accessibleWarehouses.some((w: any) => w.id === locationId);
  const recentLogs = (portalData?.adjustmentLogs || [])
    .filter((l: any) => !locationId || l.locationId === locationId)
    .slice(0, 12);

  return (
    <div className="space-y-4">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Catalog SKUs</span>
            <Boxes className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">{kpis.inStockSkus}</span>
            <span className="text-xs text-slate-500">in stock / {kpis.totalSkus} total</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Sellable Available</span>
            <PackageCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-700 tabular-nums">
              {kpis.totalAvailable.toLocaleString('en-IN')}
            </span>
            <span className="text-xs text-slate-500">of {kpis.totalOnHand.toLocaleString('en-IN')} on hand</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Return Buffer &amp; Held</span>
            <ShieldAlert className={`w-4 h-4 ${kpis.totalQuarantined > 0 ? 'text-purple-600' : 'text-slate-300'}`} />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className={`text-2xl font-bold tabular-nums ${kpis.totalQuarantined > 0 ? 'text-purple-700' : 'text-slate-400'}`}>
              {kpis.totalQuarantined.toLocaleString('en-IN')}
            </span>
            <span className="text-xs text-slate-500">awaiting QC / inspection</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Incoming Transit</span>
            <span className={`text-xs font-semibold tabular-nums ${kpis.totalIncoming > 0 ? 'text-sky-700' : 'text-slate-400'}`}>
              {kpis.totalIncoming} units
            </span>
          </div>
          <div className="mt-2">
            {isSelectedLocationWarehouse ? (
              <WmsButton
                variant="success"
                size="md"
                className="w-full"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => setInwardModalState({ open: true })}
              >
                Stock In (Factory / Inward)
              </WmsButton>
            ) : (
              <span className="text-xs text-slate-500">Franchisee view (stock via STR transfers)</span>
            )}
          </div>
        </div>
      </div>

      {/* Products vs Rental Equipment Switcher */}
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs p-2 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveView('PRODUCTS')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeView === 'PRODUCTS' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Boxes className="w-3.5 h-3.5" />
            <span>Products Stock ({kpis.totalSkus})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('RENTALS')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeView === 'RENTALS' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Rental Equipment Stock ({(portalData?.rentalProducts || []).length})</span>
          </button>
        </div>
        <div className="text-[11px] text-slate-500 px-2">
          Opening Stock is strictly <strong className="text-slate-700">one-time</strong> per location; all subsequent changes use Stock In / Stock Out.
        </div>
      </div>

      {/* Main Inventory Card — PRODUCTS */}
      {activeView === 'PRODUCTS' && (
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search product, variant, or SKU..."
                  aria-label="Search product, variant, or SKU"
                  className="w-full border border-slate-200 rounded-lg pl-8.5 pr-3 py-1.5 text-xs text-slate-700 bg-slate-50/70 focus:bg-white focus:border-slate-400 outline-none transition-colors"
                />
              </div>

              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-700 bg-white cursor-pointer"
              >
                <option value="ALL">All Categories</option>
                {(portalData?.categories || []).map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>

              {accessibleLocations.length > 1 && (
                <select
                  aria-label="Select warehouse location"
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                  className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-700 bg-white cursor-pointer"
                >
                  {accessibleLocations.map((l: any) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              )}
            </div>

            {/* Clean Segmented Balance Filter */}
            <div className="inline-flex flex-wrap items-center bg-slate-100/80 p-0.5 rounded-lg border border-slate-200/70 text-[11px]">
              {[
                { key: 'ALL', label: 'All' },
                { key: 'AVAILABLE', label: 'In Stock' },
                { key: 'RESERVED', label: 'Reserved' },
                { key: 'RETURN_BUFFER', label: 'Return Buffer' },
                { key: 'HELD', label: 'Held' },
                { key: 'INCOMING', label: 'Incoming' },
              ].map((b) => {
                const active = balanceFilter === b.key;
                return (
                  <button
                    key={b.key}
                    type="button"
                    onClick={() => setBalanceFilter(active && b.key !== 'ALL' ? 'ALL' : (b.key as any))}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Clean Scannable Data Table */}
        <div tabIndex={0} role="region" aria-label="Warehouse Stock and Batch Inventory" className="overflow-x-auto max-h-[62vh]">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-50/95 backdrop-blur-xs text-[11px] uppercase tracking-wider text-slate-500 font-semibold border-b border-slate-200">
                <th className="py-3 px-4">Product &amp; Variant</th>
                <th className="py-3 px-3">SKU</th>
                <th className="py-3 px-3 text-right">On Hand</th>
                <th className="py-3 px-3 text-right">Reserved</th>
                <th className="py-3 px-3 text-right">Available</th>
                <th className="py-3 px-3 text-right">Return Buffer</th>
                <th className="py-3 px-3 text-right">Held</th>
                <th className="py-3 px-3 text-right">Incoming</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    No matching stock records for this filter.
                  </td>
                </tr>
              ) : (
                rows.map(({ cv, onHand, reserved, available, returnedBuffer, held, incoming, batches, openingStockSet }: any) => (
                  <tr key={`${cv.productId}-${cv.variantId}`} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 max-w-[300px]">
                      <div className="font-semibold text-slate-900 leading-snug flex items-center gap-1.5">
                        <span>{cv.productName}</span>
                        {openingStockSet && (
                          <span
                            title="Opening stock already set once (locked)"
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-[9px] font-semibold text-slate-500"
                          >
                            <Lock className="w-2.5 h-2.5" /> Opening Locked
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                        <span>{cv.variantName}</span>
                        <span className="text-slate-300">•</span>
                        <span>{cv.categoryName}</span>
                        {Number(cv.gstRate) > 0 && (
                          <>
                            <span className="text-slate-300">•</span>
                            <span>GST {cv.gstRate}%</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="font-mono text-[11px] text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                        {cv.sku}
                      </span>
                    </td>
                    <td className={`py-3 px-3 text-right tabular-nums ${onHand > 0 ? 'font-semibold text-slate-800' : 'text-slate-300'}`}>
                      {onHand.toLocaleString('en-IN')}
                    </td>
                    <td className={`py-3 px-3 text-right tabular-nums ${reserved > 0 ? 'font-semibold text-amber-600' : 'text-slate-300'}`}>
                      {reserved.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {available > 0 ? (
                        <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold">
                          {available.toLocaleString('en-IN')}
                        </span>
                      ) : (
                        <span className="text-slate-300">0</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {returnedBuffer > 0 ? (
                        <Link
                          href="/warehouse/exceptions"
                          className="inline-block px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 font-semibold border border-purple-200/80 hover:bg-purple-100"
                          title="Inspect quarantined sales returns"
                        >
                          {returnedBuffer}
                        </Link>
                      ) : (
                        <span className="text-slate-300">0</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {held > 0 ? (
                        <button
                          type="button"
                          onClick={() =>
                            postAction({
                              action: 'RELEASE_HELD_STOCK',
                              locationId,
                              productId: cv.productId,
                              variantId: cv.variantId,
                              productName: cv.productName,
                              variantName: cv.variantName,
                              qty: held,
                              toAvailable: true,
                              performedBy: activeStaff?.name,
                            })
                          }
                          title="Click to release held units back to sellable stock"
                          className="inline-block px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-semibold border border-rose-200 hover:bg-rose-100 cursor-pointer"
                        >
                          {held}
                        </button>
                      ) : (
                        <span className="text-slate-300">0</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {incoming > 0 ? (
                        <span className="inline-block px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 font-semibold">
                          +{incoming}
                        </span>
                      ) : (
                        <span className="text-slate-300">0</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        {isSelectedLocationWarehouse && (
                          <button
                            type="button"
                            title="Stock In for this SKU"
                            onClick={() => setInwardModalState({ open: true, product: cv })}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-emerald-700 bg-emerald-50/70 hover:bg-emerald-100 border border-emerald-200/70 transition-colors cursor-pointer"
                          >
                            <Plus className="w-3 h-3" /> Stock In
                          </button>
                        )}
                        {!openingStockSet && (
                          <button
                            type="button"
                            title="One-time Opening Stock setup"
                            onClick={() =>
                              setStockModal({
                                mode: 'OPENING',
                                locationId,
                                productId: cv.productId,
                                variantId: cv.variantId,
                                productName: cv.productName,
                                variantName: cv.variantName,
                                openingStockSet: false,
                                quantity: onHand,
                                delta: 0,
                                reason: 'One-time Opening Stock',
                              })
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition-colors cursor-pointer"
                          >
                            Set Opening
                          </button>
                        )}
                        <button
                          type="button"
                          title={openingStockSet ? 'Adjust stock (+/- delta)' : 'Adjust or set one-time opening balance'}
                          onClick={() =>
                            setStockModal({
                              mode: 'ADJUST',
                              locationId,
                              productId: cv.productId,
                              variantId: cv.variantId,
                              productName: cv.productName,
                              variantName: cv.variantName,
                              openingStockSet,
                              quantity: onHand,
                              delta: 0,
                              reason: '',
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3 h-3 text-slate-400" />
                          <span>Adjust</span>
                        </button>
                        {batches.length > 0 && (
                          <button
                            type="button"
                            title="Inspect batch shelf-life splits"
                            onClick={() => setBatchInspector({ cv, batches })}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                          >
                            <Layers className="w-3 h-3 text-slate-400" />
                            <span>{batches.length}</span>
                          </button>
                        )}
                        <Link
                          href={`/warehouse/reports?search=${encodeURIComponent(cv.sku || cv.productName)}`}
                          title="View SKU Movement Ledger"
                          className="p-1.5 rounded-md text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Rental Equipment Stock Card — Per-Warehouse (One-Time Opening + Stock In / Out) */}
      {activeView === 'RENTALS' && (
        <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search rental equipment..."
                  aria-label="Search rental equipment"
                  className="w-full border border-slate-200 rounded-lg pl-8.5 pr-3 py-1.5 text-xs text-slate-700 bg-slate-50/70 focus:bg-white outline-none"
                />
              </div>
              {accessibleWarehouses.length > 1 && (
                <select
                  aria-label="Select warehouse for rental equipment stock"
                  value={accessibleWarehouses.some((w: any) => w.id === locationId) ? locationId : accessibleWarehouses[0]?.id || ''}
                  onChange={(e) => setLocationId(e.target.value)}
                  className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-700 bg-white cursor-pointer"
                >
                  {accessibleWarehouses.map((w: any) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              )}
            </div>
            <Link
              href="/warehouse/orders"
              className="text-xs font-medium text-emerald-700 hover:underline"
            >
              View Rent Product Bookings →
            </Link>
          </div>

          <div tabIndex={0} role="region" aria-label="Warehouse Rental Equipment Stock" className="overflow-x-auto max-h-[62vh]">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-slate-50/95 text-[11px] uppercase tracking-wider text-slate-500 font-semibold border-b border-slate-200">
                  <th className="py-3 px-4">Rental Equipment</th>
                  <th className="py-3 px-3">Daily Rate</th>
                  <th className="py-3 px-3 text-right">On Hand</th>
                  <th className="py-3 px-3 text-right">Rented Out</th>
                  <th className="py-3 px-3 text-right">Available</th>
                  <th className="py-3 px-3">Opening Stock</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rentalRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No rental equipment catalog items found.
                    </td>
                  </tr>
                ) : (
                  rentalRows.map(({ rp, warehouseId: whId, onHand, rentedOut, available, openingStockSet }: any) => {
                    const eqName = rp.name || rp.title || rp.id;
                    const rate = rp.dailyRate ?? rp.pricePerDay ?? rp.price ?? 0;
                    return (
                      <tr key={rp.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{eqName}</div>
                          <div className="text-[11px] text-slate-500">
                            {rp.category || 'Farm Machinery'} • {rp.sku || rp.id}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-700">
                          ₹{Number(rate).toLocaleString('en-IN')}/day
                        </td>
                        <td className={`py-3 px-3 text-right tabular-nums ${onHand > 0 ? 'font-semibold text-slate-800' : 'text-slate-300'}`}>
                          {onHand}
                        </td>
                        <td className={`py-3 px-3 text-right tabular-nums ${rentedOut > 0 ? 'font-semibold text-amber-600' : 'text-slate-300'}`}>
                          {rentedOut}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          {available > 0 ? (
                            <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold">
                              {available}
                            </span>
                          ) : (
                            <span className="text-slate-300">0</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {openingStockSet ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                              <Lock className="w-2.5 h-2.5" /> One-Time Set
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-semibold">
                              Not Initialized
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {!openingStockSet && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRentalModal({
                                    mode: 'OPENING',
                                    warehouseId: whId,
                                    rentalProductId: rp.id,
                                    rentalProductName: eqName,
                                    quantity: 1,
                                    isReturnFromCustomer: false,
                                    reason: 'One-time Rental Equipment Opening Stock',
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 cursor-pointer"
                              >
                                Set Opening Stock
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setRentalModal({
                                  mode: 'IN',
                                  warehouseId: whId,
                                  rentalProductId: rp.id,
                                  rentalProductName: eqName,
                                  quantity: 1,
                                  isReturnFromCustomer: rentedOut > 0,
                                  reason: rentedOut > 0 ? 'Rental equipment returned by customer' : 'New rental unit added to warehouse',
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" /> Stock In / Return
                            </button>
                            <button
                              type="button"
                              disabled={available <= 0}
                              onClick={() =>
                                setRentalModal({
                                  mode: 'OUT',
                                  warehouseId: whId,
                                  rentalProductId: rp.id,
                                  rentalProductName: eqName,
                                  quantity: 1,
                                  isReturnFromCustomer: false,
                                  reason: 'Rental equipment dispatched / rented out',
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 disabled:opacity-40 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" /> Stock Out
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Compact Recent Ledger Card */}
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-700">Recent Stock Movements</h3>
          <Link
            href="/warehouse/reports"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Open Full Ledger &amp; Payments →</span>
          </Link>
        </div>
        {recentLogs.length === 0 ? (
          <div className="text-xs text-slate-400 py-2">No stock movements recorded for this location yet.</div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
            {recentLogs.map((log: any) => (
              <div key={log.id} className="text-xs flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-mono font-medium text-slate-600">
                    {log.type}
                  </span>
                  <span className="font-medium text-slate-800">{log.productName}</span>
                  <span className="text-slate-500 truncate max-w-md">{log.reason}</span>
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className={log.delta > 0 ? 'text-emerald-700 font-semibold' : log.delta < 0 ? 'text-rose-600 font-semibold' : 'text-purple-700 font-semibold'}>
                    {log.delta > 0 ? `+${log.delta}` : log.delta}
                  </span>
                  {typeof log.balanceAfter === 'number' && (
                    <span className="text-[11px] font-mono text-slate-500">Bal {log.balanceAfter}</span>
                  )}
                  <span className="text-[11px] text-slate-400">{log.performedBy}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Record Official Inward Invoice Modal */}
      {inwardModalState.open && (
        <RecordInwardInvoiceModal
          open={inwardModalState.open}
          onClose={() => setInwardModalState({ open: false })}
          defaultWarehouseId={locationId}
          defaultProduct={inwardModalState.product}
          portalData={portalData}
          accessibleWarehouses={accessibleWarehouses}
          activeStaff={activeStaff}
          postAction={postAction}
        />
      )}

      {/* Batch & Shelf-Life Inspector Modal */}
      <WmsDialog
        open={Boolean(batchInspector)}
        onClose={() => setBatchInspector(null)}
        title={batchInspector ? `Batch & Shelf-Life — ${batchInspector.cv.productName}` : 'Batches'}
        subtitle={batchInspector ? `${batchInspector.cv.variantName} • SKU: ${batchInspector.cv.sku}` : undefined}
        closedby="any"
      >
        {batchInspector && (
          <div className="space-y-3">
            {batchInspector.batches.length === 0 ? (
              <div className="p-6 text-center text-slate-500 border border-dashed border-slate-300 rounded-lg">
                No inward invoice batches recorded yet for this SKU. Use <strong>Record Inward Invoice</strong> to add batch-tracked stock with shelf-life splits.
              </div>
            ) : (
              batchInspector.batches.map((b: any) => (
                <div key={b.id} className="border border-slate-200 rounded-lg p-3 bg-slate-50/60 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">{b.batchNumber}</span>
                      {b.inwardInvoiceNumber && (
                        <Link
                          href={`/warehouse/invoices/inward/${b.inwardInvoiceId}`}
                          className="font-mono text-[11px] text-emerald-700 hover:underline"
                        >
                          Inv #{b.inwardInvoiceNumber}
                        </Link>
                      )}
                    </div>
                    <div className="text-xs font-semibold tabular-nums">
                      Remaining: <span className="text-emerald-700">{b.remainingQty}</span> / {b.initialQty}{' '}
                      {b.bonusQty > 0 && (
                        <span className="text-[11px] text-emerald-700 font-normal">(incl. {b.bonusQty} bonus)</span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 text-[11px] text-slate-600">
                    <span>Mfg: <strong>{b.manufacturingDate || '—'}</strong></span>
                    <span>Expiry: <strong>{b.expiryDate || 'No Expiry'}</strong></span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(b.shelfSplits || []).map((sp: any, idx: number) => {
                      const meta = SHELF_BADGE[sp.shelfBucket] || SHELF_BADGE.NO_EXPIRY;
                      return (
                        <span key={idx} className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${meta.cls}`}>
                          {meta.label}: {sp.quantity} units{sp.binCode ? ` (${sp.binCode})` : ''}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </WmsDialog>

      {/* Adjust / Opening Balance Modal (Unified Clean Tabs) */}
      <WmsDialog
        open={Boolean(stockModal)}
        onClose={() => setStockModal(null)}
        title={stockModal ? `Stock Adjustment — ${stockModal.productName}` : 'Stock Adjustment'}
        subtitle={stockModal?.variantName}
        maxWidthClass="max-w-md"
      >
        {stockModal && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await postAction({
                action: stockModal.mode === 'OPENING' ? 'SET_OPENING_STOCK' : 'ADJUST_STOCK',
                ...stockModal,
                performedBy: activeStaff?.name,
              });
              if (r) setStockModal(null);
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setStockModal({ ...stockModal, mode: 'ADJUST', reason: '' })}
                className={`py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  stockModal.mode === 'ADJUST' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                Adjust (+/- Delta)
              </button>
              <button
                type="button"
                disabled={Boolean(stockModal.openingStockSet)}
                onClick={() => setStockModal({ ...stockModal, mode: 'OPENING', reason: 'One-time Opening Stock' })}
                className={`py-1.5 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1 ${
                  stockModal.openingStockSet
                    ? 'text-slate-400 cursor-not-allowed'
                    : stockModal.mode === 'OPENING'
                    ? 'bg-white text-slate-900 shadow-2xs cursor-pointer'
                    : 'text-slate-600 cursor-pointer'
                }`}
              >
                {stockModal.openingStockSet && <Lock className="w-3 h-3" />}
                <span>{stockModal.openingStockSet ? 'Opening Locked (Done)' : 'Set Opening (One-Time)'}</span>
              </button>
            </div>

            {stockModal.openingStockSet && (
              <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                Opening stock was already entered once for this SKU at this location. Use <strong>Inward Invoice / STR</strong> for Stock In, or <strong>Adjust</strong> for physical audit deltas.
              </div>
            )}

            {stockModal.mode === 'OPENING' ? (
              <div>
                <label htmlFor="stk-open-qty" className="block font-semibold text-slate-700 mb-1">
                  Opening On-Hand Quantity *
                </label>
                <input
                  id="stk-open-qty"
                  type="number"
                  min={0}
                  required
                  value={stockModal.quantity}
                  onChange={(e) => setStockModal({ ...stockModal, quantity: Number(e.target.value) })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2"
                />
              </div>
            ) : (
              <div>
                <label htmlFor="stk-adj-delta" className="block font-semibold text-slate-700 mb-1">
                  Adjustment Delta (+ or -) *
                </label>
                <input
                  id="stk-adj-delta"
                  type="number"
                  required
                  value={stockModal.delta}
                  onChange={(e) => setStockModal({ ...stockModal, delta: Number(e.target.value) })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2"
                  placeholder="e.g. -2 or +5"
                />
              </div>
            )}
            <div>
              <label htmlFor="stk-reason" className="block font-semibold text-slate-700 mb-1">
                Audit Reason *
              </label>
              <input
                id="stk-reason"
                required
                placeholder="Mandatory audit reason"
                value={stockModal.reason}
                onChange={(e) => setStockModal({ ...stockModal, reason: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <WmsButton type="button" onClick={() => setStockModal(null)}>Cancel</WmsButton>
              <WmsButton type="submit" variant="primary">Save Stock</WmsButton>
            </div>
          </form>
        )}
      </WmsDialog>

      {/* Rental Equipment Stock Modal (One-Time Opening / Stock In / Stock Out) */}
      <WmsDialog
        open={Boolean(rentalModal)}
        onClose={() => setRentalModal(null)}
        title={
          rentalModal
            ? rentalModal.mode === 'OPENING'
              ? `Set One-Time Opening Stock — ${rentalModal.rentalProductName}`
              : rentalModal.mode === 'IN'
              ? `Rental Stock In / Customer Return — ${rentalModal.rentalProductName}`
              : `Rental Stock Out / Rent Out — ${rentalModal.rentalProductName}`
            : 'Rental Equipment Stock'
        }
        maxWidthClass="max-w-md"
      >
        {rentalModal && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const action =
                rentalModal.mode === 'OPENING'
                  ? 'SET_RENTAL_OPENING_STOCK'
                  : rentalModal.mode === 'IN'
                  ? 'RENTAL_STOCK_IN'
                  : 'RENTAL_STOCK_OUT';
              const r = await postAction({
                action,
                warehouseId: rentalModal.warehouseId,
                rentalProductId: rentalModal.rentalProductId,
                rentalProductName: rentalModal.rentalProductName,
                quantity: rentalModal.quantity,
                isReturnFromCustomer: rentalModal.isReturnFromCustomer,
                reason: rentalModal.reason,
                performedBy: activeStaff?.name,
              });
              if (r) setRentalModal(null);
            }}
            className="space-y-3"
          >
            {rentalModal.mode === 'OPENING' && (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                <strong>One-Time Entry:</strong> Once saved, Opening Stock locks for this rental machine at this warehouse. Future additions/dispatches use Stock In &amp; Stock Out.
              </div>
            )}

            {rentalModal.mode === 'IN' && (
              <label className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={rentalModal.isReturnFromCustomer}
                  onChange={(e) =>
                    setRentalModal({
                      ...rentalModal,
                      isReturnFromCustomer: e.target.checked,
                      reason: e.target.checked ? 'Rental equipment returned by customer' : 'New rental equipment added to warehouse fleet',
                    })
                  }
                />
                <span><strong>Customer Return</strong> (reduces Rented Out count instead of increasing total fleet size)</span>
              </label>
            )}

            <div>
              <label htmlFor="rstk-qty" className="block font-semibold text-slate-700 mb-1">
                Quantity (Units) *
              </label>
              <input
                id="rstk-qty"
                type="number"
                min={rentalModal.mode === 'OPENING' ? 0 : 1}
                required
                value={rentalModal.quantity}
                onChange={(e) => setRentalModal({ ...rentalModal, quantity: Number(e.target.value) })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2"
              />
            </div>

            <div>
              <label htmlFor="rstk-reason" className="block font-semibold text-slate-700 mb-1">
                Notes / Audit Reason *
              </label>
              <input
                id="rstk-reason"
                required
                value={rentalModal.reason}
                onChange={(e) => setRentalModal({ ...rentalModal, reason: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <WmsButton type="button" onClick={() => setRentalModal(null)}>Cancel</WmsButton>
              <WmsButton type="submit" variant={rentalModal.mode === 'OUT' ? 'danger' : 'success'}>
                {rentalModal.mode === 'OPENING'
                  ? 'Save Opening Stock (Lock)'
                  : rentalModal.mode === 'IN'
                  ? 'Confirm Stock In'
                  : 'Confirm Stock Out'}
              </WmsButton>
            </div>
          </form>
        )}
      </WmsDialog>

      {/* Product-Vendor Binding Modal */}
      <WmsDialog
        open={Boolean(bindVendorModal)}
        onClose={() => setBindVendorModal(null)}
        title={bindVendorModal ? `Bind Vendors — ${bindVendorModal.productName}` : 'Bind Vendors'}
        maxWidthClass="max-w-md"
      >
        {bindVendorModal && (
          <div className="space-y-3">
            <p className="text-[11px] text-slate-500">
              Link procurement vendors to this product and choose its fulfillment provision.
            </p>
            <div className="space-y-1.5 max-h-48 overflow-y-auto border border-slate-200 rounded-lg p-2.5">
              {vendors.map((v: any) => {
                const checked = (bindVendorModal.vendorIds || []).includes(v.id);
                return (
                  <label key={v.id} className="flex items-center gap-2 cursor-pointer py-1">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const cur = new Set(bindVendorModal.vendorIds || []);
                        if (e.target.checked) cur.add(v.id);
                        else cur.delete(v.id);
                        setBindVendorModal({ ...bindVendorModal, vendorIds: Array.from(cur) });
                      }}
                    />
                    <span className="font-semibold text-slate-800">{v.name}</span>
                    <span className="text-[10px] font-mono text-slate-500">({v.code})</span>
                  </label>
                );
              })}
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Dispatch Provision</label>
              <select
                value={bindVendorModal.fulfillmentMode}
                onChange={(e) => setBindVendorModal({ ...bindVendorModal, fulfillmentMode: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
              >
                <option value="IN_HOUSE">In-House / Warehouse Dispatch (Active)</option>
                <option value="VENDOR_DIRECT">Direct Vendor Dispatch (Aggregator Provision)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <WmsButton type="button" onClick={() => setBindVendorModal(null)}>Cancel</WmsButton>
              <WmsButton
                type="button"
                variant="primary"
                onClick={async () => {
                  const r = await postAction({
                    action: 'BIND_PRODUCT_VENDORS',
                    productId: bindVendorModal.productId,
                    vendorIds: bindVendorModal.vendorIds,
                    fulfillmentMode: bindVendorModal.fulfillmentMode,
                  });
                  if (r) setBindVendorModal(null);
                }}
              >
                Save Vendor Binding
              </WmsButton>
            </div>
          </div>
        )}
      </WmsDialog>
    </div>
  );
}
