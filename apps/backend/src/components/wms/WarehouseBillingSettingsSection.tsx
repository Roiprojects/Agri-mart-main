'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { FileText, Building2, Truck, Plus, Pencil, Trash2, Check, ExternalLink } from 'lucide-react';
import { WmsButton } from './WmsButton';
import { WmsDialog } from './WmsDialog';

interface DriverRow {
  id: string;
  name: string;
  phone: string;
  licenseNo: string;
  vehicleNo: string;
  driverType?: 'AGRIMART_FLEET' | 'WAREHOUSE_CONTRACT';
  loginId?: string;
  password?: string;
}

export function WarehouseBillingSettingsSection({
  warehouses,
  postAction,
}: {
  warehouses: any[];
  postAction: (payload: any) => Promise<any>;
}) {
  const [selectedWhId, setSelectedWhId] = useState(warehouses[0]?.id || '');
  const selectedWh = warehouses.find((w) => w.id === selectedWhId) || warehouses[0];

  const [invoiceAutoGenerate, setInvoiceAutoGenerate] = useState(true);
  const [invoicePrefix, setInvoicePrefix] = useState('');
  const [ewayBillAutoGenerate, setEwayBillAutoGenerate] = useState(true);
  const [defaultSupplyType, setDefaultSupplyType] = useState<'B2B' | 'B2C' | 'SEZ' | 'DEEMED_EXPORT'>('B2B');
  const [bankName, setBankName] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');
  const [bankBranch, setBankBranch] = useState('');
  const [drivers, setDrivers] = useState<DriverRow[]>([]);
  const [driverTypeFilter, setDriverTypeFilter] = useState<'ALL' | 'AGRIMART_FLEET' | 'WAREHOUSE_CONTRACT'>('ALL');

  const [driverModal, setDriverModal] = useState<{ open: boolean; editIdx: number | null; form: DriverRow }>({
    open: false,
    editIdx: null,
    form: { id: '', name: '', phone: '', licenseNo: '', vehicleNo: '', driverType: 'AGRIMART_FLEET', loginId: '', password: '' },
  });

  useEffect(() => {
    if (warehouses.length > 0 && !warehouses.some((w) => w.id === selectedWhId)) {
      setSelectedWhId(warehouses[0].id);
    }
  }, [warehouses, selectedWhId]);

  useEffect(() => {
    if (!selectedWh) return;
    setInvoiceAutoGenerate(selectedWh.invoiceAutoGenerate !== false);
    setInvoicePrefix(selectedWh.invoicePrefix || `AGM/${selectedWh.code || 'WH'}/`);
    setEwayBillAutoGenerate(selectedWh.ewayBillAutoGenerate !== false);
    setDefaultSupplyType(selectedWh.defaultSupplyType || 'B2B');
    setBankName(selectedWh.bankName || 'Union Bank of India');
    setBankAccountName(selectedWh.bankAccountName || `Agri-Mart Logistics — ${selectedWh.name}`);
    setBankAccountNumber(selectedWh.bankAccountNumber || '');
    setBankIfsc(selectedWh.bankIfsc || '');
    setBankBranch(selectedWh.bankBranch || '');
    setDrivers(Array.isArray(selectedWh.drivers) ? selectedWh.drivers : []);
  }, [selectedWh?.id, selectedWh?.invoicePrefix, selectedWh?.bankAccountNumber, selectedWh?.drivers?.length]);

  if (!selectedWh) return null;

  const saveAllSettings = async (overrideDrivers?: DriverRow[]) => {
    await postAction({
      action: 'SAVE_WAREHOUSE_BILLING_SETTINGS',
      warehouseId: selectedWh.id,
      invoiceAutoGenerate,
      invoicePrefix,
      ewayBillAutoGenerate,
      defaultSupplyType,
      bankName,
      bankAccountName,
      bankAccountNumber,
      bankIfsc,
      bankBranch,
      drivers: overrideDrivers ?? drivers,
    });
  };

  const handleSaveDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    const row: DriverRow = {
      ...driverModal.form,
      id: driverModal.form.id || `drv-${Date.now()}`,
      licenseNo: driverModal.form.licenseNo.trim().toUpperCase(),
      vehicleNo: driverModal.form.vehicleNo.trim().toUpperCase(),
      loginId: (driverModal.form.loginId || driverModal.form.phone || '').trim().toLowerCase(),
      password: (driverModal.form.password || 'driver@123').trim(),
    };
    const nextDrivers =
      driverModal.editIdx !== null
        ? drivers.map((d, i) => (i === driverModal.editIdx ? row : d))
        : [...drivers, row];

    const res = await postAction({
      action: 'SAVE_WAREHOUSE_BILLING_SETTINGS',
      warehouseId: selectedWh.id,
      drivers: nextDrivers,
    });
    if (res?.success) {
      setDrivers(nextDrivers);
      setDriverModal({ open: false, editIdx: null, form: { id: '', name: '', phone: '', licenseNo: '', vehicleNo: '', loginId: '', password: '' } });
    }
  };

  const handleDeleteDriver = async (idx: number) => {
    const nextDrivers = drivers.filter((_, i) => i !== idx);
    const res = await postAction({
      action: 'SAVE_WAREHOUSE_BILLING_SETTINGS',
      warehouseId: selectedWh.id,
      drivers: nextDrivers,
    });
    if (res?.success) setDrivers(nextDrivers);
  };

  return (
    <section className="bg-white border border-[#d2d6de] rounded shadow-2xs overflow-hidden">
      <div className="px-4 py-3 border-b border-[#e5e7eb] flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#2585be]" />
          <div>
            <h2 className="text-sm font-semibold text-slate-800">
              DMS Billing Automation, Bank Settlement &amp; Driver Master Settings
            </h2>
            <p className="text-[11px] text-slate-500">
              Controls Tax Invoice prefixes, e-Way Bill defaults, RTGS/NEFT bank details printed on invoices, and fleet drivers.
            </p>
          </div>
        </div>
        {warehouses.length > 1 && (
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="bill-wh-select" className="font-semibold text-slate-600">Warehouse:</label>
            <select
              id="bill-wh-select"
              value={selectedWh.id}
              onChange={(e) => setSelectedWhId(e.target.value)}
              className="border border-[#d2d6de] rounded px-2.5 py-1 bg-white font-semibold"
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="p-4 space-y-5 text-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveAllSettings();
          }}
          className="grid grid-cols-1 lg:grid-cols-2 gap-4"
        >
          {/* Card 1: Invoice & e-Way Bill Automation */}
          <div className="border border-slate-200 rounded p-4 space-y-3 bg-slate-50/40">
            <h3 className="font-bold text-slate-800 flex items-center gap-1.5 border-b border-slate-200 pb-2">
              <FileText className="w-3.5 h-3.5 text-[#2585be]" /> Invoice &amp; e-Way Bill Automation
            </h3>
            <label className="flex items-center justify-between p-2.5 rounded bg-white border border-slate-200 cursor-pointer">
              <div>
                <div className="font-semibold text-slate-800">Auto-Generate Sequential Invoice Numbers</div>
                <div className="text-[11px] text-slate-500">Uses prefix + sequential counter on Stage-2 dispatch</div>
              </div>
              <input
                type="checkbox"
                checked={invoiceAutoGenerate}
                onChange={(e) => setInvoiceAutoGenerate(e.target.checked)}
                className="w-4 h-4 accent-[#2585be]"
              />
            </label>

            <div>
              <label htmlFor="set-prefix" className="block font-semibold text-slate-700 mb-1">Invoice Number Prefix</label>
              <input
                id="set-prefix"
                type="text"
                autoCorrect="off"
                spellCheck={false}
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value)}
                placeholder="e.g. AGM/26-27/"
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white font-mono font-bold"
              />
            </div>

            <label className="flex items-center justify-between p-2.5 rounded bg-white border border-slate-200 cursor-pointer">
              <div>
                <div className="font-semibold text-slate-800">Auto-Generate e-Way Bill on Dispatch</div>
                <div className="text-[11px] text-slate-500">Default mode in Step 4 of Tax Invoice Wizard</div>
              </div>
              <input
                type="checkbox"
                checked={ewayBillAutoGenerate}
                onChange={(e) => setEwayBillAutoGenerate(e.target.checked)}
                className="w-4 h-4 accent-[#2585be]"
              />
            </label>

            <div>
              <label htmlFor="set-supply" className="block font-semibold text-slate-700 mb-1">Default GST Supply Type</label>
              <select
                id="set-supply"
                value={defaultSupplyType}
                onChange={(e) => setDefaultSupplyType(e.target.value as any)}
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
              >
                <option value="B2B">B2B (Business-to-Business)</option>
                <option value="B2C">B2C (Retail / Direct)</option>
                <option value="SEZ">SEZ (Special Economic Zone)</option>
                <option value="DEEMED_EXPORT">Deemed Export</option>
              </select>
            </div>
          </div>

          {/* Card 2: Bank & Settlement Details */}
          <div className="border border-slate-200 rounded p-4 space-y-3 bg-slate-50/40">
            <h3 className="font-bold text-slate-800 flex items-center gap-1.5 border-b border-slate-200 pb-2">
              <Building2 className="w-3.5 h-3.5 text-emerald-700" /> Bank &amp; Settlement Account (Printed on Tax Invoices)
            </h3>
            <div>
              <label htmlFor="set-bank" className="block font-semibold text-slate-700 mb-1">Bank Name</label>
              <input
                id="set-bank"
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g. Union Bank of India"
                className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="set-acname" className="block font-semibold text-slate-700 mb-1">Account Holder Name</label>
                <input
                  id="set-acname"
                  type="text"
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value)}
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                />
              </div>
              <div>
                <label htmlFor="set-acno" className="block font-semibold text-slate-700 mb-1">Account Number (9-18 digits)</label>
                <input
                  id="set-acno"
                  type="text"
                  inputMode="numeric"
                  maxLength={18}
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="Numeric digits only"
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white font-mono"
                />
              </div>
              <div>
                <label htmlFor="set-ifsc" className="block font-semibold text-slate-700 mb-1">IFSC Code (11 chars)</label>
                <input
                  id="set-ifsc"
                  type="text"
                  maxLength={11}
                  autoCorrect="off"
                  spellCheck={false}
                  value={bankIfsc}
                  onChange={(e) => setBankIfsc(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="e.g. UBIN0530395"
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white font-mono uppercase"
                />
              </div>
              <div>
                <label htmlFor="set-branch" className="block font-semibold text-slate-700 mb-1">Branch &amp; Account Type</label>
                <input
                  id="set-branch"
                  type="text"
                  value={bankBranch}
                  onChange={(e) => setBankBranch(e.target.value)}
                  placeholder="e.g. Hubballi Main (Current A/C)"
                  className="w-full border border-[#d2d6de] rounded px-2.5 py-1.5 bg-white"
                />
              </div>
            </div>
            <div className="flex justify-end pt-1">
              <WmsButton type="submit" variant="primary" size="sm" icon={<Check className="w-3.5 h-3.5" />}>
                Save Billing &amp; Bank Settings
              </WmsButton>
            </div>
          </div>
        </form>

        {/* Card 3: Fleet Driver Master */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-emerald-700" />
                Driver Master &amp; Standalone Driver Login ({drivers.length})
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Registered drivers sign in at <span className="font-mono text-slate-700">/driver</span> to upload signed transfer challans &amp; verify customer OTPs.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={driverTypeFilter}
                onChange={(e) => setDriverTypeFilter(e.target.value as any)}
                className="border border-slate-200 bg-white rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-700"
              >
                <option value="ALL">All Types ({drivers.length})</option>
                <option value="AGRIMART_FLEET">Agri-Mart Fleet ({drivers.filter((d) => d.driverType !== 'WAREHOUSE_CONTRACT').length})</option>
                <option value="WAREHOUSE_CONTRACT">Warehouse Contract ({drivers.filter((d) => d.driverType === 'WAREHOUSE_CONTRACT').length})</option>
              </select>
              <Link
                href="/driver"
                target="_blank"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700"
              >
                <span>Open Driver Portal</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
              <WmsButton
                type="button"
                variant="primary"
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() =>
                  setDriverModal({
                    open: true,
                    editIdx: null,
                    form: { id: '', name: '', phone: '', licenseNo: '', vehicleNo: '', driverType: 'AGRIMART_FLEET', loginId: '', password: '' },
                  })
                }
              >
                Add Driver
              </WmsButton>
            </div>
          </div>
          <div tabIndex={0} role="region" aria-label="Registered Fleet Drivers" className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2 px-3">Driver Name</th>
                  <th className="py-2 px-3">Category</th>
                  <th className="py-2 px-3">Mobile</th>
                  <th className="py-2 px-3">Portal Login ID / Password</th>
                  <th className="py-2 px-3">License #</th>
                  <th className="py-2 px-3">Vehicle #</th>
                  <th className="py-2 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {drivers.filter((d) => driverTypeFilter === 'ALL' || (d.driverType || 'AGRIMART_FLEET') === driverTypeFilter).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-5 text-center text-slate-500">
                      No fleet drivers registered for the selected filter. Add drivers with Login ID &amp; Password to assign trips and customer deliveries.
                    </td>
                  </tr>
                ) : (
                  drivers
                    .map((drv, origIdx) => ({ drv, origIdx }))
                    .filter(({ drv }) => driverTypeFilter === 'ALL' || (drv.driverType || 'AGRIMART_FLEET') === driverTypeFilter)
                    .map(({ drv, origIdx }) => (
                    <tr key={drv.id || origIdx} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-semibold text-slate-800">{drv.name}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            drv.driverType === 'WAREHOUSE_CONTRACT'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {drv.driverType === 'WAREHOUSE_CONTRACT' ? 'Warehouse Contract' : 'Agri-Mart Fleet'}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-600">{drv.phone}</td>
                      <td className="py-2 px-3 font-mono text-[11px]">
                        <div className="text-emerald-700 font-semibold">{drv.loginId || drv.phone || '—'}</div>
                        <div className="text-slate-600">Pass: {drv.password || 'driver@123'}</div>
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-600">{drv.licenseNo || '—'}</td>
                      <td className="py-2 px-3 font-mono font-bold text-slate-800">
                        {drv.vehicleNo || '—'}
                      </td>
                      <td className="py-2 px-3 text-right space-x-1.5">
                        <button
                          type="button"
                          aria-label="Edit driver"
                          onClick={() =>
                            setDriverModal({
                              open: true,
                              editIdx: origIdx,
                              form: {
                                ...drv,
                                driverType: drv.driverType || 'AGRIMART_FLEET',
                                loginId: drv.loginId || drv.phone || '',
                                password: drv.password || 'driver@123',
                              },
                            })
                          }
                          className="p-1 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete driver"
                          onClick={() => handleDeleteDriver(origIdx)}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <WmsDialog
        open={driverModal.open}
        onClose={() => setDriverModal((p) => ({ ...p, open: false }))}
        title={driverModal.editIdx !== null ? 'Edit Fleet Driver' : 'Register Fleet Driver'}
        subtitle="Creates standalone credentials for /driver portal"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveDriver} className="space-y-3">
          <div>
            <label htmlFor="drv-name" className="block font-semibold text-slate-700 mb-1">Driver Name *</label>
            <input
              id="drv-name"
              required
              value={driverModal.form.name}
              onChange={(e) => setDriverModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))}
              placeholder="e.g. Ramesh Kumar"
              className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="drv-phone" className="block font-semibold text-slate-700 mb-1">10-Digit Mobile *</label>
              <input
                id="drv-phone"
                type="tel"
                inputMode="numeric"
                required
                value={driverModal.form.phone}
                onChange={(e) => setDriverModal((p) => ({ ...p, form: { ...p.form, phone: e.target.value } }))}
                placeholder="9845012345"
                className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono"
              />
            </div>
            <div>
              <label htmlFor="drv-veh" className="block font-semibold text-slate-700 mb-1">Vehicle Reg. No.</label>
              <input
                id="drv-veh"
                value={driverModal.form.vehicleNo}
                onChange={(e) => setDriverModal((p) => ({ ...p, form: { ...p.form, vehicleNo: e.target.value.toUpperCase() } }))}
                placeholder="KA-25-AB-4421"
                className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono uppercase"
              />
            </div>
          </div>
          <div>
            <label htmlFor="drv-type" className="block font-semibold text-slate-700 mb-1">Driver Category *</label>
            <select
              id="drv-type"
              value={driverModal.form.driverType || 'AGRIMART_FLEET'}
              onChange={(e) => setDriverModal((p) => ({ ...p, form: { ...p.form, driverType: e.target.value as any } }))}
              className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
            >
              <option value="AGRIMART_FLEET">Agri-Mart Fleet (Admin / Own Vehicle)</option>
              <option value="WAREHOUSE_CONTRACT">Warehouse Contract (External Contractor)</option>
            </select>
          </div>
          <div>
            <label htmlFor="drv-lic" className="block font-semibold text-slate-700 mb-1">License Number</label>
            <input
              id="drv-lic"
              value={driverModal.form.licenseNo}
              onChange={(e) => setDriverModal((p) => ({ ...p, form: { ...p.form, licenseNo: e.target.value.toUpperCase() } }))}
              placeholder="e.g. KA2520190012345"
              className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono uppercase"
            />
          </div>
          <div className="border-t border-slate-100 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="drv-login" className="block font-semibold text-slate-700 mb-1">Driver Portal Login ID *</label>
              <input
                id="drv-login"
                type="text"
                autoCorrect="off"
                spellCheck={false}
                required
                value={driverModal.form.loginId || ''}
                onChange={(e) => setDriverModal((p) => ({ ...p, form: { ...p.form, loginId: e.target.value } }))}
                placeholder="driver@agrimart.in or mobile"
                className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono"
              />
            </div>
            <div>
              <label htmlFor="drv-pass" className="block font-semibold text-slate-700 mb-1">Driver Portal Password *</label>
              <input
                id="drv-pass"
                type="text"
                required
                value={driverModal.form.password || ''}
                onChange={(e) => setDriverModal((p) => ({ ...p, form: { ...p.form, password: e.target.value } }))}
                placeholder="e.g. driver@123"
                className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <WmsButton type="button" onClick={() => setDriverModal((p) => ({ ...p, open: false }))}>Cancel</WmsButton>
            <WmsButton type="submit" variant="primary">Save Driver</WmsButton>
          </div>
        </form>
      </WmsDialog>
    </section>
  );
}
