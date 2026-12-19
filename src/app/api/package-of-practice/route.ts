import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';
import { validatePhoneNumber, validateEmailOptional, validatePinCode, validatePinCodeOptional } from '@/lib/validation';

export interface FarmerLoginAccount {
  id: string;
  username: string;
  name: string;
  mobile: string;
  password: string;
  email?: string;
  updatedAt: string;
}

export interface FarmerPurchaseHistoryItem {
  id: string;
  purchaseDate: string;
  purchaseCategory: string;
  itemsOrServices: string;
  orderInvoiceNo: string;
  quantityOrDuration: string;
  amount: string;
  paymentStatus: string;
  remarks: string;
}

export interface PopSubmissionRecord {
  id: string;
  userId?: string;
  isUserSubmitted?: boolean;
  loginUsername?: string;
  loginPassword?: string;
  trackingCode: string;
  slNo: string;
  farmerId: string;
  name: string;
  mobileNumber: string;
  emailId: string;
  date: string;
  surveyNumber: string;
  address: string;
  pinCode: string;
  villagePanchayat: string;
  taluk: string;
  district: string;
  state: string;
  language: string;
  jobWorkLocation: string;
  acres: string;
  soilType: string;
  irrigationType: string;
  waterSource: string;
  cropType?: string;
  crop: string;
  variety: string;
  plantingDate: string;
  cropAge: string;
  cropAcreage: string;
  gpsLocation?: string;
  gpsLatitude?: number | string;
  gpsLongitude?: number | string;
  gpsAccuracy?: number | string;
  plantCount: string;
  spacing?: string;
  currentCropStage?: string;
  additionalCrops?: any[];
  cropCycleDays: string;
  cropStage: string;
  mainRequirement: string;
  problemType: string;
  serviceAvailability?: string;
  solutionType: string;
  applicationMethod: string;
  serviceType: string;
  farmMaterial: string;
  equipment: string;
  harvestPlanning: string;
  packagingType: string;
  // Tab 2: Farmer Lifecycle (Additional Features to Build into the Farmer Profile App)
  // 1. Farmer Visit and Advisory History
  visitDate?: string;
  advisorName?: string;
  visitCropStage?: string;
  cropObservations?: string;
  visitRecommendations?: string;
  visitApplicationType?: string;
  farmerFeedback?: string;
  visitPhotographs?: string;
  nextFollowUpDate?: string;
  // 2. Practice by Farmers by His Experience
  farmerPracticeActivity?: string;
  farmerPracticeNotes?: string;
  farmerPracticeDate?: string;
  // 3. Pest, Disease and Crop Problem Tracking
  problemFieldPhotos?: string;
  problemSymptoms?: string;
  problemSeverity?: string;
  problemActionsTaken?: string;
  problemResolved?: string;
  // 3. Irrigation and Weather Alerts
  waterAvailability?: string;
  irrigationSchedules?: string;
  rainfallAlert?: string;
  heatAlert?: string;
  weatherAlerts?: string;
  // 4. Soil Health and Fertilizer Recommendations
  soilTestReport?: string;
  soilReportFileName?: string;
  soilReportFileData?: string;
  nutrientRecommendations?: string;
  fertilizerHistory?: string;
  nextSoilTestDate?: string;
  // 5. Harvest, Yield and Market Information
  harvestingDate?: string;
  harvestedQuantity?: string;
  sellingPrice?: string;
  buyerName?: string;
  marketExpenses?: string;
  cropWiseReturns?: string;
  localMarketPriceInfo?: string;
  harvestPicking?: string;
  // 6. Farmer Communication and Follow-ups
  whatsappConsent?: string;
  advisoryMessages?: string;
  trainingAttendance?: string;
  communicationReminders?: string;
  schemeInformation?: string;
  pendingActions?: string;
  // 7. Problem and Solution Summary (Backend Managed)
  problemSummary?: string;
  solutionSummary?: string;
  // Compulsory Recommended Date & Applied Date per Overview Box
  stageRecommendedDate?: string;
  stageAppliedDate?: string;
  progressRecommendedDate?: string;
  progressAppliedDate?: string;
  advisoryRecommendedDate?: string;
  advisoryAppliedDate?: string;
  practiceRecommendedDate?: string;
  practiceAppliedDate?: string;
  pestRecommendedDate?: string;
  pestAppliedDate?: string;
  irrigationRecommendedDate?: string;
  irrigationAppliedDate?: string;
  soilRecommendedDate?: string;
  soilAppliedDate?: string;
  harvestRecommendedDate?: string;
  harvestAppliedDate?: string;
  communicationRecommendedDate?: string;
  communicationAppliedDate?: string;
  yieldRecommendedDate?: string;
  yieldAppliedDate?: string;
  solutionRecommendedDate?: string;
  solutionAppliedDate?: string;
  // 8. Farmer Life Cycle Value (Purchase History, Frequency & Lifetime Engagement)
  totalPurchaseCount?: string;
  productsPurchaseCount?: string;
  servicesPurchaseCount?: string;
  lifetimePurchaseValue?: string;
  farmerEngagementLevel?: string;
  lastPurchaseDate?: string;
  purchaseHistoryDetails?: string;
  purchaseHistoryRecords?: FarmerPurchaseHistoryItem[];
  isPurchaseHistoryEnabled?: boolean;
  cropLifecycleMap?: Record<string, any>;
  cropExtraLifecycleStagesMap?: Record<string, any[]>;

  vleFpoNo?: string;
  distanceFromVle?: string;
  schedule: any[];
  isPopTableEnabled?: boolean;
  status: 'SUBMITTED' | 'VERIFIED' | 'IN_PROGRESS' | 'COMPLETED';
  submittedAt: string;
  updatedAt: string;
}

const DEFAULT_POP_FORMS: PopSubmissionRecord[] = [];

const DUMMY_SOIL_FILENAMES = new Set([
  'Koppa_Plot142_SoilReport.pdf',
  'Sidlaghatta_Plot215_SoilReport.pdf',
]);

function getSharedDbPaths(): string[] {
  const cwd = process.cwd();
  const candidates = [
    path.resolve(cwd, 'data', 'dev-database.json'),
    path.resolve(cwd, '..', 'backend', 'data', 'dev-database.json'),
    path.resolve(cwd, '..', 'frontend', 'data', 'dev-database.json'),
    path.resolve(cwd, 'apps', 'backend', 'data', 'dev-database.json'),
    path.resolve(cwd, 'apps', 'frontend', 'data', 'dev-database.json'),
  ];
  return Array.from(new Set(candidates));
}

const globalPopCache = globalThis as unknown as {
  __popLastMtimeMs?: number;
  __popNormalized?: boolean;
  __popSaveTimer?: ReturnType<typeof setTimeout> | null;
};

