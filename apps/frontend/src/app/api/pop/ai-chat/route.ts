import { NextRequest, NextResponse } from 'next/server';
import { validatePhoneNumber, validatePinCode } from '@/lib/validation';

export interface PopQuestionSpec {
  key: string;
  label: string;
  section: 'Farmer Identity' | 'Farm Location & Land' | 'Crop Details' | 'Requirements & Services';
  mandatory: boolean;
  question: string;
  placeholder: string;
  options?: string[];
}

export const POP_CHAT_FLOW: PopQuestionSpec[] = [
  {
    key: 'name',
    label: 'Farmer Name',
    section: 'Farmer Identity',
    mandatory: true,
    question: 'What is the farmer’s full name?',
    placeholder: 'e.g. Ramesh Patil',
  },
  {
    key: 'mobileNumber',
    label: 'Mobile Number',
    section: 'Farmer Identity',
    mandatory: true,
    question: 'What is your 10-digit mobile number?',
    placeholder: 'e.g. 9845190812',
  },
  {
    key: 'pinCode',
    label: 'PIN Code',
    section: 'Farm Location & Land',
    mandatory: false,
    question: 'What is your farm’s 6-digit PIN code? I’ll auto-fill your village, taluk, and district from it.',
    placeholder: 'e.g. 581110 (or click Skip)',
    options: ['581110', '581106', '580026', '571401'],
  },
  {
    key: 'villagePanchayat',
    label: 'Village / Panchayat',
    section: 'Farm Location & Land',
    mandatory: false,
    question: 'Which village or panchayat is your farm located in?',
    placeholder: 'e.g. Koppa, Byadgi',
  },
  {
    key: 'district',
    label: 'District',
    section: 'Farm Location & Land',
    mandatory: false,
    question: 'Which district is your farm in?',
    placeholder: 'e.g. Haveri',
    options: ['Haveri', 'Dharwad', 'Belagavi', 'Davanagere', 'Mandya', 'Bengaluru Rural'],
  },
  {
    key: 'address',
    label: 'Farm Address / Survey No.',
    section: 'Farm Location & Land',
    mandatory: false,
    question: 'Would you like to add your farm address or survey number?',
    placeholder: 'e.g. Survey No. 142/2A, Main Canal Road',
  },
  {
    key: 'acres',
    label: 'Land Size (Acres)',
    section: 'Farm Location & Land',
    mandatory: false,
    question: 'How many acres of land are you cultivating?',
    placeholder: 'e.g. 5 acres',
    options: ['1 Acre', '2 Acres', '5 Acres', '10 Acres'],
  },
  {
    key: 'soilType',
    label: 'Soil Type',
    section: 'Farm Location & Land',
    mandatory: false,
    question: 'What type of soil do you have on this farm?',
    placeholder: 'e.g. Black Cotton Soil',
    options: ['Red Sandy Loam', 'Black Cotton Soil', 'Loamy Soil', 'Clay Soil', 'Alluvial Soil'],
  },
  {
    key: 'irrigationType',
    label: 'Irrigation Method',
    section: 'Farm Location & Land',
    mandatory: false,
    question: 'Which irrigation method do you use?',
    placeholder: 'e.g. Drip Irrigation',
    options: ['Drip Irrigation', 'Sprinkler Irrigation', 'Borewell / Tubewell', 'Canal / Surface', 'Rainfed'],
  },
  {
    key: 'crop',
    label: 'Primary Crop',
    section: 'Crop Details',
    mandatory: false,
    question: 'Which crop are you growing or planning to sow?',
    placeholder: 'e.g. Maize, Paddy, Tomato...',
    options: ['Maize', 'Paddy', 'Tomato', 'Turmeric', 'Chilli', 'Cotton', 'Sugarcane'],
  },
  {
    key: 'variety',
    label: 'Crop Variety / Hybrid',
    section: 'Crop Details',
    mandatory: false,
    question: 'Do you know the seed variety or hybrid name?',
    placeholder: 'e.g. Pioneer 3396, Arka Rakshak',
    options: ['Pioneer 3396', 'NK-6240', 'Arka Rakshak', 'Local / Not sure'],
  },
  {
    key: 'plantingDate',
    label: 'Planting / Sowing Date',
    section: 'Crop Details',
    mandatory: false,
    question: 'When did you sow or plan to sow this crop?',
    placeholder: 'e.g. 2026-10-15 or "Not sown yet"',
    options: ['Not sown yet', 'Sown this week', '2 weeks ago', '1 month ago'],
  },
  {
    key: 'cropStage',
    label: 'Current Crop Stage',
    section: 'Crop Details',
    mandatory: false,
    question: 'What is the current growth stage of your crop?',
    placeholder: 'e.g. Vegetative growth',
    options: ['Land preparation', 'Germination', 'Vegetative growth', 'Flowering', 'Fruit setting', 'Harvesting'],
  },
  {
    key: 'problemType',
    label: 'Pest / Disease / Weed Issue',
    section: 'Requirements & Services',
    mandatory: false,
    question: 'Are you facing any pest, disease, nutrient, or weed challenges right now?',
    placeholder: 'e.g. Fall Armyworm or No Current Issues',
    options: ['Fall Armyworm (FAW)', 'Leaf Blight / Fungal', 'Nutrient Deficiency', 'Weed Competition', 'No Current Issues'],
  },
  {
    key: 'mainRequirement',
    label: 'Main Requirement',
    section: 'Requirements & Services',
    mandatory: false,
    question: 'What is your main requirement from Agri-Mart?',
    placeholder: 'e.g. Balanced NPK Nutrition',
    options: ['Balanced NPK Nutrition', 'Pest & Disease Control', 'Weed Management', 'Mechanization / Harvesting', 'Full Crop Advisory'],
  },
  {
    key: 'farmMaterial',
    label: 'Materials / Inputs Needed',
    section: 'Requirements & Services',
    mandatory: false,
    question: 'Which farm materials or agri-inputs do you need?',
    placeholder: 'e.g. Certified Seeds, Bio-Fertilizers',
    options: ['Certified Seeds', 'Bio-Fertilizers & NPK', 'Crop Protection / Sprays', 'None'],
  },
  {
    key: 'equipment',
    label: 'Equipment / Rental Services',
    section: 'Requirements & Services',
    mandatory: false,
    question: 'Do you need any farm equipment, machinery, or rental services?',
    placeholder: 'e.g. Battery Boom Sprayer, Power Weeder',
    options: ['Battery Boom Sprayer', 'Power Weeder', 'Tractor Rotavator', 'Drone Spraying', 'None'],
  },
];

