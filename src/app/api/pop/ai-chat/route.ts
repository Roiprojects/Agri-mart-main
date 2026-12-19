import { NextRequest, NextResponse } from 'next/server';
import { validateEmailOptional, validatePhoneNumber, validatePinCode } from '@/lib/validation';

export interface PopQuestionSpec {
  key: string;
  label: string;
  section: 'Farmer Details' | 'Crop Details' | 'Crop Requirements & Services';
  mandatory: boolean;
  question: string;
  placeholder: string;
  options?: string[];
}

export const POP_CHAT_FLOW: PopQuestionSpec[] = [
  // 1. Farmer Details (Name & Mobile mandatory; remaining optional & skippable after asking)
  {
    key: 'name',
    label: 'Farmer Name',
    section: 'Farmer Details',
    mandatory: true,
    question: 'What is the farmer’s full name?',
    placeholder: 'e.g. Ramesh Patil',
  },
  {
    key: 'mobileNumber',
    label: 'Mobile Number',
    section: 'Farmer Details',
    mandatory: true,
    question: 'What is your 10-digit mobile number?',
    placeholder: 'e.g. 9845190812',
  },
  {
    key: 'emailId',
    label: 'Email ID',
    section: 'Farmer Details',
    mandatory: false,
    question: 'What is your email address? (Optional — click Skip if you don’t have one.)',
    placeholder: 'e.g. ramesh@gmail.com',
  },
  {
    key: 'farmerId',
    label: 'Farmer ID',
    section: 'Farmer Details',
    mandatory: false,
    question: 'Do you have a Farmer ID / FRUITS ID? (Optional)',
    placeholder: 'e.g. FRM-KA-2026-1042',
  },
  {
    key: 'date',
    label: 'Registration Date',
    section: 'Farmer Details',
    mandatory: false,
    question: 'What is today’s date or registration date? (Optional)',
    placeholder: 'e.g. 2026-12-14',
    options: ['Today'],
  },
  {
    key: 'language',
    label: 'Preferred Language',
    section: 'Farmer Details',
    mandatory: false,
    question: 'Which language do you prefer for crop advisories?',
    placeholder: 'e.g. Kannada, English, Hindi',
    options: ['Kannada', 'English', 'Hindi', 'Telugu', 'Marathi'],
  },
  {
    key: 'gpsLocation',
    label: 'GPS Location',
    section: 'Farmer Details',
    mandatory: false,
    question: 'Would you like to share your current farm **GPS Location**? Click **Capture Current Location (GPS)** below, or click **Skip** to type your address manually.',
    placeholder: 'Click "Capture Current Location" or type coordinates (or Skip)',
  },
  {
    key: 'address',
    label: 'Address',
    section: 'Farmer Details',
    mandatory: false,
    question: 'Please type your farm address (house/plot, street, or landmark).',
    placeholder: 'e.g. No. 48, Temple Street, Koppa Village',
  },
  {
    key: 'villagePanchayat',
    label: 'Village / Panchayat',
    section: 'Farmer Details',
    mandatory: false,
    question: 'Which village or panchayat is your farm located in?',
    placeholder: 'e.g. Koppa, Byadgi',
  },
  {
    key: 'pinCode',
    label: 'PIN Code',
    section: 'Farmer Details',
    mandatory: false,
    question: 'What is your farm’s 6-digit PIN code? I’ll auto-fill your taluk, district, and state if needed.',
    placeholder: 'e.g. 581110 (or click Skip)',
    options: ['581110', '581106', '580026', '571401'],
  },
  {
    key: 'taluk',
    label: 'Taluk',
    section: 'Farmer Details',
    mandatory: false,
    question: 'Which taluk is your farm in?',
    placeholder: 'e.g. Haveri, Maddur, Hubballi',
  },
  {
    key: 'district',
    label: 'District',
    section: 'Farmer Details',
    mandatory: false,
    question: 'Which district is your farm in?',
    placeholder: 'e.g. Haveri',
    options: ['Haveri', 'Dharwad', 'Belagavi', 'Davanagere', 'Mandya', 'Bengaluru Rural'],
  },
  {
    key: 'state',
    label: 'State',
    section: 'Farmer Details',
    mandatory: false,
    question: 'Which state is your farm in?',
    placeholder: 'e.g. Karnataka',
    options: ['Karnataka', 'Maharashtra', 'Andhra Pradesh', 'Tamil Nadu', 'Telangana'],
  },
  {
    key: 'surveyNumber',
    label: 'Survey Number',
    section: 'Farmer Details',
    mandatory: false,
    question: 'What is your land Survey Number? (Optional)',
    placeholder: 'e.g. 142/2A',
  },
  {
    key: 'jobWorkLocation',
    label: 'Job Work Location',
    section: 'Farmer Details',
    mandatory: false,
    question: 'What is the nearest landmark or job work location for field service?',
    placeholder: 'e.g. Near Main Canal Road',
  },
  {
    key: 'acres',
    label: 'Total Acres',
    section: 'Farmer Details',
    mandatory: false,
    question: 'How many total acres of land are you cultivating?',
    placeholder: 'e.g. 5 Acres',
    options: ['1 Acre', '2 Acres', '5 Acres', '10 Acres'],
  },
  {
    key: 'soilType',
    label: 'Soil Type',
    section: 'Farmer Details',
    mandatory: false,
    question: 'What type of soil do you have on this farm?',
    placeholder: 'e.g. Black Cotton Soil',
    options: ['Red Sandy Loam', 'Black Cotton Soil', 'Loamy Soil', 'Clay Soil', 'Alluvial Soil'],
  },
  {
    key: 'irrigationType',
    label: 'Irrigation Type',
    section: 'Farmer Details',
    mandatory: false,
    question: 'Which irrigation method do you use?',
    placeholder: 'e.g. Drip Irrigation',
    options: ['Drip Irrigation', 'Sprinkler Irrigation', 'Borewell / Tubewell', 'Canal / Surface', 'Rainfed'],
  },
  {
    key: 'waterSource',
    label: 'Water Source',
    section: 'Farmer Details',
    mandatory: false,
    question: 'What is your primary water source?',
    placeholder: 'e.g. Borewell, Canal, Rainfed',
    options: ['Borewell', 'Canal', 'Open Well', 'Farm Pond', 'Rainfed'],
  },

  // 2. Crop Details
  {
    key: 'cropType',
    label: 'Crop Type',
    section: 'Crop Details',
    mandatory: false,
    question: 'What category is your crop?',
    placeholder: 'e.g. Field and commercial crops, Vegetables',
    options: ['Field and commercial crops', 'Vegetables', 'Fruits', 'Spices & Plantation'],
  },
  {
    key: 'crop',
    label: 'Primary Crop',
    section: 'Crop Details',
    mandatory: false,
    question: 'Which crop are you growing or planning to sow?',
    placeholder: 'e.g. Maize, Paddy, Tomato...',
    options: ['Maize', 'Paddy', 'Tomato', 'Turmeric', 'Chilli', 'Cotton', 'Sugarcane', 'Ragi'],
  },
  {
    key: 'variety',
    label: 'Variety / Hybrid',
    section: 'Crop Details',
    mandatory: false,
    question: 'What is the seed variety or hybrid name?',
    placeholder: 'e.g. Pioneer 3396, Arka Rakshak',
    options: ['Pioneer 3396', 'NK-6240', 'Arka Rakshak', 'Local / Not sure'],
  },
  {
    key: 'plantingDate',
    label: 'Planting / Sown Date',
    section: 'Crop Details',
    mandatory: false,
    question: 'When did you sow or plan to sow this crop?',
    placeholder: 'e.g. 2026-10-15 or "Not sown yet"',
    options: ['Not sown yet', 'Sown this week', '2 weeks ago', '1 month ago'],
  },
  {
    key: 'cropAge',
    label: 'Crop Age',
    section: 'Crop Details',
    mandatory: false,
    question: 'What is the current age of the crop (in days or weeks)?',
    placeholder: 'e.g. 28 Days',
    options: ['Pre-sowing (0 Days)', '15 Days', '30 Days', '45 Days', '60+ Days'],
  },
  {
    key: 'cropAcreage',
    label: 'Crop Acreage',
    section: 'Crop Details',
    mandatory: false,
    question: 'How many acres are under this primary crop?',
    placeholder: 'e.g. 2.0 Acres',
    options: ['1 Acre', '2 Acres', '3 Acres', '5 Acres'],
  },
  {
    key: 'plantCount',
    label: 'Plant Count',
    section: 'Crop Details',
    mandatory: false,
    question: 'What is your approximate plant population / plant count per acre? (Optional)',
    placeholder: 'e.g. 33,333 Plants / Acre',
  },
  {
    key: 'spacing',
    label: 'Plant Spacing',
    section: 'Crop Details',
    mandatory: false,
    question: 'What row-to-plant spacing are you using? (Optional)',
    placeholder: 'e.g. 60cm x 20cm',
    options: ['60cm x 20cm', '90cm x 45cm', '45cm x 30cm'],
  },
  {
    key: 'currentCropStage',
    label: 'Current Crop Stage',
    section: 'Crop Details',
    mandatory: false,
    question: 'What is the current growth stage of your crop?',
    placeholder: 'e.g. Vegetative growth',
    options: ['Land preparation', 'Germination', 'Vegetative growth', 'Flowering', 'Fruit setting', 'Harvesting'],
  },

  // 3. Crop Requirements & Services
  {
    key: 'cropCycleDays',
    label: 'Crop Cycle Days',
    section: 'Crop Requirements & Services',
    mandatory: false,
    question: 'What is the expected total crop cycle duration (in days)?',
    placeholder: 'e.g. 110 Days',
    options: ['90 Days', '110 Days', '120 Days', '150 Days', '180+ Days'],
  },
  {
    key: 'mainRequirement',
    label: 'Main Requirement',
    section: 'Crop Requirements & Services',
    mandatory: false,
    question: 'What is your main requirement from Agri-Mart?',
    placeholder: 'e.g. Balanced NPK Nutrition',
    options: ['Balanced NPK Nutrition', 'Pest & Disease Control', 'Weed Management', 'Mechanization / Harvesting', 'Full Crop Advisory'],
  },
  {
    key: 'problemType',
    label: 'Problem Type',
    section: 'Crop Requirements & Services',
    mandatory: false,
    question: 'Are you facing any pest, disease, nutrient, or weed problems?',
    placeholder: 'e.g. Fall Armyworm or No Current Issues',
    options: ['Fall Armyworm (FAW)', 'Leaf Blight / Fungal', 'Nutrient Deficiency', 'Weed Competition', 'No Current Issues'],
  },
  {
    key: 'serviceAvailability',
    label: 'Service Availability',
    section: 'Crop Requirements & Services',
    mandatory: false,
    question: 'How soon do you need service or delivery support?',
    placeholder: 'e.g. Immediate / Within 3 Days',
    options: ['Immediate / Urgent', 'Within 3 Days', 'This Week', 'Scheduled Later'],
  },
  {
    key: 'solutionType',
    label: 'Solution Type',
    section: 'Crop Requirements & Services',
    mandatory: false,
    question: 'Which type of solution are you looking for?',
    placeholder: 'e.g. Integrated Pest Management',
    options: ['Integrated Nutrient Management', 'Integrated Pest Management', 'Bio-Stimulant & Growth', 'Mechanized Job Work'],
  },
  {
    key: 'applicationMethod',
    label: 'Application Method',
    section: 'Crop Requirements & Services',
    mandatory: false,
    question: 'Which application method do you prefer?',
    placeholder: 'e.g. Foliar Spray, Drip / Fertigation',
    options: ['Foliar Spray', 'Drip / Fertigation', 'Soil Drench / Basal', 'Drone Spray'],
  },
  {
    key: 'serviceType',
    label: 'Service Type',
    section: 'Crop Requirements & Services',
    mandatory: false,
    question: 'Which agronomic or field service do you need?',
    placeholder: 'e.g. Agronomy Advisory + Input Supply',
    options: ['Agronomy Advisory', 'Input Supply', 'Equipment Rental', 'Drone Spraying Service'],
  },
  {
    key: 'farmMaterial',
    label: 'Farm Materials Needed',
    section: 'Crop Requirements & Services',
    mandatory: false,
    question: 'Which farm materials or agri-inputs do you need?',
    placeholder: 'e.g. Certified Seeds, Bio-Fertilizers',
    options: ['Certified Seeds', 'Bio-Fertilizers & NPK', 'Crop Protection / Sprays', 'None'],
  },
  {
    key: 'equipment',
    label: 'Equipment / Services',
    section: 'Crop Requirements & Services',
    mandatory: false,
    question: 'Do you need any farm equipment, machinery, or rental services?',
    placeholder: 'e.g. Battery Boom Sprayer, Power Weeder',
    options: ['Battery Boom Sprayer', 'Power Weeder', 'Tractor Rotavator', 'Drone Spraying', 'None'],
  },
  {
    key: 'harvestPlanning',
    label: 'Harvest Planning',
    section: 'Crop Requirements & Services',
    mandatory: false,
    question: 'What is your harvest planning or expected harvest timeline? (Optional)',
    placeholder: 'e.g. January 2027 / Mechanical Harvester',
  },
  {
    key: 'packagingType',
    label: 'Packaging Type',
    section: 'Crop Requirements & Services',
    mandatory: false,
    question: 'What packaging type do you need for post-harvest produce? (Optional)',
    placeholder: 'e.g. 50kg HDPE Bags, Crates',
    options: ['50kg Gunny / HDPE Bags', 'Plastic Crates', 'Bulk / Loose', 'Not Required'],
  },
];