function syncFromSharedDisk(): any {
  const raw = devDb.getRawData() as any;
  let maxMtime = 0;
  let newestPath: string | null = null;

  for (const dbPath of getSharedDbPaths()) {
    try {
      const stat = fs.statSync(dbPath);
      if (stat.mtimeMs > maxMtime) {
        maxMtime = stat.mtimeMs;
        newestPath = dbPath;
      }
    } catch {
      // ignore missing candidate paths
    }
  }

  if (
    newestPath &&
    maxMtime > (globalPopCache.__popLastMtimeMs || 0)
  ) {
    try {
      const parsed = JSON.parse(fs.readFileSync(newestPath, 'utf-8'));
      if (Array.isArray(parsed.popForms) && parsed.popForms.length > 0) {
        raw.popForms = parsed.popForms;
        globalPopCache.__popNormalized = false;
      }
      if (Array.isArray(parsed.customSoilTypes)) {
        raw.customSoilTypes = parsed.customSoilTypes;
      }
      if (parsed.lastBackendUpdatedPopId) {
        raw.lastBackendUpdatedPopId = parsed.lastBackendUpdatedPopId;
      }
      globalPopCache.__popLastMtimeMs = maxMtime;
    } catch {
      // ignore read error
    }
  }
  return raw;
}

function saveToSharedDisk(): void {
  const raw = devDb.getRawData() as any;
  globalPopCache.__popLastMtimeMs = Date.now() + 2000;
  globalPopCache.__popNormalized = true;
  devDb.save();

  if (globalPopCache.__popSaveTimer) {
    clearTimeout(globalPopCache.__popSaveTimer);
  }
  globalPopCache.__popSaveTimer = setTimeout(async () => {
    for (const dbPath of getSharedDbPaths()) {
      try {
        if (fs.existsSync(dbPath)) {
          const content = await fs.promises.readFile(dbPath, 'utf-8');
          const parsed = JSON.parse(content);
          parsed.popForms = raw.popForms;
          parsed.customSoilTypes = raw.customSoilTypes || [];
          if (raw.lastBackendUpdatedPopId !== undefined) {
            parsed.lastBackendUpdatedPopId = raw.lastBackendUpdatedPopId;
          }
          if (Array.isArray(raw.farmerProfiles)) {
            parsed.farmerProfiles = raw.farmerProfiles;
          }
          await fs.promises.writeFile(dbPath, JSON.stringify(parsed, null, 2), 'utf-8');
        }
      } catch {
        // ignore write errors on non-existent candidate dirs
      }
    }
    globalPopCache.__popLastMtimeMs = Date.now();
  }, 25);
}

function stripDummySoilReports(rec: any): boolean {
  let modified = false;
  if (
    rec.soilReportFileName &&
    DUMMY_SOIL_FILENAMES.has(rec.soilReportFileName) &&
    !rec.soilReportFileData
  ) {
    rec.soilReportFileName = '';
    modified = true;
  }
  if (rec.cropLifecycleMap && typeof rec.cropLifecycleMap === 'object') {
    for (const key of Object.keys(rec.cropLifecycleMap)) {
      const lc = rec.cropLifecycleMap[key];
      if (
        lc &&
        lc.soilReportFileName &&
        DUMMY_SOIL_FILENAMES.has(lc.soilReportFileName) &&
        !lc.soilReportFileData
      ) {
        lc.soilReportFileName = '';
        modified = true;
      }
    }
  }
  if (Array.isArray(rec.additionalCrops)) {
    for (const ac of rec.additionalCrops) {
      if (
        ac &&
        ac.soilReportFileName &&
        DUMMY_SOIL_FILENAMES.has(ac.soilReportFileName) &&
        !ac.soilReportFileData &&
        !ac.lifecycleData?.soilReportFileData
      ) {
        ac.soilReportFileName = '';
        modified = true;
      }
      if (
        ac?.lifecycleData &&
        ac.lifecycleData.soilReportFileName &&
        DUMMY_SOIL_FILENAMES.has(ac.lifecycleData.soilReportFileName) &&
        !ac.lifecycleData.soilReportFileData
      ) {
        ac.lifecycleData.soilReportFileName = '';
        modified = true;
      }
    }
  }
  return modified;
}

function getPopFormsList(): PopSubmissionRecord[] {
  const raw = syncFromSharedDisk();
  if (!raw.popForms || !Array.isArray(raw.popForms)) {
    raw.popForms = [...DEFAULT_POP_FORMS];
    globalPopCache.__popNormalized = true;
    saveToSharedDisk();
  } else if (!globalPopCache.__popNormalized) {
    let changed = false;
    // Ensure any newly added default seed records exist in raw.popForms
    for (const def of DEFAULT_POP_FORMS) {
      if (!raw.popForms.some((r: any) => r.id === def.id || r.trackingCode === def.trackingCode)) {
        raw.popForms.unshift({ ...def });
        changed = true;
      }
    }
    raw.popForms = raw.popForms.map((rec: any) => {
      if (stripDummySoilReports(rec)) {
        changed = true;
      }
      const def = DEFAULT_POP_FORMS.find((d) => d.id === rec.id);
      if (!def) return rec;
      const merged: any = { ...def, ...rec };
      for (const k of Object.keys(def)) {
        if (k === 'soilReportFileName' || k === 'soilReportFileData' || k === 'cropLifecycleMap') {
          continue;
        }
        if ((merged[k] === undefined || merged[k] === '') && (def as any)[k]) {
          merged[k] = (def as any)[k];
          changed = true;
        }
      }
      if (
        Array.isArray(def.additionalCrops) &&
        def.additionalCrops.length > 0 &&
        (!Array.isArray(merged.additionalCrops) || merged.additionalCrops.length === 0)
      ) {
        merged.additionalCrops = def.additionalCrops;
        changed = true;
      } else if (Array.isArray(merged.additionalCrops) && Array.isArray(def.additionalCrops)) {
        merged.additionalCrops = merged.additionalCrops.map((ac: any, acIdx: number) => {
          const defAc = def.additionalCrops?.[acIdx];
          let updatedAc = ac;
          if (defAc && !updatedAc.currentCropStage && defAc.currentCropStage) {
            changed = true;
            updatedAc = { ...updatedAc, currentCropStage: defAc.currentCropStage };
          }
          if (defAc && !updatedAc.surveyNumber && defAc.surveyNumber) {
            changed = true;
            updatedAc = { ...updatedAc, surveyNumber: defAc.surveyNumber };
          }
          return updatedAc;
        });
      }
      if (
        Array.isArray(def.purchaseHistoryRecords) &&
        def.purchaseHistoryRecords.length > 0 &&
        (!Array.isArray(merged.purchaseHistoryRecords) || merged.purchaseHistoryRecords.length === 0)
      ) {
        merged.purchaseHistoryRecords = def.purchaseHistoryRecords;
        changed = true;
      }
      if (def.isUserSubmitted && !merged.isUserSubmitted) {
        merged.isUserSubmitted = true;
        changed = true;
      }
      if (def.userId && !merged.userId) {
        merged.userId = def.userId;
        changed = true;
      }
      return merged;
    });
    globalPopCache.__popNormalized = true;
    if (changed) {
      saveToSharedDisk();
    }
  }
  return raw.popForms;
}

const DEFAULT_FARMER_ACCOUNTS: FarmerLoginAccount[] = [];