const ADD_CROP_STEPS = [
  {
    key: 'crop',
    label: 'Additional Crop Name',
    question: 'Which additional crop would you like to add to your farm profile?',
    placeholder: 'e.g. Tomato, Chilli, Onion...',
    options: ['Tomato', 'Paddy', 'Chilli', 'Turmeric', 'Cotton', 'Onion', 'Sugarcane'],
  },
  {
    key: 'variety',
    label: 'Crop Variety',
    question: 'What is the variety or hybrid name for this crop? (You can skip if unsure.)',
    placeholder: 'e.g. Arka Rakshak F1',
    options: ['Local / Not sure'],
  },
  {
    key: 'cropAcreage',
    label: 'Crop Acreage',
    question: 'How many acres is this crop planted on?',
    placeholder: 'e.g. 2 Acres',
    options: ['1 Acre', '2 Acres', '3 Acres', '5 Acres'],
  },
  {
    key: 'currentCropStage',
    label: 'Crop Stage',
    question: 'What is the current growth stage of this crop?',
    placeholder: 'e.g. Flowering',
    options: ['Land preparation', 'Germination', 'Vegetative growth', 'Flowering', 'Fruit setting', 'Harvesting'],
  },
];

const KNOWN_CROPS = [
  'Maize', 'Paddy', 'Tomato', 'Turmeric', 'Chilli', 'Cotton', 'Sugarcane',
  'Onion', 'Groundnut', 'Jowar', 'Ragi', 'Wheat', 'Potato', 'Soybean',
  'Banana', 'Pomegranate', 'Arecanut', 'Ginger', 'Grapes', 'Sunflower',
];
const KNOWN_SOILS = [
  'Red Sandy Loam', 'Black Cotton Soil', 'Loamy Soil', 'Clay Soil', 'Alluvial Soil', 'Laterite Soil',
];
const KNOWN_IRRIGATIONS = [
  'Drip Irrigation', 'Sprinkler Irrigation', 'Borewell / Tubewell', 'Canal / Surface', 'Rainfed',
];
const KNOWN_STAGES = [
  'Land preparation', 'Germination', 'Vegetative growth', 'Flowering', 'Fruit setting', 'Harvesting',
];

const KARNATAKA_PIN_PREFIX_MAP: Record<string, { district: string; taluk: string; village: string }> = {
  '580': { district: 'Dharwad', taluk: 'Hubballi', village: 'Hubballi' },
  '581': { district: 'Haveri', taluk: 'Haveri', village: 'Haveri' },
  '590': { district: 'Belagavi', taluk: 'Belagavi', village: 'Belagavi' },
  '591': { district: 'Belagavi', taluk: 'Gokak', village: 'Gokak' },
  '577': { district: 'Davanagere', taluk: 'Davanagere', village: 'Davanagere' },
  '570': { district: 'Mysuru', taluk: 'Mysuru', village: 'Mysuru' },
  '571': { district: 'Mandya', taluk: 'Mandya', village: 'Mandya' },
  '560': { district: 'Bengaluru Urban', taluk: 'Bengaluru North', village: 'Bengaluru' },
  '562': { district: 'Bengaluru Rural', taluk: 'Devanahalli', village: 'Devanahalli' },
  '575': { district: 'Dakshina Kannada', taluk: 'Mangaluru', village: 'Mangaluru' },
  '576': { district: 'Udupi', taluk: 'Udupi', village: 'Udupi' },
  '583': { district: 'Ballari', taluk: 'Ballari', village: 'Ballari' },
  '584': { district: 'Raichur', taluk: 'Raichur', village: 'Raichur' },
  '585': { district: 'Kalaburagi', taluk: 'Kalaburagi', village: 'Kalaburagi' },
  '586': { district: 'Vijayapura', taluk: 'Vijayapura', village: 'Vijayapura' },
  '587': { district: 'Bagalkot', taluk: 'Bagalkot', village: 'Bagalkot' },
};

const EXACT_PIN_MAP: Record<string, { district: string; taluk: string; village: string }> = {
  '581106': { district: 'Haveri', taluk: 'Byadgi', village: 'Byadgi' },
  '581110': { district: 'Haveri', taluk: 'Haveri', village: 'Haveri' },
  '581115': { district: 'Haveri', taluk: 'Ranebennur', village: 'Ranebennur' },
  '581118': { district: 'Haveri', taluk: 'Shiggaon', village: 'Shiggaon' },
  '581120': { district: 'Haveri', taluk: 'Savanur', village: 'Savanur' },
  '581148': { district: 'Haveri', taluk: 'Hirekerur', village: 'Hirekerur' },
  '580026': { district: 'Dharwad', taluk: 'Hubballi', village: 'Tarihal' },
  '580004': { district: 'Dharwad', taluk: 'Dharwad', village: 'Dharwad' },
  '571401': { district: 'Mandya', taluk: 'Mandya', village: 'Mandya' },
};

