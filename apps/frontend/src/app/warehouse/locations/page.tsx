'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Warehouse, Store, Users, Truck, Plus, MapPin, Settings, Pencil, Trash2, Mail, Ban, CheckCircle2, Eye } from 'lucide-react';
import { useWmsContext } from '@/components/wms/WmsContext';
import { WmsLoadingState } from '@/components/wms/WmsLoadingState';
import { WmsButton } from '@/components/wms/WmsButton';
import { WarehouseBillingSettingsSection } from '@/components/wms/WarehouseBillingSettingsSection';

const ALL_ROLES = [
  'CENTRAL_ADMIN',
  'WAREHOUSE_MANAGER',
  'DISPATCH_STAFF',
  'RECEIVING_STAFF',
  'FRANCHISEE_MANAGER',
  'FRANCHISEE_DELIVERY',
] as const;

export default function LocationsModulePage() {
  const { loading, portalData, allLocations, isCentralAdmin, assignedLocationIds, postAction } = useWmsContext();
  const [whModal, setWhModal] = useState<any>(null);
  const [frModal, setFrModal] = useState<any>(null);
  const [staffModal, setStaffModal] = useState<any>(null);
  const [driverTypeFilter, setDriverTypeFilter] = useState<'ALL' | 'AGRIMART_FLEET' | 'WAREHOUSE_CONTRACT'>('ALL');
  const [driverWhFilter, setDriverWhFilter] = useState<string>('ALL');
  const [carrierModal, setCarrierModal] = useState<any>(null);
  const [vendorModal, setVendorModal] = useState<any>(null);
  const [summaryFranchisee, setSummaryFranchisee] = useState<any>(null);

  if (loading && !portalData) {
    return <WmsLoadingState label="Loading Locations, Staff Access & Delivery Partners..." />;
  }

  const allWarehouses = portalData?.warehouses || [];
  const allFranchisees = portalData?.franchisees || [];
  const allStaffUsers = portalData?.staffUsers || [];

  // Scope visible warehouses, franchisees, and staff to the logged-in warehouse unless CENTRAL_ADMIN
  const warehouses = isCentralAdmin
    ? allWarehouses
    : allWarehouses.filter((w: any) => assignedLocationIds.includes(w.id));
  const franchisees = isCentralAdmin
    ? allFranchisees
    : allFranchisees.filter((f: any) =>
        (f.linkedWarehouseIds || []).some((wid: string) => assignedLocationIds.includes(wid))
      );
  const staffUsers = isCentralAdmin
    ? allStaffUsers
    : allStaffUsers.filter((u: any) =>
        (u.assignments || []).some((a: any) => assignedLocationIds.includes(a.locationId))
      );
  const vendors = portalData?.vendors || [];
  const carriers = portalData?.carriers || [];
  const shipping = portalData?.superAdminShipping || {};
  const shippingProviders = shipping.shippingProviders || [];
  const shippingSettings = shipping.shippingSettings || null;
  const pickupProviders = shipping.pickupPointProviders || [];

  return (
    <div className="space-y-5">
      {!isCentralAdmin && (
        <div className="bg-blue-50 border border-blue-200 rounded px-4 py-2.5 text-xs text-blue-900 flex items-center justify-between gap-2">
          <span>
            <strong>Warehouse-Scoped View:</strong> You are viewing only your assigned warehouse, linked franchisees, and local staff. Adding or editing master warehouses, franchisees, vendors, and channel partners is restricted to <strong>Central Admin</strong>.
          </span>
        </div>
      )}

      {/* 1. Warehouses */}
      <section className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-[#e5e7eb] flex flex-wrap items-center justify-between gap-2 bg-white">
          <div className="flex items-center gap-2">
            <Warehouse className="w-4 h-4 text-[#2585be]" />
            <h2 className="text-sm font-semibold text-slate-800">
              {isCentralAdmin ? 'Warehouses (Main & Branches)' : 'My Assigned Warehouse'}
            </h2>
          </div>
          {isCentralAdmin && (
            <WmsButton
              variant="primary"
              size="sm"
              onClick={() =>
                setWhModal({
                  name: '',
                  code: '',
                  tier: 'BRANCH',
                  address: '',
                  district: '',
                  latitude: 15.3647,
                  longitude: 75.124,
                  serviceRadiusKm: 60,
                  servicedPincodes: '',
                  managerName: '',
                  operatingContact: '',
                  isActive: true,
                })
              }
              icon={<Plus className="w-3.5 h-3.5" />}
            >
              Add Warehouse
            </WmsButton>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Code / Tier</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Name &amp; Address</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">District / Radius</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Manager &amp; Contact</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb] text-center">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {warehouses.map((w: any) => (
                <tr key={w.id} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                  <td className="py-2.5 px-3 border-r border-[#f0f0f0] font-mono">
                    <span className="font-semibold text-[#2585be]">{w.code}</span>
                    <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] text-slate-700">
                      {w.tier}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                    <div className="font-semibold text-slate-800">{w.name}</div>
                    <div className="text-[11px] text-slate-500">{w.address}</div>
                  </td>
                  <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-slate-700">
                    <div>{w.district}</div>
                    <div className="text-[11px] text-slate-500">{w.serviceRadiusKm} km radius</div>
                  </td>
                  <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-slate-700">
                    <div>{w.managerName}</div>
                    <div className="text-[11px] text-slate-500">{w.operatingContact || w.contactNumber}</div>
                  </td>
                  <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-center">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        w.isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {w.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {isCentralAdmin ? (
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button type="button" title="Edit Warehouse" aria-label="Edit Warehouse" onClick={() => setWhModal({ ...w })} className="p-1.5 rounded hover:bg-blue-50 text-[#2585be] cursor-pointer">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" title="Delete Warehouse" aria-label="Delete Warehouse" onClick={() => postAction({ action: 'DELETE_WAREHOUSE', id: w.id })} className="p-1.5 rounded hover:bg-rose-50 text-[#dd4b39] cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">Read-only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Fleet & Contract Drivers Breakdown inside Staff Management */}
        {(() => {
          const allDrivers = warehouses.flatMap((w: any) =>
            (w.drivers || []).map((d: any) => ({
              ...d,
              warehouseId: w.id,
              warehouseName: w.name,
              driverType: d.driverType === 'WAREHOUSE_CONTRACT' ? 'WAREHOUSE_CONTRACT' : 'AGRIMART_FLEET',
            }))
          );
          const agriCount = allDrivers.filter((d: any) => d.driverType === 'AGRIMART_FLEET').length;
          const contractCount = allDrivers.filter((d: any) => d.driverType === 'WAREHOUSE_CONTRACT').length;
          const filteredDrivers = allDrivers.filter((d: any) => {
            if (driverTypeFilter !== 'ALL' && d.driverType !== driverTypeFilter) return false;
            if (driverWhFilter !== 'ALL' && d.warehouseId !== driverWhFilter) return false;
            return true;
          });
          return (
            <div className="border-t border-[#e5e7eb] bg-slate-50/50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Truck className="w-4 h-4 text-emerald-700" />
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                    Driver Fleet &amp; Contract Breakdown ({filteredDrivers.length})
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                    Agri-Mart Fleet (Own Vehicle): {agriCount}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                    Warehouse Contract (External): {contractCount}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={driverTypeFilter}
                    onChange={(e) => setDriverTypeFilter(e.target.value as any)}
                    className="border border-[#d2d6de] bg-white rounded px-2.5 py-1 text-xs font-semibold text-slate-700"
                  >
                    <option value="ALL">All Driver Types ({allDrivers.length})</option>
                    <option value="AGRIMART_FLEET">Agri-Mart Fleet — Own Vehicle ({agriCount})</option>
                    <option value="WAREHOUSE_CONTRACT">Warehouse Contract — External ({contractCount})</option>
                  </select>
                  <select
                    value={driverWhFilter}
                    onChange={(e) => setDriverWhFilter(e.target.value)}
                    className="border border-[#d2d6de] bg-white rounded px-2.5 py-1 text-xs font-semibold text-slate-700"
                  >
                    <option value="ALL">All Warehouses</option>
                    {warehouses.map((w: any) => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="overflow-x-auto bg-white border border-[#e5e7eb] rounded">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                      <th className="py-2 px-3 border-r border-[#e5e7eb]">Driver Name &amp; Mobile</th>
                      <th className="py-2 px-3 border-r border-[#e5e7eb]">Driver Category</th>
                      <th className="py-2 px-3 border-r border-[#e5e7eb]">Assigned Warehouse</th>
                      <th className="py-2 px-3 border-r border-[#e5e7eb]">Vehicle / License</th>
                      <th className="py-2 px-3">Driver Portal Credentials (ID / Password)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDrivers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-4 text-center text-slate-500">
                          No drivers match the selected filter. Add or edit drivers in Driver Master Settings below.
                        </td>
                      </tr>
                    ) : (
                      filteredDrivers.map((d: any) => (
                        <tr key={d.id} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                          <td className="py-2 px-3 border-r border-[#f0f0f0]">
                            <div className="font-semibold text-slate-800">{d.name}</div>
                            <div className="text-[11px] font-mono text-slate-500">{d.phone}</div>
                          </td>
                          <td className="py-2 px-3 border-r border-[#f0f0f0]">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                d.driverType === 'WAREHOUSE_CONTRACT'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              }`}
                            >
                              {d.driverType === 'WAREHOUSE_CONTRACT' ? 'Warehouse Contract (External)' : 'Agri-Mart Fleet (Own Vehicle)'}
                            </span>
                          </td>
                          <td className="py-2 px-3 border-r border-[#f0f0f0] text-slate-700 font-medium">{d.warehouseName}</td>
                          <td className="py-2 px-3 border-r border-[#f0f0f0] font-mono text-[11px] text-slate-700">
                            <div>Veh: <strong>{d.vehicleNo || '—'}</strong></div>
                            <div>Lic: {d.licenseNo || '—'}</div>
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px]">
                            <div>
                              <span className="text-slate-500">ID:</span>{' '}
                              <span className="text-[#2585be] font-semibold">{d.loginId || d.phone || '—'}</span>
                            </div>
                            <div>
                              <span className="text-slate-500">Pass:</span>{' '}
                              <span className="text-slate-800 font-semibold">{d.password || 'driver@123'}</span>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </section>

      {/* 2. Franchisees */}
      <section className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-[#e5e7eb] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-[#2585be]" />
            <h2 className="text-sm font-semibold text-slate-800">Franchisees &amp; Linked Warehouses</h2>
          </div>
          {isCentralAdmin && (
            <WmsButton
              variant="primary"
              size="sm"
              onClick={() =>
                setFrModal({
                  name: '',
                  code: '',
                  address: '',
                  district: '',
                  latitude: 15.4,
                  longitude: 75.15,
                  contact: '',
                  linkedWarehouseIds: [],
                  isActive: true,
                })
              }
              icon={<Plus className="w-3.5 h-3.5" />}
            >
              Add Franchisee
            </WmsButton>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Code</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Name &amp; Address</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Contact</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Linked Warehouses</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb] text-center">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {franchisees.map((f: any) => (
                <tr key={f.id} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                  <td className="py-2.5 px-3 border-r border-[#f0f0f0] font-mono font-semibold text-[#2585be]">{f.code}</td>
                  <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                    <button
                      type="button"
                      onClick={() => setSummaryFranchisee(f)}
                      className="font-semibold text-[#2585be] hover:underline text-left cursor-pointer"
                    >
                      {f.name}
                    </button>
                    <div className="text-[11px] text-slate-500">{f.address} ({f.district})</div>
                  </td>
                  <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-slate-700">{f.contact}</td>
                  <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                    <div className="flex flex-wrap gap-1">
                      {(f.linkedWarehouseIds || []).map((wid: string) => {
                        const wh = warehouses.find((w: any) => w.id === wid);
                        return (
                          <span key={wid} className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 text-[10px]">
                            {wh ? wh.name : wid}
                          </span>
                        );
                      })}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-center">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${f.isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500'}`}>
                      {f.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button type="button" title="View Summary" aria-label="View Summary" onClick={() => setSummaryFranchisee(f)} className="p-1.5 rounded hover:bg-emerald-50 text-[#00a65a] cursor-pointer">
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {isCentralAdmin && (
                        <>
                          <button type="button" title="Edit Franchisee" aria-label="Edit Franchisee" onClick={() => setFrModal({ ...f })} className="p-1.5 rounded hover:bg-blue-50 text-[#2585be] cursor-pointer">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" title="Delete Franchisee" aria-label="Delete Franchisee" onClick={() => postAction({ action: 'DELETE_FRANCHISEE', id: f.id })} className="p-1.5 rounded hover:bg-rose-50 text-[#dd4b39] cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Fleet & Contract Drivers Breakdown inside Staff Management */}
        {(() => {
          const allDrivers = warehouses.flatMap((w: any) =>
            (w.drivers || []).map((d: any) => ({
              ...d,
              warehouseId: w.id,
              warehouseName: w.name,
              driverType: d.driverType === 'WAREHOUSE_CONTRACT' ? 'WAREHOUSE_CONTRACT' : 'AGRIMART_FLEET',
            }))
          );
          const agriCount = allDrivers.filter((d: any) => d.driverType === 'AGRIMART_FLEET').length;
          const contractCount = allDrivers.filter((d: any) => d.driverType === 'WAREHOUSE_CONTRACT').length;
          const filteredDrivers = allDrivers.filter((d: any) => {
            if (driverTypeFilter !== 'ALL' && d.driverType !== driverTypeFilter) return false;
            if (driverWhFilter !== 'ALL' && d.warehouseId !== driverWhFilter) return false;
            return true;
          });
          return (
            <div className="border-t border-[#e5e7eb] bg-slate-50/50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Truck className="w-4 h-4 text-emerald-700" />
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                    Driver Fleet &amp; Contract Breakdown ({filteredDrivers.length})
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                    Agri-Mart Fleet (Own Vehicle): {agriCount}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                    Warehouse Contract (External): {contractCount}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={driverTypeFilter}
                    onChange={(e) => setDriverTypeFilter(e.target.value as any)}
                    className="border border-[#d2d6de] bg-white rounded px-2.5 py-1 text-xs font-semibold text-slate-700"
                  >
                    <option value="ALL">All Driver Types ({allDrivers.length})</option>
                    <option value="AGRIMART_FLEET">Agri-Mart Fleet — Own Vehicle ({agriCount})</option>
                    <option value="WAREHOUSE_CONTRACT">Warehouse Contract — External ({contractCount})</option>
                  </select>
                  <select
                    value={driverWhFilter}
                    onChange={(e) => setDriverWhFilter(e.target.value)}
                    className="border border-[#d2d6de] bg-white rounded px-2.5 py-1 text-xs font-semibold text-slate-700"
                  >
                    <option value="ALL">All Warehouses</option>
                    {warehouses.map((w: any) => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="overflow-x-auto bg-white border border-[#e5e7eb] rounded">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                      <th className="py-2 px-3 border-r border-[#e5e7eb]">Driver Name &amp; Mobile</th>
                      <th className="py-2 px-3 border-r border-[#e5e7eb]">Driver Category</th>
                      <th className="py-2 px-3 border-r border-[#e5e7eb]">Assigned Warehouse</th>
                      <th className="py-2 px-3 border-r border-[#e5e7eb]">Vehicle / License</th>
                      <th className="py-2 px-3">Driver Portal Credentials (ID / Password)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDrivers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-4 text-center text-slate-500">
                          No drivers match the selected filter. Add or edit drivers in Driver Master Settings below.
                        </td>
                      </tr>
                    ) : (
                      filteredDrivers.map((d: any) => (
                        <tr key={d.id} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                          <td className="py-2 px-3 border-r border-[#f0f0f0]">
                            <div className="font-semibold text-slate-800">{d.name}</div>
                            <div className="text-[11px] font-mono text-slate-500">{d.phone}</div>
                          </td>
                          <td className="py-2 px-3 border-r border-[#f0f0f0]">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                d.driverType === 'WAREHOUSE_CONTRACT'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              }`}
                            >
                              {d.driverType === 'WAREHOUSE_CONTRACT' ? 'Warehouse Contract (External)' : 'Agri-Mart Fleet (Own Vehicle)'}
                            </span>
                          </td>
                          <td className="py-2 px-3 border-r border-[#f0f0f0] text-slate-700 font-medium">{d.warehouseName}</td>
                          <td className="py-2 px-3 border-r border-[#f0f0f0] font-mono text-[11px] text-slate-700">
                            <div>Veh: <strong>{d.vehicleNo || '—'}</strong></div>
                            <div>Lic: {d.licenseNo || '—'}</div>
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px]">
                            <div>
                              <span className="text-slate-500">ID:</span>{' '}
                              <span className="text-[#2585be] font-semibold">{d.loginId || d.phone || '—'}</span>
                            </div>
                            <div>
                              <span className="text-slate-500">Pass:</span>{' '}
                              <span className="text-slate-800 font-semibold">{d.password || 'driver@123'}</span>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </section>

      {/* 3. Users & Access */}
      <section className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-[#e5e7eb] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#2585be]" />
            <h2 className="text-sm font-semibold text-slate-800">Users &amp; Access (Staff Profiles &amp; Roles)</h2>
          </div>
          {isCentralAdmin && (
            <WmsButton
              variant="primary"
              size="sm"
              onClick={() =>
                setStaffModal({
                  name: '',
                  email: '',
                  mobile: '',
                  loginId: '',
                  password: '',
                  status: 'ACTIVE',
                  assignments: [
                    {
                      locationId: allLocations[0]?.id || '',
                      locationKind: allLocations[0]?.kind || 'WAREHOUSE',
                      roles: ['RECEIVING_STAFF'],
                    },
                  ],
                })
              }
              icon={<Plus className="w-3.5 h-3.5" />}
            >
              Invite Staff User
            </WmsButton>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Staff Name</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Email / Mobile</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Portal Credentials (ID / Password)</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Location &amp; Role Assignments</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb] text-center">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {staffUsers.map((u: any) => (
                <tr key={u.id} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                  <td className="py-2.5 px-3 border-r border-[#f0f0f0] font-semibold text-slate-800">{u.name}</td>
                  <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-slate-700">
                    <div>{u.email}</div>
                    <div className="text-[11px] text-slate-500">{u.mobile}</div>
                  </td>
                  <td className="py-2.5 px-3 border-r border-[#f0f0f0] font-mono text-[11px]">
                    <div>
                      <span className="text-slate-500">ID:</span>{' '}
                      <span className="text-[#2585be] font-semibold">{u.loginId || u.email || u.mobile || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Pass:</span>{' '}
                      <span className="text-slate-800 font-semibold">{u.password || 'franchisee@123'}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 border-r border-[#f0f0f0] space-y-1">
                    {(u.assignments || []).map((a: any, idx: number) => {
                      const loc = allLocations.find((l: any) => l.id === a.locationId);
                      return (
                        <div key={idx} className="text-[11px]">
                          <span className="text-[#2585be] font-semibold">{loc?.name || a.locationId}</span>
                          <span className="text-slate-600"> — {a.roles.join(', ')}</span>
                        </div>
                      );
                    })}
                  </td>
                  <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-center">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${u.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                      {u.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {isCentralAdmin ? (
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button type="button" title="Edit Staff" aria-label="Edit Staff" onClick={() => setStaffModal({ ...u, loginId: u.loginId || u.email || u.mobile || '', password: u.password || 'franchisee@123' })} className="p-1.5 rounded hover:bg-blue-50 text-[#2585be] cursor-pointer">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" title="Resend Invite" aria-label="Resend Invite" onClick={() => postAction({ action: 'RESEND_INVITE', id: u.id })} className="p-1.5 rounded hover:bg-amber-50 text-amber-600 cursor-pointer">
                          <Mail className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" title={u.status === 'SUSPENDED' ? 'Activate Staff' : 'Suspend Staff'} aria-label={u.status === 'SUSPENDED' ? 'Activate Staff' : 'Suspend Staff'} onClick={() => postAction({ action: 'TOGGLE_STAFF_STATUS', id: u.id })} className="p-1.5 rounded hover:bg-slate-100 text-slate-600 cursor-pointer">
                          {u.status === 'SUSPENDED' ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Ban className="w-3.5 h-3.5 text-amber-700" />}
                        </button>
                        <button type="button" title="Delete Staff" aria-label="Delete Staff" onClick={() => postAction({ action: 'DELETE_STAFF', id: u.id })} className="p-1.5 rounded hover:bg-rose-50 text-[#dd4b39] cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">Read-only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Fleet & Contract Drivers Breakdown inside Staff Management */}
        {(() => {
          const allDrivers = warehouses.flatMap((w: any) =>
            (w.drivers || []).map((d: any) => ({
              ...d,
              warehouseId: w.id,
              warehouseName: w.name,
              driverType: d.driverType === 'WAREHOUSE_CONTRACT' ? 'WAREHOUSE_CONTRACT' : 'AGRIMART_FLEET',
            }))
          );
          const agriCount = allDrivers.filter((d: any) => d.driverType === 'AGRIMART_FLEET').length;
          const contractCount = allDrivers.filter((d: any) => d.driverType === 'WAREHOUSE_CONTRACT').length;
          const filteredDrivers = allDrivers.filter((d: any) => {
            if (driverTypeFilter !== 'ALL' && d.driverType !== driverTypeFilter) return false;
            if (driverWhFilter !== 'ALL' && d.warehouseId !== driverWhFilter) return false;
            return true;
          });
          return (
            <div className="border-t border-[#e5e7eb] bg-slate-50/50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Truck className="w-4 h-4 text-emerald-700" />
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                    Driver Fleet &amp; Contract Breakdown ({filteredDrivers.length})
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                    Agri-Mart Fleet (Own Vehicle): {agriCount}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                    Warehouse Contract (External): {contractCount}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={driverTypeFilter}
                    onChange={(e) => setDriverTypeFilter(e.target.value as any)}
                    className="border border-[#d2d6de] bg-white rounded px-2.5 py-1 text-xs font-semibold text-slate-700"
                  >
                    <option value="ALL">All Driver Types ({allDrivers.length})</option>
                    <option value="AGRIMART_FLEET">Agri-Mart Fleet — Own Vehicle ({agriCount})</option>
                    <option value="WAREHOUSE_CONTRACT">Warehouse Contract — External ({contractCount})</option>
                  </select>
                  <select
                    value={driverWhFilter}
                    onChange={(e) => setDriverWhFilter(e.target.value)}
                    className="border border-[#d2d6de] bg-white rounded px-2.5 py-1 text-xs font-semibold text-slate-700"
                  >
                    <option value="ALL">All Warehouses</option>
                    {warehouses.map((w: any) => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="overflow-x-auto bg-white border border-[#e5e7eb] rounded">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                      <th className="py-2 px-3 border-r border-[#e5e7eb]">Driver Name &amp; Mobile</th>
                      <th className="py-2 px-3 border-r border-[#e5e7eb]">Driver Category</th>
                      <th className="py-2 px-3 border-r border-[#e5e7eb]">Assigned Warehouse</th>
                      <th className="py-2 px-3 border-r border-[#e5e7eb]">Vehicle / License</th>
                      <th className="py-2 px-3">Driver Portal Credentials (ID / Password)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDrivers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-4 text-center text-slate-500">
                          No drivers match the selected filter. Add or edit drivers in Driver Master Settings below.
                        </td>
                      </tr>
                    ) : (
                      filteredDrivers.map((d: any) => (
                        <tr key={d.id} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                          <td className="py-2 px-3 border-r border-[#f0f0f0]">
                            <div className="font-semibold text-slate-800">{d.name}</div>
                            <div className="text-[11px] font-mono text-slate-500">{d.phone}</div>
                          </td>
                          <td className="py-2 px-3 border-r border-[#f0f0f0]">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                d.driverType === 'WAREHOUSE_CONTRACT'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              }`}
                            >
                              {d.driverType === 'WAREHOUSE_CONTRACT' ? 'Warehouse Contract (External)' : 'Agri-Mart Fleet (Own Vehicle)'}
                            </span>
                          </td>
                          <td className="py-2 px-3 border-r border-[#f0f0f0] text-slate-700 font-medium">{d.warehouseName}</td>
                          <td className="py-2 px-3 border-r border-[#f0f0f0] font-mono text-[11px] text-slate-700">
                            <div>Veh: <strong>{d.vehicleNo || '—'}</strong></div>
                            <div>Lic: {d.licenseNo || '—'}</div>
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px]">
                            <div>
                              <span className="text-slate-500">ID:</span>{' '}
                              <span className="text-[#2585be] font-semibold">{d.loginId || d.phone || '—'}</span>
                            </div>
                            <div>
                              <span className="text-slate-500">Pass:</span>{' '}
                              <span className="text-slate-800 font-semibold">{d.password || 'driver@123'}</span>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </section>

      {/* 4. Super Admin Shipping Connection & Delivery Channel Partners */}
      <section className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-[#e5e7eb] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[#2585be]" />
            <h2 className="text-sm font-semibold text-slate-800">
              Super Admin Shipping Configuration &amp; Delivery Channel Partners
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {isCentralAdmin && (
              <WmsButton
                variant="primary"
                size="sm"
                onClick={() =>
                  setCarrierModal({
                    name: '',
                    code: '',
                    mode: 'MANUAL',
                    trackingUrlTemplate: '',
                    contactPerson: '',
                    contactMobile: '',
                    notes: '',
                    isActive: true,
                  })
                }
                icon={<Plus className="w-3.5 h-3.5" />}
              >
                Add Channel Partner
              </WmsButton>
            )}
          </div>
        </div>

        <div className="p-4 space-y-4">
          {shippingSettings && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="bg-[#f4f6f9] border border-[#e5e7eb] rounded p-3">
                <div className="font-semibold text-slate-700 mb-1">Shipping Origin (Super Admin)</div>
                <div className="text-slate-600">
                  {shippingSettings.shippingOrigin?.company || 'Agri-Mart Central'} —{' '}
                  {shippingSettings.shippingOrigin?.city || 'Hubballi'}, {shippingSettings.shippingOrigin?.stateProvince || 'Karnataka'}
                </div>
              </div>
              <div className="bg-[#f4f6f9] border border-[#e5e7eb] rounded p-3">
                <div className="font-semibold text-slate-700 mb-1">Warehouse &amp; Pickup Flags</div>
                <div className="text-slate-600">
                  Use Warehouse Location: <strong>{shippingSettings.useWarehouseLocation ? 'Enabled' : 'Disabled'}</strong> •
                  Pick Up In Store: <strong>{shippingSettings.pickUpInStoreEnabled ? 'Enabled' : 'Disabled'}</strong>
                </div>
              </div>
              <div className="bg-[#f4f6f9] border border-[#e5e7eb] rounded p-3">
                <div className="font-semibold text-slate-700 mb-1">Pickup Point Providers (Super Admin)</div>
                <div className="text-slate-600">
                  {pickupProviders.length > 0
                    ? pickupProviders.map((p: any) => p.friendlyName).join(', ')
                    : 'Pickup in store active'}
                </div>
              </div>
            </div>
          )}

          {shippingProviders.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-2">Super Admin Shipping Providers</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                {shippingProviders.map((sp: any) => (
                  <div key={sp.id} className="border border-[#d2d6de] rounded p-2.5 flex items-center justify-between bg-white">
                    <div>
                      <div className="font-semibold text-slate-800">{sp.friendlyName}</div>
                      <div className="text-[11px] font-mono text-slate-500">{sp.systemName}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => postAction({ action: 'TOGGLE_SUPER_ADMIN_PROVIDER', id: sp.id })}
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                        sp.isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}
                    >
                      {sp.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold text-slate-700 mb-2">WMS Delivery Channel Partners</h3>
            <div className="overflow-x-auto border border-[#e5e7eb] rounded">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                    <th className="py-2 px-3 border-r border-[#e5e7eb]">Code</th>
                    <th className="py-2 px-3 border-r border-[#e5e7eb]">Carrier Name</th>
                    <th className="py-2 px-3 border-r border-[#e5e7eb]">Mode</th>
                    <th className="py-2 px-3 border-r border-[#e5e7eb]">Tracking URL Template</th>
                    <th className="py-2 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {carriers.map((c: any) => (
                    <tr key={c.id} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                      <td className="py-2 px-3 border-r border-[#f0f0f0] font-mono text-[#2585be] font-semibold">{c.code}</td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] font-semibold text-slate-800">{c.name}</td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0]">{c.mode}</td>
                      <td className="py-2 px-3 border-r border-[#f0f0f0] font-mono text-[11px] text-slate-500">{c.trackingUrlTemplate}</td>
                      <td className="py-2 px-3 text-right">
                        {isCentralAdmin ? (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button type="button" title="Edit Channel Partner" aria-label="Edit Channel Partner" onClick={() => setCarrierModal({ ...c })} className="p-1.5 rounded hover:bg-blue-50 text-[#2585be] cursor-pointer">
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" title="Delete Channel Partner" aria-label="Delete Channel Partner" onClick={() => postAction({ action: 'DELETE_CARRIER', id: c.id })} className="p-1.5 rounded hover:bg-rose-50 text-[#dd4b39] cursor-pointer">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">Read-only</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Vendors (Procurement) */}
      <section className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-[#e5e7eb] flex flex-wrap items-center justify-between gap-2 bg-white">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-emerald-600" />
            <h2 className="text-sm font-semibold text-slate-800">
              Vendors (Procurement &amp; Product Supply)
            </h2>
          </div>
          {isCentralAdmin && (
            <WmsButton
              variant="primary"
              size="sm"
              onClick={() =>
                setVendorModal({
                  name: '',
                  code: '',
                  vendorType: 'PROCUREMENT',
                  contactPerson: '',
                  phone: '',
                  email: '',
                  gstin: '',
                  panNumber: '',
                  address: '',
                  city: '',
                  state: '',
                  pincode: '',
                  bankName: '',
                  bankAccountNumber: '',
                  bankIfsc: '',
                  paymentTerms: 'Net 15',
                  loginUsername: '',
                  loginPassword: '',
                  notes: '',
                  isActive: true,
                })
              }
              icon={<Plus className="w-3.5 h-3.5" />}
            >
              Add Vendor
            </WmsButton>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-[#f4f6f9] text-slate-700 font-semibold border-b border-[#e5e7eb]">
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Code / Type</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Vendor Name &amp; Address</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Contact &amp; Credentials</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">GSTIN / PAN &amp; Bank</th>
                <th className="py-2.5 px-3 border-r border-[#e5e7eb]">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {vendors.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No vendors added yet. Click &ldquo;Add Vendor&rdquo; to register a procurement vendor.
                  </td>
                </tr>
              ) : (
                vendors.map((v: any) => (
                  <tr key={v.id} className="border-b border-[#f0f0f0] hover:bg-slate-50">
                    <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                      <div className="font-mono text-[#2585be] font-semibold">{v.code}</div>
                      <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-700">
                        {v.vendorType || 'PROCUREMENT'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                      <div className="font-semibold text-slate-800">{v.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {[v.address, v.city, v.state, v.pincode].filter(Boolean).join(', ') || '—'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                      <div>{v.contactPerson || '—'} • {v.phone || '—'}</div>
                      <div className="text-[11px] text-slate-500">{v.email || '—'}</div>
                      {v.loginUsername && (
                        <div className="text-[10px] font-mono text-emerald-700 mt-0.5">
                          Login: {v.loginUsername}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 border-r border-[#f0f0f0] text-[11px]">
                      <div className="font-mono">GST: {v.gstin || '—'} {v.panNumber ? `• PAN: ${v.panNumber}` : ''}</div>
                      <div className="text-slate-500">
                        {v.paymentTerms || 'Net 15'} {v.bankName ? `• ${v.bankName}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 border-r border-[#f0f0f0]">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${v.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                        {v.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {isCentralAdmin ? (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button type="button" title="Edit Vendor" aria-label="Edit Vendor" onClick={() => setVendorModal({ ...v })} className="p-1.5 rounded hover:bg-blue-50 text-[#2585be] cursor-pointer">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" title="Delete Vendor" aria-label="Delete Vendor" onClick={() => postAction({ action: 'DELETE_VENDOR', id: v.id })} className="p-1.5 rounded hover:bg-rose-50 text-[#dd4b39] cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Read-only</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 6. DMS Billing Automation, Bank Settlement & Driver Master Settings */}
      <WarehouseBillingSettingsSection warehouses={warehouses} postAction={postAction} />

      {/* Warehouse Modal */}
      {whModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-2xl p-5 space-y-3 text-xs my-6">
            <h3 className="text-sm font-semibold text-slate-800">{whModal.id ? 'Edit Warehouse' : 'Add Warehouse'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input placeholder="Name *" value={whModal.name} onChange={(e) => setWhModal({ ...whModal, name: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Code" value={whModal.code} onChange={(e) => setWhModal({ ...whModal, code: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <select value={whModal.tier} onChange={(e) => setWhModal({ ...whModal, tier: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white">
                <option value="MAIN">MAIN Warehouse</option>
                <option value="BRANCH">BRANCH Warehouse</option>
              </select>
              <input placeholder="Zone (e.g. North KA)" value={whModal.zone || ''} onChange={(e) => setWhModal({ ...whModal, zone: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="City" value={whModal.city || ''} onChange={(e) => setWhModal({ ...whModal, city: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="District" value={whModal.district} onChange={(e) => setWhModal({ ...whModal, district: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="State" value={whModal.state || 'Karnataka'} onChange={(e) => setWhModal({ ...whModal, state: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="State Code (e.g. 29)" value={whModal.stateCode || '29'} onChange={(e) => setWhModal({ ...whModal, stateCode: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              <input placeholder="Pincode" value={whModal.pincode || ''} onChange={(e) => setWhModal({ ...whModal, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="GSTIN" value={whModal.gstin || ''} onChange={(e) => setWhModal({ ...whModal, gstin: e.target.value.toUpperCase() })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              <input placeholder="PAN Number" value={whModal.pan || ''} onChange={(e) => setWhModal({ ...whModal, pan: e.target.value.toUpperCase() })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              <input placeholder="Service Radius (km)" type="number" value={whModal.serviceRadiusKm} onChange={(e) => setWhModal({ ...whModal, serviceRadiusKm: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Primary Address" value={whModal.address} onChange={(e) => setWhModal({ ...whModal, address: e.target.value })} className="sm:col-span-3 border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Billing Address" value={whModal.billingAddress || ''} onChange={(e) => setWhModal({ ...whModal, billingAddress: e.target.value })} className="sm:col-span-2 border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <label className="flex items-center gap-2 text-slate-700">
                <input type="checkbox" checked={whModal.sameAsBilling !== false} onChange={(e) => setWhModal({ ...whModal, sameAsBilling: e.target.checked })} /> Shipping same as Billing
              </label>
              {whModal.sameAsBilling === false && (
                <input placeholder="Shipping Address" value={whModal.shippingAddress || ''} onChange={(e) => setWhModal({ ...whModal, shippingAddress: e.target.value })} className="sm:col-span-3 border border-[#d2d6de] rounded px-2.5 py-1.5" />
              )}
              <input placeholder="Manager Name" value={whModal.managerName} onChange={(e) => setWhModal({ ...whModal, managerName: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Primary Contact" value={whModal.operatingContact} onChange={(e) => setWhModal({ ...whModal, operatingContact: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Secondary Contact" value={whModal.contactNumber2 || ''} onChange={(e) => setWhModal({ ...whModal, contactNumber2: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input type="number" step="0.0001" placeholder="Latitude (GPS)" value={whModal.latitude} onChange={(e) => setWhModal({ ...whModal, latitude: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              <input type="number" step="0.0001" placeholder="Longitude (GPS)" value={whModal.longitude} onChange={(e) => setWhModal({ ...whModal, longitude: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              <button
                type="button"
                onClick={async () => {
                  const q = [whModal.address, whModal.city, whModal.district, whModal.state || 'Karnataka'].filter(Boolean).join(', ');
                  try {
                    const res = await fetch(`/api/distance/geocode?q=${encodeURIComponent(q)}&pincode=${encodeURIComponent(whModal.pincode || '')}`);
                    const data = await res.json();
                    if (data?.success) {
                      setWhModal((prev: any) => ({ ...prev, latitude: data.lat, longitude: data.lng }));
                    }
                  } catch {}
                }}
                className="border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold rounded px-2.5 py-1.5 cursor-pointer"
              >
                Fetch Coords from Address
              </button>
              <label className="flex items-center gap-2 text-slate-700">
                <input type="checkbox" checked={whModal.isActive} onChange={(e) => setWhModal({ ...whModal, isActive: e.target.checked })} /> Active
              </label>
              {whModal.latitude && whModal.longitude && (
                <div className="sm:col-span-3 rounded border border-slate-200 overflow-hidden bg-slate-50">
                  <div className="px-2.5 py-1 text-[10px] font-bold text-slate-600 flex justify-between items-center border-b border-slate-200">
                    <span>Map Pin Preview ({whModal.latitude}, {whModal.longitude})</span>
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${whModal.latitude}&mlon=${whModal.longitude}#map=15/${whModal.latitude}/${whModal.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-700 hover:underline"
                    >
                      Open in Map ↗
                    </a>
                  </div>
                  <iframe
                    title="Warehouse Map Preview"
                    className="w-full h-36 border-0"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${Number(whModal.longitude) - 0.02}%2C${Number(whModal.latitude) - 0.015}%2C${Number(whModal.longitude) + 0.02}%2C${Number(whModal.latitude) + 0.015}&layer=mapnik&marker=${whModal.latitude}%2C${whModal.longitude}`}
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <WmsButton onClick={() => setWhModal(null)}>Cancel</WmsButton>
              <WmsButton variant="primary" onClick={async () => { const r = await postAction({ action: 'SAVE_WAREHOUSE', ...whModal }); if (r) setWhModal(null); }}>Save Warehouse</WmsButton>
            </div>
          </div>
        </div>
      )}

      {/* Franchisee Modal */}
      {frModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-2xl p-5 space-y-3 text-xs my-6">
            <h3 className="text-sm font-semibold text-slate-800">{frModal.id ? 'Edit Franchisee' : 'Add Franchisee'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input placeholder="Franchisee Name *" value={frModal.name} onChange={(e) => setFrModal({ ...frModal, name: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Code" value={frModal.code} onChange={(e) => setFrModal({ ...frModal, code: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Firm / Legal Name" value={frModal.firmName || ''} onChange={(e) => setFrModal({ ...frModal, firmName: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Owner Name" value={frModal.ownerName || ''} onChange={(e) => setFrModal({ ...frModal, ownerName: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Primary Contact" value={frModal.contact} onChange={(e) => setFrModal({ ...frModal, contact: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Emergency Contact" value={frModal.emergencyContact || ''} onChange={(e) => setFrModal({ ...frModal, emergencyContact: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Email" value={frModal.email || ''} onChange={(e) => setFrModal({ ...frModal, email: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="GSTIN" value={frModal.gstin || ''} onChange={(e) => setFrModal({ ...frModal, gstin: e.target.value.toUpperCase() })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              <input placeholder="PAN Number" value={frModal.pan || ''} onChange={(e) => setFrModal({ ...frModal, pan: e.target.value.toUpperCase() })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              <input placeholder="Address" value={frModal.address} onChange={(e) => setFrModal({ ...frModal, address: e.target.value })} className="sm:col-span-3 border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="City" value={frModal.city || ''} onChange={(e) => setFrModal({ ...frModal, city: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="District" value={frModal.district} onChange={(e) => setFrModal({ ...frModal, district: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Pincode" value={frModal.pincode || ''} onChange={(e) => setFrModal({ ...frModal, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input type="number" step="0.0001" placeholder="GPS Latitude *" value={frModal.latitude ?? ''} onChange={(e) => setFrModal({ ...frModal, latitude: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              <input type="number" step="0.0001" placeholder="GPS Longitude *" value={frModal.longitude ?? ''} onChange={(e) => setFrModal({ ...frModal, longitude: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== 'undefined' && navigator.geolocation) {
                    navigator.geolocation.getCurrentPosition((pos) => {
                      setFrModal((prev: any) => ({
                        ...prev,
                        latitude: Number(pos.coords.latitude.toFixed(6)),
                        longitude: Number(pos.coords.longitude.toFixed(6)),
                      }));
                    });
                  }
                }}
                className="border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold rounded px-2.5 py-1.5 cursor-pointer"
              >
                Use Current GPS
              </button>
              <input placeholder="Bank Name" value={frModal.bankName || ''} onChange={(e) => setFrModal({ ...frModal, bankName: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Account Number" value={frModal.bankAccountNumber || ''} onChange={(e) => setFrModal({ ...frModal, bankAccountNumber: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              <input placeholder="IFSC Code" value={frModal.bankIfsc || ''} onChange={(e) => setFrModal({ ...frModal, bankIfsc: e.target.value.toUpperCase() })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              <input placeholder="Trade License No." value={frModal.tradeLicenseNo || ''} onChange={(e) => setFrModal({ ...frModal, tradeLicenseNo: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Invoice Prefix (e.g. FR-01)" value={frModal.invoicePrefix || ''} onChange={(e) => setFrModal({ ...frModal, invoicePrefix: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input type="number" placeholder="Credit Limit (₹)" value={frModal.creditLimit || ''} onChange={(e) => setFrModal({ ...frModal, creditLimit: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
            </div>
            <div className="space-y-1">
              <div className="text-slate-700 font-semibold">Linked Warehouses:</div>
              <div className="flex flex-wrap gap-2">
                {warehouses.map((w: any) => {
                  const checked = (frModal.linkedWarehouseIds || []).includes(w.id);
                  return (
                    <label key={w.id} className="flex items-center gap-1.5 bg-[#f4f6f9] px-2 py-1 rounded border border-[#d2d6de] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const list = new Set(frModal.linkedWarehouseIds || []);
                          if (e.target.checked) list.add(w.id);
                          else list.delete(w.id);
                          setFrModal({ ...frModal, linkedWarehouseIds: Array.from(list) });
                        }}
                      />
                      <span>{w.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-slate-700 font-semibold">Mapped Channel Partners:</div>
              <div className="flex flex-wrap gap-2">
                {carriers.map((c: any) => {
                  const checked = (frModal.mappedChannelPartnerIds || []).includes(c.id);
                  return (
                    <label key={c.id} className="flex items-center gap-1.5 bg-[#f4f6f9] px-2 py-1 rounded border border-[#d2d6de] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const list = new Set(frModal.mappedChannelPartnerIds || []);
                          if (e.target.checked) list.add(c.id);
                          else list.delete(c.id);
                          setFrModal({ ...frModal, mappedChannelPartnerIds: Array.from(list) });
                        }}
                      />
                      <span>{c.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <WmsButton onClick={() => setFrModal(null)}>Cancel</WmsButton>
              <WmsButton variant="primary" onClick={async () => { const r = await postAction({ action: 'SAVE_FRANCHISEE', ...frModal }); if (r) setFrModal(null); }}>Save Franchisee</WmsButton>
            </div>
          </div>
        </div>
      )}

      {/* Staff Modal */}
      {staffModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-lg p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-slate-800">{staffModal.id ? 'Edit Staff Access' : 'Invite Staff User'}</h3>
            <div className="grid grid-cols-2 gap-3">
              <input placeholder="Full Name" value={staffModal.name} onChange={(e) => setStaffModal({ ...staffModal, name: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Email" value={staffModal.email} onChange={(e) => setStaffModal({ ...staffModal, email: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Mobile" value={staffModal.mobile} onChange={(e) => setStaffModal({ ...staffModal, mobile: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <select value={staffModal.status} onChange={(e) => setStaffModal({ ...staffModal, status: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5">
                <option value="ACTIVE">ACTIVE</option>
                <option value="INVITED">INVITED</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Portal Login User ID *</label>
                <input placeholder="Login User ID (e.g. email/mobile)" value={staffModal.loginId || ''} onChange={(e) => setStaffModal({ ...staffModal, loginId: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Portal Password *</label>
                <input type="text" placeholder="Portal Password" value={staffModal.password || ''} onChange={(e) => setStaffModal({ ...staffModal, password: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="text-slate-700 font-semibold">Location &amp; Roles Assignment:</div>
              {(staffModal.assignments || []).map((a: any, idx: number) => (
                <div key={idx} className="bg-[#f4f6f9] border border-[#d2d6de] p-2.5 rounded space-y-2">
                  <select
                    value={a.locationId}
                    onChange={(e) => {
                      const loc = allLocations.find((l: any) => l.id === e.target.value);
                      const copy = [...staffModal.assignments];
                      copy[idx] = { ...copy[idx], locationId: e.target.value, locationKind: loc?.kind || 'WAREHOUSE' };
                      setStaffModal({ ...staffModal, assignments: copy });
                    }}
                    className="w-full bg-white border border-[#d2d6de] rounded px-2 py-1"
                  >
                    {allLocations.map((l: any) => (
                      <option key={l.id} value={l.id}>[{l.kind}] {l.name}</option>
                    ))}
                  </select>
                  <div className="flex flex-wrap gap-2">
                    {ALL_ROLES.map((role) => (
                      <label key={role} className="flex items-center gap-1 text-[11px]">
                        <input
                          type="checkbox"
                          checked={a.roles.includes(role)}
                          onChange={(e) => {
                            const copy = [...staffModal.assignments];
                            const set = new Set(copy[idx].roles);
                            if (e.target.checked) set.add(role);
                            else set.delete(role);
                            copy[idx] = { ...copy[idx], roles: Array.from(set) };
                            setStaffModal({ ...staffModal, assignments: copy });
                          }}
                        />
                        <span>{role}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <WmsButton onClick={() => setStaffModal(null)}>Cancel</WmsButton>
              <WmsButton variant="primary" onClick={async () => { const r = await postAction({ action: 'SAVE_STAFF', ...staffModal }); if (r) setStaffModal(null); }}>Save Staff</WmsButton>
            </div>
          </div>
        </div>
      )}

      {/* Carrier / Channel Partner Modal */}
      {carrierModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-lg p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-slate-800">{carrierModal.id ? 'Edit Channel Partner' : 'Add Channel Partner'}</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <input placeholder="Channel Partner Name *" value={carrierModal.name} onChange={(e) => setCarrierModal({ ...carrierModal, name: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Partner Code (e.g. DLV-SURF)" value={carrierModal.code} onChange={(e) => setCarrierModal({ ...carrierModal, code: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <select value={carrierModal.partnerType || 'courier'} onChange={(e) => setCarrierModal({ ...carrierModal, partnerType: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white">
                <option value="courier">Logistics / Courier</option>
                <option value="dealer">Dealer</option>
                <option value="shop">Retail Shop</option>
                <option value="online_platform">Online Platform</option>
              </select>
              <select value={carrierModal.channel || 'both'} onChange={(e) => setCarrierModal({ ...carrierModal, channel: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white">
                <option value="both">Both (Online &amp; Offline)</option>
                <option value="online">Online</option>
                <option value="offline">Offline</option>
              </select>
              <input placeholder="Website / Tracking URL (use {AWB})" value={carrierModal.trackingUrlTemplate} onChange={(e) => setCarrierModal({ ...carrierModal, trackingUrlTemplate: e.target.value })} className="col-span-2 border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Contact Person" value={carrierModal.contactPerson || ''} onChange={(e) => setCarrierModal({ ...carrierModal, contactPerson: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Contact Phone" value={carrierModal.contactMobile || ''} onChange={(e) => setCarrierModal({ ...carrierModal, contactMobile: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="GSTIN" value={carrierModal.gstin || ''} onChange={(e) => setCarrierModal({ ...carrierModal, gstin: e.target.value.toUpperCase() })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              <input placeholder="PAN Number" value={carrierModal.pan || ''} onChange={(e) => setCarrierModal({ ...carrierModal, pan: e.target.value.toUpperCase() })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
              <input placeholder="City" value={carrierModal.city || ''} onChange={(e) => setCarrierModal({ ...carrierModal, city: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              <input placeholder="Pincode" value={carrierModal.pincode || ''} onChange={(e) => setCarrierModal({ ...carrierModal, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
            </div>
            <input placeholder="Notes (optional)" value={carrierModal.notes || ''} onChange={(e) => setCarrierModal({ ...carrierModal, notes: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5" />
            <div className="flex justify-end gap-2 pt-2">
              <WmsButton onClick={() => setCarrierModal(null)}>Cancel</WmsButton>
              <WmsButton variant="primary" onClick={async () => { const r = await postAction({ action: 'SAVE_CARRIER', ...carrierModal }); if (r) setCarrierModal(null); }}>Save Channel Partner</WmsButton>
            </div>
          </div>
        </div>
      )}

      {/* Vendor Modal */}
      {vendorModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-2xl p-5 space-y-4 text-xs my-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-semibold text-slate-800">{vendorModal.id ? 'Edit Vendor' : 'Add Vendor'}</h3>
              <button type="button" onClick={() => setVendorModal(null)} className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer">✕</button>
            </div>

            {/* Basic & Vendor Type */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Basic &amp; Vendor Type</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input placeholder="Vendor Name *" value={vendorModal.name} onChange={(e) => setVendorModal({ ...vendorModal, name: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
                <input placeholder="Vendor Code (auto if blank)" value={vendorModal.code} onChange={(e) => setVendorModal({ ...vendorModal, code: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
                <select value={vendorModal.vendorType || 'PROCUREMENT'} onChange={(e) => setVendorModal({ ...vendorModal, vendorType: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white">
                  <option value="PROCUREMENT">Procurement Supplier (Stock-In)</option>
                  <option value="DEALER_BUYER">B2B Dealer / Buyer Vendor (Outbound)</option>
                  <option value="AGGREGATOR">Aggregator / Direct Dispatch</option>
                  <option value="BOTH">Both (Supplier &amp; Outbound Dealer)</option>
                </select>
                <input placeholder="Contact Person" value={vendorModal.contactPerson} onChange={(e) => setVendorModal({ ...vendorModal, contactPerson: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
                <input placeholder="Phone Number" value={vendorModal.phone} onChange={(e) => setVendorModal({ ...vendorModal, phone: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
                <input placeholder="Email" value={vendorModal.email} onChange={(e) => setVendorModal({ ...vendorModal, email: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
              </div>
            </div>

            {/* Tax & Location */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tax &amp; Address</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input placeholder="GSTIN" value={vendorModal.gstin} onChange={(e) => setVendorModal({ ...vendorModal, gstin: e.target.value.toUpperCase() })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
                <input placeholder="PAN Number" value={vendorModal.panNumber || ''} onChange={(e) => setVendorModal({ ...vendorModal, panNumber: e.target.value.toUpperCase() })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
                <input placeholder="Pincode" value={vendorModal.pincode || ''} onChange={(e) => setVendorModal({ ...vendorModal, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
                <input placeholder="Street / Industrial Area Address" value={vendorModal.address} onChange={(e) => setVendorModal({ ...vendorModal, address: e.target.value })} className="sm:col-span-3 border border-[#d2d6de] rounded px-2.5 py-1.5" />
                <input placeholder="City" value={vendorModal.city || ''} onChange={(e) => setVendorModal({ ...vendorModal, city: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
                <input placeholder="State" value={vendorModal.state || ''} onChange={(e) => setVendorModal({ ...vendorModal, state: e.target.value })} className="sm:col-span-2 border border-[#d2d6de] rounded px-2.5 py-1.5" />
              </div>
            </div>

            {/* Bank & Payment Terms */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Bank &amp; Payment Terms</div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input placeholder="Bank Name" value={vendorModal.bankName || ''} onChange={(e) => setVendorModal({ ...vendorModal, bankName: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5" />
                <input placeholder="Account Number" value={vendorModal.bankAccountNumber || ''} onChange={(e) => setVendorModal({ ...vendorModal, bankAccountNumber: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
                <input placeholder="IFSC Code" value={vendorModal.bankIfsc || ''} onChange={(e) => setVendorModal({ ...vendorModal, bankIfsc: e.target.value.toUpperCase() })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 font-mono" />
                <select value={vendorModal.paymentTerms || 'Net 15'} onChange={(e) => setVendorModal({ ...vendorModal, paymentTerms: e.target.value })} className="border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white">
                  <option value="Immediate">Immediate</option>
                  <option value="Advance">Advance</option>
                  <option value="Net 15">Net 15</option>
                  <option value="Net 30">Net 30</option>
                  <option value="Net 45">Net 45</option>
                </select>
              </div>
            </div>

            {/* Vendor Portal Credentials */}
            <div className="space-y-2 bg-emerald-50/50 border border-emerald-200 rounded p-3">
              <div className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">Vendor Login Credentials</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  placeholder="Login Username / Email"
                  autoComplete="off"
                  value={vendorModal.loginUsername || ''}
                  onChange={(e) => setVendorModal({ ...vendorModal, loginUsername: e.target.value })}
                  className="border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="Password"
                  autoComplete="new-password"
                  value={vendorModal.loginPassword || ''}
                  onChange={(e) => setVendorModal({ ...vendorModal, loginPassword: e.target.value })}
                  className="border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white font-mono"
                />
              </div>
            </div>

            <input placeholder="Notes / Remarks (optional)" value={vendorModal.notes || ''} onChange={(e) => setVendorModal({ ...vendorModal, notes: e.target.value })} className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5" />

            <label className="flex items-center gap-2 text-slate-700">
              <input type="checkbox" checked={vendorModal.isActive} onChange={(e) => setVendorModal({ ...vendorModal, isActive: e.target.checked })} />
              <span>Vendor is Active for Procurement</span>
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <WmsButton onClick={() => setVendorModal(null)}>Cancel</WmsButton>
              <WmsButton variant="primary" onClick={async () => { const r = await postAction({ action: 'SAVE_VENDOR', ...vendorModal }); if (r) setVendorModal(null); }}>Save Vendor</WmsButton>
            </div>
          </div>
        </div>
      )}
      {/* Complete Franchisee Summary Modal */}
      {summaryFranchisee && (() => {
        const fr = summaryFranchisee;
        const frStaff = staffUsers.filter((u: any) =>
          (u.assignments || []).some((a: any) => a.locationId === fr.id)
        );
        const frOrders = (portalData?.orders || []).filter(
          (o: any) => o.fulfillment?.franchiseeId === fr.id
        );
        const deliveredOrders = frOrders.filter((o: any) => o.fulfillment?.status === 'DELIVERED');
        const pendingOrders = frOrders.filter(
          (o: any) => !['DELIVERED', 'CANCELLED'].includes(o.fulfillment?.status || '')
        );
        const frStocks = (portalData?.stocks || []).filter((s: any) => s.locationId === fr.id);
        const totalOnHand = frStocks.reduce((acc: number, s: any) => acc + (s.onHand || 0), 0);
        const totalReserved = frStocks.reduce((acc: number, s: any) => acc + (s.reserved || 0), 0);
        const totalAvailable = Math.max(0, totalOnHand - totalReserved);
        const frRequests = (portalData?.stockRequests || []).filter(
          (r: any) => r.franchiseeId === fr.id
        );

        return (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white border border-[#d2d6de] rounded shadow-xl w-full max-w-2xl p-5 space-y-4 text-xs my-8">
              <div className="flex items-start justify-between border-b border-[#e5e7eb] pb-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-800">{fr.name} ({fr.code})</h3>
                  <p className="text-slate-500 mt-0.5">{fr.address} • {fr.district} • Contact: {fr.contact}</p>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${fr.isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500'}`}>
                  {fr.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-[#f4f6f9] border border-[#e5e7eb] rounded p-3">
                  <div className="text-slate-500 text-[11px]">Total Assigned Orders</div>
                  <div className="text-lg font-bold text-slate-800">{frOrders.length}</div>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded p-3">
                  <div className="text-emerald-700 text-[11px]">Orders Delivered</div>
                  <div className="text-lg font-bold text-[#00a65a]">{deliveredOrders.length}</div>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded p-3">
                  <div className="text-amber-700 text-[11px]">Pending Delivery</div>
                  <div className="text-lg font-bold text-amber-700">{pendingOrders.length}</div>
                </div>
                <div className="bg-[#e8f4fa] border border-[#b8dcf0] rounded p-3">
                  <div className="text-[#1f72a3] text-[11px]">Stock Available / On Hand</div>
                  <div className="text-lg font-bold text-[#2585be]">{totalAvailable} / {totalOnHand}</div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="font-semibold text-slate-700">Staff / Managers Handling This Franchisee ({frStaff.length}):</div>
                {frStaff.length === 0 ? (
                  <div className="text-slate-500">No staff assigned yet.</div>
                ) : (
                  <div className="space-y-1">
                    {frStaff.map((u: any) => (
                      <div key={u.id} className="bg-[#f4f6f9] border border-[#e5e7eb] rounded px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <strong className="text-slate-800">{u.name}</strong> ({u.mobile || u.email})
                        </div>
                        <div className="font-mono text-[11px] text-[#2585be]">
                          ID: {u.loginId || u.email} • Roles: {(u.assignments || []).find((a: any) => a.locationId === fr.id)?.roles?.join(', ')}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="font-semibold text-slate-700">Stock Requests from {fr.name} ({frRequests.length}):</div>
                {frRequests.length === 0 ? (
                  <div className="text-slate-500">No stock requests submitted yet.</div>
                ) : (
                  <div className="space-y-1 max-h-36 overflow-y-auto">
                    {frRequests.map((r: any) => (
                      <div key={r.id} className="bg-[#f4f6f9] border border-[#e5e7eb] rounded px-3 py-1.5 flex items-center justify-between">
                        <span>
                          <strong className="text-[#2585be]">{r.requestNumber}</strong> → Source: <strong>[{r.sourceTier || 'WAREHOUSE'}] {r.targetWarehouseName}</strong>
                        </span>
                        <span className="font-semibold">{r.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <WmsButton onClick={() => setSummaryFranchisee(null)}>Close</WmsButton>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
