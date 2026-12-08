'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Edit2, CheckCircle2, Percent, Save, X } from 'lucide-react';

interface GstProfile {
  id: string;
  name: string;
  taxType: string;
  gstRate: number;
  cgstRate: number;
  sgstRate: number;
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
  const [selectedTaxTypes, setSelectedTaxTypes] = useState<string[]>(['SGST', 'UTGST', 'CGST']);
  const [gstRate, setGstRate] = useState(5);
  const [cgstRate, setCgstRate] = useState(2.5);
  const [sgstRate, setSgstRate] = useState(2.5);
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

  const parseTaxTypeTokens = (raw: string): string[] => {
    const s = String(raw || '');
    if (s.includes('Exempt')) return ['Exempt (0% GST)'];
    const tokens: string[] = [];
    if (s.includes('SGST')) tokens.push('SGST');
    if (s.includes('UTGST')) tokens.push('UTGST');
    if (s.includes('CGST')) tokens.push('CGST');
    if (s.includes('IGST')) tokens.push('IGST');
    return tokens.length > 0 ? tokens : ['SGST', 'UTGST', 'CGST'];
  };

  const formatTaxTypeLabel = (tokens: string[]): string => {
    if (tokens.includes('Exempt (0% GST)')) return 'Exempt (0% GST)';
    if (tokens.length === 0) return 'SGST/UTGST + CGST';
    const hasSgst = tokens.includes('SGST');
    const hasUtgst = tokens.includes('UTGST');
    const hasCgst = tokens.includes('CGST');
    const hasIgst = tokens.includes('IGST');
    const parts: string[] = [];
    if (hasSgst && hasUtgst) parts.push('SGST/UTGST');
    else if (hasSgst) parts.push('SGST');
    else if (hasUtgst) parts.push('UTGST');
    if (hasCgst) parts.push('CGST');
    if (hasIgst) parts.push('IGST');
    return parts.join(' + ');
  };

  const taxType = formatTaxTypeLabel(selectedTaxTypes);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSelectedTaxTypes(['SGST', 'UTGST', 'CGST']);
    setGstRate(5);
    setCgstRate(2.5);
    setSgstRate(2.5);
    setHsnCode('');
    setShowGstOnInvoice(true);
    setShowHsnOnInvoice(true);
  };

  const toggleTaxTypeCheckbox = (option: string) => {
    if (option === 'Exempt (0% GST)') {
      const next = selectedTaxTypes.includes('Exempt (0% GST)') ? ['SGST', 'UTGST', 'CGST'] : ['Exempt (0% GST)'];
      setSelectedTaxTypes(next);
      if (next.includes('Exempt (0% GST)')) {
        setGstRate(0);
        setCgstRate(0);
        setSgstRate(0);
      }
      return;
    }
    const withoutExempt = selectedTaxTypes.filter((t) => t !== 'Exempt (0% GST)');
    const next = withoutExempt.includes(option)
      ? withoutExempt.filter((t) => t !== option)
      : [...withoutExempt, option];
    setSelectedTaxTypes(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setNotice(null);
    try {
      const computedTotalRate =
        taxType === 'Exempt (0% GST)'
          ? 0
          : Number(((Number(sgstRate) || 0) + (Number(cgstRate) || 0)).toFixed(2));
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch('/api/admin/gsts', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId,
          name: name.trim(),
          taxType,
          gstRate: computedTotalRate,
          cgstRate,
          sgstRate,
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
    setSelectedTaxTypes(parseTaxTypeTokens(g.taxType || 'SGST/UTGST + CGST'));
    setGstRate(Number(g.gstRate ?? 5));
    setCgstRate(Number(g.cgstRate ?? 2.5));
    setSgstRate(Number(g.sgstRate ?? 2.5));
    setHsnCode(g.hsnCode || '');
    setShowGstOnInvoice(g.showGstOnInvoice !== false);
    setShowHsnOnInvoice(g.showHsnOnInvoice !== false);
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/admin/gsts?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    fetchGsts();
  };

  const handleApplyToAll = async (g: GstProfile) => {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/gsts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: g.id }),
      });
      const json = await res.json();
      if (json.success) {
        setNotice(json.message || `Applied "${g.name}" to all products.`);
        fetchGsts();
      }
    } finally {
      setSaving(false);
    }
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
            <label className="font-bold text-slate-700 block mb-1">Types of GST</label>
            <div className="flex flex-wrap items-center gap-3 px-3 py-2 rounded-lg border border-slate-300 bg-white">
              {['SGST', 'UTGST', 'CGST', 'IGST', 'Exempt (0% GST)'].map((option) => (
                <label
                  key={option}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedTaxTypes.includes(option)}
                    onChange={() => toggleTaxTypeCheckbox(option)}
                    className="h-4 w-4 rounded border-slate-300 accent-emerald-600 cursor-pointer"
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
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
                <th className="py-2.5 px-4">SGST/UTGST %</th>
                <th className="py-2.5 px-4">CGST %</th>
                <th className="py-2.5 px-4">HSN/SAC</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {gsts.map((g) => (
                <tr key={g.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-bold text-slate-900">{g.name}</td>
                  <td className="py-3 px-4 text-slate-600">{g.taxType}</td>
                  <td className="py-3 px-4 font-mono">{g.sgstRate}%</td>
                  <td className="py-3 px-4 font-mono">{g.cgstRate}%</td>
                  <td className="py-3 px-4 font-mono text-slate-600">{g.hsnCode || '—'}</td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleApplyToAll(g)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Apply to All
                    </button>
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