async function resolvePinCodeServer(
  pin: string
): Promise<{ village: string; taluk: string; district: string; state: string } | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2200);
    const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, {
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      const first = Array.isArray(json) ? json[0] : null;
      const postOffices: any[] = Array.isArray(first?.PostOffice) ? first.PostOffice : [];
      if (postOffices.length > 0) {
        const primary = postOffices[0];
        return {
          village: String(primary.Name || '').trim(),
          taluk:
            primary.Block && primary.Block !== 'NA'
              ? String(primary.Block).trim()
              : String(primary.Division || primary.District || '').trim(),
          district: String(primary.District || '').trim(),
          state: String(primary.State || 'Karnataka').trim(),
        };
      }
    }
  } catch {
    // fallback below
  }

  if (EXACT_PIN_MAP[pin]) {
    return { ...EXACT_PIN_MAP[pin], state: 'Karnataka' };
  }
  if (KARNATAKA_PIN_PREFIX_MAP[pin.slice(0, 3)]) {
    return { ...KARNATAKA_PIN_PREFIX_MAP[pin.slice(0, 3)], state: 'Karnataka' };
  }
  return null;
}

function isSkipIntent(text: string): boolean {
  const clean = text.trim().toLowerCase().replace(/[.!,?]+$/g, '');
  return [
    'skip', 'skip this', 'skip it', 'pass', 'next', 'next question',
    'leave it', 'leave blank', 'not now', 'later', "don't know", 'dont know',
    'no idea', 'na', 'n/a', '-', 'not sure',
  ].includes(clean);
}

function isBackIntent(text: string): boolean {
  const clean = text.trim().toLowerCase().replace(/[.!,?]+$/g, '');
  return ['back', 'go back', 'previous', 'prev', 'previous question', 'last question'].includes(clean);
}

function detectHelpQuestion(text: string): string | null {
  const clean = text.trim().toLowerCase();
  if (clean === 'help' || clean === '?' || clean.startsWith('how does this work')) {
    return 'I ask you one Package of Practice question at a time and save every answer automatically into your farm profile. Only **Farmer Name** and **Mobile Number** are mandatory — you can answer naturally or click **Skip** on any optional question, and review everything before saving.';
  }
  if (clean.includes('what is pop') || clean.includes('what is package of practice')) {
    return 'A **Package of Practice (POP)** is a university-verified, stage-by-stage crop advisory covering land preparation, sowing, nutrition, pest control, irrigation, and harvest planning tailored to your farm.';
  }
  if (clean.includes('why') && (clean.includes('mobile') || clean.includes('phone') || clean.includes('number'))) {
    return 'Your 10-digit mobile number links your Package of Practice to your Agri-Mart farmer profile so you receive tracking updates and crop advisories.';
  }
  if (clean.includes('why') && clean.includes('pin')) {
    return 'Your 6-digit PIN code lets me automatically fill your village, taluk, district, and state — plus match local weather and soil advisories. You can also skip it if you prefer.';
  }
  return null;
}

function detectEditIntent(text: string): { targetKey: string; newValue?: string } | null {
  const m = text.trim().match(/^(?:change|edit|update|fix|correct)\s+(?:my\s+)?([a-z\s/]+?)(?:\s+(?:to|as|is)\s+(.+))?$/i);
  if (!m) return null;
  const rawField = m[1].trim().toLowerCase();
  const newValue = m[2]?.trim();

  const aliasMap: Record<string, string> = {
    name: 'name',
    'farmer name': 'name',
    mobile: 'mobileNumber',
    phone: 'mobileNumber',
    'mobile number': 'mobileNumber',
    'phone number': 'mobileNumber',
    pin: 'pinCode',
    pincode: 'pinCode',
    'pin code': 'pinCode',
    village: 'villagePanchayat',
    panchayat: 'villagePanchayat',
    district: 'district',
    address: 'address',
    acres: 'acres',
    acre: 'acres',
    land: 'acres',
    'land size': 'acres',
    soil: 'soilType',
    'soil type': 'soilType',
    irrigation: 'irrigationType',
    crop: 'crop',
    'primary crop': 'crop',
    variety: 'variety',
    'planting date': 'plantingDate',
    'sowing date': 'plantingDate',
    stage: 'cropStage',
    'crop stage': 'cropStage',
    problem: 'problemType',
    requirement: 'mainRequirement',
    material: 'farmMaterial',
    materials: 'farmMaterial',
    equipment: 'equipment',
  };

  const targetKey = aliasMap[rawField];
  if (!targetKey) return null;
  return { targetKey, newValue };
}

