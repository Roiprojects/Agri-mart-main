'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Sprout,
  Droplets,
  MapPin,
  User,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Sparkles,
  Plus,
  Trash2,
  Calendar,
  Wrench,
  Send,
  RotateCcw,
  Save,
  Clock,
  Layers,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-client';
import { validatePhoneNumber, validatePinCode } from '@/lib/validation';
import { POP_PRESETS, BASE_CROP_STAGES, ScheduleRow, CropSelectionItem } from '@/lib/pop-presets';
import { CROP_VARIETIES_BY_CATEGORY } from '@/lib/crop-varieties';

const SOIL_OPTIONS = [
  'Red Sandy Loam',
  'Black Cotton Soil',
  'Loamy Soil',
  'Clay Soil',
  'Alluvial Soil',
  'Laterite Soil',
];

const IRRIGATION_OPTIONS = [
  'Drip Irrigation',
  'Sprinkler Irrigation',
  'Borewell / Tubewell',
  'Canal / Surface',
  'Rainfed',
];

const CROP_CATEGORIES = [
  { id: 'Cereals', label: 'Cereals & Millets', crops: ['Maize', 'Paddy', 'Jowar (Sorghum)', 'Ragi (Finger Millet)', 'Wheat'] },
  { id: 'Vegetables', label: 'Vegetables', crops: ['Tomato', 'Onion', 'Potato', 'Brinjal', 'Okra (Bhindi)'] },
  { id: 'Spices', label: 'Spices & Condiments', crops: ['Turmeric', 'Chilli', 'Ginger', 'Garlic', 'Coriander'] },
  { id: 'Cash', label: 'Cash & Oilseeds', crops: ['Cotton', 'Sugarcane', 'Groundnut', 'Soybean', 'Sunflower'] },
  { id: 'Pulses', label: 'Pulses', crops: ['Tur (Red Gram)', 'Bengal Gram', 'Green Gram', 'Black Gram'] },
];

const PROBLEM_CHIPS = [
  'Pest / Fall Armyworm',
  'Fungal / Leaf Blight',
  'Nutrient Deficiency',
  'Weed Competition',
  'Root Rot / Wilt',
  'Water Stress',
  'No Current Issues',
];

const SERVICE_MATERIAL_CHIPS = [
  'Certified Seeds',
  'Bio-Fertilizers & NPK',
  'Crop Protection / Sprays',
  'Battery / Boom Sprayer',
  'Power Weeder / Rotavator',
  'Drone Spraying Service',
  'Soil Testing',
];

interface CropEntry {
  id: string;
  cropType: string;
  crop: string;
  variety: string;
  plantingDate: string;
  cropAcreage: string;
  cropStage: string;
  problems: string[];
  needs: string[];
  notes: string;
}

const emptyCrop = (idx = 1): CropEntry => ({
  id: `crop-${Date.now()}-${idx}`,
  cropType: 'Cereals & Millets',
  crop: '',
  variety: '',
  plantingDate: new Date().toISOString().split('T')[0],
  cropAcreage: '',
  cropStage: 'Vegetative growth',
  problems: [],
  needs: [],
  notes: '',
});

