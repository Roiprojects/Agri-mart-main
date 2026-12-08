'use client';

import React from 'react';
import { Warehouse, RefreshCw, Plus, LogOut, MapPin, User } from 'lucide-react';
import { useWmsContext } from './WmsContext';
import { WmsButton } from './WmsButton';

const ROLE_LABELS: Record<string, string> = {
  CENTRAL_ADMIN: 'Central Admin',
  WAREHOUSE_MANAGER: 'Warehouse Manager',
  DISPATCH_STAFF: 'Dispatch',
  RECEIVING_STAFF: 'Receiving',
  FRANCHISEE_MANAGER: 'Franchisee Manager',
  FRANCHISEE_DELIVERY: 'Delivery',
};

export function WmsHeader() {
  const {
    loading,
    busy,
    activeStaff,
    isCentralAdmin,
    accessibleLocations,
    logoutWmsStaff,
    activeLocationId,
    setActiveLocationId,
    refreshPortal,
    postAction,
  } = useWmsContext();

  const rawRoles: string[] = Array.from(
    new Set((activeStaff?.assignments || []).flatMap((a: any) => a.roles || []))
  );
  const primaryRole = ROLE_LABELS[rawRoles[0]] || 'Operations Staff';
  const extraRoleCount = rawRoles.length > 1 ? ` +${rawRoles.length - 1}` : '';

  return (
    <header className="bg-white border border-slate-200/80 rounded-xl shadow-xs px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
          <Warehouse className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
              {isCentralAdmin ? 'Central Warehouse Operations' : 'Warehouse Fulfillment Portal'}
            </h1>
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
              DMS Live
            </span>
          </div>
          <p className="text-xs text-slate-500 truncate">
            {isCentralAdmin
              ? 'Managing all warehouses, franchisees, vendors & outbound billing'
              : accessibleLocations.map((l: any) => l.name).join(', ') || 'Assigned Warehouse'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {/* Compact Staff Pill */}
        <div
          className="inline-flex items-center gap-2 bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-1.5 text-xs"
          title={rawRoles.map((r) => ROLE_LABELS[r] || r).join(', ')}
        >
          <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-semibold text-slate-800">{activeStaff?.name || 'Staff'}</span>
          <span className="text-[11px] text-slate-500 border-l border-slate-200 pl-2">
            {primaryRole}
            {extraRoleCount}
          </span>
        </div>

        {/* Location Selector */}
        <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs">
          <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <label htmlFor="wms-location-select" className="sr-only">
            Active Location View
          </label>
          <select
            id="wms-location-select"
            value={activeLocationId}
            onChange={(e) => setActiveLocationId(e.target.value)}
            className="bg-transparent text-xs font-medium text-slate-700 outline-none max-w-[210px] truncate cursor-pointer"
          >
            {isCentralAdmin && <option value="ALL">All Locations (Central)</option>}
            {accessibleLocations.map((l: any) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.kind === 'FRANCHISEE' ? 'Franchisee' : l.tier || 'Branch'})
              </option>
            ))}
          </select>
        </div>

        {isCentralAdmin && (
          <WmsButton
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => postAction({ action: 'SEED_TEST_SCENARIOS' })}
            icon={<Plus className="w-3.5 h-3.5 text-emerald-600" />}
          >
            Seed Demo
          </WmsButton>
        )}

        <WmsButton
          variant="secondary"
          size="sm"
          loading={loading}
          onClick={refreshPortal}
          icon={<RefreshCw className="w-3.5 h-3.5" />}
          aria-label="Refresh portal data"
        >
          Refresh
        </WmsButton>

        <button
          type="button"
          onClick={logoutWmsStaff}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </header>
  );
}