function deterministicExtract(
  message: string,
  expectedKey: string,
  currentData: Record<string, any>,
  isDirectEdit = false
): { extracted: Record<string, string>; validationError?: string } {
  const text = message.trim();
  const lower = text.toLowerCase();
  const extracted: Record<string, string> = {};

  // 1. Opportunistically extract 10-digit mobile if present anywhere
  const mobMatch = text.match(/(?:\+91[\s-]*)?([6-9]\d{9})\b/);
  if (mobMatch) {
    const pCheck = validatePhoneNumber(mobMatch[1]);
    if (pCheck.valid && pCheck.cleaned) {
      extracted.mobileNumber = pCheck.cleaned;
    }
  }

  // 2. Opportunistically extract 6-digit PIN code
  const pinMatch = text.match(/\b([1-9]\d{5})\b/);
  if (pinMatch && (!mobMatch || !mobMatch[1].includes(pinMatch[1]))) {
    const pinCheck = validatePinCode(pinMatch[1]);
    if (pinCheck.valid && pinCheck.cleaned) {
      extracted.pinCode = pinCheck.cleaned;
    }
  }

  // 3. Opportunistically extract acres (e.g. "5 acres", "2.5 ac")
  const acresMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:acres?|ac)\b/);
  if (acresMatch) {
    extracted.acres = `${acresMatch[1]} Acres`;
  }

  // 4. Opportunistically match soil, irrigation, crop, stage
  for (const s of KNOWN_SOILS) {
    if (lower.includes(s.toLowerCase().split(' ')[0]) && (expectedKey === 'soilType' || lower.includes('soil') || lower.includes('loam') || lower.includes('cotton') || lower.includes('alluvial') || lower.includes('laterite'))) {
      extracted.soilType = s;
      break;
    }
  }
  for (const ir of KNOWN_IRRIGATIONS) {
    const token = ir.toLowerCase().split(' ')[0];
    if (lower.includes(token) && (expectedKey === 'irrigationType' || lower.includes('irrig') || token === 'drip' || token === 'sprinkler' || token === 'borewell' || token === 'rainfed')) {
      extracted.irrigationType = ir;
      break;
    }
  }
  for (const cr of KNOWN_CROPS) {
    const re = new RegExp(`\\b${cr.toLowerCase()}\\b`, 'i');
    if (re.test(text)) {
      extracted.crop = cr;
      break;
    }
  }
  for (const st of KNOWN_STAGES) {
    if (lower.includes(st.toLowerCase().split(' ')[0]) && (expectedKey === 'cropStage' || lower.includes('stage') || lower.includes('flowering') || lower.includes('germination') || lower.includes('vegetative') || lower.includes('harvesting'))) {
      extracted.cropStage = st;
      extracted.currentCropStage = st;
      break;
    }
  }

  // 5. Assign direct answer for the currently expected field if not yet extracted
  const shouldAssignDirect = !extracted[expectedKey] && (isDirectEdit || !String(currentData[expectedKey] || '').trim());
  if (shouldAssignDirect) {
    if (expectedKey === 'mobileNumber') {
      const pCheck = validatePhoneNumber(text);
      if (!pCheck.valid) {
        return {
          extracted,
          validationError: pCheck.error || 'Please enter a valid 10-digit mobile number starting with 6, 7, 8, or 9.',
        };
      }
      extracted.mobileNumber = pCheck.cleaned!;
    } else if (expectedKey === 'pinCode') {
      const pinCheck = validatePinCode(text);
      if (!pinCheck.valid) {
        return {
          extracted,
          validationError: `${pinCheck.error || 'Please enter a valid 6-digit PIN code.'} Or click **Skip** to enter your village manually.`,
        };
      }
      extracted.pinCode = pinCheck.cleaned!;
    } else if (expectedKey === 'name') {
      // Strip common intro phrases and trailing comma clauses if user sent multi-field sentence
      let cleanedName = text
        .replace(/^(hi|hello|namaskara|namaste|hey)[,!.\s]+/i, '')
        .replace(/^(my name is|i am|i'm|name is|this is|farmer name is)\s+/i, '')
        .split(/[,;]|(?:\band\b|\bfrom\b|\bmobile\b|\bphone\b|\bpin\b|\bacres?\b|\bgrowing\b)/i)[0]
        .trim();
      if (cleanedName.length < 2 || /^\d+$/.test(cleanedName)) {
        return {
          extracted,
          validationError: 'Farmer Name is required — please share your full name (at least 2 letters) so we can get started.',
        };
      }
      extracted.name = cleanedName;
    } else if (expectedKey === 'acres') {
      const numMatch = text.match(/(\d+(?:\.\d+)?)/);
      if (!numMatch) {
        return {
          extracted,
          validationError: 'Please enter the number of acres (for example, **2** or **5.5**), or click **Skip**.',
        };
      }
      extracted.acres = `${numMatch[1]} Acres`;
    } else if (expectedKey === 'cropStage') {
      extracted.cropStage = text;
      extracted.currentCropStage = text;
    } else {
      extracted[expectedKey] = text;
    }
  }

  if (extracted.acres && !currentData.cropAcreage && !extracted.cropAcreage) {
    extracted.cropAcreage = extracted.acres;
  }
  if (extracted.cropStage && !extracted.currentCropStage) {
    extracted.currentCropStage = extracted.cropStage;
  }

  return { extracted };
}

async function tryGeminiExtract(
  message: string,
  expectedKey: string,
  currentData: Record<string, any>
): Promise<Record<string, string> | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const prompt = `You are an agricultural Package of Practice conversational extraction assistant.
Current form state: ${JSON.stringify(currentData)}
Current question expected key: "${expectedKey}"
User message: ${JSON.stringify(message)}

Extract ONLY fields explicitly stated by the user into valid JSON with keys from:
["name","mobileNumber","pinCode","villagePanchayat","taluk","district","state","address","acres","soilType","irrigationType","crop","variety","plantingDate","cropStage","problemType","mainRequirement","farmMaterial","equipment"].
If the user did not state a field, omit that key. Return ONLY a raw JSON object (no markdown).`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1 },
        }),
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = await res.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function buildWarmAck(
  extracted: Record<string, string>,
  pinResolvedText?: string
): string {
  const keys = Object.keys(extracted).filter((k) => !['currentCropStage', 'cropAcreage', 'taluk', 'state'].includes(k));
  if (keys.length === 0) return '';

  if (pinResolvedText) {
    return pinResolvedText;
  }

  if (keys.length === 1) {
    const k = keys[0];
    const v = extracted[k];
    switch (k) {
      case 'name':
        return `Nice to meet you, **${v}**!`;
      case 'mobileNumber':
        return `Got your number (**${v}**).`;
      case 'pinCode':
        return `Noted PIN code **${v}**.`;
      case 'villagePanchayat':
        return `Got it — **${v}**.`;
      case 'district':
        return `Recorded **${v}** district.`;
      case 'address':
        return `Saved your farm address (**${v}**).`;
      case 'acres':
        return `Noted **${v}** of farmland.`;
      case 'soilType':
        return `Got it — **${v}**.`;
      case 'irrigationType':
        return `Noted **${v}**.`;
      case 'crop':
        return `**${v}** is a great choice — I’ve synced the **${v}** POP schedule for you!`;
      case 'variety':
        return `Noted variety **${v}**.`;
      case 'plantingDate':
        return `Recorded sowing timeline (**${v}**).`;
      case 'cropStage':
        return `Got it — crop is at the **${v}** stage.`;
      case 'problemType':
        return v.toLowerCase().includes('no ')
          ? `Glad to hear there are **no current issues**!`
          : `Noted **${v}** — we’ll tailor recommendations for this.`;
      case 'mainRequirement':
        return `Noted your main requirement: **${v}**.`;
      case 'farmMaterial':
        return `Recorded materials needed: **${v}**.`;
      case 'equipment':
        return `Noted equipment preference: **${v}**.`;
      default:
        return `Got it (**${v}**).`;
    }
  }

  const parts = keys
    .map((k) => {
      const spec = POP_CHAT_FLOW.find((f) => f.key === k);
      return spec ? `**${spec.label}**: ${extracted[k]}` : null;
    })
    .filter(Boolean);
  return parts.length > 0 ? `Got it! I captured ${parts.join(', ')}.` : '';
}

