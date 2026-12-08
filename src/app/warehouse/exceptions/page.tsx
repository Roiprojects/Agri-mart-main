'use client';

import React, { useState, useMemo, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { RotateCcw, AlertTriangle, CheckCircle2, Trash2, Plus } from 'lucide-react';
import { useWmsContext } from '@/components/wms/WmsContext';
import { WmsLoadingState } from '@/components/wms/WmsLoadingState';
import { WmsEmptyState } from '@/components/wms/WmsEmptyState';
import { WmsButton } from '@/components/wms/WmsButton';
import { WmsDialog } from '@/components/wms/WmsDialog';

function ExceptionsAndReturnsContent() {
  const searchParams = useSearchParams();
  const {
    loading,
    portalData,
    accessibleLocations,
    activeLocationId,
    isCentralAdmin,
    assignedLocationIds,
    activeStaff,
    postAction,
  } = useWmsContext();

  const [activeTab, setActiveTab] = useState<'RETURNS' | 'EXCEPTIONS'>('RETURNS');
  const [resolveExModal, setResolveExModal] = useState<any>(null);
  const [exResNote, setExResNote] = useState('');
  const [exRestockLocId, setExRestockLocId] = useState('');
  const [signedFile, setSignedFile] = useState('');

  // Stage-1 Return Creation Modal
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [selInvoiceId, setSelInvoiceId] = useState('');
  const [retQtys, setRetQtys] = useState<Record<string, number>>({});
  const [retReason, setRetReason] = useState('');

  // Stage-2 QC Inspection Modal
  const [inspectModal, setInspectModal] = useState<{ ret: any; item: any; actionType: 'RESTOCK' | 'WRITE_OFF' } | null>(null);
  const [inspectQty, setInspectQty] = useState(1);
  const [inspectNote, setInspectNote] = useState('');

  const matchesScope = (locId?: string) => {
    if (isCentralAdmin) {
      return activeLocationId === 'ALL' || !locId || locId === activeLocationId;
    }
    return Boolean(locId && assignedLocationIds.includes(locId));
  };

  const scopedSalesInvoices = useMemo(
    () => (portalData?.salesInvoices || []).filter((inv: any) => matchesScope(inv.warehouseId)),
    [portalData, isCentralAdmin, assignedLocationIds, activeLocationId]
  );

  const scopedReturns = useMemo(
    () => (portalData?.returnRecords || []).filter((r: any) => matchesScope(r.warehouseId)),
    [portalData, isCentralAdmin, assignedLocationIds, activeLocationId]
  );

  const exceptions = useMemo(() => {
    return (portalData?.exceptions || []).filter((ex: any) => {
      if (isCentralAdmin) {
        return activeLocationId === 'ALL' || !ex.locationId || ex.locationId === activeLocationId;
      }
      return !ex.locationId || assignedLocationIds.includes(ex.locationId);
    });
  }, [portalData, isCentralAdmin, assignedLocationIds, activeLocationId]);

  const initReturnForInvoice = (invId: string) => {
    setSelInvoiceId(invId);
    const inv = scopedSalesInvoices.find((i: any) => i.id === invId);
    const map: Record<string, number> = {};
    for (const it of inv?.items || []) {
      map[it.id] = 0;
    }
    setRetQtys(map);
    setRetReason('');
    setReturnModalOpen(true);
  };

  useEffect(() => {
    const paramInv = searchParams.get('returnInvoiceId');
    if (paramInv && scopedSalesInvoices.some((i: any) => i.id === paramInv) && !returnModalOpen) {
      setActiveTab('RETURNS');
      initReturnForInvoice(paramInv);
    }
  }, [searchParams, scopedSalesInvoices.length]);

  if (loading && !portalData) {
    return <WmsLoadingState label="Loading 2-Stage Return Buffer & Exceptions..." />;
  }

  const selectedInvoice = scopedSalesInvoices.find((i: any) => i.id === selInvoiceId) || null;

  const getAlreadyReturned = (invoiceId: string, invoiceItemId: string) => {
    return (portalData?.returnRecords || [])
      .filter((r: any) => r.salesInvoiceId === invoiceId)
      .reduce((sum: number, r: any) => {
        const m = (r.items || []).find((x: any) => x.invoiceItemId === invoiceItemId);
        return sum + (m?.returnedQty || 0);
      }, 0);
  };

  const handleCreateReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    const items = Object.entries(retQtys)
      .filter(([, q]) => Number(q) > 0)
      .map(([invoiceItemId, returnedQty]) => ({ invoiceItemId, returnedQty: Number(returnedQty) }));

    const res = await postAction({
      action: 'CREATE_SALES_RETURN',
      salesInvoiceId: selectedInvoice.id,
      reason: retReason.trim(),
      items,
      performedBy: activeStaff?.name,
    });
    if (res?.success) {
      setReturnModalOpen(false);
    }
  };

  const handleInspectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectModal) return;
    const res = await postAction({
      action: 'INSPECT_RETURN_ITEM',
      returnId: inspectModal.ret.id,
      itemId: inspectModal.item.id,
      actionType: inspectModal.actionType,
      quantity: inspectQty,
      note: inspectNote,
      performedBy: activeStaff?.name,
    });
    if (res?.success) {
      setInspectModal(null);
    }
  };

  const pendingReturnsCount = scopedReturns.filter((r: any) => r.status !== 'COMPLETED').length;
  const openExceptionsCount = exceptions.filter((e: any) => e.status !== 'RESOLVED').length;

  return (
    <div className="space-y-4">
      {/* Header + Tabs */}
      <div className="bg-white border border-[#d2d6de] rounded shadow-2xs p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('RETURNS')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
              activeTab === 'RETURNS'
                ? 'bg-purple-700 text-white'
                : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Manage Returns — 2-Stage Buffer ({pendingReturnsCount} Pending QC)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('EXCEPTIONS')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
              activeTab === 'EXCEPTIONS'
                ? 'bg-[#2585be] text-white'
                : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Operational Exceptions ({openExceptionsCount} Open)
          </button>
        </div>

        {activeTab === 'RETURNS' && scopedSalesInvoices.length > 0 && (
          <WmsButton
            variant="primary"
            size="sm"
            icon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => initReturnForInvoice(scopedSalesInvoices[0].id)}
          >
            Log Sales Return (Stage 1 Quarantine)
          </WmsButton>
        )}
      </div>

      {/* TAB 1: 2-STAGE RETURNS BUFFER */}
      {activeTab === 'RETURNS' && (
        <div className="space-y-3">
          <div className="bg-purple-50 border border-purple-200 rounded p-3 text-xs text-purple-900">
            <strong>KSDL DMS 2-Stage Return Safety Rule:</strong> Post-cutoff / buyer returns NEVER enter sellable stock directly.
            <strong> Stage 1</strong> quarantines returned units into the <strong>Return Buffer</strong>.
            <strong> Stage 2</strong> requires explicit QC inspection to either <strong>Restock to Sellable On Hand</strong> or <strong>Write-Off / Scrap</strong>.
          </div>

          {scopedReturns.length === 0 ? (
            <WmsEmptyState
              title="No sales returns in the Return Buffer"
              description="After an invoice passes the 24-hour / Next-Day 11:59 PM lockout, log any returning goods here for 2-stage quarantine and QC inspection."
              action={
                scopedSalesInvoices.length > 0 ? (
                  <WmsButton variant="primary" size="sm" onClick={() => initReturnForInvoice(scopedSalesInvoices[0].id)}>
                    + Log Sales Return
                  </WmsButton>
                ) : undefined
              }
            />
          ) : (
            scopedReturns.map((ret: any) => (
              <div key={ret.id} className="bg-white border border-purple-200 rounded shadow-2xs p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-purple-800">{ret.returnNumber}</span>
                    <Link
                      href={`/warehouse/invoices/sales/${ret.salesInvoiceId}`}
                      className="font-mono text-[#2585be] hover:underline font-semibold"
                    >
                      Invoice #{ret.salesInvoiceNumber}
                    </Link>
                    <span className="text-slate-600">
                      Buyer: <strong className="text-slate-900">{ret.buyerName}</strong> ({ret.warehouseName})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                        ret.status === 'COMPLETED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : ret.status === 'PARTIALLY_PROCESSED'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-purple-50 text-purple-800 border-purple-200'
                      }`}
                    >
                      {ret.status}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Logged by {ret.createdBy} • {new Date(ret.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="text-slate-700">
                  <strong>Return Reason:</strong> {ret.reason}
                </div>

                <div className="space-y-2">
                  {(ret.items || []).map((it: any) => (
                    <div
                      key={it.id}
                      className="bg-[#f4f6f9] border border-[#e5e7eb] rounded p-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-semibold text-slate-800">
                          {it.productName} <span className="font-normal text-slate-500">({it.variantName})</span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-600 mt-0.5">
                          Returned: <strong>{it.returnedQty}</strong> | Restocked:{' '}
                          <strong className="text-emerald-700">{it.restockedQty}</strong> | Written Off:{' '}
                          <strong className="text-rose-700">{it.writtenOffQty}</strong> |{' '}
                          <strong className="text-purple-800">In Buffer (Pending QC): {it.pendingInspectionQty}</strong>
                        </div>
                      </div>
                      {it.pendingInspectionQty > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <WmsButton
                            variant="success"
                            size="sm"
                            icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                            onClick={() => {
                              setInspectQty(it.pendingInspectionQty);
                              setInspectNote('');
                              setInspectModal({ ret, item: it, actionType: 'RESTOCK' });
                            }}
                          >
                            QC Pass → Restock
                          </WmsButton>
                          <WmsButton
                            variant="danger"
                            size="sm"
                            icon={<Trash2 className="w-3.5 h-3.5" />}
                            onClick={() => {
                              setInspectQty(it.pendingInspectionQty);
                              setInspectNote('');
                              setInspectModal({ ret, item: it, actionType: 'WRITE_OFF' });
                            }}
                          >
                            QC Fail → Write-Off
                          </WmsButton>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {Array.isArray(ret.inspections) && ret.inspections.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-1">
                    <div className="text-[10px] font-bold uppercase text-slate-500">QC Inspection Audit Log</div>
                    {ret.inspections.map((insp: any) => (
                      <div key={insp.id} className="text-[11px] text-slate-600 flex flex-wrap justify-between gap-2">
                        <span>
                          <strong className={insp.action === 'RESTOCK' ? 'text-emerald-700' : 'text-rose-700'}>
                            {insp.action}
                          </strong>{' '}
                          {insp.quantity} × {insp.productName} {insp.note ? `— ${insp.note}` : ''}
                        </span>
                        <span className="text-slate-400">
                          {insp.inspectedBy} • {new Date(insp.inspectedAt).toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: OPERATIONAL EXCEPTIONS */}
      {activeTab === 'EXCEPTIONS' && (
        <>
          {exceptions.length === 0 ? (
            <WmsEmptyState
              title="No open operational exceptions"
              description="Partial receipts, damaged/held stock, missing signed copies, failed delivery attempts, and post-pickup cancellations will appear here."
            />
          ) : (
            <div className="space-y-3">
              {exceptions.map((ex: any) => (
                <div key={ex.id} className="bg-white border border-[#d2d6de] rounded shadow-2xs p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-[#dd4b39] font-mono text-[10px] font-semibold">
                        {ex.type}
                      </span>
                      <strong className="text-slate-800">{ex.title}</strong>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${ex.status === 'RESOLVED' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                        {ex.status}
                      </span>
                    </div>
                    <p className="text-slate-600">{ex.description}</p>
                    <div className="text-[11px] text-slate-500">
                      Current Holder: <strong className="text-slate-700">{ex.currentHolder}</strong>
                      {ex.resolutionNote && ` • Resolution: ${ex.resolutionNote}`}
                    </div>
                  </div>
                  {ex.status !== 'RESOLVED' && (
                    <WmsButton
                      variant={ex.type === 'PENDING_SIGNED_COPY' ? 'primary' : 'success'}
                      size="sm"
                      onClick={() => {
                        setExResNote('');
                        setSignedFile('');
                        setExRestockLocId(accessibleLocations[0]?.id || '');
                        setResolveExModal(ex);
                      }}
                    >
                      {ex.type === 'PENDING_SIGNED_COPY' ? 'Upload Signed Copy' : 'Resolve Case'}
                    </WmsButton>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* STAGE-1 LOG SALES RETURN MODAL */}
      <WmsDialog
        open={returnModalOpen}
        onClose={() => setReturnModalOpen(false)}
        title="Stage 1: Log Sales Return (Quarantine in Return Buffer)"
        subtitle="Returned units enter the non-sellable Return Buffer until Stage-2 QC inspection passes."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreateReturn} className="space-y-4">
          <div>
            <label htmlFor="ret-inv" className="block font-semibold text-slate-700 mb-1">Select Sales Invoice *</label>
            <select
              id="ret-inv"
              value={selInvoiceId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelInvoiceId(nextId);
                const inv = scopedSalesInvoices.find((i: any) => i.id === nextId);
                const map: Record<string, number> = {};
                for (const it of inv?.items || []) map[it.id] = 0;
                setRetQtys(map);
              }}
              className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
            >
              {scopedSalesInvoices.map((inv: any) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber} — {inv.buyerName} (₹{Number(inv.grandTotal).toLocaleString('en-IN')})
                </option>
              ))}
            </select>
          </div>

          {selectedInvoice && (
            <div className="border border-slate-200 rounded overflow-hidden">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 font-semibold">
                    <th className="py-2 px-3">SKU</th>
                    <th className="py-2 px-3 text-center">Invoiced</th>
                    <th className="py-2 px-3 text-center">Max Returnable</th>
                    <th className="py-2 px-3 text-center">Return Qty *</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedInvoice.items || []).map((it: any) => {
                    const already = getAlreadyReturned(selectedInvoice.id, it.id);
                    const maxRet = Math.max(0, it.quantity - already);
                    return (
                      <tr key={it.id} className="border-b border-slate-100">
                        <td className="py-2 px-3 font-semibold">{it.productName} ({it.variantName})</td>
                        <td className="py-2 px-3 text-center font-mono">{it.quantity}</td>
                        <td className="py-2 px-3 text-center font-mono font-bold text-purple-800">{maxRet}</td>
                        <td className="py-2 px-3 text-center">
                          <input
                            type="number"
                            min={0}
                            max={maxRet}
                            disabled={maxRet === 0}
                            value={retQtys[it.id] ?? 0}
                            onChange={(e) =>
                              setRetQtys((prev) => ({
                                ...prev,
                                [it.id]: Math.max(0, Math.min(maxRet, Math.floor(Number(e.target.value) || 0))),
                              }))
                            }
                            className="w-24 text-center border border-[#d2d6de] rounded px-2 py-1 font-bold"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div>
            <label htmlFor="ret-reason" className="block font-semibold text-slate-700 mb-1">Return Reason *</label>
            <textarea
              id="ret-reason"
              rows={2}
              required
              placeholder="e.g. Damaged carton in transit / Buyer rejected excess stock post-cutoff"
              value={retReason}
              onChange={(e) => setRetReason(e.target.value)}
              className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <WmsButton type="button" onClick={() => setReturnModalOpen(false)}>Cancel</WmsButton>
            <WmsButton type="submit" variant="primary">Quarantine in Return Buffer</WmsButton>
          </div>
        </form>
      </WmsDialog>

      {/* STAGE-2 QC INSPECTION MODAL */}
      <WmsDialog
        open={Boolean(inspectModal)}
        onClose={() => setInspectModal(null)}
        title={
          inspectModal
            ? inspectModal.actionType === 'RESTOCK'
              ? `Stage-2 QC Pass → Restock to Sellable On Hand`
              : `Stage-2 QC Fail → Write-Off / Scrap Damaged Return`
            : 'Inspect Return'
        }
        subtitle={inspectModal ? `${inspectModal.ret.returnNumber} • ${inspectModal.item.productName}` : undefined}
        maxWidthClass="max-w-md"
      >
        {inspectModal && (
          <form onSubmit={handleInspectSubmit} className="space-y-3">
            <div>
              <label htmlFor="insp-qty" className="block font-semibold text-slate-700 mb-1">
                Quantity to {inspectModal.actionType === 'RESTOCK' ? 'Restock' : 'Write-Off'} (Max {inspectModal.item.pendingInspectionQty}) *
              </label>
              <input
                id="insp-qty"
                type="number"
                min={1}
                max={inspectModal.item.pendingInspectionQty}
                required
                value={inspectQty}
                onChange={(e) => setInspectQty(Math.max(1, Math.min(inspectModal.item.pendingInspectionQty, Number(e.target.value) || 1)))}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-bold"
              />
            </div>
            <div>
              <label htmlFor="insp-note" className="block font-semibold text-slate-700 mb-1">QC Inspection Notes</label>
              <input
                id="insp-note"
                type="text"
                value={inspectNote}
                onChange={(e) => setInspectNote(e.target.value)}
                placeholder={inspectModal.actionType === 'RESTOCK' ? 'Seal intact, passed QC' : 'Crushed packaging / water damage'}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <WmsButton type="button" onClick={() => setInspectModal(null)}>Cancel</WmsButton>
              <WmsButton type="submit" variant={inspectModal.actionType === 'RESTOCK' ? 'success' : 'danger'}>
                {inspectModal.actionType === 'RESTOCK' ? 'Confirm Restock to On Hand' : 'Confirm Write-Off'}
              </WmsButton>
            </div>
          </form>
        )}
      </WmsDialog>

      {/* EXISTING OPERATIONAL EXCEPTION RESOLUTION MODAL */}
      <WmsDialog
        open={Boolean(resolveExModal)}
        onClose={() => setResolveExModal(null)}
        title={
          resolveExModal
            ? resolveExModal.type === 'PENDING_SIGNED_COPY'
              ? `Upload Signed Copy: ${resolveExModal.title}`
              : `Resolve Exception: ${resolveExModal.title}`
            : 'Resolve Exception'
        }
        maxWidthClass="max-w-md"
      >
        {resolveExModal && (
          <div className="space-y-3">
            {resolveExModal.type === 'PENDING_SIGNED_COPY' ? (
              <div className="space-y-2">
                <p className="text-slate-600">
                  Attach the signed challan acknowledgment copy to release the received units into available stock and automatically close this case.
                </p>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setSignedFile(f.name);
                  }}
                  className="w-full border border-[#d2d6de] rounded p-2 bg-[#f4f6f9]"
                />
                {signedFile && <div className="text-emerald-700 font-semibold">Attached: {signedFile}</div>}
              </div>
            ) : (
              <>
                <input
                  placeholder="Resolution Note"
                  value={exResNote}
                  onChange={(e) => setExResNote(e.target.value)}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5"
                />
                {resolveExModal.type === 'CANCELLED_RETURN' && (
                  <div>
                    <label className="text-slate-600 font-semibold block mb-1">Restock Inspected Return To:</label>
                    <select
                      value={exRestockLocId}
                      onChange={(e) => setExRestockLocId(e.target.value)}
                      className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                    >
                      {accessibleLocations.map((l: any) => (
                        <option key={l.id} value={l.id}>{l.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <WmsButton type="button" onClick={() => setResolveExModal(null)}>Cancel</WmsButton>
              <WmsButton
                type="button"
                variant="success"
                onClick={async () => {
                  if (resolveExModal.type === 'PENDING_SIGNED_COPY') {
                    const r = await postAction({
                      action: 'UPLOAD_SIGNED_COPY',
                      transferId: resolveExModal.transferId,
                      groupId: resolveExModal.groupId,
                      signedCopyAttachment: signedFile || 'signed-ack-copy.pdf',
                      signedByName: activeStaff?.name,
                      signedByRole: activeStaff?.assignments?.[0]?.roles?.[0] || 'WAREHOUSE_MANAGER',
                    });
                    if (r) setResolveExModal(null);
                  } else {
                    const r = await postAction({
                      action: 'RESOLVE_EXCEPTION',
                      exceptionId: resolveExModal.id,
                      resolutionNote: exResNote,
                      restockLocationId: resolveExModal.type === 'CANCELLED_RETURN' ? exRestockLocId : undefined,
                    });
                    if (r) setResolveExModal(null);
                  }
                }}
              >
                {resolveExModal.type === 'PENDING_SIGNED_COPY' ? 'Upload & Release Stock' : 'Mark Resolved'}
              </WmsButton>
            </div>
          </div>
        )}
      </WmsDialog>
    </div>
  );
}

export default function ExceptionsModulePage() {
  return (
    <Suspense fallback={<WmsLoadingState label="Loading Returns & Exceptions..." />}>
      <ExceptionsAndReturnsContent />
    </Suspense>
  );
}