function getFarmerLoginAccounts(): FarmerLoginAccount[] {
  const raw = devDb.getRawData() as any;
  if (!raw.farmerLoginAccounts || !Array.isArray(raw.farmerLoginAccounts)) {
    raw.farmerLoginAccounts = [...DEFAULT_FARMER_ACCOUNTS];
    saveToSharedDisk();
  } else {
    let added = false;
    for (const defAcc of DEFAULT_FARMER_ACCOUNTS) {
      const exists = raw.farmerLoginAccounts.some(
        (a: FarmerLoginAccount) => a.mobile === defAcc.mobile || a.id === defAcc.id
      );
      if (!exists) {
        raw.farmerLoginAccounts.push({ ...defAcc });
        added = true;
      }
    }
    if (added) saveToSharedDisk();
  }
  return raw.farmerLoginAccounts;
}

function upsertFarmerLoginAccount(input: {
  id?: string;
  username?: string;
  name?: string;
  mobile?: string;
  password?: string;
  email?: string;
}): FarmerLoginAccount {
  const raw = devDb.getRawData() as any;
  const accounts = getFarmerLoginAccounts();
  const cleanPhone = String(input.mobile || '').replace(/\D/g, '').slice(-10);
  const rawUsername = String(input.username || input.name || cleanPhone || '').trim();
  const lowerUsername = rawUsername.toLowerCase();

  const existingIdx = accounts.findIndex(
    (a) =>
      (input.id && a.id === input.id) ||
      (cleanPhone && a.mobile === cleanPhone) ||
      (lowerUsername && a.username.toLowerCase() === lowerUsername) ||
      (lowerUsername && a.name.toLowerCase() === lowerUsername)
  );

  const now = new Date().toISOString();
  if (existingIdx >= 0) {
    const prev = accounts[existingIdx];
    const updated: FarmerLoginAccount = {
      ...prev,
      username: rawUsername || prev.username,
      name: String(input.name || prev.name || rawUsername).trim(),
      mobile: cleanPhone || prev.mobile,
      password:
        input.password !== undefined && String(input.password).trim() !== ''
          ? String(input.password).trim()
          : prev.password,
      email: input.email !== undefined ? String(input.email).trim() : prev.email,
      updatedAt: now,
    };
    accounts[existingIdx] = updated;
    raw.farmerLoginAccounts = accounts;
    return updated;
  }

  const created: FarmerLoginAccount = {
    id:
      input.id ||
      `usr-${cleanPhone || rawUsername.toLowerCase().replace(/[^a-z0-9]/g, '') || Date.now()}`,
    username: rawUsername || cleanPhone || 'farmer',
    name: String(input.name || rawUsername || `Farmer (${cleanPhone})`).trim(),
    mobile: cleanPhone,
    password: String(input.password || `Farmer@${cleanPhone.slice(-4) || '1234'}`).trim(),
    email: String(input.email || '').trim(),
    updatedAt: now,
  };
  accounts.unshift(created);
  raw.farmerLoginAccounts = accounts;
  return created;
}

function attachAccountPasswordsToRecords(records: PopSubmissionRecord[]): PopSubmissionRecord[] {
  const accounts = getFarmerLoginAccounts();
  return records.map((rec) => {
    const recPhone = (rec.mobileNumber || '').replace(/\D/g, '').slice(-10);
    const recEmail = (rec.emailId || '').trim().toLowerCase();
    const recNameLower = (rec.name || '').trim().toLowerCase();
    const matchedAcc = accounts.find(
      (a) =>
        (rec.userId && a.id === rec.userId) ||
        (recPhone && a.mobile === recPhone) ||
        (recEmail && String(a.email || '').trim().toLowerCase() === recEmail) ||
        (recNameLower &&
          (a.name.toLowerCase() === recNameLower || a.username.toLowerCase() === recNameLower))
    );
    const defaultUsername =
      matchedAcc?.username ||
      rec.loginUsername ||
      (rec.emailId ? rec.emailId.split('@')[0] : '') ||
      recPhone ||
      rec.name;
    const isFallbackPw = !rec.loginPassword || /^Farmer@\d{4}$/.test(rec.loginPassword);
    const defaultPassword =
      (!isFallbackPw ? rec.loginPassword : '') ||
      matchedAcc?.password ||
      rec.loginPassword ||
      `Farmer@${(recPhone || '1234').slice(-4)}`;
    return {
      ...rec,
      loginUsername: defaultUsername,
      loginPassword: defaultPassword,
    };
  });
}

function getCustomSoilTypes(): string[] {
  const raw = devDb.getRawData() as any;
  if (!raw.customSoilTypes || !Array.isArray(raw.customSoilTypes)) {
    raw.customSoilTypes = [];
  }
  return raw.customSoilTypes;
}