function getNextUnansweredStep(
  data: Record<string, any>,
  skippedKeys: string[]
): PopQuestionSpec | null {
  const skipped = new Set(skippedKeys);
  return (
    POP_CHAT_FLOW.find((step) => {
      const val = String(data[step.key] || '').trim();
      if (val) return false;
      if (!step.mandatory && skipped.has(step.key)) return false;
      return true;
    }) || null
  );
}

function computeProgress(data: Record<string, any>, skippedKeys: string[]) {
  const skipped = new Set(skippedKeys);
  const answeredCount = POP_CHAT_FLOW.filter((f) => Boolean(String(data[f.key] || '').trim())).length;
  const resolvedCount = POP_CHAT_FLOW.filter(
    (f) => Boolean(String(data[f.key] || '').trim()) || (!f.mandatory && skipped.has(f.key))
  ).length;
  const canSaveEarly =
    Boolean(String(data.name || '').trim()) &&
    validatePhoneNumber(String(data.mobileNumber || '').trim()).valid;
  return {
    answeredCount,
    resolvedCount,
    totalQuestions: POP_CHAT_FLOW.length,
    progressPercent: Math.round((resolvedCount / POP_CHAT_FLOW.length) * 100),
    canSaveEarly,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = String(body.action || 'CHAT').toUpperCase();
    const message = String(body.message || '').trim();
    const currentData: Record<string, any> = body.currentFormData || {};
    const requestedKey = String(body.currentStepKey || 'name');
    const editingKey: string | null = body.editingKey ? String(body.editingKey) : null;
    const skippedKeys: string[] = Array.isArray(body.skippedKeys) ? [...body.skippedKeys] : [];
    const addCropMode = Boolean(body.addCropMode);
    const addCropStepIndex = Number(body.addCropStepIndex || 0);
    const addCropDraft: Record<string, string> = body.addCropDraft || {};

    // =========================================================================
    // 1. START ADDING ANOTHER CROP
    // =========================================================================
    if (
      action === 'START_ADD_CROP' ||
      (!addCropMode &&
        requestedKey === 'done' &&
        /^(yes|add|add crop|add another crop|another crop|\+ add)/i.test(message))
    ) {
      const first = ADD_CROP_STEPS[0];
      const prog = computeProgress(currentData, skippedKeys);
      return NextResponse.json({
        success: true,
        extractedFields: {},
        capturedSummary: [],
        reply: `Sure! Let’s add another crop to your profile. ${first.question}`,
        nextRequiredKey: 'add_crop',
        currentQuestion: { ...first, section: 'Additional Crop', mandatory: false },
        skippedKeys,
        editingKey: null,
        addCropMode: true,
        addCropStepIndex: 0,
        addCropDraft: {},
        isComplete: false,
        quickOptions: first.options || [],
        ...prog,
      });
    }

    // =========================================================================
    // 2. MULTI-CROP MINI-LOOP
    // =========================================================================
    if (addCropMode) {
      const stepSpec = ADD_CROP_STEPS[addCropStepIndex] || ADD_CROP_STEPS[0];
      const nextDraft = { ...addCropDraft };

      if (action === 'CANCEL_ADD_CROP' || /^(cancel|stop|nevermind|done)$/i.test(message)) {
        const prog = computeProgress(currentData, skippedKeys);
        return NextResponse.json({
          success: true,
          extractedFields: {},
          capturedSummary: [],
          reply: 'No problem — cancelled adding an extra crop. Your Package of Practice summary is ready to review and save!',
          nextRequiredKey: 'done',
          currentQuestion: null,
          skippedKeys,
          editingKey: null,
          addCropMode: false,
          addCropStepIndex: 0,
          addCropDraft: {},
          isComplete: true,
          quickOptions: [],
          ...prog,
        });
      }

      if (action === 'SKIP' || isSkipIntent(message)) {
        if (stepSpec.key === 'crop') {
          const prog = computeProgress(currentData, skippedKeys);
          return NextResponse.json({
            success: true,
            extractedFields: {},
            capturedSummary: [],
            reply: 'No problem — skipped adding another crop. You can now review and save your Package of Practice!',
            nextRequiredKey: 'done',
            currentQuestion: null,
            skippedKeys,
            editingKey: null,
            addCropMode: false,
            addCropStepIndex: 0,
            addCropDraft: {},
            isComplete: true,
            quickOptions: [],
            ...prog,
          });
        }
        nextDraft[stepSpec.key] = '';
      } else {
        if (!message) {
          return NextResponse.json({ success: false, error: 'Message is required.' }, { status: 400 });
        }
        nextDraft[stepSpec.key] = message;
      }

      const nextIdx = addCropStepIndex + 1;
      if (nextIdx < ADD_CROP_STEPS.length) {
        const nextStep = ADD_CROP_STEPS[nextIdx];
        const ack = nextDraft[stepSpec.key]
          ? `Got it — **${nextDraft[stepSpec.key]}**. `
          : `Skipped **${stepSpec.label}**. `;
        const prog = computeProgress(currentData, skippedKeys);
        return NextResponse.json({
          success: true,
          extractedFields: {},
          capturedSummary: nextDraft[stepSpec.key]
            ? [{ key: stepSpec.key, label: stepSpec.label, value: nextDraft[stepSpec.key] }]
            : [],
          reply: `${ack}${nextStep.question}`,
          nextRequiredKey: 'add_crop',
          currentQuestion: { ...nextStep, section: 'Additional Crop', mandatory: false },
          skippedKeys,
          editingKey: null,
          addCropMode: true,
          addCropStepIndex: nextIdx,
          addCropDraft: nextDraft,
          isComplete: false,
          quickOptions: nextStep.options || [],
          ...prog,
        });
      }

      // Finished capturing extra crop!
      const newAdditionalCrop = {
        id: `crop-chat-${Date.now()}`,
        cropType: '',
        crop: nextDraft.crop || 'Crop',
        variety: nextDraft.variety || '',
        plantingDate: '',
        cropAge: '',
        cropAcreage: nextDraft.cropAcreage || '',
        plantCount: '',
        spacing: '',
        currentCropStage: nextDraft.currentCropStage || '',
        surveyNumber: currentData.surveyNumber || '',
      };
      const prog = computeProgress(currentData, skippedKeys);
      return NextResponse.json({
        success: true,
        extractedFields: {},
        capturedSummary: [{ key: 'additionalCrop', label: 'Added Crop', value: newAdditionalCrop.crop }],
        newAdditionalCrop,
        reply: `Added **${newAdditionalCrop.crop}** to your farm profile! Would you like to **add another crop** or **Confirm & Save** your Package of Practice below?`,
        nextRequiredKey: 'done',
        currentQuestion: null,
        skippedKeys,
        editingKey: null,
        addCropMode: false,
        addCropStepIndex: 0,
        addCropDraft: {},
        isComplete: true,
        quickOptions: [],
        ...prog,
      });
    }

    // =========================================================================
    // 3. CLICKED A FIELD IN COLLECTED SIDEBAR TO EDIT IT
    // =========================================================================
    if (action === 'EDIT_FIELD' && body.targetKey) {
      const targetSpec = POP_CHAT_FLOW.find((f) => f.key === String(body.targetKey));
      if (targetSpec) {
        const cleanedSkipped = skippedKeys.filter((k) => k !== targetSpec.key);
        const prog = computeProgress(currentData, cleanedSkipped);
        return NextResponse.json({
          success: true,
          extractedFields: {},
          capturedSummary: [],
          reply: `Sure! Let’s update **${targetSpec.label}**. ${targetSpec.question}`,
          nextRequiredKey: targetSpec.key,
          currentQuestion: targetSpec,
          skippedKeys: cleanedSkipped,
          editingKey: targetSpec.key,
          isComplete: false,
          quickOptions: targetSpec.options || [],
          ...prog,
        });
      }
    }

    // =========================================================================
    // 4. GO BACK TO PREVIOUS QUESTION
    // =========================================================================
    if (action === 'BACK' || isBackIntent(message)) {
      const currIdx = POP_CHAT_FLOW.findIndex((f) => f.key === (editingKey || requestedKey));
      const targetIdx = currIdx > 0 ? currIdx - 1 : currIdx === -1 ? POP_CHAT_FLOW.length - 1 : 0;
      const prevSpec = POP_CHAT_FLOW[targetIdx];
      const cleanedSkipped = skippedKeys.filter((k) => k !== prevSpec.key);
      const prog = computeProgress(currentData, cleanedSkipped);
      return NextResponse.json({
        success: true,
        extractedFields: {},
        capturedSummary: [],
        reply: `Let’s revisit **${prevSpec.label}**. ${prevSpec.question}`,
        nextRequiredKey: prevSpec.key,
        currentQuestion: prevSpec,
        skippedKeys: cleanedSkipped,
        editingKey: prevSpec.key,
        isComplete: false,
        quickOptions: prevSpec.options || [],
        ...prog,
      });
    }

    const activeKey = editingKey || requestedKey;
    const activeSpec = POP_CHAT_FLOW.find((f) => f.key === activeKey);

    // =========================================================================
    // 5. SKIP CURRENT QUESTION (ONLY ALLOWED FOR OPTIONAL FIELDS AFTER ASKING!)
    // =========================================================================
    if (action === 'SKIP' || (message && isSkipIntent(message))) {
      if (activeSpec?.mandatory) {
        const prog = computeProgress(currentData, skippedKeys);
        return NextResponse.json({
          success: true,
          extractedFields: {},
          capturedSummary: [],
          reply: `**${activeSpec.label}** is mandatory so we can register and save your Package of Practice. ${activeSpec.question}`,
          nextRequiredKey: activeSpec.key,
          currentQuestion: activeSpec,
          skippedKeys,
          editingKey,
          isComplete: false,
          quickOptions: activeSpec.options || [],
          ...prog,
        });
      }

      const nextSkipped = Array.from(new Set([...skippedKeys, activeKey]));
      const nextMissing = getNextUnansweredStep(currentData, nextSkipped);
      const prog = computeProgress(currentData, nextSkipped);

      if (!nextMissing) {
        return NextResponse.json({
          success: true,
          extractedFields: {},
          capturedSummary: [],
          reply: `No problem — skipped **${activeSpec?.label || 'that question'}**. That wraps up all the questions! Review your collected details below, add another crop if needed, or click **Confirm & Save POP**.`,
          nextRequiredKey: 'done',
          currentQuestion: null,
          skippedKeys: nextSkipped,
          editingKey: null,
          isComplete: true,
          quickOptions: [],
          ...prog,
        });
      }

      return NextResponse.json({
        success: true,
        extractedFields: {},
        capturedSummary: [],
        reply: `No problem — skipped **${activeSpec?.label || 'that question'}**. ${nextMissing.question}`,
        nextRequiredKey: nextMissing.key,
        currentQuestion: nextMissing,
        skippedKeys: nextSkipped,
        editingKey: null,
        isComplete: false,
        quickOptions: nextMissing.options || [],
        ...prog,
      });
    }

    if (!message) {
      return NextResponse.json({ success: false, error: 'Message is required.' }, { status: 400 });
    }

    // =========================================================================
    // 6. HANDLE CONVERSATIONAL HELP / CLARIFYING QUESTIONS MID-FLOW
    // =========================================================================
    const helpReply = detectHelpQuestion(message);
    if (helpReply && activeSpec) {
      const prog = computeProgress(currentData, skippedKeys);
      return NextResponse.json({
        success: true,
        extractedFields: {},
        capturedSummary: [],
        reply: `${helpReply}\n\nWhenever you’re ready: ${activeSpec.question}`,
        nextRequiredKey: activeSpec.key,
        currentQuestion: activeSpec,
        skippedKeys,
        editingKey,
        isComplete: false,
        quickOptions: activeSpec.options || [],
        ...prog,
      });
    }

    // =========================================================================
    // 7. HANDLE NATURAL INLINE EDIT REQUESTS ("change crop to Tomato", "edit mobile")
    // =========================================================================
    const editIntent = detectEditIntent(message);
    if (editIntent) {
      const targetSpec = POP_CHAT_FLOW.find((f) => f.key === editIntent.targetKey);
      if (targetSpec) {
        if (!editIntent.newValue) {
          const cleanedSkipped = skippedKeys.filter((k) => k !== targetSpec.key);
          const prog = computeProgress(currentData, cleanedSkipped);
          return NextResponse.json({
            success: true,
            extractedFields: {},
            capturedSummary: [],
            reply: `Sure! What would you like to update **${targetSpec.label}** to?`,
            nextRequiredKey: targetSpec.key,
            currentQuestion: targetSpec,
            skippedKeys: cleanedSkipped,
            editingKey: targetSpec.key,
            isComplete: false,
            quickOptions: targetSpec.options || [],
            ...prog,
          });
        }

        const editDet = deterministicExtract(editIntent.newValue, targetSpec.key, currentData, true);
        if (editDet.validationError) {
          const prog = computeProgress(currentData, skippedKeys);
          return NextResponse.json({
            success: true,
            extractedFields: {},
            capturedSummary: [],
            reply: editDet.validationError,
            nextRequiredKey: targetSpec.key,
            currentQuestion: targetSpec,
            skippedKeys,
            editingKey: targetSpec.key,
            isComplete: false,
            quickOptions: targetSpec.options || [],
            ...prog,
          });
        }

        const mergedEdit = { ...editDet.extracted };
        const updatedAfterEdit = { ...currentData, ...mergedEdit };
        const cleanedSkipped = skippedKeys.filter((k) => !mergedEdit[k]);
        const nextMissing = getNextUnansweredStep(updatedAfterEdit, cleanedSkipped);
        const prog = computeProgress(updatedAfterEdit, cleanedSkipped);
        const val = mergedEdit[targetSpec.key] || editIntent.newValue;

        return NextResponse.json({
          success: true,
          extractedFields: mergedEdit,
          capturedSummary: [{ key: targetSpec.key, label: targetSpec.label, value: val }],
          reply: nextMissing
            ? `Updated **${targetSpec.label}** to **${val}**. ${nextMissing.question}`
            : `Updated **${targetSpec.label}** to **${val}**. Your summary below is updated and ready to save!`,
          nextRequiredKey: nextMissing ? nextMissing.key : 'done',
          currentQuestion: nextMissing,
          skippedKeys: cleanedSkipped,
          editingKey: null,
          isComplete: !nextMissing,
          quickOptions: nextMissing?.options || [],
          ...prog,
        });
      }
    }

    // =========================================================================
    // 8. STANDARD ANSWER EXTRACTION (GEMINI + DETERMINISTIC + VALIDATION)
    // =========================================================================
    const aiExtracted = await tryGeminiExtract(message, activeKey, currentData);
    const det = deterministicExtract(message, activeKey, currentData, Boolean(editingKey));

    const mergedExtracted: Record<string, string> = {
      ...(aiExtracted || {}),
      ...det.extracted,
    };

    // Strict Mobile Validation
    if (mergedExtracted.mobileNumber) {
      const pCheck = validatePhoneNumber(mergedExtracted.mobileNumber);
      if (!pCheck.valid) {
        delete mergedExtracted.mobileNumber;
        if (activeKey === 'mobileNumber') {
          const prog = computeProgress(currentData, skippedKeys);
          return NextResponse.json({
            success: true,
            extractedFields: {},
            capturedSummary: [],
            reply: `${pCheck.error || 'Please enter a valid 10-digit mobile number.'} Try again so we can continue.`,
            nextRequiredKey: 'mobileNumber',
            currentQuestion: POP_CHAT_FLOW.find((f) => f.key === 'mobileNumber') || null,
            skippedKeys,
            editingKey,
            isComplete: false,
            quickOptions: [],
            ...prog,
          });
        }
      } else {
        mergedExtracted.mobileNumber = pCheck.cleaned!;
      }
    }

    // Strict PIN Validation + Instant Server-Side Auto-Resolution
    let pinResolvedText = '';
    if (mergedExtracted.pinCode) {
      const pinCheck = validatePinCode(mergedExtracted.pinCode);
      if (!pinCheck.valid) {
        delete mergedExtracted.pinCode;
        if (activeKey === 'pinCode') {
          const prog = computeProgress(currentData, skippedKeys);
          return NextResponse.json({
            success: true,
            extractedFields: {},
            capturedSummary: [],
            reply: `${pinCheck.error || 'Please enter a valid 6-digit PIN code.'} Or click **Skip** if you’d rather type your village manually.`,
            nextRequiredKey: 'pinCode',
            currentQuestion: POP_CHAT_FLOW.find((f) => f.key === 'pinCode') || null,
            skippedKeys,
            editingKey,
            isComplete: false,
            quickOptions: ['581110', '581106', '580026', '571401'],
            ...prog,
          });
        }
      } else {
        mergedExtracted.pinCode = pinCheck.cleaned!;
        const resolved = await resolvePinCodeServer(pinCheck.cleaned!);
        if (resolved) {
          if (resolved.village && !mergedExtracted.villagePanchayat && !currentData.villagePanchayat) {
            mergedExtracted.villagePanchayat = resolved.village;
          }
          if (resolved.taluk && !mergedExtracted.taluk && !currentData.taluk) {
            mergedExtracted.taluk = resolved.taluk;
          }
          if (resolved.district && !mergedExtracted.district && !currentData.district) {
            mergedExtracted.district = resolved.district;
          }
          if (resolved.state && !mergedExtracted.state && !currentData.state) {
            mergedExtracted.state = resolved.state;
          }
          const locBits = [resolved.village, resolved.taluk ? `${resolved.taluk} Taluk` : '', resolved.district, resolved.state].filter(Boolean);
          if (locBits.length > 0 && Object.keys(mergedExtracted).every((k) => ['pinCode', 'villagePanchayat', 'taluk', 'district', 'state'].includes(k))) {
            pinResolvedText = `Great! PIN **${pinCheck.cleaned}** auto-filled **${locBits.join(', ')}**.`;
          }
        }
      }
    }

    // Validation error guard — never advance past current question if invalid
    if (det.validationError && !mergedExtracted[activeKey]) {
      const prog = computeProgress(currentData, skippedKeys);
      return NextResponse.json({
        success: true,
        extractedFields: mergedExtracted,
        capturedSummary: [],
        reply: det.validationError,
        nextRequiredKey: activeKey,
        currentQuestion: activeSpec || null,
        skippedKeys,
        editingKey,
        isComplete: false,
        quickOptions: activeSpec?.options || [],
        ...prog,
      });
    }

    const updatedData = { ...currentData, ...mergedExtracted };
    const cleanedSkipped = skippedKeys.filter((k) => !mergedExtracted[k]);
    const nextMissing = getNextUnansweredStep(updatedData, cleanedSkipped);
    const prog = computeProgress(updatedData, cleanedSkipped);

    const capturedSummary = Object.keys(mergedExtracted)
      .filter((k) => !['currentCropStage', 'cropAcreage'].includes(k))
      .map((k) => {
        const spec = POP_CHAT_FLOW.find((f) => f.key === k);
        const label = spec?.label || (k === 'taluk' ? 'Taluk' : k === 'state' ? 'State' : k);
        return { key: k, label, value: mergedExtracted[k] };
      });

    const ack = buildWarmAck(mergedExtracted, pinResolvedText);

    if (!nextMissing) {
      return NextResponse.json({
        success: true,
        extractedFields: mergedExtracted,
        capturedSummary,
        reply: `${ack ? `${ack}\n\n` : ''}All Package of Practice questions are complete! Review your collected details below — you can **edit any answer**, **add another crop**, or click **Confirm & Save POP** to register it right away.`,
        nextRequiredKey: 'done',
        currentQuestion: null,
        skippedKeys: cleanedSkipped,
        editingKey: null,
        isComplete: true,
        quickOptions: [],
        ...prog,
      });
    }

    return NextResponse.json({
      success: true,
      extractedFields: mergedExtracted,
      capturedSummary,
      reply: `${ack ? `${ack} ` : ''}${nextMissing.question}`,
      nextRequiredKey: nextMissing.key,
      currentQuestion: nextMissing,
      skippedKeys: cleanedSkipped,
      editingKey: null,
      isComplete: false,
      quickOptions: nextMissing.options || [],
      ...prog,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'AI chat failed.' }, { status: 500 });
  }
}
