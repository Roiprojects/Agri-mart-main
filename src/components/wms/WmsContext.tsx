'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

export interface WmsCounts {
  locations: number;
  stockVariants: number;
  outboundPOs: number;
  transfers: number;
  incoming: number;
  ordersDispatch: number;
  deliveries: number;
  exceptions: number;
}

interface WmsContextValue {
  loading: boolean;
  busy: boolean;
  error: string | null;
  portalData: any;
  counts: WmsCounts;
  allLocations: any[];
  accessibleLocations: any[];
  assignedLocationIds: string[];
  isCentralAdmin: boolean;
  activeStaff: any;
  activeStaffId: string;
  setActiveStaffId: (id: string) => void;
  wmsAuthenticated: boolean;
  loginWmsStaff: (loginId: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logoutWmsStaff: () => void;
  activeLocationId: string;
  setActiveLocationId: (id: string) => void;
  refreshPortal: () => Promise<void>;
  postAction: (payload: any) => Promise<any>;
  notify: (type: 'ok' | 'err', text: string) => void;
}

const WmsContext = createContext<WmsContextValue | null>(null);

export function WmsProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [portalData, setPortalData] = useState<any>(null);
  const [activeStaffId, setActiveStaffId] = useState<string>('');
  const [wmsAuthenticated, setWmsAuthenticated] = useState<boolean>(false);
  const [activeLocationId, setActiveLocationId] = useState<string>('ALL');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const notify = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }, []);

  const refreshPortal = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/warehouse/portal');
      if (!res.ok) throw new Error(`Server returned HTTP ${res.status}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Failed to load warehouse portal');
      setPortalData(json);
      const savedId = typeof window !== 'undefined' ? window.localStorage.getItem('agrimart_wms_staff_id') : null;
      if (savedId && (json.staffUsers || []).some((u: any) => u.id === savedId)) {
        setActiveStaffId(savedId);
        setWmsAuthenticated(true);
      } else {
        setActiveStaffId((prev) => prev || json.staffUsers?.[0]?.id || '');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to Warehouse Management API');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshPortal();
  }, [refreshPortal]);

  const postAction = useCallback(
    async (payload: any) => {
      setBusy(true);
      try {
        const res = await fetch('/api/warehouse/portal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ actorStaffId: activeStaffId, ...payload }),
        });
        const json = await res.json();
        if (!json.success) {
          notify('err', json.error || 'Action failed');
          return null;
        }
        if (json.message) notify('ok', json.message);
        await refreshPortal();
        return json;
      } catch (err: any) {
        notify('err', err?.message || 'Request error');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [notify, refreshPortal, activeStaffId]
  );

  const allLocations = useMemo(() => {
    if (!portalData) return [];
    return [
      ...(portalData.warehouses || []).map((w: any) => ({ ...w, kind: 'WAREHOUSE' })),
      ...(portalData.franchisees || []).map((f: any) => ({ ...f, kind: 'FRANCHISEE' })),
    ];
  }, [portalData]);

  const loginWmsStaff = useCallback(
    async (loginId: string, password: string) => {
      try {
        const res = await fetch('/api/warehouse/portal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'STAFF_LOGIN', loginId, password }),
        });
        const json = await res.json();
        if (!json.success || !json.staff) {
          return { ok: false, error: json.error || 'Invalid warehouse staff login ID or password.' };
        }
        setActiveStaffId(json.staff.id);
        setWmsAuthenticated(true);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem('agrimart_wms_staff_id', json.staff.id);
        }
        await refreshPortal();
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Login request failed.' };
      }
    },
    [refreshPortal]
  );

  const logoutWmsStaff = useCallback(() => {
    setWmsAuthenticated(false);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('agrimart_wms_staff_id');
    }
  }, []);

  const activeStaff = useMemo(() => {
    return (
      portalData?.staffUsers?.find((s: any) => s.id === activeStaffId) ||
      portalData?.staffUsers?.[0] ||
      null
    );
  }, [portalData, activeStaffId]);

  const isCentralAdmin = useMemo(() => {
    return Boolean(
      activeStaff?.assignments?.some((a: any) => (a.roles || []).includes('CENTRAL_ADMIN'))
    );
  }, [activeStaff]);

  const assignedLocationIds = useMemo<string[]>(() => {
    if (!activeStaff) return [];
    return Array.from(
      new Set((activeStaff.assignments || []).map((a: any) => a.locationId).filter(Boolean))
    );
  }, [activeStaff]);

  const accessibleLocations = useMemo(() => {
    if (isCentralAdmin) return allLocations;
    return allLocations.filter((l: any) => assignedLocationIds.includes(l.id));
  }, [isCentralAdmin, allLocations, assignedLocationIds]);

  useEffect(() => {
    if (!activeStaff) return;
    if (!isCentralAdmin) {
      if (assignedLocationIds.length > 0 && !assignedLocationIds.includes(activeLocationId)) {
        setActiveLocationId(assignedLocationIds[0]);
      }
    }
  }, [activeStaff, isCentralAdmin, assignedLocationIds, activeLocationId]);

  const safeSetActiveLocationId = useCallback(
    (id: string) => {
      if (!isCentralAdmin && (id === 'ALL' || !assignedLocationIds.includes(id))) {
        if (assignedLocationIds[0]) setActiveLocationId(assignedLocationIds[0]);
        return;
      }
      setActiveLocationId(id);
    },
    [isCentralAdmin, assignedLocationIds]
  );

  const counts = useMemo<WmsCounts>(() => {
    if (!portalData) {
      return {
        locations: 0,
        stockVariants: 0,
        outboundPOs: 0,
        transfers: 0,
        incoming: 0,
        ordersDispatch: 0,
        deliveries: 0,
        exceptions: 0,
      };
    }

    const outboundPOs = (portalData.outboundPOs || []).filter((po: any) => {
      if (!['PENDING', 'PARTIAL'].includes(po.status)) return false;
      if (!isCentralAdmin && !assignedLocationIds.includes(po.warehouseId)) return false;
      if (activeLocationId !== 'ALL' && po.warehouseId !== activeLocationId) return false;
      return true;
    }).length;

    let incoming = 0;
    for (const t of portalData.transfers || []) {
      for (const g of t.groups || []) {
        if (!isCentralAdmin && !assignedLocationIds.includes(g.destinationId)) continue;
        if (activeLocationId !== 'ALL' && g.destinationId !== activeLocationId) continue;
        if (['IN_TRANSIT', 'PARTIAL_RECEIPT', 'PENDING_SIGNED_COPY'].includes(g.status)) {
          incoming++;
        }
      }
    }
    for (const fr of portalData.factoryRequests || []) {
      if (!isCentralAdmin && !assignedLocationIds.includes(fr.warehouseId)) continue;
      if (activeLocationId !== 'ALL' && fr.warehouseId !== activeLocationId) continue;
      if (fr.status === 'DISPATCHED') {
        incoming++;
      }
    }

    const deliveries = (portalData.orders || []).filter((o: any) => {
      const f = o.fulfillment;
      if (!f) return false;
      const isDirect = f.routePattern === 'MAIN_DIRECT' || f.routePattern === 'BRANCH_DIRECT';
      const locId = f.franchiseeId || (isDirect ? f.sourceLocationId : '');
      if (!locId) return false;
      if (!isCentralAdmin && !assignedLocationIds.includes(locId)) return false;
      if (activeLocationId !== 'ALL' && locId !== activeLocationId) return false;
      return !['DELIVERED', 'CANCELLED'].includes(f.status || '');
    }).length;

    const openExceptions = (portalData.exceptions || []).filter((e: any) => {
      if (e.status === 'RESOLVED') return false;
      if (!isCentralAdmin && e.locationId && !assignedLocationIds.includes(e.locationId)) return false;
      if (activeLocationId !== 'ALL' && e.locationId && e.locationId !== activeLocationId) return false;
      return true;
    }).length;

    const pendingReturns = (portalData.returnRecords || []).filter((r: any) => {
      if (r.status === 'COMPLETED') return false;
      if (!isCentralAdmin && !assignedLocationIds.includes(r.warehouseId)) return false;
      if (activeLocationId !== 'ALL' && r.warehouseId !== activeLocationId) return false;
      return true;
    }).length;

    const exceptions = openExceptions + pendingReturns;

    return {
      locations: (portalData.warehouses?.length || 0) + (portalData.franchisees?.length || 0),
      stockVariants: portalData.catalogVariants?.length || 0,
      outboundPOs,
      transfers: portalData.transfers?.length || 0,
      incoming,
      ordersDispatch: portalData.orders?.length || 0,
      deliveries,
      exceptions,
    };
  }, [portalData, activeLocationId, isCentralAdmin, assignedLocationIds]);

  return (
    <WmsContext.Provider
      value={{
        loading,
        busy,
        error,
        portalData,
        counts,
        allLocations,
        accessibleLocations,
        assignedLocationIds,
        isCentralAdmin,
        activeStaff,
        activeStaffId,
        setActiveStaffId,
        wmsAuthenticated,
        loginWmsStaff,
        logoutWmsStaff,
        activeLocationId,
        setActiveLocationId: safeSetActiveLocationId,
        refreshPortal,
        postAction,
        notify,
      }}
    >
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded border shadow-lg text-xs font-medium flex items-center gap-2 ${toast.type === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-rose-50 border-rose-300 text-rose-800'
            }`}
        >
          {toast.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-600" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
      {children}
    </WmsContext.Provider>
  );
}

export function useWmsContext() {
  const ctx = useContext(WmsContext);
  if (!ctx) throw new Error('useWmsContext must be used inside WmsProvider');
  return ctx;
}
