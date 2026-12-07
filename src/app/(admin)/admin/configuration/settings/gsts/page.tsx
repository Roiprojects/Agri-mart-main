'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Edit2, CheckCircle2, Percent, Save, X } from 'lucide-react';

interface GstProfile {
  id: string;
  name: string;
  taxType: string;
  calculationType?: 'PERCENTAGE' | 'FLAT_AMOUNT';
  gstRate: number;
  cgstRate: number;
  sgstRate: number;
  flatAmount?: number;
  hsnCode?: string;
  showGstOnInvoice: boolean;
  showHsnOnInvoice: boolean;
}

export default function AdminGstsPage() {
  const [gsts, setGsts] = useState<GstProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [taxType, setTaxType] = useState('SGST/UTGST + CGST');
  const [calculationType, setCalculationType] = useState<'PERCENTAGE' | 'FLAT_AMOUNT'>('PERCENTAGE');
  const [gstRate, setGstRate] = useState(5);
  const [cgstRate, setCgstRate] = useState(2.5);
  const [sgstRate, setSgstRate] = useState(2.5);
  const [flatAmount, setFlatAmount] = useState(0);
  const [hsnCode, setHsnCode] = useState('');
  const [showGstOnInvoice, setShowGstOnInvoice] = useState(true);
  const [showHsnOnInvoice, setShowHsnOnInvoice] = useState(true);

  const fetchGsts = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/gsts', { cache: 'no-store' });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setGsts(json.data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGsts();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setTaxType('SGST/UTGST + CGST');
    setCalculationType('PERCENTAGE');
    setGstRate(5);
    setCgstRate(2.5);
    setSgstRate(2.5);
    setFlatAmount(0);
    setHsnCode('');
    setShowGstOnInvoice(true);
    setShowHsnOnInvoice(true);
  };

  const handleRateChange = (val: number) => {
    const clean = Math.max(0, Number(val) || 0);
    setGstRate(clean);
    if (taxType === 'IGST') {
      setCgstRate(0);
      setSgstRate(0);
    } else {
      const half = Number((clean / 2).toFixed(2));
      setCgstRate(half);
      setSgstRate(half);
    }
  };

  const handleTaxTypeChange = (nextType: string) => {
    setTaxType(nextType);
    if (nextType === 'Exempt (0% GST)') {
      setGstRate(0);
      setCgstRate(0);
      setSgstRate(0);
    } else if (nextType === 'IGST') {
      setCgstRate(0);
      setSgstRate(0);
    } else if (nextType === 'SGST Only') {
      setCgstRate(0);
      setSgstRate(gstRate);
    } else if (nextType === 'CGST Only') {
      setCgstRate(gstRate);
      setSgstRate(0);
    } else {
      const half = Number((gstRate / 2).toFixed(2));
      setCgstRate(half);
      setSgstRate(half);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setNotice(null);
    try {
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch('/api/admin/gsts', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId,
          name: name.trim(),
          taxType,
          calculationType,
          gstRate,
          cgstRate,
          sgstRate,
          flatAmount,
          hsnCode: hsnCode.trim(),
          showGstOnInvoice,
          showHsnOnInvoice,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setNotice(editingId ? 'GST profile updated successfully!' : 'New GST profile created and available in Product & Billing Invoice forms!');
        resetForm();
        fetchGsts();
      }
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (g: GstProfile) => {
    setEditingId(g.id);
    setName(g.name);
    setTaxType(g.taxType || 'SGST/UTGST + CGST');
    setCalculationType(g.calculationType === 'FLAT_AMOUNT' ? 'FLAT_AMOUNT' : 'PERCENTAGE');
    setGstRate(Number(g.gstRate ?? 5));
    setCgstRate(Number(g.cgstRate ?? 2.5));
    setSgstRate(Number(g.sgstRate ?? 2.5));
    setFlatAmount(Number(g.flatAmount ?? 0));
    setHsnCode(g.hsnCode || '');
    setShowGstOnInvoice(g.showGstOnInvoice !== false);
    setShowHsnOnInvoice(g.showHsnOnInvoice !== false);
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/admin/gsts?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    fetchGsts();
  };

  return (
    <div className="space-y-4 max-w-full text-slate-800 pb-20 font-sans relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <h1 className="text-2xl font-normal text-slate-800 tracking-tight">GSTs</h1>
      </div>

      {notice && (
        <div className="p-3 rounded bg-emerald-600 text-white text-xs font-semibold flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Create / Edit GST Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded border border-[#d2d6de] border-t-[3px] border-t-emerald-600 shadow-2xs overflow-hidden text-xs"
      >
        <div className="px-4 py-2.5 bg-white border-b border-[#f4f4f4] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Percent className="w-4 h-4 text-emerald-600" />
            <span className="text-sm font-normal text-slate-800">
              {editingId ? 'Edit GST Profile' : 'Add GST Profile'}
            </span>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Cancel Edit
            </button>
          )}
        </div>
        <div className="p-4 sm:p-5 space-y-4">

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="font-bold text-slate-700 block mb-1">GST Name (Shown on Invoice) *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Curd & Dairy GST (5%)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#3c8dbc] outline-none font-semibold"
            />
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1">GST Type / Split Mode</label>
            <select
              value={taxType}
              onChange={(e) => handleTaxTypeChange(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#3c8dbc] outline-none font-semibold bg-white"
            >
              <option value="SGST/UTGST + CGST">SGST/UTGST + CGST (Split)</option>
              <option value="IGST">IGST (Integrated GST)</option>
              <option value="SGST Only">SGST Only</option>
              <option value="CGST Only">CGST Only</option>
              <option value="Exempt (0% GST)">Exempt (0% GST)</option>
            </select>
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1">Default HSN / SAC Code</label>
            <input
              type="text"
              value={hsnCode}
              onChange={(e) => setHsnCode(e.target.value)}
              placeholder="e.g. 04032000 or 8432.29"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#3c8dbc] outline-none font-mono"
            />
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1">Rate Basis (Percentage or Flat Price)</label>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setCalculationType('PERCENTAGE')}
                className={`py-1.5 px-2 rounded text-xs font-semibold transition-colors cursor-pointer ${
                  calculationType === 'PERCENTAGE'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                % Percentage
              </button>
              <button
                type="button"
                onClick={() => setCalculationType('FLAT_AMOUNT')}
                className={`py-1.5 px-2 rounded text-xs font-semibold transition-colors cursor-pointer ${
                  calculationType === 'FLAT_AMOUNT'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                ₹ Flat Price
              </button>
            </div>
          </div>

          {calculationType === 'PERCENTAGE' ? (
            <>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Total GST Rate (%)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={gstRate}
                  onChange={(e) => handleRateChange(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#3c8dbc] outline-none font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">SGST / UTGST (%)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={sgstRate}
                  onChange={(e) => setSgstRate(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#3c8dbc] outline-none font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">CGST (%)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={cgstRate}
                  onChange={(e) => setCgstRate(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#3c8dbc] outline-none font-mono"
                />
              </div>
            </>
          ) : (
            <div className="sm:col-span-2 lg:col-span-2">
              <label className="font-bold text-slate-700 block mb-1">Flat GST Price Amount per Unit (₹)</label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={flatAmount}
                onChange={(e) => setFlatAmount(Math.max(0, Number(e.target.value) || 0))}
                placeholder="e.g. 25.00"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#3c8dbc] outline-none font-mono"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Fixed ₹{flatAmount.toFixed(2)} GST per unit (split equally into SGST ₹{(flatAmount / 2).toFixed(2)} + CGST ₹{(flatAmount / 2).toFixed(2)} when Split mode is selected).
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showGstOnInvoice}
                onChange={(e) => setShowGstOnInvoice(e.target.checked)}
                className="h-4 w-4 rounded text-[#3c8dbc]"
              />
              <span>List GST Names &amp; Split Rates on Billing Invoices</span>
            </label>
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showHsnOnInvoice}
                onChange={(e) => setShowHsnOnInvoice(e.target.checked)}
                className="h-4 w-4 rounded text-[#3c8dbc]"
              />
              <span>Show HSN/SAC &amp; FSN/SKU on Billing Invoices</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-1.5 rounded inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer disabled:opacity-60"
          >
            {editingId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{editingId ? 'Save' : 'Add GST'}</span>
          </button>
        </div>
        </div>
      </form>

      {/* Existing GST Profiles Table */}
      <div className="bg-white rounded border border-[#d2d6de] border-t-[3px] border-t-emerald-600 shadow-2xs overflow-hidden text-xs">
        <div className="px-4 py-2.5 bg-white border-b border-[#f4f4f4] text-sm font-normal text-slate-800">
          GST Profiles ({gsts.length})
        </div>
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading GST profiles...</div>
        ) : (
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase">
              <tr>
                <th className="py-2.5 px-4">GST Name</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Rate / Price</th>
                <th className="py-2.5 px-4">SGST/UTGST</th>
                <th className="py-2.5 px-4">CGST</th>
                <th className="py-2.5 px-4">HSN/SAC</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {gsts.map((g) => (
                <tr key={g.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-bold text-slate-900">{g.name}</td>
                  <td className="py-3 px-4 text-slate-600">{g.taxType}</td>
                  <td className="py-3 px-4 font-mono font-bold">
                    {g.calculationType === 'FLAT_AMOUNT'
                      ? `₹${Number(g.flatAmount ?? 0).toFixed(2)} flat`
                      : `${g.gstRate}%`}
                  </td>
                  <td className="py-3 px-4 font-mono">
                    {g.calculationType === 'FLAT_AMOUNT'
                      ? g.taxType === 'SGST/UTGST + CGST'
                        ? `₹${(Number(g.flatAmount ?? 0) / 2).toFixed(2)}`
                        : g.taxType === 'SGST Only'
                        ? `₹${Number(g.flatAmount ?? 0).toFixed(2)}`
                        : '₹0.00'
                      : `${g.sgstRate}%`}
                  </td>
                  <td className="py-3 px-4 font-mono">
                    {g.calculationType === 'FLAT_AMOUNT'
                      ? g.taxType === 'SGST/UTGST + CGST'
                        ? `₹${(Number(g.flatAmount ?? 0) / 2).toFixed(2)}`
                        : g.taxType === 'CGST Only'
                        ? `₹${Number(g.flatAmount ?? 0).toFixed(2)}`
                        : '₹0.00'
                      : `${g.cgstRate}%`}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600">{g.hsnCode || '—'}</td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => startEdit(g)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(g.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