const ADD_CROP_STEPS = [
  {
    key: 'cropType',
    label: 'Additional Crop Type',
    question: 'What category is this additional crop?',
    placeholder: 'e.g. Vegetables, Field and commercial crops',
    options: ['Field and commercial crops', 'Vegetables', 'Fruits', 'Spices & Plantation'],
  },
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
    key: 'plantingDate',
    label: 'Planting Date',
    question: 'When was this crop planted or planned to be sown?',
    placeholder: 'e.g. 2026-10-15',
    options: ['Not sown yet', 'Sown this week', '1 month ago'],
  },
  {
    key: 'cropAge',
    label: 'Crop Age',
    question: 'What is the age of this crop?',
    placeholder: 'e.g. 30 Days',
    options: ['15 Days', '30 Days', '45 Days'],
  },
  {
    key: 'cropAcreage',
    label: 'Crop Acreage',
    question: 'How many acres is this crop planted on?',
    placeholder: 'e.g. 2 Acres',
    options: ['1 Acre', '2 Acres', '3 Acres', '5 Acres'],
  },
  {
    key: 'plantCount',
    label: 'Plant Count',
    question: 'What is the approximate plant count? (Optional)',
    placeholder: 'e.g. 11,000 Plants / Acre',
  },
  {
    key: 'spacing',
    label: 'Plant Spacing',
    question: 'What spacing is used for this crop? (Optional)',
    placeholder: 'e.g. 90cm x 45cm',
  },
  {
    key: 'currentCropStage',
    label: 'Crop Stage',
    question: 'What is the current growth stage of this crop?',
    placeholder: 'e.g. Flowering',
    options: ['Land preparation', 'Germination', 'Vegetative growth', 'Flowering', 'Fruit setting', 'Harvesting'],
  },
  {
    key: 'surveyNumber',
    label: 'Survey Number',
    question: 'What is the survey number for this plot? (Optional)',
    placeholder: 'e.g. 142/2A',
  },
  {
    key: 'problemFaced',
    label: 'Problem Faced (Requirement)',
    question: 'Are you facing any pest, disease, or weed problem in this crop?',
    placeholder: 'e.g. Leaf miner / No current issues',
    options: ['Fall Armyworm (FAW)', 'Leaf Blight / Fungal', 'Nutrient Deficiency', 'No Current Issues'],
  },
  {
    key: 'mainRequirement',
    label: 'Main Requirement',
    question: 'What is your main requirement for this crop?',
    placeholder: 'e.g. Balanced NPK Nutrition',
    options: ['Balanced NPK Nutrition', 'Pest & Disease Control', 'Weed Management', 'Mechanization / Harvesting'],
  },
  {
    key: 'farmMaterial',
    label: 'Materials Needed',
    question: 'Which materials or inputs are needed for this crop?',
    placeholder: 'e.g. Certified Seeds, Bio-Fertilizers',
    options: ['Certified Seeds', 'Bio-Fertilizers & NPK', 'Crop Protection / Sprays', 'None'],
  },
  {
    key: 'equipment',
    label: 'Equipment Needed',
    question: 'Do you need any equipment or machinery for this crop?',
    placeholder: 'e.g. Battery Boom Sprayer',
    options: ['Battery Boom Sprayer', 'Power Weeder', 'Tractor Rotavator', 'Drone Spraying', 'None'],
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
    return 'I ask you one Package of Practice question at a time across Farmer Details, Crop Details, and Crop Requirements & Services, and save every answer automatically into your farm profile. Only **Farmer Name** and **Mobile Number** are mandatory — you can skip any other question anytime.';
  }
  if (clean.includes('what is pop') || clean.includes('what is package of practice')) {
    return 'A **Package of Practice (POP)** is a university-verified, stage-by-stage crop advisory covering land preparation, sowing, nutrition, pest control, irrigation, and harvest planning tailored to your farm.';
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
    email: 'emailId',
    'email id': 'emailId',
    'farmer id': 'farmerId',
    date: 'date',
    language: 'language',
    pin: 'pinCode',
    pincode: 'pinCode',
    'pin code': 'pinCode',
    village: 'villagePanchayat',
    panchayat: 'villagePanchayat',
    taluk: 'taluk',
    district: 'district',
    state: 'state',
    address: 'address',
    'survey number': 'surveyNumber',
    'job work location': 'jobWorkLocation',
    acres: 'acres',
    acre: 'acres',
    land: 'acres',
    soil: 'soilType',
    'soil type': 'soilType',
    irrigation: 'irrigationType',
    'water source': 'waterSource',
    'crop type': 'cropType',
    crop: 'crop',
    'primary crop': 'crop',
    variety: 'variety',
    'planting date': 'plantingDate',
    'sowing date': 'plantingDate',
    'crop age': 'cropAge',
    'crop acreage': 'cropAcreage',
    gps: 'gpsLocation',
    'gps location': 'gpsLocation',
    'plant count': 'plantCount',
    spacing: 'spacing',
    stage: 'currentCropStage',
    'crop stage': 'currentCropStage',
    'crop cycle days': 'cropCycleDays',
    requirement: 'mainRequirement',
    'main requirement': 'mainRequirement',
    problem: 'problemType',
    'problem type': 'problemType',
    'service availability': 'serviceAvailability',
    'solution type': 'solutionType',
    solution: 'solutionType',
    'application method': 'applicationMethod',
    'service type': 'serviceType',
    material: 'farmMaterial',
    materials: 'farmMaterial',
    equipment: 'equipment',
    'harvest planning': 'harvestPlanning',
    'packaging type': 'packagingType',
    packaging: 'packagingType',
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

  // 2. Opportunistically extract email if present
  const emailMatch = text.match(/\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/);
  if (emailMatch) {
    const eCheck = validateEmailOptional(emailMatch[0]);
    if (eCheck.valid && eCheck.cleaned) {
      extracted.emailId = eCheck.cleaned;
    }
  }

  // 3. Opportunistically extract 6-digit PIN code
  const pinMatch = text.match(/\b([1-9]\d{5})\b/);
  if (pinMatch && (!mobMatch || !mobMatch[1].includes(pinMatch[1]))) {
    const pinCheck = validatePinCode(pinMatch[1]);
    if (pinCheck.valid && pinCheck.cleaned) {
      extracted.pinCode = pinCheck.cleaned;
    }
  }

  // 4. Opportunistically extract acres (e.g. "5 acres", "2.5 ac")
  const acresMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:acres?|ac)\b/);
  if (acresMatch && expectedKey !== 'cropAcreage') {
    extracted.acres = `${acresMatch[1]} Acres`;
  }

  // 5. Opportunistically match soil, irrigation, crop, stage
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
    if (lower.includes(st.toLowerCase().split(' ')[0]) && (expectedKey === 'currentCropStage' || lower.includes('stage') || lower.includes('flowering') || lower.includes('germination') || lower.includes('vegetative') || lower.includes('harvesting'))) {
      extracted.currentCropStage = st;
      extracted.cropStage = st;
      break;
    }
  }

  // 6. Assign direct answer for the currently expected field if not yet extracted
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
    } else if (expectedKey === 'emailId') {
      const eCheck = validateEmailOptional(text);
      if (!eCheck.valid) {
        return {
          extracted,
          validationError: `${eCheck.error || 'Please enter a valid email address.'} Or click **Skip** if you prefer not to add one.`,
        };
      }
      extracted.emailId = eCheck.cleaned || text;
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
    } else if (expectedKey === 'date') {
      extracted.date = lower === 'today' ? new Date().toISOString().split('T')[0] : text;
    } else if (expectedKey === 'acres' || expectedKey === 'cropAcreage') {
      const numMatch = text.match(/(\d+(?:\.\d+)?)/);
      if (!numMatch) {
        return {
          extracted,
          validationError: 'Please enter the number of acres (for example, **2** or **5.5**), or click **Skip**.',
        };
      }
      const enteredNum = parseFloat(numMatch[1]);
      if (expectedKey === 'cropAcreage') {
        const totalMatch = String(currentData.acres || '').match(/(\d+(?:\.\d+)?)/);
        if (totalMatch) {
          const totalNum = parseFloat(totalMatch[1]);
          if (enteredNum > totalNum) {
            return {
              extracted,
              validationError: `**${enteredNum} Acres** exceeds your Total Farm Acres (**${totalNum} Acres**). Please enter **${totalNum} Acres or less** so we don’t exceed your total farm area.`,
            };
          }
        }
      }
      extracted[expectedKey] = `${numMatch[1]} Acres`;
    } else if (expectedKey === 'currentCropStage') {
      extracted.currentCropStage = text;
      extracted.cropStage = text;
    } else if (expectedKey === 'problemType') {
      extracted.problemType = text;
      extracted.problemFaced = text;
    } else {
      extracted[expectedKey] = text;
    }
  }

  if (extracted.currentCropStage && !extracted.cropStage) {
    extracted.cropStage = extracted.currentCropStage;
  }
  if (extracted.problemType && !extracted.problemFaced) {
    extracted.problemFaced = extracted.problemType;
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
    const allowedKeys = POP_CHAT_FLOW.map((f) => f.key);
    const prompt = `You are an agricultural Package of Practice conversational extraction assistant.
Current form state: ${JSON.stringify(currentData)}
Current question expected key: "${expectedKey}"
User message: ${JSON.stringify(message)}

Extract ONLY fields explicitly stated by the user into valid JSON with keys from:
${JSON.stringify(allowedKeys)}.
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
  const keys = Object.keys(extracted).filter((k) => !['cropStage', 'problemFaced'].includes(k));
  if (keys.length === 0) return '';
  if (pinResolvedText) return pinResolvedText;

  if (keys.length === 1) {
    const k = keys[0];
    const v = extracted[k];
    if (k === 'name') return `Nice to meet you, **${v}**!`;
    if (k === 'crop') return `**${v}** is a great choice — I’ve synced the **${v}** POP schedule for you!`;
    const spec = POP_CHAT_FLOW.find((f) => f.key === k);
    return spec ? `Got **${spec.label}**: **${v}**.` : `Got it (**${v}**).`;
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
    // 1. START ADDING ANOTHER CROP (WITH FULL CROP DETAILS + REQUIREMENTS)
    // =========================================================================
    if (
      action === 'START_ADD_CROP' ||
      (!addCropMode &&
        requestedKey === 'done' &&
        /^(yes|add|add crop|add another crop|another crop|\+ add)/i.test(message))
    ) {
      const parseAcresVal = (v: any) => {
        const m = String(v || '').match(/(\d+(?:\.\d+)?)/);
        return m ? parseFloat(m[1]) : 0;
      };
      const totalFarmAcres = parseAcresVal(currentData.acres);
      const usedAcres =
        parseAcresVal(currentData.cropAcreage) +
        (Array.isArray(currentData.additionalCrops)
          ? currentData.additionalCrops.reduce((sum: number, c: any) => sum + parseAcresVal(c?.cropAcreage), 0)
          : 0);
      if (totalFarmAcres > 0 && usedAcres >= totalFarmAcres) {
        const prog = computeProgress(currentData, skippedKeys);
        return NextResponse.json({
          success: true,
          extractedFields: {},
          capturedSummary: [],
          reply: `All **${totalFarmAcres} Acres** of your farm are already allocated across your existing crop(s) (**${usedAcres} Acres** used). You can edit a crop’s acreage or Total Acres in **Collected Answers**, or click **Confirm & Save POP** now.`,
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

      const first = ADD_CROP_STEPS[0];
      const prog = computeProgress(currentData, skippedKeys);
      return NextResponse.json({
        success: true,
        extractedFields: {},
        capturedSummary: [],
        reply: `Sure! Let’s add another crop along with its requirements & services. ${first.question}`,
        nextRequiredKey: 'add_crop',
        currentQuestion: { ...first, section: 'Additional Crop & Requirements', mandatory: false },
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
    // 2. MULTI-CROP MINI-LOOP (CROP DETAILS + PER-CROP REQUIREMENTS)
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
        if (stepSpec.key === 'cropAcreage') {
          const numMatch = message.match(/(\d+(?:\.\d+)?)/);
          if (!numMatch) {
            const prog = computeProgress(currentData, skippedKeys);
            return NextResponse.json({
              success: true,
              extractedFields: {},
              capturedSummary: [],
              reply: 'Please enter a valid acreage number (for example, **1** or **2.5**), or click **Skip**.',
              nextRequiredKey: 'add_crop',
              currentQuestion: { ...stepSpec, section: 'Additional Crop & Requirements', mandatory: false },
              skippedKeys,
              editingKey: null,
              addCropMode: true,
              addCropStepIndex,
              addCropDraft,
              isComplete: false,
              quickOptions: stepSpec.options || [],
              ...prog,
            });
          }
          const enteredAcres = parseFloat(numMatch[1]);
          const parseAcresVal = (v: any) => {
            const m = String(v || '').match(/(\d+(?:\.\d+)?)/);
            return m ? parseFloat(m[1]) : 0;
          };
          const totalFarmAcres = parseAcresVal(currentData.acres);
          const usedAcres =
            parseAcresVal(currentData.cropAcreage) +
            (Array.isArray(currentData.additionalCrops)
              ? currentData.additionalCrops.reduce((sum: number, c: any) => sum + parseAcresVal(c?.cropAcreage), 0)
              : 0);
          if (totalFarmAcres > 0 && usedAcres + enteredAcres > totalFarmAcres) {
            const remaining = Math.max(0, Number((totalFarmAcres - usedAcres).toFixed(2)));
            const prog = computeProgress(currentData, skippedKeys);
            return NextResponse.json({
              success: true,
              extractedFields: {},
              capturedSummary: [],
              reply: `**${enteredAcres} Acres** exceeds your remaining farm limit! Your Total Farm Acres is **${totalFarmAcres} Acres** and **${usedAcres} Acres** are already used (only **${remaining} Acres** remaining). Please re-enter **${remaining} Acres or less**.`,
              nextRequiredKey: 'add_crop',
              currentQuestion: { ...stepSpec, section: 'Additional Crop & Requirements', mandatory: false },
              skippedKeys,
              editingKey: null,
              addCropMode: true,
              addCropStepIndex,
              addCropDraft,
              isComplete: false,
              quickOptions: remaining > 0 ? [`${remaining} Acres`] : [],
              ...prog,
            });
          }
          nextDraft[stepSpec.key] = `${numMatch[1]} Acres`;
        } else {
          nextDraft[stepSpec.key] = message;
        }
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
          currentQuestion: { ...nextStep, section: 'Additional Crop & Requirements', mandatory: false },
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

      const newAdditionalCrop = {
        id: `crop-chat-${Date.now()}`,
        cropType: nextDraft.cropType || '',
        crop: nextDraft.crop || 'Crop',
        variety: nextDraft.variety || '',
        plantingDate: nextDraft.plantingDate || '',
        cropAge: nextDraft.cropAge || '',
        cropAcreage: nextDraft.cropAcreage || '',
        plantCount: nextDraft.plantCount || '',
        spacing: nextDraft.spacing || '',
        currentCropStage: nextDraft.currentCropStage || '',
        surveyNumber: nextDraft.surveyNumber || currentData.surveyNumber || '',
        problemFaced: nextDraft.problemFaced || '',
        mainRequirement: nextDraft.mainRequirement || '',
        farmMaterial: nextDraft.farmMaterial || '',
        equipment: nextDraft.equipment || '',
      };
      const prog = computeProgress(currentData, skippedKeys);
      return NextResponse.json({
        success: true,
        extractedFields: {},
        capturedSummary: [{ key: 'additionalCrop', label: 'Added Crop + Requirements', value: newAdditionalCrop.crop }],
        newAdditionalCrop,
        reply: `Added **${newAdditionalCrop.crop}** along with its **Crop Requirements & Services**! Would you like to **add another crop** or **Confirm & Save** your Package of Practice below?`,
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

      const skipPrefix =
        activeKey === 'gpsLocation'
          ? 'No problem — skipped GPS location. Let’s capture your address manually instead. '
          : `No problem — skipped **${activeSpec?.label || 'that question'}**. `;

      if (!nextMissing) {
        return NextResponse.json({
          success: true,
          extractedFields: {},
          capturedSummary: [],
          reply: `${skipPrefix}That wraps up all the questions! Review your collected details below, add another crop if needed, or click **Confirm & Save POP**.`,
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
        reply: `${skipPrefix}${nextMissing.question}`,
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
      .filter((k) => !['cropStage', 'problemFaced'].includes(k))
      .map((k) => {
        const spec = POP_CHAT_FLOW.find((f) => f.key === k);
        return { key: k, label: spec?.label || k, value: mergedExtracted[k] };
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
