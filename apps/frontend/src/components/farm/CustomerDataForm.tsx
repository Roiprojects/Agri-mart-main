'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Save, CheckCircle2, MapPin, Calendar, Sprout, FileCheck, Plus, Trash2, Edit3, ClipboardList } from 'lucide-react';
import CropConfirmationModal from '@/components/crop/CropConfirmationModal';
import { useAuth } from '@/lib/auth-client';

const EMPTY_CUSTOMER_FORM = {
  slNo: '',
  name: '',
  mobile: '',
  email: '',
  date: '',
  state: '',
  district: '',
  taluk: '',
  villagePanchayat: '',
  address: '',
  pincode: '',
  surveyNumber: '',
  vleFpoNumber: '',
  acreage: '',
  jobWorkLocation: '',
  distanceFromVle: '',
  irrigationType: '',
  farmOperations: [] as string[],
  cropName: '',
  cropCycleDays: '',
  additionalCrops: [] as { id: string; name: string; cycleDays: string }[],
  popAttached: false,
  sownDate: '',
  soilPrepDate: '',
  manuringDate: '',
  irrigationSchedule: '',
  weedingSchedule: '',
  sprayingSchedule: '',
  maintenanceSchedule: '',
  harvestingSchedule: '',
};

export default function CustomerDataForm() {
  const { user, isLoggedIn, isLoading: authLoading } = useAuth();
  const [isSaved, setIsSaved] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadingPop, setLoadingPop] = useState(true);
  const [popRecordId, setPopRecordId] = useState<string | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isEditing, setIsEditing] = useState(true);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [formData, setFormData] = useState({ ...EMPTY_CUSTOMER_FORM });

  useEffect(() => {
    if (authLoading) return;
    if (!isLoggedIn || !user) {
      setFormData({ ...EMPTY_CUSTOMER_FORM });
      setPopRecordId(null);
      setHasSubmitted(false);
      setIsEditing(true);
      setLoadingPop(false);
      return;
    }

    const params = new URLSearchParams({ forUser: '1' });
    if (user.id) params.set('userId', user.id);
    if (user.mobileNumber || user.phone) params.set('mobile', String(user.mobileNumber || user.phone));
    if (user.email) params.set('email', user.email);
    if (user.fullName || user.name) params.set('username', String(user.fullName || user.name));

    setLoadingPop(true);
    fetch(`/api/package-of-practice?${params.toString()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        const rec = json?.matchedUserRecord || json?.record;
        if (rec) {
          setPopRecordId(rec.id || null);
          setHasSubmitted(true);
          setIsEditing(false);
          setFormData({
            slNo: rec.slNo || rec.trackingCode || '',
            name: rec.name || '',
            mobile: rec.mobileNumber || '',
            email: rec.emailId || '',
            date: rec.date || '',
            state: rec.state || '',
            district: rec.district || '',
            taluk: rec.taluk || '',
            villagePanchayat: rec.villagePanchayat || '',
            address: rec.address || '',
            pincode: rec.pinCode || '',
            surveyNumber: rec.surveyNumber || '',
            vleFpoNumber: rec.vleFpoNumber || rec.farmerId || '',
            acreage: rec.acres || rec.cropAcreage || '',
            jobWorkLocation: rec.jobWorkLocation || '',
            distanceFromVle: rec.distanceFromVle || '',
            irrigationType: rec.irrigationType || '',
            farmOperations: Array.isArray(rec.farmOperations) ? rec.farmOperations : [],
            cropName: rec.crop || '',
            cropCycleDays: rec.cropCycleDays || '',
            additionalCrops: Array.isArray(rec.additionalCrops)
              ? rec.additionalCrops.map((c: any, idx: number) => ({
                  id: c.id || `crop-${idx}`,
                  name: c.crop || c.name || '',
                  cycleDays: c.cropCycleDays || c.cycleDays || '',
                }))
              : [],
            popAttached: true,
            sownDate: rec.plantingDate || '',
            soilPrepDate: rec.soilPrepDate || '',
            manuringDate: rec.manuringDate || '',
            irrigationSchedule: rec.irrigationSchedule || '',
            weedingSchedule: rec.weedingSchedule || '',
            sprayingSchedule: rec.sprayingSchedule || '',
            maintenanceSchedule: rec.maintenanceSchedule || '',
            harvestingSchedule: rec.harvestingSchedule || '',
          });
        } else {
          setFormData({ ...EMPTY_CUSTOMER_FORM });
          setPopRecordId(null);
          setHasSubmitted(false);
          setIsEditing(true);
        }
      })
      .catch(() => {
        setFormData({ ...EMPTY_CUSTOMER_FORM });
      })
      .finally(() => setLoadingPop(false));
  }, [authLoading, isLoggedIn, user?.id]);

  const allFarmOperations = [
    'Chaff Cutting',
    'Fodder Preparing',
    'Dry Shredding',
    'Wet Weeding',
    'Spraying',
    'Harvesting',
    'Soil Preparation',
    'Logistics',
  ];

  const [cropModal, setCropModal] = useState<{
    isOpen: boolean;
    type: 'add' | 'delete';
    targetId?: string;
    cropName?: string;
  }>({
    isOpen: false,
    type: 'add',
  });

  const handleOpenAddCrop = () => {
    setCropModal({
      isOpen: true,
      type: 'add',
    });
  };

  const handleOpenDeleteCrop = (targetId: string, cropName?: string) => {
    setCropModal({
      isOpen: true,
      type: 'delete',
      targetId,
      cropName: cropName || 'this crop',
    });
  };

  const handleConfirmCropModal = (customName?: string) => {
    if (cropModal.type === 'add') {
      const newCrop = {
        id: `crop_${Date.now()}`,
        name: customName || '',
        cycleDays: '',
      };
      setFormData((prev) => ({
        ...prev,
        additionalCrops: [...(prev.additionalCrops || []), newCrop],
      }));
    } else if (cropModal.type === 'delete' && cropModal.targetId) {
      if (cropModal.targetId === 'primary') {
        if (formData.additionalCrops && formData.additionalCrops.length > 0) {
          const [first, ...rest] = formData.additionalCrops;
          setFormData((prev) => ({
            ...prev,
            cropName: first.name,
            cropCycleDays: first.cycleDays,
            additionalCrops: rest,
          }));
        } else {
          setFormData((prev) => ({
            ...prev,
            cropName: '',
            cropCycleDays: '',
          }));
        }
      } else {
        setFormData((prev) => ({
          ...prev,
          additionalCrops: (prev.additionalCrops || []).filter((c) => c.id !== cropModal.targetId),
        }));
      }
    }
    setCropModal({ isOpen: false, type: 'add' });
  };

  const handleToggleOperation = (op: string) => {
    setFormData((prev) => {
      const exists = prev.farmOperations.includes(op);
      return {
        ...prev,
        farmOperations: exists
          ? prev.farmOperations.filter((o) => o !== op)
          : [...prev.farmOperations, op],
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setIsSubmitting(true);
    try {
      const payload = {
        ...(popRecordId ? { id: popRecordId } : {}),
        userId: user?.id || '',
        name: formData.name.trim(),
        mobileNumber: formData.mobile.trim(),
        emailId: formData.email.trim(),
        date: formData.date || new Date().toISOString().split('T')[0],
        state: formData.state,
        district: formData.district,
        taluk: formData.taluk,
        villagePanchayat: formData.villagePanchayat,
        address: formData.address,
        pinCode: formData.pincode,
        surveyNumber: formData.surveyNumber,
        vleFpoNumber: formData.vleFpoNumber,
        acres: formData.acreage,
        jobWorkLocation: formData.jobWorkLocation,
        distanceFromVle: formData.distanceFromVle,
        irrigationType: formData.irrigationType,
        farmOperations: formData.farmOperations,
        crop: formData.cropName,
        cropCycleDays: formData.cropCycleDays,
        additionalCrops: formData.additionalCrops,
        plantingDate: formData.sownDate,
        soilPrepDate: formData.soilPrepDate,
        manuringDate: formData.manuringDate,
        irrigationSchedule: formData.irrigationSchedule,
        weedingSchedule: formData.weedingSchedule,
        sprayingSchedule: formData.sprayingSchedule,
        maintenanceSchedule: formData.maintenanceSchedule,
        harvestingSchedule: formData.harvestingSchedule,
      };
      const res = await fetch('/api/package-of-practice', {
        method: popRecordId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setSaveError(json.error || 'Could not save form details.');
        return;
      }
      if (json.record?.id) setPopRecordId(json.record.id);
      if (json.trackingCode && !formData.slNo) {
        setFormData((prev) => ({ ...prev, slNo: json.trackingCode }));
      }
      setHasSubmitted(true);
      setIsEditing(false);
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 4000);
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save form.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-8 text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-200 pb-4">
        <div>
          <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Official Document Format</span>
          <h2 className="text-xl font-extrabold text-slate-900">CUSTOMER DATA FORM (Farmer Onboarding)</h2>
          <p className="text-slate-500 text-[11px] mt-0.5">
            Populated automatically from your Package of Practice submission. You can edit and re-save anytime.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {formData.slNo && (
            <span className="bg-emerald-100 text-emerald-800 font-bold px-3 py-1 rounded-full text-[11px]">
              Sl. No: {formData.slNo}
            </span>
          )}
          {hasSubmitted && !isEditing && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center gap-1.5 bg-agri-green hover:bg-agri-green-dark text-white font-bold text-[11px] px-3.5 py-1.5 rounded-full transition cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" /> Edit Form
            </button>
          )}
        </div>
      </div>

      {!loadingPop && !hasSubmitted && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <ClipboardList className="w-4 h-4 text-amber-700 shrink-0" />
            <span>No Package of Practice submission found yet. Fill out Package of Practice to auto-populate this form, or enter details below.</span>
          </div>
          <Link
            href="/package-of-practice"
            className="shrink-0 inline-flex items-center gap-1.5 bg-agri-green hover:bg-agri-green-dark text-white font-bold text-[11px] px-3.5 py-2 rounded-lg transition"
          >
            Go to Package of Practice &rarr;
          </Link>
        </div>
      )}

      {saveError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl font-bold text-xs">
          {saveError}
        </div>
      )}

      {isSaved && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          <span className="font-semibold">Customer Data Form successfully updated and saved!</span>
        </div>
      )}

      <fieldset disabled={hasSubmitted && !isEditing} className="space-y-8 disabled:opacity-90">
      {/* 26.1 Personal & Farm Information */}
      <div className="space-y-4">
        <h3 className="font-bold text-sm text-slate-900 text-emerald-800 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-emerald-700" />
          26.1 Personal & Farm Information
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Farmer Full Name *</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Mobile Number *</label>
            <input
              type="text"
              required
              value={formData.mobile}
              onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Email Id</label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">VLE / FPO Number</label>
            <input
              type="text"
              value={formData.vleFpoNumber}
              onChange={(e) => setFormData({ ...formData, vleFpoNumber: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">State</label>
            <input
              type="text"
              value={formData.state}
              onChange={(e) => setFormData({ ...formData, state: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">District</label>
            <input
              type="text"
              value={formData.district}
              onChange={(e) => setFormData({ ...formData, district: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Taluk</label>
            <input
              type="text"
              value={formData.taluk}
              onChange={(e) => setFormData({ ...formData, taluk: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Village Panchayat (V.P.)</label>
            <input
              type="text"
              value={formData.villagePanchayat}
              onChange={(e) => setFormData({ ...formData, villagePanchayat: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">Full Postal Address *</label>
            <input
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Pin Code *</label>
            <input
              type="text"
              value={formData.pincode}
              onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Survey Number</label>
            <input
              type="text"
              value={formData.surveyNumber}
              onChange={(e) => setFormData({ ...formData, surveyNumber: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Farm Size (Acre(s)) *</label>
            <input
              type="number"
              step="0.1"
              value={formData.acreage}
              onChange={(e) => setFormData({ ...formData, acreage: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Distance from VLE/FPO</label>
            <input
              type="text"
              value={formData.distanceFromVle}
              onChange={(e) => setFormData({ ...formData, distanceFromVle: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">Job Work Location (Canal/Landmark)</label>
            <input
              type="text"
              value={formData.jobWorkLocation}
              onChange={(e) => setFormData({ ...formData, jobWorkLocation: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Irrigation Method *</label>
            <select
              value={formData.irrigationType}
              onChange={(e) => setFormData({ ...formData, irrigationType: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            >
              <option value="Well">Well</option>
              <option value="Borewell">Borewell</option>
              <option value="Rain Fed">Rain Fed</option>
              <option value="Channel">Channel / Canal</option>
              <option value="Drip">Drip Irrigation</option>
              <option value="Sprinkler">Sprinkler</option>
            </select>
          </div>
        </div>
      </div>

      {/* 26.2 Farm Operations Details */}
      <div className="space-y-4 pt-4 border-t border-slate-200">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="font-bold text-sm text-slate-900 text-emerald-800 flex items-center gap-2">
            <Sprout className="w-4 h-4 text-emerald-700" />
            26.2 Farm Operations & Crop Details
          </h3>
          <button
            type="button"
            onClick={handleOpenAddCrop}
            className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs px-3 py-1.5 rounded-lg transition shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Crop</span>
          </button>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-2">Job Work Operations (Select all required):</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {allFarmOperations.map((op) => {
              const checked = formData.farmOperations.includes(op);
              return (
                <button
                  type="button"
                  key={op}
                  onClick={() => handleToggleOperation(op)}
                  className={`p-2.5 rounded-lg border text-left transition flex items-center gap-2 ${
                    checked
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className={`w-4 h-4 rounded flex items-center justify-center text-[10px] ${checked ? 'bg-emerald-700 text-white' : 'border border-slate-300'}`}>
                    {checked && '✓'}
                  </span>
                  <span>{op}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary Crop */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-xs text-slate-800 uppercase tracking-wide">
              Primary Crop (Crop #1)
            </span>
            {(formData.cropName || (formData.additionalCrops && formData.additionalCrops.length > 0)) && (
              <button
                type="button"
                onClick={() => handleOpenDeleteCrop('primary', formData.cropName || 'Primary Crop')}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2 py-1 rounded transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Crop</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Primary Crop Cultivated *</label>
              <input
                type="text"
                value={formData.cropName}
                onChange={(e) => setFormData({ ...formData, cropName: e.target.value })}
                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600 bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Crop Cycle Duration (Days)</label>
              <input
                type="number"
                value={formData.cropCycleDays}
                onChange={(e) => setFormData({ ...formData, cropCycleDays: e.target.value })}
                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600 bg-white"
              />
            </div>

            <div className="flex items-center gap-3 pt-5">
              <input
                type="checkbox"
                id="popAttached"
                checked={formData.popAttached}
                onChange={(e) => setFormData({ ...formData, popAttached: e.target.checked })}
                className="w-4 h-4 text-emerald-700 rounded focus:ring-emerald-600"
              />
              <label htmlFor="popAttached" className="font-semibold text-slate-700">
                POP (Package of Practices) Attached
              </label>
            </div>
          </div>
        </div>

        {/* Additional Crops */}
        {(formData.additionalCrops || []).map((cropItem, idx) => (
          <div key={cropItem.id} className="p-4 rounded-xl border border-emerald-300 bg-emerald-50/30 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-emerald-900 uppercase tracking-wide">
                Additional Crop #{idx + 2}
              </span>
              <button
                type="button"
                onClick={() => handleOpenDeleteCrop(cropItem.id, cropItem.name || `Crop #${idx + 2}`)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2 py-1 rounded transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Crop</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Crop Name *</label>
                <input
                  type="text"
                  value={cropItem.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData((prev) => ({
                      ...prev,
                      additionalCrops: (prev.additionalCrops || []).map((c) =>
                        c.id === cropItem.id ? { ...c, name: val } : c
                      ),
                    }));
                  }}
                  placeholder="Enter Crop Name"
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600 bg-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Crop Cycle Duration (Days)</label>
                <input
                  type="number"
                  value={cropItem.cycleDays}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData((prev) => ({
                      ...prev,
                      additionalCrops: (prev.additionalCrops || []).map((c) =>
                        c.id === cropItem.id ? { ...c, cycleDays: val } : c
                      ),
                    }));
                  }}
                  placeholder="e.g. 120"
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600 bg-white"
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* 26.3 Crop Activity Schedule */}
      <div className="space-y-4 pt-4 border-t border-slate-200">
        <h3 className="font-bold text-sm text-slate-900 text-emerald-800 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-emerald-700" />
          26.3 Crop Activity Schedule (Feeds Procurement Calendar & AI Follow-ups)
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Sown Date</label>
            <input
              type="date"
              value={formData.sownDate}
              onChange={(e) => setFormData({ ...formData, sownDate: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Soil Preparation Date</label>
            <input
              type="date"
              value={formData.soilPrepDate}
              onChange={(e) => setFormData({ ...formData, soilPrepDate: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Manuring Schedule</label>
            <input
              type="text"
              value={formData.manuringDate}
              onChange={(e) => setFormData({ ...formData, manuringDate: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Irrigation Schedule</label>
            <input
              type="text"
              value={formData.irrigationSchedule}
              onChange={(e) => setFormData({ ...formData, irrigationSchedule: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Weeding Schedule</label>
            <input
              type="text"
              value={formData.weedingSchedule}
              onChange={(e) => setFormData({ ...formData, weedingSchedule: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Spraying Schedule</label>
            <input
              type="text"
              value={formData.sprayingSchedule}
              onChange={(e) => setFormData({ ...formData, sprayingSchedule: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Maintenance Schedule</label>
            <input
              type="text"
              value={formData.maintenanceSchedule}
              onChange={(e) => setFormData({ ...formData, maintenanceSchedule: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Harvesting Schedule</label>
            <input
              type="text"
              value={formData.harvestingSchedule}
              onChange={(e) => setFormData({ ...formData, harvestingSchedule: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
            />
          </div>
        </div>
      </div>

      </fieldset>

      <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
        {hasSubmitted && !isEditing ? (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="inline-flex items-center gap-2 bg-agri-green hover:bg-agri-green-dark text-white font-bold text-xs py-3 px-6 rounded-xl shadow transition cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
            <span>Edit Submitted Form</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs py-3 px-6 rounded-xl shadow transition cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{isSubmitting ? 'Saving...' : hasSubmitted ? 'Save Updated Profile' : 'Save Customer & Farm Profile'}</span>
          </button>
        )}
      </div>

      {/* Pop-up Confirmation Modal for Adding / Deleting Crops */}
      <CropConfirmationModal
        isOpen={cropModal.isOpen}
        type={cropModal.type}
        cropName={cropModal.cropName}
        showNameInput={true}
        onConfirm={handleConfirmCropModal}
        onCancel={() => setCropModal({ isOpen: false, type: 'add' })}
      />
    </form>
  );
}