export default function PackageOfPracticeForm() {
  const { user, isLoggedIn } = useAuth();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7>(1);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedCode, setSubmittedCode] = useState('');

  // Farmer Profile State
  const [farmerName, setFarmerName] = useState('');
  const [mobile, setMobile] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [village, setVillage] = useState('');
  const [taluk, setTaluk] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('Karnataka');
  const [addressLine, setAddressLine] = useState('');
  const [acres, setAcres] = useState('');
  const [soilType, setSoilType] = useState('');
  const [irrigationType, setIrrigationType] = useState('');

  // Multi-Crop Sequential State
  const [crops, setCrops] = useState<CropEntry[]>([emptyCrop(1)]);
  const [activeCropIdx, setActiveCropIdx] = useState(0);
  const [scheduleCropIdx, setScheduleCropIdx] = useState(0);

  useEffect(() => {
    if (isLoggedIn && user) {
      if (user.name && !farmerName) setFarmerName(user.name);
      if (user.phone && !mobile) setMobile(user.phone.replace(/\D/g, '').slice(-10));
    }
  }, [isLoggedIn, user]);

  // PIN code lookup -> auto-fill Village, Taluk, District
  useEffect(() => {
    const clean = pinCode.replace(/\D/g, '');
    if (clean.length !== 6) return;
    let cancelled = false;
    fetch(`/api/checkout/pincode-lookup?pincode=${clean}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled || !data?.success) return;
        if (data.village) setVillage((p) => p || data.village);
        if (data.taluk) setTaluk((p) => p || data.taluk);
        if (data.district) setDistrict((p) => p || data.district);
        if (data.state) setStateName(data.state);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pinCode]);

  const currentCrop = crops[activeCropIdx] || crops[0];

  const updateCurrentCrop = (patch: Partial<CropEntry>) => {
    setCrops((prev) => prev.map((c, i) => (i === activeCropIdx ? { ...c, ...patch } : c)));
  };

  const toggleChip = (field: 'problems' | 'needs', val: string) => {
    const arr = currentCrop[field] || [];
    const next = arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];
    updateCurrentCrop({ [field]: next });
  };

  const handleNext = () => {
    setErrorMsg('');
    if (step === 1) {
      if (!farmerName.trim()) {
        setErrorMsg('Please enter the farmer name.');
        return;
      }
      const pCheck = validatePhoneNumber(mobile);
      if (!pCheck.valid) {
        setErrorMsg(pCheck.error || 'Please enter a valid 10-digit mobile number.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      const pinCheck = validatePinCode(pinCode);
      if (!pinCheck.valid) {
        setErrorMsg(pinCheck.error || 'Please enter a valid 6-digit PIN code.');
        return;
      }
      if (!village.trim() || !district.trim()) {
        setErrorMsg('Please enter village and district.');
        return;
      }
      setStep(3);
    } else if (step === 3) {
      if (!acres.trim() || !soilType || !irrigationType) {
        setErrorMsg('Please enter land size and select soil & irrigation type.');
        return;
      }
      setStep(4);
    } else if (step === 4) {
      if (!currentCrop.crop.trim()) {
        setErrorMsg('Please select or type a crop name.');
        return;
      }
      setStep(5);
    } else if (step === 5) {
      setStep(6);
    } else if (step === 6) {
      setStep(7);
    }
  };

  const handleAddAnotherCrop = () => {
    const nextIdx = crops.length;
    setCrops((prev) => [...prev, emptyCrop(nextIdx + 1)]);
    setActiveCropIdx(nextIdx);
    setErrorMsg('');
    setStep(4);
  };

  const handleRemoveCrop = (idx: number) => {
    if (crops.length <= 1) return;
    setCrops((prev) => prev.filter((_, i) => i !== idx));
    setActiveCropIdx(0);
    setScheduleCropIdx(0);
  };

  const handleSaveDraft = () => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        'agri_pop_interactive_draft_v1',
        JSON.stringify({ farmerName, mobile, pinCode, village, taluk, district, stateName, addressLine, acres, soilType, irrigationType, crops })
      );
      setToastMsg('Draft saved locally.');
      setTimeout(() => setToastMsg(''), 3000);
    }
  };

  const handleReset = () => {
    setStep(1);
    setCrops([emptyCrop(1)]);
    setActiveCropIdx(0);
    setScheduleCropIdx(0);
    setSubmittedCode('');
    setErrorMsg('');
  };

  const getScheduleForCrop = (cropName: string): ScheduleRow[] => {
    const key = Object.keys(POP_PRESETS).find((k) => k.toLowerCase() === cropName.trim().toLowerCase());
    return key ? POP_PRESETS[key].schedule : POP_PRESETS.Maize.schedule;
  };

  const getStageStatus = (row: ScheduleRow, plantingDate: string) => {
    if (!plantingDate) return 'UPCOMING';
    const days = Math.max(0, Math.floor((Date.now() - new Date(plantingDate).getTime()) / (1000 * 60 * 60 * 24)));
    if (days > row.endDay) return 'COMPLETED';
    if (days >= row.startDay && days <= row.endDay) return 'CURRENT';
    return 'UPCOMING';
  };

  const handleSubmitAll = async () => {
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const primary = crops[0];
      const additionalCrops: CropSelectionItem[] = crops.slice(1).map((c) => ({
        id: c.id,
        cropType: c.cropType,
        crop: c.crop,
        variety: c.variety || 'Standard',
        plantingDate: c.plantingDate,
        cropAge: '',
        cropAcreage: c.cropAcreage || acres,
        plantCount: '',
        spacing: '',
        currentCropStage: c.cropStage,
        problemFaced: c.problems.join(', '),
        mainRequirement: c.needs.join(', '),
        farmMaterial: c.needs.join(', '),
        equipment: c.notes,
      }));

      const res = await fetch('/api/package-of-practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.id || '',
          name: farmerName.trim(),
          mobileNumber: mobile.replace(/\D/g, '').slice(-10),
          pinCode: pinCode.replace(/\D/g, '').slice(0, 6),
          villagePanchayat: village.trim(),
          taluk: taluk.trim(),
          district: district.trim(),
          state: stateName.trim() || 'Karnataka',
          address: addressLine.trim() || `${village}, ${taluk}`,
          acres: acres.trim(),
          soilType,
          irrigationType,
          cropType: primary.cropType,
          crop: primary.crop,
          variety: primary.variety || 'Standard',
          plantingDate: primary.plantingDate,
          cropAcreage: primary.cropAcreage || acres,
          cropStage: primary.cropStage,
          problemType: primary.problems.join(', '),
          mainRequirement: primary.needs.join(', '),
          farmMaterial: primary.needs.join(', '),
          additionalCrops,
          schedule: getScheduleForCrop(primary.crop),
          submittedAt: new Date().toISOString(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not submit Package of Practice.');
        return;
      }
      setSubmittedCode(data.trackingCode || data.record?.id || 'POP-SUBMITTED');
      setToastMsg('Package of Practice submitted successfully!');
    } catch (e: any) {
      setErrorMsg(e?.message || 'Network error while submitting.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const progressPct = Math.round((step / 7) * 100);
  const scheduleCrop = crops[scheduleCropIdx] || crops[0];
  const activeSchedule = getScheduleForCrop(scheduleCrop?.crop || 'Maize');

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6 pb-14">
      {/* Compact Interactive Header & Progress Bar */}
      <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 rounded-3xl p-5 sm:p-6 text-white shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400 text-emerald-950 text-[10px] font-black uppercase tracking-wider mb-1.5">
              <Sparkles className="w-3 h-3" /> Interactive POP Builder
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">
              Package of Practice &amp; Crop Planner
            </h1>
            <p className="text-xs text-emerald-100/90 mt-0.5">
              Answer one focused step at a time to generate your crop-specific agronomic schedule.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveDraft}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Save className="w-3.5 h-3.5" /> Save Draft
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>

        {/* Visual Step Dots + Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-emerald-100">
            <span>Step {step} of 7</span>
            <span>{progressPct}% Complete</span>
          </div>
          <div className="h-2 w-full bg-white/15 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-400 rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {[
              { s: 1 as const, label: '1. Farmer' },
              { s: 2 as const, label: '2. Location' },
              { s: 3 as const, label: '3. Land & Soil' },
              { s: 4 as const, label: '4. Crop' },
              { s: 5 as const, label: '5. Stage' },
              { s: 6 as const, label: '6. Needs' },
              { s: 7 as const, label: '7. POP Schedule' },
            ].map((it) => (
              <button
                key={it.s}
                type="button"
                onClick={() => setStep(it.s)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  step === it.s
                    ? 'bg-amber-400 text-emerald-950'
                    : step > it.s
                    ? 'bg-emerald-700/80 text-white hover:bg-emerald-600'
                    : 'bg-white/10 text-emerald-100/80 hover:bg-white/20'
                }`}
              >
                {it.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {toastMsg && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{toastMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
          {errorMsg}
        </div>
      )}

      {/* Main Interactive Card */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-card p-6 sm:p-8 space-y-6">
        {/* SCREEN 1: FARMER IDENTITY */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900">Who are we setting up this Package of Practice for?</h2>
                <p className="text-xs text-slate-500">Enter the farmer&apos;s full name and 10-digit mobile number.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Farmer Full Name *</label>
                <input
                  type="text"
                  value={farmerName}
                  onChange={(e) => setFarmerName(e.target.value)}
                  placeholder="e.g. Ramesh Kumar Gowda"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">10-Digit Mobile Number *</label>
                <input
                  type="tel"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="e.g. 9845190812"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 2: FARM LOCATION */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900">Where is your farm located?</h2>
                <p className="text-xs text-slate-500">Enter your 6-digit PIN code to auto-fill Village, Taluk, and District.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">PIN Code (6 Digits) *</label>
                <input
                  type="text"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="e.g. 581106"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Village / Panchayat *</label>
                <input
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="e.g. Byadgi"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Taluk</label>
                <input
                  type="text"
                  value={taluk}
                  onChange={(e) => setTaluk(e.target.value)}
                  placeholder="e.g. Byadgi"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">District *</label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="e.g. Haveri"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Survey No. / Plot Landmark (Optional)</label>
                <input
                  type="text"
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  placeholder="e.g. Sy. No. 42, Near Canal Road"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 3: LAND, SOIL & IRRIGATION */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                <Droplets className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900">Tell us about your land &amp; irrigation</h2>
                <p className="text-xs text-slate-500">Tap the soil type and irrigation method that match your plot.</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Total Cultivated Land (Acres) *</label>
              <input
                type="text"
                value={acres}
                onChange={(e) => setAcres(e.target.value)}
                placeholder="e.g. 4.5"
                className="w-full sm:w-64 px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700">Select Soil Type *</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {SOIL_OPTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSoilType(s)}
                    className={`p-3 rounded-2xl border text-left text-xs font-bold transition cursor-pointer ${
                      soilType === s
                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700">Select Irrigation Method *</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {IRRIGATION_OPTIONS.map((ir) => (
                  <button
                    key={ir}
                    type="button"
                    onClick={() => setIrrigationType(ir)}
                    className={`p-3 rounded-2xl border text-left text-xs font-bold transition cursor-pointer ${
                      irrigationType === ir
                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50'
                    }`}
                  >
                    {ir}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 4: VISUAL CROP PICKER */}
        {step === 4 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center">
                  <Sprout className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    Which crop are you planning? {crops.length > 1 ? `(Crop #${activeCropIdx + 1})` : ''}
                  </h2>
                  <p className="text-xs text-slate-500">Pick a category and tap your crop, or type a custom crop name.</p>
                </div>
              </div>
              {crops.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  {crops.map((c, idx) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setActiveCropIdx(idx)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                        idx === activeCropIdx ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      Crop #{idx + 1}{c.crop ? `: ${c.crop}` : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {CROP_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => updateCurrentCrop({ cropType: cat.label })}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                    currentCrop.cropType === cat.label
                      ? 'bg-amber-500 text-slate-950 border-amber-500'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-amber-50'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
              {(CROP_CATEGORIES.find((c) => c.label === currentCrop.cropType)?.crops || CROP_CATEGORIES[0].crops).map((cropName) => (
                <button
                  key={cropName}
                  type="button"
                  onClick={() => updateCurrentCrop({ crop: cropName })}
                  className={`p-3 rounded-2xl border text-center text-xs font-extrabold transition cursor-pointer ${
                    currentCrop.crop === cropName
                      ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/50'
                  }`}
                >
                  {cropName}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Or Type Custom Crop Name *</label>
              <input
                type="text"
                value={currentCrop.crop}
                onChange={(e) => updateCurrentCrop({ crop: e.target.value })}
                placeholder="e.g. Maize, Tomato, Turmeric"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        )}

        {/* SCREEN 5: VARIETY, SOWING DATE & STAGE */}
        {step === 5 && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  Sowing details &amp; current stage for {currentCrop.crop || 'this crop'}
                </h2>
                <p className="text-xs text-slate-500">Select variety, planting date, and tap the current growth stage.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Crop Variety (Optional)</label>
                <input
                  type="text"
                  value={currentCrop.variety}
                  onChange={(e) => updateCurrentCrop({ variety: e.target.value })}
                  list="pop-interactive-varieties"
                  placeholder="e.g. Pioneer 3396"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <datalist id="pop-interactive-varieties">
                  {(CROP_VARIETIES_BY_CATEGORY[currentCrop.crop] || []).map((v: string) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Sowing / Planting Date</label>
                <input
                  type="date"
                  value={currentCrop.plantingDate}
                  onChange={(e) => updateCurrentCrop({ plantingDate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Crop Acreage (Acres)</label>
                <input
                  type="text"
                  value={currentCrop.cropAcreage}
                  onChange={(e) => updateCurrentCrop({ cropAcreage: e.target.value })}
                  placeholder={acres || 'e.g. 2.5'}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700">Current Growth Stage</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {BASE_CROP_STAGES.slice(0, 12).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateCurrentCrop({ cropStage: st })}
                    className={`p-2.5 rounded-xl border text-left text-xs font-bold transition cursor-pointer ${
                      currentCrop.cropStage === st
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 6: NEEDS, PROBLEMS & SERVICES */}
        {step === 6 && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-sky-100 text-sky-800 flex items-center justify-center">
                <Wrench className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  What support or inputs do you need for {currentCrop.crop || 'this crop'}?
                </h2>
                <p className="text-xs text-slate-500">Tap any challenges or required farm materials/services.</p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700">Current Challenges / Problems (Multi-select)</div>
              <div className="flex flex-wrap gap-2">
                {PROBLEM_CHIPS.map((p) => {
                  const active = currentCrop.problems.includes(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => toggleChip('problems', p)}
                      className={`px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer transition ${
                        active
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-rose-50'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700">Materials, Equipment &amp; Services Needed (Multi-select)</div>
              <div className="flex flex-wrap gap-2">
                {SERVICE_MATERIAL_CHIPS.map((m) => {
                  const active = currentCrop.needs.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => toggleChip('needs', m)}
                      className={`px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer transition ${
                        active
                          ? 'bg-sky-700 text-white border-sky-700'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-sky-50'
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Additional Notes / Custom Requirements</label>
              <input
                type="text"
                value={currentCrop.notes}
                onChange={(e) => updateCurrentCrop({ notes: e.target.value })}
                placeholder="Any specific fertilizer brand, tractor service, or harvesting date..."
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        )}

        {/* SCREEN 7: SUMMARY, ADD ANOTHER CROP, POP SCHEDULE & SUBMIT */}
        {step === 7 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-black text-slate-900">Your Crop Plan &amp; Interactive POP Schedule</h2>
                <p className="text-xs text-slate-500">
                  Farmer: <strong>{farmerName || '—'}</strong> ({mobile || '—'}) • {village || '—'}, {district || '—'} • {acres || '—'} Acres ({soilType || '—'})
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddAnotherCrop}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" /> Add Another Crop
              </button>
            </div>

            {/* Crop Cards Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {crops.map((c, idx) => (
                <div
                  key={c.id}
                  onClick={() => setScheduleCropIdx(idx)}
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition space-y-1.5 ${
                    scheduleCropIdx === idx
                      ? 'border-emerald-600 bg-emerald-50/40'
                      : 'border-slate-200 bg-white hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-sm text-slate-900 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-emerald-700" />
                      Crop #{idx + 1}: {c.crop || 'Maize'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveCropIdx(idx);
                          setStep(4);
                        }}
                        className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      {crops.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveCrop(idx);
                          }}
                          className="text-rose-600 hover:text-rose-700 cursor-pointer"
                          aria-label="Remove crop"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Stage: <strong>{c.cropStage || '—'}</strong> • Planted: <strong>{c.plantingDate || '—'}</strong>
                  </div>
                  {(c.problems.length > 0 || c.needs.length > 0) && (
                    <div className="text-[11px] text-slate-500">
                      {[...c.problems, ...c.needs].join(' • ')}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Interactive POP Schedule Cards */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  University-Verified POP Schedule — {scheduleCrop?.crop || 'Maize'}
                </h3>
                <span className="text-[11px] font-semibold text-emerald-700">
                  {activeSchedule.length} Growth Stages
                </span>
              </div>

              <div className="space-y-3">
                {activeSchedule.map((row) => {
                  const status = getStageStatus(row, scheduleCrop?.plantingDate || '');
                  return (
                    <div
                      key={row.id}
                      className={`rounded-2xl border p-4 space-y-2 ${
                        status === 'CURRENT'
                          ? 'border-amber-300 bg-amber-50/40'
                          : status === 'COMPLETED'
                          ? 'border-emerald-200 bg-emerald-50/30'
                          : 'border-slate-200 bg-slate-50/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-extrabold text-sm text-slate-900">{row.stageName}</div>
                          <div className="text-[11px] font-mono text-slate-500">{row.dayRange} • {row.sownDate}</div>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                            status === 'CURRENT'
                              ? 'bg-amber-100 text-amber-900 border border-amber-300'
                              : status === 'COMPLETED'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {status === 'CURRENT' && <Clock className="w-3 h-3" />}
                          {status === 'COMPLETED' && <CheckCircle2 className="w-3 h-3" />}
                          {status === 'CURRENT' ? 'Active Stage' : status === 'COMPLETED' ? 'Completed' : 'Upcoming'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-[11px] text-slate-700">
                        <div><strong>Soil Prep:</strong> {row.soilPrep}</div>
                        <div><strong>Manuring:</strong> {row.manuring}</div>
                        <div><strong>Irrigation:</strong> {row.irrigation}</div>
                        <div><strong>Weeding:</strong> {row.weedingSchedule}</div>
                        <div><strong>Spraying:</strong> {row.sprayingSchedule}</div>
                        <div><strong>Harvesting:</strong> {row.harvestingSchedule}</div>
                      </div>
                      <div className="pt-1.5 border-t border-slate-200/70 text-[11px]">
                        <span className="font-bold text-rose-700">Key Problem:</span> {row.keyProblem} &bull;{' '}
                        <span className="font-bold text-emerald-800">Solution:</span> {row.recommendedSolution}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {submittedCode && (
              <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-bold">
                  Submitted! Tracking Code: <span className="font-mono font-black">{submittedCode}</span>
                </div>
                <Link
                  href="/account/farm-profile"
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800"
                >
                  View in Farm Profile →
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setStep((s) => Math.max(1, s - 1) as any);
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
          ) : (
            <div />
          )}

          {step < 7 ? (
            <button
              type="button"
              onClick={handleNext}
              className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <span>{step === 6 ? 'Finish & View POP Schedule' : 'Continue'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmitAll}
              className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>{isSubmitting ? 'Submitting...' : 'Submit Package of Practice'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