function saveCustomSoilType(soilName: string): string[] {
  const cleaned = String(soilName || '').trim();
  if (!cleaned || cleaned.toLowerCase() === 'other') return getCustomSoilTypes();
  const raw = devDb.getRawData() as any;
  const list = getCustomSoilTypes();
  if (!list.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
    list.unshift(cleaned);
    raw.customSoilTypes = list;
    saveToSharedDisk();
  }
  return list;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id') || searchParams.get('code');
    const forUser = searchParams.get('forUser');
    const userId = (searchParams.get('userId') || '').trim();
    const mobile = (searchParams.get('mobile') || '').replace(/\D/g, '').slice(-10);
    const email = (searchParams.get('email') || '').trim().toLowerCase();
    const search = (searchParams.get('search') || '').trim().toLowerCase();
    const crop = searchParams.get('crop');

    let records = attachAccountPasswordsToRecords(getPopFormsList());
    const farmerAccounts = getFarmerLoginAccounts();
    const raw = devDb.getRawData() as any;
    const lastBackendUpdatedId = raw.lastBackendUpdatedPopId || null;
    const lastBackendUpdatedRecord = lastBackendUpdatedId
      ? records.find((r) => r.id === lastBackendUpdatedId) || null
      : null;

    // Check if the logged-in user has filled data earlier
    if (forUser === '1') {
      const username = (searchParams.get('username') || '').trim().toLowerCase();
      if (!userId && !mobile && !email && !username) {
        return NextResponse.json({
          success: true,
          record: null,
          matchedUserRecord: null,
          lastBackendUpdatedId: null,
          lastBackendUpdatedRecord: null,
          customSoilTypes: getCustomSoilTypes(),
          farmerAccounts,
        });
      }

      const found = records.find((r) => {
        if (userId && r.userId && r.userId === userId) return true;
        const recMobile = (r.mobileNumber || '').replace(/\D/g, '').slice(-10);
        if (mobile && recMobile && recMobile === mobile) return true;
        if (email && r.emailId && r.emailId.toLowerCase() === email) return true;
        if (username && username.length >= 3) {
          const recName = (r.name || '').trim().toLowerCase();
          const recLoginUser = (r.loginUsername || '').trim().toLowerCase();
          const recEmailPrefix = (r.emailId || '').trim().toLowerCase().split('@')[0];
          if (recName === username || recLoginUser === username || recEmailPrefix === username) {
            return true;
          }
        }
        return false;
      });

      const globalPopTableEnabled =
        raw.globalPopTableEnabled !== undefined ? Boolean(raw.globalPopTableEnabled) : true;
      const effectiveRecord = found
        ? {
            ...found,
            isPopTableEnabled:
              found.isPopTableEnabled !== undefined
                ? Boolean(found.isPopTableEnabled)
                : globalPopTableEnabled,
          }
        : null;

      return NextResponse.json({
        success: true,
        globalPopTableEnabled,
        record: effectiveRecord,
        matchedUserRecord: found || null,
        lastBackendUpdatedId: found ? found.id : null,
        lastBackendUpdatedRecord: effectiveRecord,
        customSoilTypes: getCustomSoilTypes(),
        farmerAccounts,
      });
    }

    if (id) {
      const found = records.find(
        (r) => r.id === id || r.trackingCode === id || r.slNo === id || r.farmerId === id
      );
      if (!found) {
        return NextResponse.json({ success: false, error: 'Record not found' }, { status: 404 });
      }
      return NextResponse.json({ success: true, record: found, farmerAccounts });
    }

    if (search) {
      records = records.filter(
        (r) =>
          (r.name || '').toLowerCase().includes(search) ||
          (r.mobileNumber || '').toLowerCase().includes(search) ||
          (r.loginUsername || '').toLowerCase().includes(search) ||
          (r.loginPassword || '').toLowerCase().includes(search) ||
          (r.crop || '').toLowerCase().includes(search) ||
          (r.farmerId || '').toLowerCase().includes(search) ||
          (r.trackingCode || '').toLowerCase().includes(search) ||
          (r.villagePanchayat || '').toLowerCase().includes(search) ||
          (r.district || '').toLowerCase().includes(search)
      );
    }

    if (crop && crop !== 'All') {
      records = records.filter((r) => (r.crop || '').toLowerCase() === crop.toLowerCase());
    }

    const globalPopTableEnabled =
      raw.globalPopTableEnabled !== undefined ? Boolean(raw.globalPopTableEnabled) : true;

    return NextResponse.json({
      success: true,
      total: records.length,
      globalPopTableEnabled,
      records,
      farmerAccounts,
      customSoilTypes: getCustomSoilTypes(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const data = await request.json();

    // Quick endpoint to store a newly entered custom soil type from the 1st row of the Soil Type dropdown
    if (data.action === 'ADD_SOIL_TYPE' && data.soilType) {
      const updatedSoilTypes = saveCustomSoilType(data.soilType);
      return NextResponse.json({
        success: true,
        message: `Saved custom soil type "${data.soilType}" successfully.`,
        customSoilTypes: updatedSoilTypes,
      });
    }

    // Quick endpoint to toggle POP Activity Schedule Table enabled/disabled status
    if (data.action === 'TOGGLE_POP_TABLE') {
      const raw = devDb.getRawData() as any;
      const records = getPopFormsList();
      raw.globalPopTableEnabled = Boolean(data.isPopTableEnabled);
      if (data.recordId) {
        const rIdx = records.findIndex((r) => r.id === data.recordId);
        if (rIdx >= 0) {
          records[rIdx].isPopTableEnabled = Boolean(data.isPopTableEnabled);
        }
      }
      saveToSharedDisk();
      return NextResponse.json({
        success: true,
        globalPopTableEnabled: raw.globalPopTableEnabled,
      });
    }

    // Quick endpoint to toggle Agrimart Products & Services Purchase History Ledger enabled/disabled status
    if (data.action === 'TOGGLE_PURCHASE_LEDGER') {
      const raw = devDb.getRawData() as any;
      const records = getPopFormsList();
      raw.globalPurchaseHistoryEnabled = Boolean(data.isPurchaseHistoryEnabled);
      if (data.recordId) {
        const rIdx = records.findIndex((r) => r.id === data.recordId);
        if (rIdx >= 0) {
          records[rIdx].isPurchaseHistoryEnabled = Boolean(data.isPurchaseHistoryEnabled);
        }
      }
      saveToSharedDisk();
      return NextResponse.json({
        success: true,
        globalPurchaseHistoryEnabled: raw.globalPurchaseHistoryEnabled,
      });
    }

    // Endpoint to authenticate or register a Farmer Login Account (Phone Number or Username + Password)
    // and store the password so it is visible to the Admin in Backend
    if (data.action === 'AUTH_FARMER_ACCOUNT') {
      const rawIdentifier = String(data.identifier || '').trim();
      const rawPassword = String(data.password || '').trim();
      const submitType = data.submitType === 'signin' ? 'signin' : 'login';
      const rawFullName = String(data.fullName || '').trim();

      if (!rawIdentifier || !rawPassword) {
        return NextResponse.json(
          { success: false, error: 'Phone Number / Username and Password are required.' },
          { status: 400 }
        );
      }

      const digitsOnly = rawIdentifier.replace(/\D/g, '');
      const isPhoneIdentifier =
        digitsOnly.length === 10 && /^\d+$/.test(rawIdentifier.replace(/[\s+-]/g, ''));
      const cleanPhone = isPhoneIdentifier ? digitsOnly.slice(-10) : '';
      const lowerId = rawIdentifier.toLowerCase();

      const accounts = getFarmerLoginAccounts();
      const records = getPopFormsList();

      const matchedAcc = accounts.find(
        (a) =>
          (cleanPhone && a.mobile === cleanPhone) ||
          a.username.toLowerCase() === lowerId ||
          a.name.toLowerCase() === lowerId
      );

      const matchedPop = records.find((r) => {
        const recPhone = (r.mobileNumber || '').replace(/\D/g, '').slice(-10);
        if (cleanPhone && recPhone === cleanPhone) return true;
        if ((r.name || '').trim().toLowerCase() === lowerId) return true;
        if ((r.loginUsername || '').trim().toLowerCase() === lowerId) return true;
        if ((r.emailId || '').trim().toLowerCase().split('@')[0] === lowerId) return true;
        return false;
      });

      if (
        submitType === 'login' &&
        matchedAcc &&
        matchedAcc.password &&
        matchedAcc.password !== rawPassword
      ) {
        return NextResponse.json(
          { success: false, error: 'Invalid password for this Phone Number / Username.' },
          { status: 401 }
        );
      }

      const resolvedName =
        rawFullName ||
        matchedAcc?.name ||
        matchedPop?.name ||
        (isPhoneIdentifier ? `Farmer (${cleanPhone})` : rawIdentifier);
      const resolvedMobile = cleanPhone || matchedAcc?.mobile || matchedPop?.mobileNumber || '';
      const resolvedUsername = isPhoneIdentifier
        ? matchedAcc?.username || matchedPop?.loginUsername || cleanPhone
        : rawIdentifier;

      const savedAccount = upsertFarmerLoginAccount({
        id: matchedAcc?.id || matchedPop?.userId,
        username: resolvedUsername,
        name: resolvedName,
        mobile: resolvedMobile,
        password: rawPassword,
        email: matchedAcc?.email || matchedPop?.emailId || '',
      });

      // Also sync the loginUsername and loginPassword directly onto any matching POP form record
      const raw = devDb.getRawData() as any;
      if (Array.isArray(raw.popForms)) {
        raw.popForms = raw.popForms.map((rec: PopSubmissionRecord) => {
          const recPhone = (rec.mobileNumber || '').replace(/\D/g, '').slice(-10);
          if (
            (savedAccount.id && rec.userId === savedAccount.id) ||
            (resolvedMobile && recPhone === resolvedMobile) ||
            (rec.name || '').trim().toLowerCase() === resolvedName.toLowerCase()
          ) {
            return {
              ...rec,
              userId: rec.userId || savedAccount.id,
              loginUsername: savedAccount.username,
              loginPassword: savedAccount.password,
            };
          }
          return rec;
        });
      }

      saveToSharedDisk();

      return NextResponse.json({
        success: true,
        account: savedAccount,
        farmerAccounts: getFarmerLoginAccounts(),
      });
    }

    const raw = devDb.getRawData() as any;
    const records = getPopFormsList();
    const now = new Date().toISOString();

    if (data.soilType) {
      saveCustomSoilType(data.soilType);
    }

    const existingIdx = records.findIndex(
      (r) =>
        (data.id && r.id === data.id) ||
        (data.userId && r.userId && r.userId === String(data.userId).trim() && r.isUserSubmitted)
    );

    const otherMobiles = records
      .filter((_, idx) => idx !== existingIdx)
      .map((r) => r.mobileNumber)
      .filter(Boolean);

    const phoneValidation = validatePhoneNumber(data.mobileNumber, otherMobiles);
    if (!phoneValidation.valid) {
      return NextResponse.json({ success: false, error: phoneValidation.error }, { status: 400 });
    }

    const emailValidation = validateEmailOptional(data.emailId);
    if (!emailValidation.valid) {
      return NextResponse.json({ success: false, error: emailValidation.error }, { status: 400 });
    }

    const pinValidation = validatePinCodeOptional(data.pinCode);
    if (!pinValidation.valid) {
      return NextResponse.json({ success: false, error: pinValidation.error }, { status: 400 });
    }

    const trackingCode =
      data.slNo || data.trackingCode || `CDF-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const farmerId = String(data.farmerId || '').trim();

    const syncedAccount = upsertFarmerLoginAccount({
      id: data.userId ? String(data.userId).trim() : undefined,
      username:
        data.loginUsername ||
        (emailValidation.cleaned ? emailValidation.cleaned.split('@')[0] : '') ||
        phoneValidation.cleaned!,
      name: String(data.name || '').trim(),
      mobile: phoneValidation.cleaned!,
      password: data.loginPassword ? String(data.loginPassword).trim() : undefined,
      email: emailValidation.cleaned || '',
    });

    const newRecord: PopSubmissionRecord = {
      id: data.id || `pop-${Date.now()}`,
      userId: data.userId ? String(data.userId).trim() : syncedAccount.id,
      isUserSubmitted: true,
      loginUsername: syncedAccount.username,
      loginPassword: syncedAccount.password,
      trackingCode,
      slNo: trackingCode,
      farmerId,
      name: String(data.name || '').trim(),
      mobileNumber: phoneValidation.cleaned!,
      emailId: emailValidation.cleaned || '',
      date: String(data.date || '').trim(),
      surveyNumber: String(data.surveyNumber || '').trim(),
      address: String(data.address || '').trim(),
      pinCode: pinValidation.cleaned!,
      villagePanchayat: String(data.villagePanchayat || '').trim(),
      taluk: String(data.taluk || '').trim(),
      district: String(data.district || '').trim(),
      state: String(data.state || '').trim(),
      language: String(data.language || '').trim(),
      jobWorkLocation: String(data.jobWorkLocation || '').trim(),
      acres: String(data.acres || '').trim(),
      soilType: String(data.soilType || '').trim(),
      irrigationType: String(data.irrigationType || '').trim(),
      waterSource: String(data.waterSource || '').trim(),
      cropType: String(data.cropType || '').trim(),
      crop: String(data.crop || '').trim(),
      variety: String(data.variety || '').trim(),
      plantingDate: String(data.plantingDate || '').trim(),
      cropAge: String(data.cropAge || '').trim(),
      cropAcreage: String(data.cropAcreage || '').trim(),
      gpsLocation: String(data.gpsLocation || '').trim(),
      gpsLatitude: data.gpsLatitude !== undefined && data.gpsLatitude !== '' ? Number(data.gpsLatitude) : undefined,
      gpsLongitude: data.gpsLongitude !== undefined && data.gpsLongitude !== '' ? Number(data.gpsLongitude) : undefined,
      gpsAccuracy: data.gpsAccuracy !== undefined && data.gpsAccuracy !== '' ? Number(data.gpsAccuracy) : undefined,
      plantCount: String(data.plantCount || '').trim(),
      spacing: String(data.spacing || '').trim(),
      currentCropStage: String(data.currentCropStage || data.cropStage || '').trim(),
      additionalCrops: Array.isArray(data.additionalCrops) ? data.additionalCrops : [],
      cropCycleDays: String(data.cropCycleDays || '').trim(),
      cropStage: String(data.cropStage || '').trim(),
      mainRequirement: String(data.mainRequirement || '').trim(),
      problemType: String(data.problemType || '').trim(),
      serviceAvailability: String(data.serviceAvailability || '').trim(),
      solutionType: String(data.solutionType || '').trim(),
      applicationMethod: String(data.applicationMethod || '').trim(),
      serviceType: String(data.serviceType || '').trim(),
      farmMaterial: String(data.farmMaterial || '').trim(),
      equipment: String(data.equipment || '').trim(),
      harvestPlanning: String(data.harvestPlanning || '').trim(),
      packagingType: String(data.packagingType || '').trim(),
      // Tab 2: Farmer Lifecycle fields
      visitDate: String(data.visitDate || '').trim(),
      advisorName: String(data.advisorName || '').trim(),
      visitCropStage: String(data.visitCropStage || '').trim(),
      cropObservations: String(data.cropObservations || '').trim(),
      visitRecommendations: String(data.visitRecommendations || '').trim(),
      visitApplicationType: String(data.visitApplicationType || '').trim(),
      farmerFeedback: String(data.farmerFeedback || '').trim(),
      visitPhotographs: String(data.visitPhotographs || '').trim(),
      nextFollowUpDate: String(data.nextFollowUpDate || '').trim(),
      farmerPracticeActivity: String(data.farmerPracticeActivity || '').trim(),
      farmerPracticeNotes: String(data.farmerPracticeNotes || '').trim(),
      farmerPracticeDate: String(data.farmerPracticeDate || '').trim(),
      problemFieldPhotos: String(data.problemFieldPhotos || '').trim(),
      problemSymptoms: String(data.problemSymptoms || '').trim(),
      problemSeverity: String(data.problemSeverity || '').trim(),
      problemActionsTaken: String(data.problemActionsTaken || '').trim(),
      problemResolved: String(data.problemResolved || '').trim(),
      waterAvailability: String(data.waterAvailability || '').trim(),
      irrigationSchedules: String(data.irrigationSchedules || '').trim(),
      rainfallAlert: String(data.rainfallAlert || '').trim(),
      heatAlert: String(data.heatAlert || '').trim(),
      weatherAlerts: String(data.weatherAlerts || '').trim(),
      soilTestReport: String(data.soilTestReport || '').trim(),
      soilReportFileName:
        data.soilReportFileName !== undefined && String(data.soilReportFileName).trim() !== ''
          ? String(data.soilReportFileName).trim()
          : existingIdx >= 0
          ? records[existingIdx].soilReportFileName || ''
          : '',
      soilReportFileData:
        data.soilReportFileData !== undefined && String(data.soilReportFileData).trim() !== ''
          ? String(data.soilReportFileData).trim()
          : existingIdx >= 0
          ? records[existingIdx].soilReportFileData || ''
          : '',
      nutrientRecommendations: String(data.nutrientRecommendations || '').trim(),
      fertilizerHistory: String(data.fertilizerHistory || '').trim(),
      nextSoilTestDate: String(data.nextSoilTestDate || '').trim(),
      harvestingDate: String(data.harvestingDate || '').trim(),
      harvestedQuantity: String(data.harvestedQuantity || '').trim(),
      sellingPrice: String(data.sellingPrice || '').trim(),
      buyerName: String(data.buyerName || '').trim(),
      marketExpenses: String(data.marketExpenses || '').trim(),
      cropWiseReturns: String(data.cropWiseReturns || '').trim(),
      localMarketPriceInfo: String(data.localMarketPriceInfo || '').trim(),
      harvestPicking: String(data.harvestPicking || '').trim(),
      whatsappConsent: String(data.whatsappConsent || '').trim(),
      advisoryMessages: String(data.advisoryMessages || '').trim(),
      trainingAttendance: String(data.trainingAttendance || '').trim(),
      communicationReminders: String(data.communicationReminders || '').trim(),
      schemeInformation: String(data.schemeInformation || '').trim(),
      pendingActions: String(data.pendingActions || '').trim(),
      problemSummary:
        data.problemSummary !== undefined && String(data.problemSummary).trim() !== ''
          ? String(data.problemSummary).trim()
          : existingIdx >= 0
          ? records[existingIdx].problemSummary || ''
          : '',
      solutionSummary:
        data.solutionSummary !== undefined && String(data.solutionSummary).trim() !== ''
          ? String(data.solutionSummary).trim()
          : existingIdx >= 0
          ? records[existingIdx].solutionSummary || ''
          : '',
      stageRecommendedDate:
        data.stageRecommendedDate !== undefined && String(data.stageRecommendedDate).trim() !== ''
          ? String(data.stageRecommendedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].stageRecommendedDate || ''
          : '',
      stageAppliedDate:
        data.stageAppliedDate !== undefined && String(data.stageAppliedDate).trim() !== ''
          ? String(data.stageAppliedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].stageAppliedDate || ''
          : '',
      progressRecommendedDate:
        data.progressRecommendedDate !== undefined && String(data.progressRecommendedDate).trim() !== ''
          ? String(data.progressRecommendedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].progressRecommendedDate || ''
          : '',
      progressAppliedDate:
        data.progressAppliedDate !== undefined && String(data.progressAppliedDate).trim() !== ''
          ? String(data.progressAppliedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].progressAppliedDate || ''
          : '',
      advisoryRecommendedDate:
        data.advisoryRecommendedDate !== undefined && String(data.advisoryRecommendedDate).trim() !== ''
          ? String(data.advisoryRecommendedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].advisoryRecommendedDate || ''
          : '',
      advisoryAppliedDate:
        data.advisoryAppliedDate !== undefined && String(data.advisoryAppliedDate).trim() !== ''
          ? String(data.advisoryAppliedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].advisoryAppliedDate || ''
          : '',
      practiceRecommendedDate:
        data.practiceRecommendedDate !== undefined && String(data.practiceRecommendedDate).trim() !== ''
          ? String(data.practiceRecommendedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].practiceRecommendedDate || ''
          : '',
      practiceAppliedDate:
        data.practiceAppliedDate !== undefined && String(data.practiceAppliedDate).trim() !== ''
          ? String(data.practiceAppliedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].practiceAppliedDate || ''
          : '',
      pestRecommendedDate:
        data.pestRecommendedDate !== undefined && String(data.pestRecommendedDate).trim() !== ''
          ? String(data.pestRecommendedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].pestRecommendedDate || ''
          : '',
      pestAppliedDate:
        data.pestAppliedDate !== undefined && String(data.pestAppliedDate).trim() !== ''
          ? String(data.pestAppliedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].pestAppliedDate || ''
          : '',
      irrigationRecommendedDate:
        data.irrigationRecommendedDate !== undefined && String(data.irrigationRecommendedDate).trim() !== ''
          ? String(data.irrigationRecommendedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].irrigationRecommendedDate || ''
          : '',
      irrigationAppliedDate:
        data.irrigationAppliedDate !== undefined && String(data.irrigationAppliedDate).trim() !== ''
          ? String(data.irrigationAppliedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].irrigationAppliedDate || ''
          : '',
      soilRecommendedDate:
        data.soilRecommendedDate !== undefined && String(data.soilRecommendedDate).trim() !== ''
          ? String(data.soilRecommendedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].soilRecommendedDate || ''
          : '',
      soilAppliedDate:
        data.soilAppliedDate !== undefined && String(data.soilAppliedDate).trim() !== ''
          ? String(data.soilAppliedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].soilAppliedDate || ''
          : '',
      harvestRecommendedDate:
        data.harvestRecommendedDate !== undefined && String(data.harvestRecommendedDate).trim() !== ''
          ? String(data.harvestRecommendedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].harvestRecommendedDate || ''
          : '',
      harvestAppliedDate:
        data.harvestAppliedDate !== undefined && String(data.harvestAppliedDate).trim() !== ''
          ? String(data.harvestAppliedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].harvestAppliedDate || ''
          : '',
      communicationRecommendedDate:
        data.communicationRecommendedDate !== undefined && String(data.communicationRecommendedDate).trim() !== ''
          ? String(data.communicationRecommendedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].communicationRecommendedDate || ''
          : '',
      communicationAppliedDate:
        data.communicationAppliedDate !== undefined && String(data.communicationAppliedDate).trim() !== ''
          ? String(data.communicationAppliedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].communicationAppliedDate || ''
          : '',
      yieldRecommendedDate:
        data.yieldRecommendedDate !== undefined && String(data.yieldRecommendedDate).trim() !== ''
          ? String(data.yieldRecommendedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].yieldRecommendedDate || ''
          : '',
      yieldAppliedDate:
        data.yieldAppliedDate !== undefined && String(data.yieldAppliedDate).trim() !== ''
          ? String(data.yieldAppliedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].yieldAppliedDate || ''
          : '',
      solutionRecommendedDate:
        data.solutionRecommendedDate !== undefined && String(data.solutionRecommendedDate).trim() !== ''
          ? String(data.solutionRecommendedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].solutionRecommendedDate || ''
          : '',
      solutionAppliedDate:
        data.solutionAppliedDate !== undefined && String(data.solutionAppliedDate).trim() !== ''
          ? String(data.solutionAppliedDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].solutionAppliedDate || ''
          : '',
      totalPurchaseCount:
        data.totalPurchaseCount !== undefined && String(data.totalPurchaseCount).trim() !== ''
          ? String(data.totalPurchaseCount).trim()
          : existingIdx >= 0
          ? records[existingIdx].totalPurchaseCount || ''
          : '',
      productsPurchaseCount:
        data.productsPurchaseCount !== undefined && String(data.productsPurchaseCount).trim() !== ''
          ? String(data.productsPurchaseCount).trim()
          : existingIdx >= 0
          ? records[existingIdx].productsPurchaseCount || ''
          : '',
      servicesPurchaseCount:
        data.servicesPurchaseCount !== undefined && String(data.servicesPurchaseCount).trim() !== ''
          ? String(data.servicesPurchaseCount).trim()
          : existingIdx >= 0
          ? records[existingIdx].servicesPurchaseCount || ''
          : '',
      lifetimePurchaseValue:
        data.lifetimePurchaseValue !== undefined && String(data.lifetimePurchaseValue).trim() !== ''
          ? String(data.lifetimePurchaseValue).trim()
          : existingIdx >= 0
          ? records[existingIdx].lifetimePurchaseValue || ''
          : '',
      farmerEngagementLevel:
        data.farmerEngagementLevel !== undefined && String(data.farmerEngagementLevel).trim() !== ''
          ? String(data.farmerEngagementLevel).trim()
          : existingIdx >= 0
          ? records[existingIdx].farmerEngagementLevel || ''
          : '',
      lastPurchaseDate:
        data.lastPurchaseDate !== undefined && String(data.lastPurchaseDate).trim() !== ''
          ? String(data.lastPurchaseDate).trim()
          : existingIdx >= 0
          ? records[existingIdx].lastPurchaseDate || ''
          : '',
      purchaseHistoryDetails:
        data.purchaseHistoryDetails !== undefined && String(data.purchaseHistoryDetails).trim() !== ''
          ? String(data.purchaseHistoryDetails).trim()
          : existingIdx >= 0
          ? records[existingIdx].purchaseHistoryDetails || ''
          : '',
      purchaseHistoryRecords: Array.isArray(data.purchaseHistoryRecords)
        ? data.purchaseHistoryRecords
        : existingIdx >= 0
        ? records[existingIdx].purchaseHistoryRecords || []
        : [],
      isPurchaseHistoryEnabled:
        data.isPurchaseHistoryEnabled !== undefined
          ? Boolean(data.isPurchaseHistoryEnabled)
          : existingIdx >= 0 && records[existingIdx].isPurchaseHistoryEnabled !== undefined
          ? Boolean(records[existingIdx].isPurchaseHistoryEnabled)
          : true,
      cropLifecycleMap:
        data.cropLifecycleMap && typeof data.cropLifecycleMap === 'object'
          ? data.cropLifecycleMap
          : existingIdx >= 0
          ? records[existingIdx].cropLifecycleMap || {}
          : {},
      cropExtraLifecycleStagesMap:
        data.cropExtraLifecycleStagesMap && typeof data.cropExtraLifecycleStagesMap === 'object'
          ? data.cropExtraLifecycleStagesMap
          : existingIdx >= 0
          ? records[existingIdx].cropExtraLifecycleStagesMap || {}
          : {},
      vleFpoNo: String(data.vleFpoNo || '').trim(),
      distanceFromVle: String(data.distanceFromVle || '').trim(),
      schedule: Array.isArray(data.schedule) ? data.schedule : [],
      isPopTableEnabled: data.isPopTableEnabled !== undefined ? Boolean(data.isPopTableEnabled) : true,
      status: data.status || 'SUBMITTED',
      submittedAt: data.submittedAt || now,
      updatedAt: now,
    };

    if (data.isPopTableEnabled !== undefined) {
      raw.globalPopTableEnabled = Boolean(data.isPopTableEnabled);
    }

    if (existingIdx >= 0) {
      records[existingIdx] = {
        ...records[existingIdx],
        ...newRecord,
        id: records[existingIdx].id,
      };
      if (data.fromBackend) {
        raw.lastBackendUpdatedPopId = records[existingIdx].id;
      }
    } else {
      records.unshift(newRecord);
      if (data.fromBackend) {
        raw.lastBackendUpdatedPopId = newRecord.id;
      }
    }
    raw.popForms = records;

    // Also synchronize into Procurement Farmer Profiles so they appear in Active Farmer Profiles too
    if (Array.isArray(raw.farmerProfiles) && newRecord.name) {
      const existingFarmerIdx = raw.farmerProfiles.findIndex(
        (fp: any) =>
          (fp.mobile && fp.mobile.replace(/\D/g, '').slice(-10) === newRecord.mobileNumber.replace(/\D/g, '').slice(-10)) ||
          fp.farmerName?.toLowerCase() === newRecord.name.toLowerCase()
      );
      const numericAcres = parseFloat(newRecord.acres) || 3.5;
      if (existingFarmerIdx >= 0) {
        const currentCrops = Array.isArray(raw.farmerProfiles[existingFarmerIdx].primaryCrops)
          ? raw.farmerProfiles[existingFarmerIdx].primaryCrops
          : [];
        if (!currentCrops.includes(newRecord.crop)) {
          currentCrops.unshift(newRecord.crop);
        }
        raw.farmerProfiles[existingFarmerIdx] = {
          ...raw.farmerProfiles[existingFarmerIdx],
          farmerName: newRecord.name,
          mobile: newRecord.mobileNumber,
          village: newRecord.villagePanchayat || raw.farmerProfiles[existingFarmerIdx].village,
          taluk: newRecord.taluk || raw.farmerProfiles[existingFarmerIdx].taluk,
          district: newRecord.district || raw.farmerProfiles[existingFarmerIdx].district,
          totalAcreage: numericAcres,
          soilType: newRecord.soilType || raw.farmerProfiles[existingFarmerIdx].soilType,
          primaryCrops: currentCrops,
          sowingDate: newRecord.plantingDate || raw.farmerProfiles[existingFarmerIdx].sowingDate,
          expectedHarvestDate: newRecord.harvestingDate || raw.farmerProfiles[existingFarmerIdx].expectedHarvestDate,
          notes: `POP Registered (${newRecord.trackingCode}): ${newRecord.problemType} -> ${newRecord.solutionType}`,
        };
      } else {
        raw.farmerProfiles.unshift({
          id: `fp-${Date.now()}`,
          farmerName: newRecord.name,
          mobile: newRecord.mobileNumber,
          village: newRecord.villagePanchayat || 'Koppa',
          taluk: newRecord.taluk || 'Maddur',
          district: newRecord.district || 'Mandya',
          totalAcreage: numericAcres,
          soilType: newRecord.soilType || 'Red Sandy Loam',
          primaryCrops: [newRecord.crop],
          currentCropStage: 'TILLERING_VEGETATIVE',
          sowingDate: newRecord.plantingDate || now.split('T')[0],
          expectedHarvestDate: newRecord.harvestingDate || '2026-12-30',
          totalSpend: 0,
          successfulOrdersCount: 1,
          assignedAgronomist: 'Dr. Anand Nadagouda',
          notes: `POP Registered (${newRecord.trackingCode}): ${newRecord.problemType} -> ${newRecord.solutionType}`,
        });
      }
    }

    saveToSharedDisk();

    return NextResponse.json({
      success: true,
      message: 'Farmer Data Form & Package of Practice (POP) saved to Procurement Command successfully.',
      trackingCode,
      record: newRecord,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to submit form' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const raw = devDb.getRawData() as any;
    const records = getPopFormsList();
    const now = new Date().toISOString();

    const targetId = body.id || body.trackingCode || body.slNo;
    if (!targetId) {
      return NextResponse.json(
        { success: false, error: 'Record ID is required for update' },
        { status: 400 }
      );
    }

    const idx = records.findIndex(
      (r) => r.id === targetId || r.trackingCode === targetId || r.slNo === targetId
    );
    if (idx < 0) {
      return NextResponse.json(
        { success: false, error: 'Farmer Data Form record not found' },
        { status: 404 }
      );
    }

    if (body.mobileNumber !== undefined) {
      const otherMobiles = records
        .filter((_, i) => i !== idx)
        .map((r) => r.mobileNumber)
        .filter(Boolean);
      const phoneValidation = validatePhoneNumber(body.mobileNumber, otherMobiles);
      if (!phoneValidation.valid) {
        return NextResponse.json({ success: false, error: phoneValidation.error }, { status: 400 });
      }
      body.mobileNumber = phoneValidation.cleaned;
    }

    if (body.emailId !== undefined) {
      const emailValidation = validateEmailOptional(body.emailId);
      if (!emailValidation.valid) {
        return NextResponse.json({ success: false, error: emailValidation.error }, { status: 400 });
      }
      body.emailId = emailValidation.cleaned || '';
    }

    if (body.pinCode !== undefined) {
      const pinValidation = validatePinCode(body.pinCode);
      if (!pinValidation.valid) {
        return NextResponse.json({ success: false, error: pinValidation.error }, { status: 400 });
      }
      body.pinCode = pinValidation.cleaned;
    }

    const updatedFarmerAccount = upsertFarmerLoginAccount({
      id: body.userId || records[idx].userId,
      username:
        body.loginUsername !== undefined
          ? String(body.loginUsername).trim()
          : records[idx].loginUsername || body.mobileNumber || records[idx].mobileNumber,
      name: body.name !== undefined ? String(body.name).trim() : records[idx].name,
      mobile: body.mobileNumber !== undefined ? body.mobileNumber : records[idx].mobileNumber,
      password:
        body.loginPassword !== undefined && String(body.loginPassword).trim() !== ''
          ? String(body.loginPassword).trim()
          : records[idx].loginPassword,
      email: body.emailId !== undefined ? body.emailId : records[idx].emailId,
    });

    records[idx] = {
      ...records[idx],
      ...body,
      isPopTableEnabled:
        body.isPopTableEnabled !== undefined
          ? Boolean(body.isPopTableEnabled)
          : records[idx].isPopTableEnabled !== undefined
          ? records[idx].isPopTableEnabled
          : true,
      loginUsername: updatedFarmerAccount.username,
      loginPassword: updatedFarmerAccount.password,
      isUserSubmitted: true,
      updatedAt: now,
    };

    if (body.isPopTableEnabled !== undefined) {
      raw.globalPopTableEnabled = Boolean(body.isPopTableEnabled);
    }

    raw.popForms = records;
    raw.lastBackendUpdatedPopId = records[idx].id;

    // Also synchronize updated customer details into Procurement Farmer Profiles
    const updatedRec = records[idx];
    if (Array.isArray(raw.farmerProfiles) && updatedRec.name) {
      const existingFarmerIdx = raw.farmerProfiles.findIndex(
        (fp: any) =>
          (fp.mobile &&
            fp.mobile.replace(/\D/g, '').slice(-10) ===
              (updatedRec.mobileNumber || '').replace(/\D/g, '').slice(-10)) ||
          fp.farmerName?.toLowerCase() === updatedRec.name.toLowerCase()
      );
      const numericAcres = parseFloat(updatedRec.acres) || 3.5;
      if (existingFarmerIdx >= 0) {
        const currentCrops = Array.isArray(raw.farmerProfiles[existingFarmerIdx].primaryCrops)
          ? raw.farmerProfiles[existingFarmerIdx].primaryCrops
          : [];
        if (updatedRec.crop && !currentCrops.includes(updatedRec.crop)) {
          currentCrops.unshift(updatedRec.crop);
        }
        raw.farmerProfiles[existingFarmerIdx] = {
          ...raw.farmerProfiles[existingFarmerIdx],
          farmerName: updatedRec.name,
          mobile: updatedRec.mobileNumber,
          village: updatedRec.villagePanchayat || raw.farmerProfiles[existingFarmerIdx].village,
          taluk: updatedRec.taluk || raw.farmerProfiles[existingFarmerIdx].taluk,
          district: updatedRec.district || raw.farmerProfiles[existingFarmerIdx].district,
          totalAcreage: numericAcres,
          soilType: updatedRec.soilType || raw.farmerProfiles[existingFarmerIdx].soilType,
          primaryCrops: currentCrops,
          sowingDate: updatedRec.plantingDate || raw.farmerProfiles[existingFarmerIdx].sowingDate,
          expectedHarvestDate: updatedRec.harvestingDate || raw.farmerProfiles[existingFarmerIdx].expectedHarvestDate,
          notes: `POP Updated (${updatedRec.trackingCode}): ${updatedRec.problemType} -> ${updatedRec.solutionType}`,
        };
      }
    }

    saveToSharedDisk();

    return NextResponse.json({
      success: true,
      record: records[idx],
      message: `Updated POP & Farmer Data Form for "${records[idx].name}" successfully.`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to update form' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const queryId = searchParams.get('id');
    let idsToDelete: string[] = [];

    if (queryId) {
      idsToDelete.push(queryId);
    } else {
      const body = await request.json().catch(() => ({}));
      if (body.id) idsToDelete.push(body.id);
      if (Array.isArray(body.ids)) idsToDelete.push(...body.ids);
    }

    if (idsToDelete.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No form ID provided to delete' },
        { status: 400 }
      );
    }

    const raw = devDb.getRawData() as any;
    const records = getPopFormsList();
    const remaining = records.filter(
      (r) => !idsToDelete.includes(r.id) && !idsToDelete.includes(r.trackingCode)
    );
    const deletedCount = records.length - remaining.length;

    raw.popForms = remaining;
    saveToSharedDisk();

    return NextResponse.json({
      success: true,
      deletedCount,
      message: `Deleted ${deletedCount} Farmer Data Form(s) successfully.`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to delete form' },
      { status: 500 }
    );
  }
}
