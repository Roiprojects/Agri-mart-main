'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ClipboardList,
  CheckCircle2,
  Sprout,
  Tractor,
  Droplets,
  Printer,
  Save,
  Send,
  Sparkles,
  RotateCcw,
  Lock,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Target,
  BarChart3,
  TrendingUp,
  LogOut,
  HelpCircle,
  FileText,
  Download,
  Activity,
  Check,
  Clock,
  Camera,
  Eye,
  Image as ImageIcon,
  X,
  MapPin,
  Navigation,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import CropConfirmationModal from '@/components/crop/CropConfirmationModal';
import { FieldCameraCaptureModal, CropSummaryItem, CapturedPhotoItem, sanitizeFieldPhotos } from '@/components/pop/FieldCameraCaptureModal';
import { CROP_VARIETIES_BY_CATEGORY, ALL_CROP_VARIETIES } from '@/lib/crop-varieties';
import { useAuth } from '@/lib/auth-client';
import { readUserCart, writeUserCart } from '@/lib/cart-storage';
import { validatePhoneNumber, validateEmailOptional, validatePinCode, validatePinCodeOptional } from '@/lib/validation';
import { PopConversationalAssistant } from '@/components/pop/PopConversationalAssistant';

export interface ScheduleProductItem {
  id: string;
  name: string;
  slug?: string;
  price: number;
  image?: string;
  sku?: string;
  mandatory: boolean;
}

export interface ScheduleRow {
  id: string;
  stageName: string;
  dayRange: string;
  startDay: number;
  endDay: number;
  sownDate: string;
  isEnabled?: boolean;
  soilPrep: string;
  manuring: string;
  irrigation: string;
  weedingSchedule: string;
  sprayingSchedule: string;
  maintenanceSchedule: string;
  harvestingSchedule: string;
  keyProblem: string;
  recommendedSolution: string;
  activityProducts?: Record<string, ScheduleProductItem[]>;
}

export interface CropLifecycleData {
  visitDate: string;
  advisorName: string;
  visitCropStage: string;
  cropObservations: string;
  visitRecommendations: string;
  visitApplicationType: string;
  farmerFeedback: string;
  visitPhotographs: string;
  nextFollowUpDate: string;
  farmerPracticeActivity: string;
  farmerPracticeNotes: string;
  farmerPracticeDate: string;
  problemFieldPhotos: string;
  problemSymptoms: string;
  problemSeverity: string;
  problemActionsTaken: string;
  problemResolved: string;
  waterAvailability: string;
  irrigationSchedules: string;
  rainfallAlert: string;
  heatAlert: string;
  weatherAlerts: string;
  soilTestReport: string;
  soilReportFileName: string;
  soilReportFileData: string;
  nutrientRecommendations: string;
  fertilizerHistory: string;
  nextSoilTestDate: string;
  harvestingDate: string;
  harvestedQuantity: string;
  sellingPrice: string;
  buyerName: string;
  marketExpenses: string;
  cropWiseReturns: string;
  localMarketPriceInfo: string;
  harvestPicking: string;
  whatsappConsent: string;
  advisoryMessages: string;
  trainingAttendance: string;
  communicationReminders: string;
  schemeInformation: string;
  pendingActions: string;
  problemSummary: string;
  solutionSummary: string;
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

export interface CropSelectionItem {
  id: string;
  cropType: string;
  crop: string;
  variety: string;
  plantingDate: string;
  cropAge: string;
  cropAcreage: string;
  gpsLocation?: string;
  gpsLatitude?: string | number;
  gpsLongitude?: string | number;
  gpsAccuracy?: string | number;
  plantCount: string;
  spacing: string;
  currentCropStage?: string;
  surveyNumber?: string;
  soilReportFileName?: string;
  soilReportFileData?: string;
  problemFaced?: string;
  cropStage?: string;
  mainRequirement?: string;
  serviceAvailability?: string;
  farmMaterial?: string;
  equipment?: string;
  harvestPlanning?: string;
  packagingType?: string;
  lifecycleData?: Partial<CropLifecycleData>;
}

export interface CropPresetData {
  days: number;
  defaultVariety: string;
  defaultSoilType: string;
  defaultIrrigationType: string;
  defaultWaterSource: string;
  defaultPlantCountPerAcre: string;
  defaultMainRequirement: string;
  defaultProblemType: string;
  defaultSolutionType: string;
  defaultApplicationMethod: string;
  defaultServiceType: string;
  defaultFarmMaterial: string;
  defaultEquipment: string;
  defaultHarvestPlanning: string;
  defaultPackagingType: string;
  schedule: ScheduleRow[];
}

const POP_PRESETS: Record<string, CropPresetData> = {
  Maize: {
    days: 110,
    defaultVariety: 'Hybrid Maize (NK-6240 / Pioneer 3396)',
    defaultSoilType: 'Red Sandy Loam / Black Cotton Soil',
    defaultIrrigationType: 'Drip / Furrow Irrigation',
    defaultWaterSource: 'Borewell',
    defaultPlantCountPerAcre: '33,333 Plants / Acre',
    defaultMainRequirement: 'Balanced NPK Nutrition & Fall Armyworm (FAW) Protection',
    defaultProblemType: 'Fall Armyworm (FAW), Stem Borer & Turcicum Leaf Blight',
    defaultSolutionType: 'Integrated Pest Management (Spinetoram 11.7 SC + Azoxystrobin)',
    defaultApplicationMethod: 'Foliar Whorl Spray & Basal Soil Incorporation',
    defaultServiceType: 'Mechanical Deep Ploughing, Boom Spraying & Combine Harvesting',
    defaultFarmMaterial: 'Certified Hybrid Seed, DAP, Urea, MOP, Zinc Sulphate & Pheromone Traps',
    defaultEquipment: 'Tractor Rotavator, Power Weeder, Battery Boom Sprayer & Combine Harvester',
    defaultHarvestPlanning: 'Mechanical Combine Harvest at 16–18% Grain Moisture & Sun Drying to 12%',
    defaultPackagingType: '50 kg Jute / PP Woven Moisture-Proof Gunny Bags',
    schedule: [
      {
        id: '1',
        stageName: 'Stage 1: Land Prep & Sowing',
        dayRange: 'Day 0 – Day 15',
        startDay: 0,
        endDay: 15,
        sownDate: 'Day 0 (Sowing)',
        soilPrep: 'Deep summer ploughing (25-30cm), rotavator harrowing with 5 tonnes FYM/acre',
        manuring: 'Basal dose: 50kg DAP + 25kg MOP + 10kg Zinc Sulphate per acre',
        irrigation: 'Light pre-sowing soaking or immediate post-sowing flush irrigation',
        weedingSchedule: 'Atrazine 50% WP @ 1kg/acre within 48 hours of sowing (pre-emergence)',
        sprayingSchedule: 'Chlorantraniliprole 18.5 SC @ 0.4ml/L seed furrows for wireworms',
        maintenanceSchedule: 'Maintain 60cm row-to-row & 20cm plant-to-plant spacing geometry',
        harvestingSchedule: 'Plan drying yard and husking equipment preparation',
        keyProblem: 'Seedling blight, soil wireworms & early weed competition',
        recommendedSolution: 'Seed dressing with Thiram @ 2g/kg seed + Pre-emergence Atrazine 50% WP spray within 48 hrs',
      },
      {
        id: '2',
        stageName: 'Stage 2: Knee-High Vegetative',
        dayRange: 'Day 16 – Day 45',
        startDay: 16,
        endDay: 45,
        sownDate: 'Day 20-25 (Knee High)',
        soilPrep: 'Inter-cultivation with power weeder to loosen soil clods',
        manuring: 'First top dressing: 35kg Urea + 10kg Neem-coated Urea per acre',
        irrigation: 'Critical irrigation stage: Ensure adequate root-zone moisture',
        weedingSchedule: 'Tembotrione 34.4 SC @ 115ml/acre for broadleaf and grass weeds',
        sprayingSchedule: 'Spinetoram 11.7 SC @ 0.5ml/L for Fall Armyworm (FAW) funnel spray',
        maintenanceSchedule: 'Earthing up operation along rows to prevent lodging in monsoon winds',
        harvestingSchedule: 'Monitor cob initiation milestones',
        keyProblem: 'Fall Armyworm (FAW) whorl damage & nitrogen deficiency yellowing',
        recommendedSolution: 'Direct whorl spray of Spinetoram 11.7 SC @ 0.5ml/L or Emamectin Benzoate @ 0.4g/L + Top dress 35kg Urea/acre',
      },
      {
        id: '3',
        stageName: 'Stage 3: Tasseling & Silking',
        dayRange: 'Day 46 – Day 85',
        startDay: 46,
        endDay: 85,
        sownDate: 'Day 50-60 (Tasseling & Silking)',
        soilPrep: 'Clear field borders to prevent pest migration from wild grasses',
        manuring: 'Second top dressing: 35kg Urea + 15kg MOP (Potash for kernel filling)',
        irrigation: 'Most critical moisture period: Maintain continuous field saturation',
        weedingSchedule: 'Spot hand weeding around irrigation furrows',
        sprayingSchedule: 'Azoxystrobin 18.2% + Difenoconazole 11.4% SC @ 1ml/L against Maydis leaf blight',
        maintenanceSchedule: 'Detasseling of rogue/diseased plants if producing seed maize',
        harvestingSchedule: 'Coordinate combine harvester booking at nearest VLE hub',
        keyProblem: 'Moisture stress poor pollination & Turcicum / Maydis leaf blight',
        recommendedSolution: 'Uninterrupted irrigation during silking + Foliar spray of Azoxystrobin + Difenoconazole @ 1ml/L + 15kg MOP/acre',
      },
      {
        id: '4',
        stageName: 'Stage 4: Physiological Maturity & Harvest',
        dayRange: 'Day 86 – Day 110',
        startDay: 86,
        endDay: 110,
        sownDate: 'Day 95-110 (Maturity)',
        soilPrep: 'Field drying preparation; stop all intercultural machinery passes',
        manuring: 'No chemical fertilizers. Optional micronutrient spray on late greens',
        irrigation: 'Withhold irrigation 10-12 days before scheduled harvest',
        weedingSchedule: 'Nil',
        sprayingSchedule: 'Nil (observe pre-harvest pesticide withholding interval)',
        maintenanceSchedule: 'Check black layer formation at kernel base for physiological maturity',
        harvestingSchedule: 'Mechanical combine harvesting at 15-18% grain moisture. Sun dry to 12%',
        keyProblem: 'Cob rot due to unseasonal rain & post-harvest aflatoxin moisture',
        recommendedSolution: 'Harvest immediately upon black layer formation using Combine Harvester; sun-dry kernels to 12% moisture before bagging',
      },
    ],
  },
  Paddy: {
    days: 130,
    defaultVariety: 'BPT-5204 (Sona Masuri) / IR-64',
    defaultSoilType: 'Clayey Loam / Alluvial Soil',
    defaultIrrigationType: 'Canal / Check-Basin Flood (AWD)',
    defaultWaterSource: 'Canal / Borewell',
    defaultPlantCountPerAcre: '1,30,000 Hills / Acre',
    defaultMainRequirement: 'Puddling Leveling, Split Nitrogen & Stem Borer / Blast Management',
    defaultProblemType: 'Yellow Stem Borer, Brown Plant Hopper (BPH) & Neck Blast',
    defaultSolutionType: 'Systemic Fungicide + Granular Insecticide (Cartap + Tricyclazole)',
    defaultApplicationMethod: 'Basal Granule Broadcast & Canopy Foliar Spray',
    defaultServiceType: 'Wet Cage-Wheel Puddling, Cono-Weeding & Track Combine Harvesting',
    defaultFarmMaterial: 'Certified Paddy Seeds, DAP, Urea, Zinc Sulphate, Cartap 4G, Tricyclazole',
    defaultEquipment: 'Tractor Cage Wheel, Cono Weeder, Knapsack Sprayer & Track Combine Harvester',
    defaultHarvestPlanning: 'Drain Field 10 Days Pre-Harvest; Track Combine Harvest at 20% Moisture',
    defaultPackagingType: '60 kg / 75 kg Standard Paddy Gunny Bags',
    schedule: [
      {
        id: '1',
        stageName: 'Stage 1: Puddling & Transplanting',
        dayRange: 'Day 0 – Day 20',
        startDay: 0,
        endDay: 20,
        sownDate: 'Day 0 (Transplanting)',
        soilPrep: 'Wet puddling with cage wheels (2 passes), level with wooden plank',
        manuring: 'Basal: 50kg DAP + 20kg MOP + 10kg Zinc Sulphate per acre',
        irrigation: 'Maintain thin water layer (2-3 cm) during first 7 days after transplanting',
        weedingSchedule: 'Pretilachlor 50% EC @ 500ml/acre at 3-5 days after transplanting',
        sprayingSchedule: 'Cartap Hydrochloride 4G @ 7.5kg/acre broadcast for stem borer',
        maintenanceSchedule: '2-3 seedlings per hill with 20cm x 15cm geometric spacing',
        harvestingSchedule: 'Log seed variety batch in procurement ledger',
        keyProblem: 'Zinc deficiency (Khaira disease) & early barnyard grass weeds',
        recommendedSolution: 'Apply 10kg Zinc Sulphate/acre basally + Broadcast Pretilachlor 50% EC @ 500ml/acre mixed with sand within 4 DAT',
      },
      {
        id: '2',
        stageName: 'Stage 2: Active Tillering',
        dayRange: 'Day 21 – Day 50',
        startDay: 21,
        endDay: 50,
        sownDate: 'Day 25-30 (Tillering)',
        soilPrep: 'Rotary cono-weeder pass to aerate root rhizosphere',
        manuring: 'First split: 30kg Urea + 5kg Bio-potash broadcast',
        irrigation: 'Alternate wetting and drying (AWD) cycle of 3-5 cm standing water',
        weedingSchedule: 'Bispyribac-sodium 10% SC @ 80ml/acre if grasses persist',
        sprayingSchedule: 'Hexaconazole 5% EC @ 2ml/L against sheath blight & brown spot',
        maintenanceSchedule: 'Fill gaps in uneven patches; rogue out wild paddy variants',
        harvestingSchedule: 'Review procurement forward pricing index',
        keyProblem: 'Dead-heart symptoms from Yellow Stem Borer & Sheath Blight',
        recommendedSolution: 'Install 8 pheromone traps/acre + Spray Chlorantraniliprole 18.5 SC @ 0.3ml/L + Hexaconazole 5% EC @ 2ml/L',
      },
      {
        id: '3',
        stageName: 'Stage 3: Panicle Initiation & Booting',
        dayRange: 'Day 51 – Day 95',
        startDay: 51,
        endDay: 95,
        sownDate: 'Day 55-65 (Panicle Initiation)',
        soilPrep: 'Check bund integrity and water inlet/outlet drainage',
        manuring: 'Second split: 25kg Urea + 15kg MOP per acre',
        irrigation: 'Maintain uniform 5cm standing water without drying until milk stage',
        weedingSchedule: 'Manual rogueing of tall weeds overtopping paddy canopy',
        sprayingSchedule: 'Trifloxystrobin 25% + Tebuconazole 50% WG @ 0.4g/L for neck blast immunity',
        maintenanceSchedule: 'Install pheromone traps for yellow stem borer monitoring',
        harvestingSchedule: 'Schedule paddy reaper booking with local Agri-Mart service center',
        keyProblem: 'Neck Blast infection & Brown Plant Hopper (BPH) hopperburn at base',
        recommendedSolution: 'Part canopy and spray Pymetrozine 50% WG @ 0.6g/L at plant base for BPH + Tricyclazole 75% WP @ 0.6g/L for Neck Blast',
      },
      {
        id: '4',
        stageName: 'Stage 4: Ripening & Harvesting',
        dayRange: 'Day 96 – Day 130',
        startDay: 96,
        endDay: 130,
        sownDate: 'Day 115-130 (Harvesting)',
        soilPrep: 'Drain all standing water 10 days before harvest for ground firmness',
        manuring: 'Nil',
        irrigation: 'Completely drained for dry mechanized movement',
        weedingSchedule: 'Nil',
        sprayingSchedule: 'Nil',
        maintenanceSchedule: 'Harvest when 85-90% panicles turn golden yellow with grain moisture ~20%',
        harvestingSchedule: 'Harvest using track combine harvester; thresh, clean, and bag at 14% moisture',
        keyProblem: 'Grain shattering & lodging if over-matured in standing water',
        recommendedSolution: 'Drain water completely 10 days prior to harvest; harvest with Track Combine at 85% golden panicle stage and dry to 14%',
      },
    ],
  },
  Tomato: {
    days: 120,
    defaultVariety: 'Arka Rakshak / Syngenta Abhinav F1',
    defaultSoilType: 'Well-Drained Red Loam (pH 6.5–7.0)',
    defaultIrrigationType: 'Inline Drip Fertigation with Mulch',
    defaultWaterSource: 'Borewell / Farm Pond',
    defaultPlantCountPerAcre: '12,000 Plants / Acre',
    defaultMainRequirement: 'Raised Bed Mulching, Trellis Staking & Water-Soluble Fertigation',
    defaultProblemType: 'Early/Late Blight, Leaf Miner, Whitefly (ToLCV) & Fruit Borer',
    defaultSolutionType: 'Bio-Root Drenching + Preventive Systemic Spray + Calcium/Boron Fertigation',
    defaultApplicationMethod: 'Venturi Drip Fertigation & High-Pressure Foliar Spray',
    defaultServiceType: 'Raised Bed Preparation, Mulch Laying, Staking & Refrigerated Crate Transport',
    defaultFarmMaterial: 'Silver-Black Mulch Sheet, Bamboo/GI Wire, 19:19:19, 13:00:45, Calcium Nitrate',
    defaultEquipment: 'Bed Maker, Drip Venturi Injector, Power Sprayer & Ventilated Plastic Crates',
    defaultHarvestPlanning: 'Multi-Pick Harvesting Every 4 Days at Breaker/Turning Stage',
    defaultPackagingType: '20 kg Ventilated Returnable Plastic Crates',
    schedule: [
      {
        id: '1',
        stageName: 'Stage 1: Raised Beds & Transplanting',
        dayRange: 'Day 0 – Day 18',
        startDay: 0,
        endDay: 18,
        sownDate: 'Day 0 (Transplanting)',
        soilPrep: 'Raised beds (90cm width) with silver-black mulch and drip tape',
        manuring: 'Basal: 10 tonnes compost + 50kg 19:19:19 + 25kg Neem cake per acre',
        irrigation: 'Drip fertigation for 45 minutes pre-wetting beds before planting',
        weedingSchedule: 'Plastic mulch prevents 95% weed growth in beds',
        sprayingSchedule: 'Drenching with Trichoderma viride & Pseudomonas @ 10g/L around roots',
        maintenanceSchedule: 'Staking with bamboo poles and GI wire trellis system',
        harvestingSchedule: 'Prepare plastic harvest crates (Agri-Mart standard 20kg crates)',
        keyProblem: 'Damping-off / collar rot & early whitefly leaf curl virus vector',
        recommendedSolution: 'Root zone drenching with Trichoderma viride @ 10g/L + Install 15 yellow/blue sticky traps per acre immediately after planting',
      },
      {
        id: '2',
        stageName: 'Stage 2: Vegetative Growth & Staking',
        dayRange: 'Day 19 – Day 42',
        startDay: 19,
        endDay: 42,
        sownDate: 'Day 20-30 (Vegetative & Staking)',
        soilPrep: 'Clear furrow aisles using battery-operated mini weeder',
        manuring: 'Fertigate 12:61:00 (MAP) @ 3kg/acre twice a week through venturi',
        irrigation: 'Daily drip irrigation 4-6 liters per plant based on tensiometer',
        weedingSchedule: 'Manual aisle cleaning between plastic mulch strips',
        sprayingSchedule: 'Cyantraniliprole 10.26 OD @ 1.8ml/L for leaf miner & whitefly control',
        maintenanceSchedule: 'Pruning of ground suckers; tying main stems to trellis wires',
        harvestingSchedule: 'Verify cold storage transit availability at dark warehouse',
        keyProblem: 'Serpentine leaf miner, thrips & lower leaf early blight spots',
        recommendedSolution: 'Spray Cyantraniliprole 10.26 OD @ 1.8ml/L + Prune lower 15cm side suckers touching the mulch sheet to improve airflow',
      },
      {
        id: '3',
        stageName: 'Stage 3: Flowering & Fruit Setting',
        dayRange: 'Day 43 – Day 74',
        startDay: 43,
        endDay: 74,
        sownDate: 'Day 45-60 (Flowering & Fruit Set)',
        soilPrep: 'Earthing up soil along mulch edges to secure wind resistance',
        manuring: 'Fertigate 13:00:45 (Potassium Nitrate) + Calcium Nitrate @ 4kg/acre',
        irrigation: 'Consistent drip cycles to prevent blossom end rot (BER)',
        weedingSchedule: 'Nil',
        sprayingSchedule: 'Fame (Flubendiamide) @ 0.3ml/L against tomato fruit borer',
        maintenanceSchedule: 'Vibrate trellis wires lightly in mornings to enhance self-pollination',
        harvestingSchedule: 'First selective picking of breaker stage fruits for distant transit',
        keyProblem: 'Blossom End Rot (Calcium deficiency), flower drop & Fruit Borer (Helicoverpa)',
        recommendedSolution: 'Drip fertigate Calcium Nitrate @ 4kg/acre + Foliar Boron 20% @ 1g/L + Spray Flubendiamide 39.35 SC @ 0.3ml/L',
      },
      {
        id: '4',
        stageName: 'Stage 4: Peak Harvest & Grading',
        dayRange: 'Day 75 – Day 120',
        startDay: 75,
        endDay: 120,
        sownDate: 'Day 75-120 (Peak Harvest Phase)',
        soilPrep: 'Maintain aisle pathways clean and dry for picking carts',
        manuring: '0:0:50 (SOP) + Boron @ 2kg/acre weekly to sustain fruit firmness',
        irrigation: 'Regulated drip cycles after every harvest pick',
        weedingSchedule: 'Nil',
        sprayingSchedule: 'Neem oil 10,000 ppm @ 3ml/L (bio-safe for continuous picking)',
        maintenanceSchedule: 'Pick every 3-4 days in cool early morning or late afternoon hours',
        harvestingSchedule: 'Grade into A/B/C quality sizes, pack in ventilated crates, ship to Agri-Mart hub',
        keyProblem: 'Fruit cracking, Tuta absoluta pinworm & post-harvest bruising',
        recommendedSolution: 'Weekly 0:0:50 SOP fertigation for skin firmness + Bio-safe Azadirachtin 10,000 ppm @ 3ml/L + Grade into 20kg ventilated plastic crates',
      },
    ],
  },
};

const KARNATAKA_DISTRICTS = [
  'Bagalkot',
  'Ballari (Bellary)',
  'Belagavi (Belgaum)',
  'Bengaluru Rural',
  'Bengaluru Urban',
  'Bidar',
  'Chamarajanagar',
  'Chikkaballapur',
  'Chikkamagaluru',
  'Chitradurga',
  'Dakshina Kannada',
  'Davanagere',
  'Dharwad',
  'Gadag',
  'Hassan',
  'Haveri',
  'Kalaburagi (Gulbarga)',
  'Kodagu',
  'Kolar',
  'Koppal',
  'Mandya',
  'Mysuru (Mysore)',
  'Raichur',
  'Ramanagara',
  'Shivamogga (Shimoga)',
  'Tumakuru (Tumkur)',
  'Udupi',
  'Uttara Kannada',
  'Vijayanagara',
  'Yadgir',
];

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi (NCT)',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

const STATE_DISTRICTS_MAP: Record<string, string[]> = {
  'Andhra Pradesh': [
    'Alluri Sitharama Raju', 'Anakapalli', 'Anantapuramu', 'Annamayya', 'Bapatla', 'Chittoor',
    'Dr. B.R. Ambedkar Konaseema', 'East Godavari', 'Eluru', 'Guntur', 'Kakinada', 'Krishna',
    'Kurnool', 'Nandyal', 'NTR', 'Palnadu', 'Parvathipuram Manyam', 'Prakasam',
    'Sri Potti Sriramulu Nellore', 'Sri Sathya Sai', 'Srikakulam', 'Tirupati', 'Visakhapatnam',
    'Vizianagaram', 'West Godavari', 'YSR Kadapa',
  ],
  'Arunachal Pradesh': [
    'Anjaw', 'Changlang', 'Dibang Valley', 'East Kameng', 'East Siang', 'Kamle', 'Kra Daadi',
    'Kurung Kumey', 'Lepa Rada', 'Lohit', 'Longding', 'Lower Dibang Valley', 'Lower Siang',
    'Lower Subansiri', 'Namsai', 'Pakke Kessang', 'Papum Pare', 'Shi Yomi', 'Siang', 'Tawang',
    'Tirap', 'Upper Siang', 'Upper Subansiri', 'West Kameng', 'West Siang', 'Itanagar Capital Complex',
  ],
  'Assam': [
    'Baksa', 'Barpeta', 'Biswanath', 'Bongaigaon', 'Cachar', 'Charaideo', 'Chirang', 'Darrang',
    'Dhemaji', 'Dhubri', 'Dibrugarh', 'Dima Hasao', 'Goalpara', 'Golaghat', 'Hailakandi', 'Hojai',
    'Jorhat', 'Kamrup', 'Kamrup Metropolitan', 'Karbi Anglong', 'Karimganj', 'Kokrajhar', 'Lakhimpur',
    'Majuli', 'Morigaon', 'Nagaon', 'Nalbari', 'Sivasagar', 'Sonitpur', 'South Salmara-Mankachar',
    'Tinsukia', 'Udalguri', 'West Karbi Anglong',
  ],
  'Bihar': [
    'Araria', 'Arwal', 'Aurangabad', 'Banka', 'Begusarai', 'Bhagalpur', 'Bhojpur', 'Buxar',
    'Darbhanga', 'East Champaran (Motihari)', 'Gaya', 'Gopalganj', 'Jamui', 'Jehanabad', 'Kaimur (Bhabua)',
    'Katihar', 'Khagaria', 'Kishanganj', 'Lakhisarai', 'Madhepura', 'Madhubani', 'Munger (Monghyr)',
    'Muzaffarpur', 'Nalanda', 'Nawada', 'Patna', 'Purnia (Purnea)', 'Rohtas', 'Saharsa', 'Samastipur',
    'Saran', 'Sheikhpura', 'Sheohar', 'Sitamarhi', 'Siwan', 'Supaul', 'Vaishali', 'West Champaran',
  ],
  'Chhattisgarh': [
    'Balod', 'Baloda Bazar', 'Balrampur', 'Bastar', 'Bemetara', 'Bijapur', 'Bilaspur', 'Dantewada',
    'Dhamtari', 'Durg', 'Gariaband', 'Gaurela-Pendra-Marwahi', 'Janjgir-Champa', 'Jashpur',
    'Kabirdham (Kawardha)', 'Kanker', 'Kondagaon', 'Korba', 'Koriya', 'Mahasamund', 'Mungeli',
    'Narayanpur', 'Raigarh', 'Raipur', 'Rajnandgaon', 'Sukma', 'Surajpur', 'Surguja',
  ],
  'Goa': [
    'North Goa', 'South Goa',
  ],
  'Gujarat': [
    'Ahmedabad', 'Amreli', ' Anand', 'Aravalli', 'Banaskantha (Palanpur)', 'Bharuch', 'Bhavnagar',
    'Botad', 'Chhota Udaipur', 'Dahod', 'Dangs (Ahwa)', 'Devbhoomi Dwarka', 'Gandhinagar',
    'Gir Somnath', 'Jamnagar', 'Junagadh', 'Kachchh', 'Kheda (Nadiad)', 'Mahisagar', 'Mehsana',
    'Morbi', 'Narmada (Rajpipla)', 'Navsari', 'Panchmahal (Godhra)', 'Patan', 'Porbandar', 'Rajkot',
    'Sabarkantha (Himmatnagar)', 'Surat', 'Surendranagar', 'Tapi (Vyara)', 'Vadodara', 'Valsad',
  ],
  'Haryana': [
    'Ambala', 'Bhiwani', 'Charkhi Dadri', 'Faridabad', 'Fatehabad', 'Gurugram (Gurgaon)', 'Hisar',
    'Jhajjar', 'Jind', 'Kaithal', 'Karnal', 'Kurukshetra', 'Mahendragarh', 'Nuh', 'Palwal',
    'Panchkula', 'Panipat', 'Rewari', 'Rohtak', 'Sirsa', 'Sonipat', 'Yamunanagar',
  ],
  'Himachal Pradesh': [
    'Bilaspur', 'Chamba', 'Hamirpur', 'Kangra', 'Kinnaur', 'Kullu', 'Lahaul and Spiti', 'Mandi',
    'Shimla', 'Sirmaur', 'Solan', 'Una',
  ],
  'Jharkhand': [
    'Bokaro', 'Chatra', 'Deoghar', 'Dhanbad', ' Dumka', 'East Singhbhum', 'Garhwa', 'Giridih',
    'Godda', 'Gumla', 'Hazaribag', 'Jamtara', 'Khunti', 'Koderma', 'Latehar', 'Lohardaga',
    'Pakur', 'Palamu', 'Ramgarh', 'Ranchi', 'Sahibganj', 'Seraikela-Kharsawan', 'Simdega',
    'West Singhbhum',
  ],
  'Karnataka': KARNATAKA_DISTRICTS,
  'Kerala': [
    'Alappuzha', 'Ernakulam', 'Idukki', 'Kannur', 'Kasaragod', 'Kollam', 'Kottayam', 'Kozhikode',
    'Malappuram', 'Palakkad', 'Pathanamthitta', 'Thiruvananthapuram', 'Thrissur', 'Wayanad',
  ],
  'Madhya Pradesh': [
    'Agar Malwa', 'Alirajpur', 'Anuppur', 'Ashoknagar', 'Balaghat', 'Barwani', 'Betul', 'Bhind',
    'Bhopal', 'Burhanpur', 'Chhatarpur', 'Chhindwara', 'Damoh', 'Datia', 'Dewas', 'Dhar', 'Dindori',
    'Guna', 'Gwalior', 'Harda', 'Hoshangabad (Narmadapuram)', 'Indore', 'Jabalpur', 'Jhabua',
    'Katni', 'Khandwa', 'Khargone', 'Mandla', 'Mandsaur', 'Morena', 'Narsinghpur', 'Neemuch',
    'Niwari', 'Panna', 'Raisen', 'Rajgarh', 'Ratlam', 'Rewa', 'Sagar', 'Satna', 'Sehore', 'Seoni',
    'Shahdol', 'Shajapur', 'Sheopur', 'Shivpuri', 'Sidhi', 'Singrauli', 'Tikamgarh', 'Ujjain',
    'Umaria', 'Vidisha',
  ],
  'Maharashtra': [
    'Ahmednagar', 'Akola', 'Amravati', 'Chhatrapati Sambhajinagar (Aurangabad)', 'Beed', 'Bhandara',
    'Buldhana', 'Chandrapur', 'Dhule', 'Gadchiroli', 'Gondia', 'Hingoli', 'Jalgaon', 'Jalna',
    'Kolhapur', 'Latur', 'Mumbai City', 'Mumbai Suburban', 'Nagpur', 'Nanded', 'Nandurbar',
    'Nashik', 'Dharashiv (Osmanabad)', 'Palghar', 'Parbhani', 'Pune', 'Raigad', 'Ratnagiri',
    'Sangli', 'Satara', 'Sindhudurg', 'Solapur', 'Thane', 'Wardha', 'Washim', 'Yavatmal',
  ],
  'Manipur': [
    'Bishnupur', 'Chandel', 'Churachandpur', 'Imphal East', 'Imphal West', 'Jiribam', 'Kakching',
    'Kamjong', 'Kangpokpi', 'Noney', 'Pherzawl', 'Senapati', 'Tamenglong', 'Tengnoupal', 'Thoubal',
    'Ukhrul',
  ],
  'Meghalaya': [
    'East Garo Hills', 'East Jaintia Hills', 'East Khasi Hills', 'Eastern West Khasi Hills',
    'North Garo Hills', 'Ri Bhoi', 'South Garo Hills', 'South West Garo Hills',
    'South West Khasi Hills', 'West Garo Hills', 'West Jaintia Hills', 'West Khasi Hills',
  ],
  'Mizoram': [
    'Aizawl', 'Champhai', 'Hnahthial', 'Khawzawl', 'Kolasib', 'Lawngtlai', 'Lunglei', 'Mamit',
    'Saiha', 'Saitual', 'Serchhip',
  ],
  'Nagaland': [
    'Chumoukedima', 'Dimapur', 'Kiphire', 'Kohima', 'Longleng', 'Mokokchung', 'Mon', 'Niuland',
    'Noklak', 'Peren', 'Phek', 'Shamator', 'Tseminyu', 'Tuensang', 'Wokha', 'Zunheboto',
  ],
  'Odisha': [
    'Angul', 'Balangir', 'Balasore', 'Bargarh', 'Bhadrak', 'Boudh', 'Cuttack', 'Deogarh',
    'Dhenkanal', 'Gajapati', 'Ganjam', 'Jagatsinghpur', 'Jajpur', 'Jharsuguda', 'Kalahandi',
    'Kandhamal', 'Kendrapara', 'Kendujhar (Keonjhar)', 'Khordha', 'Koraput', 'Malkangiri',
    'Mayurbhanj', 'Nabarangpur', 'Nayagarh', 'Nuapada', 'Puri', 'Rayagada', 'Sambalpur',
    'Subarnapur (Sonepur)', 'Sundargarh',
  ],
  'Punjab': [
    'Amritsar', 'Barnala', 'Bathinda', 'Faridkot', 'Fatehgarh Sahib', 'Fazilka', 'Ferozepur',
    'Gurdaspur', 'Hoshiarpur', 'Jalandhar', 'Kapurthala', 'Ludhiana', 'Malerkotla', 'Mansa',
    'Moga', 'Sri Muktsar Sahib', 'Pathankot', 'Patiala', 'Rupnagar', 'Sahibzada Ajit Singh Nagar (Mohali)',
    'Sangrur', 'Shahid Bhagat Singh Nagar (Nawanshahr)', 'Tarn Taran',
  ],
  'Rajasthan': [
    'Ajmer', 'Alwar', 'Banswara', 'Baran', 'Barmer', 'Bharatpur', 'Bhilwara', 'Bikaner', 'Bundi',
    'Chittorgarh', 'Churu', 'Dausa', 'Dholpur', 'Dungarpur', 'Hanumangarh', 'Jaipur', 'Jaisalmer',
    'Jalore', 'Jhalawar', 'Jhunjhunu', 'Jodhpur', 'Karauli', 'Kota', 'Nagaur', 'Pali', 'Pratapgarh',
    'Rajsamand', 'Sawai Madhopur', 'Sikar', 'Sirohi', 'Sri Ganganagar', 'Tonk', 'Udaipur',
  ],
  'Sikkim': [
    'Gangtok (East Sikkim)', 'Gyalshing (West Sikkim)', 'Mangan (North Sikkim)', 'Namchi (South Sikkim)',
    'Pakyong', 'Soreng',
  ],
  'Tamil Nadu': [
    'Ariyalur', 'Chengalpattu', 'Chennai', 'Coimbatore', 'Cuddalore', 'Dharmapuri', 'Dindigul',
    'Erode', 'Kallakurichi', 'Kanchipuram', 'Kanyakumari', 'Karur', 'Krishnagiri', 'Madurai',
    'Mayiladuthurai', 'Nagapattinam', 'Namakkal', 'Nilgiris', 'Perambalur', 'Pudukkottai',
    'Ramanathapuram', 'Ranipet', 'Salem', 'Sivaganga', 'Tenkasi', 'Thanjavur', 'Theni',
    'Thoothukudi (Tuticorin)', 'Tiruchirappalli', 'Tirunelveli', 'Tirupattur', 'Tiruppur',
    'Tiruvallur', 'Tiruvannamalai', 'Tiruvarur', 'Vellore', 'Viluppuram', 'Virudhunagar',
  ],
  'Telangana': [
    'Adilabad', 'Bhadradri Kothagudem', 'Hanamkonda', 'Hyderabad', 'Jagtial', 'Jangaon',
    'Jayashankar Bhupalpally', 'Jogulamba Gadwal', 'Kamareddy', 'Karimnagar', 'Khammam',
    'Komaram Bheem Asifabad', 'Mahabubabad', 'Mahabubnagar', 'Mancherial', 'Medak',
    'Medchal-Malkajgiri', 'Mulugu', 'Nagarkurnool', 'Nalgonda', 'Narayanpet', 'Nirmal',
    'Nizamabad', 'Peddapalli', 'Rajanna Sircilla', 'Rangareddy', 'Sangareddy', 'Siddipet',
    'Suryapet', 'Vikarabad', 'Wanaparthy', 'Warangal', 'Yadadri Bhuvanagiri',
  ],
  'Tripura': [
    'Dhalai', 'Gomati', 'Khowai', 'North Tripura', 'Sepahijala', 'South Tripura', 'Unakoti',
    'West Tripura',
  ],
  'Uttar Pradesh': [
    'Agra', 'Aligarh', 'Ambedkar Nagar', 'Amethi', 'Amroha', 'Auraiya', 'Ayodhya', 'Azamgarh',
    'Baghpat', 'Bahraich', 'Ballia', 'Balrampur', 'Banda', 'Barabanki', 'Bareilly', 'Basti',
    'Bhadohi', 'Bijnor', 'Budaun', 'Bulandshahr', 'Chandauli', 'Chitrakoot', 'Deoria', 'Etah',
    'Etawah', 'Farrukhabad', 'Fatehpur', 'Firozabad', 'Gautam Buddha Nagar (Noida)', 'Ghaziabad',
    'Ghazipur', 'Gonda', 'Gorakhpur', 'Hamirpur', 'Hapur', 'Hardoi', 'Hathras', 'Jalaun',
    'Jaunpur', 'Jhansi', 'Kannauj', 'Kanpur Dehat', 'Kanpur Nagar', 'Kasganj', 'Kaushambi',
    'Kushinagar', 'Lakhimpur Kheri', 'Lalitpur', 'Lucknow', 'Maharajganj', 'Mahoba', 'Mainpuri',
    'Mathura', 'Mau', 'Meerut', 'Mirzapur', 'Moradabad', 'Muzaffarnagar', 'Pilibhit', 'Pratapgarh',
    'Prayagraj', 'Raebareli', 'Rampur', 'Saharanpur', 'Sambhal', 'Sant Kabir Nagar', 'Shahjahanpur',
    'Shamli', 'Shravasti', 'Siddharthnagar', 'Sitapur', 'Sonbhadra', 'Sultanpur', 'Unnao', 'Varanasi',
  ],
  'Uttarakhand': [
    'Almora', 'Bageshwar', 'Chamoli', 'Champawat', 'Dehradun', 'Haridwar', 'Nainital',
    'Pauri Garhwal', 'Pithoragarh', 'Rudraprayag', 'Tehri Garhwal', 'Udham Singh Nagar', 'Uttarkashi',
  ],
  'West Bengal': [
    'Alipurduar', 'Bankura', 'Birbhum', 'Cooch Behar', 'Dakshin Dinajpur', 'Darjeeling', 'Hooghly',
    'Howrah', 'Jalpaiguri', 'Jhargram', 'Kalimpong', 'Kolkata', 'Malda', 'Murshidabad', 'Nadia',
    'North 24 Parganas', 'Paschim Bardhaman', 'Paschim Medinipur', 'Purba Bardhaman',
    'Purba Medinipur', 'Purulia', 'South 24 Parganas', 'Uttar Dinajpur',
  ],
  'Andaman and Nicobar Islands': [
    'Nicobar', 'North and Middle Andaman', 'South Andaman',
  ],
  'Chandigarh': [
    'Chandigarh',
  ],
  'Dadra and Nagar Haveli and Daman and Diu': [
    'Dadra and Nagar Haveli', 'Daman', 'Diu',
  ],
  'Delhi (NCT)': [
    'Central Delhi', 'East Delhi', 'New Delhi', 'North Delhi', 'North East Delhi',
    'North West Delhi', 'Shahdara', 'South Delhi', 'South East Delhi', 'South West Delhi', 'West Delhi',
  ],
  'Jammu and Kashmir': [
    'Anantnag', 'Bandipora', 'Baramulla', 'Budgam', 'Doda', 'Ganderbal', 'Jammu', 'Kathua',
    'Kishtwar', 'Kulgam', 'Kupwara', 'Poonch', 'Pulwama', 'Rajouri', 'Ramban', 'Reasi', 'Samba',
    'Shopian', 'Srinagar', 'Udhampur',
  ],
  'Ladakh': [
    'Kargil', 'Leh',
  ],
  'Lakshadweep': [
    'Lakshadweep',
  ],
  'Puducherry': [
    'Karaikal', 'Mahe', 'Puducherry', 'Yanam',
  ],
};

const BASE_SOIL_TYPES = [
  'Red soil',
  'Red sandy soil',
  'Sandy loam',
  'Loamy soil',
  'Clay soil',
  'Black soil',
  'Gravelly soil',
];

const BASE_IRRIGATION_TYPES = [
  'Drip irrigation',
  'Sprinkler',
  'Flood/Furrow irrigation',
  'Rainfed',
];

const BASE_CROP_TYPES = [
  'Fruit crops',
  'Flower crops',
  'Vegetable crops',
  'Field and commercial crops',
];

const BASE_CROPS = [
  'Pomegranate',
  'Grapes',
  'Mango',
  'Guava',
  'Sapota',
  'Papaya',
  'Banana',
  'Dragon fruit',
  'Rose',
  'Chrysanthemum',
  'Marigold',
  'Tomato',
  'Chilli',
  'Capsicum',
  'Brinjal',
  'Beans',
  'Groundnut',
  'Ridge gourd',
  'Snake gourd',
  'Bottle gourd',
  'Bitter gourd',
  'Cabbage',
  'Cauliflower',
  'Leafy vegetables',
  'Maize',
  'Ragi / Finger millet',
];

const BASE_PROBLEM_TYPES = [
  'Insect pests',
  'Diseases',
  'Nutrient problems',
  'Plant growth',
  'Soil problems',
  'Water problems',
  'Weed problems',
  'Quality problems',
];

const BASE_SERVICE_AVAILABILITIES = [
  'Planting',
  'Mulching',
  'Spraying',
  'Hoeing',
  'Harvesting',
  'Weeding',
  'Irrigation',
];

export const BASE_FARMER_EXPERIENCE_PRACTICES = [
  'Traditional Seed Treatment (Beejamrutha / Ash / Salt Water)',
  'Indigenous Pest & Disease Repellent (Neemashtra / Agniastra / Dashaparni)',
  'Farm-Made Organic Manure / FYM / Compost Application',
  'Indigenous Growth Tonic (Panchagavya / Jeevamrutha)',
  'Manual Weeding & Traditional Hand Hoeing',
  'Traditional Furrow / Flood Irrigation Scheduling',
  'Custom Plant Spacing & Intercropping Adjustment',
  'Traditional Mulching (Crop Residue / Dried Leaves / Straw)',
  'Indigenous Sticky / Light / Pheromone Traps',
  'Local Weather & Traditional Calendar Sowing / Harvesting',
  'Herbal Extract / Fermented Buttermilk Spray',
  'Traditional Pruning / Nipping / De-suckering',
  'Other Independent / Indigenous Practice',
];

const BASE_SOLUTION_TYPES = [
  'Crop advisory',
  'Insect pest management',
  'Disease management',
  'Nutrient management',
  'Soil improvement',
  'Irrigation and water management',
  'Weed management',
  'Flowering and fruit-setting management',
  'Fruit quality improvement',
  'Harvest and post-harvest management',
  'Preventive management',
  'Integrated Pest Management (IPM)',
  'Soil and water testing',
];

const BASE_MAIN_REQUIREMENTS = [
  'Advisory',
  'Advisory with field visit',
  'Machinery',
  'Materials / inputs',
  'Testing and diagnosis',
  'Field visits and other services',
];

const BASE_EQUIPMENT_OPTIONS = [
  'Tractor',
  'Rotavator',
  'Cultivator',
  'Sprayer',
  'Power weeder',
  'Tiller',
  'Seeder',
  'Pruning tools',
  'Harvesting equipment',
  'Eart agar',
  'Planter',
  'Fertigation equipment',
  'Drip installation tools',
  'Crates',
  'Weed mat',
  'Shade net',
  'Sprayer parts',
  'Spray gun',
  'Dripping material',
  'Pond sheet',
  'Mulching sheet',
  'Sickle',
];

const BASE_MATERIAL_OPTIONS = [
  'Weed mat',
  'Shade net',
  'Sprayer parts',
  'Spray gun',
  'Dripping material',
  'Pond sheet',
  'Mulching sheet',
  'Sickle',
  'Tractor',
  'Rotavator',
  'Cultivator',
  'Sprayer',
  'Power weeder',
  'Tiller',
  'Seeder',
  'Pruning tools',
  'Harvesting equipment',
  'Eart agar',
  'Planter',
  'Fertigation equipment',
  'Drip installation tools',
  'Crates',
];

const BASE_APPLICATION_TYPES = [
  'Soil application',
  'Basal application',
  'Drip / fertigation',
  'Foliar spray',
  'Seed treatment',
  'Seedling / root dip',
  'Drenching',
  'Broadcasting',
  'Spot application',
  'Bait / trap application',
  'Mechanical application',
  'No physical application — advisory only',
];

const BASE_HARVEST_QUALITY_OPTIONS = [
  'Good',
  'Medium',
  'Medium to Low',
  'Poor quality',
  'Premium',
];

const LIFECYCLE_FIELD_KEYS: (keyof CropLifecycleData)[] = [
  'visitDate',
  'advisorName',
  'visitCropStage',
  'cropObservations',
  'visitRecommendations',
  'visitApplicationType',
  'farmerFeedback',
  'visitPhotographs',
  'nextFollowUpDate',
  'farmerPracticeActivity',
  'farmerPracticeNotes',
  'farmerPracticeDate',
  'problemFieldPhotos',
  'problemSymptoms',
  'problemSeverity',
  'problemActionsTaken',
  'problemResolved',
  'waterAvailability',
  'irrigationSchedules',
  'rainfallAlert',
  'heatAlert',
  'weatherAlerts',
  'soilTestReport',
  'soilReportFileName',
  'soilReportFileData',
  'nutrientRecommendations',
  'fertilizerHistory',
  'nextSoilTestDate',
  'harvestingDate',
  'harvestedQuantity',
  'sellingPrice',
  'buyerName',
  'marketExpenses',
  'cropWiseReturns',
  'localMarketPriceInfo',
  'harvestPicking',
  'whatsappConsent',
  'advisoryMessages',
  'trainingAttendance',
  'communicationReminders',
  'schemeInformation',
  'pendingActions',
  'problemSummary',
  'solutionSummary',
  'stageRecommendedDate',
  'stageAppliedDate',
  'progressRecommendedDate',
  'progressAppliedDate',
  'advisoryRecommendedDate',
  'advisoryAppliedDate',
  'practiceRecommendedDate',
  'practiceAppliedDate',
  'pestRecommendedDate',
  'pestAppliedDate',
  'irrigationRecommendedDate',
  'irrigationAppliedDate',
  'soilRecommendedDate',
  'soilAppliedDate',
  'harvestRecommendedDate',
  'harvestAppliedDate',
  'communicationRecommendedDate',
  'communicationAppliedDate',
  'yieldRecommendedDate',
  'yieldAppliedDate',
  'solutionRecommendedDate',
  'solutionAppliedDate',
];

const EMPTY_LIFECYCLE_DATA: CropLifecycleData = {
  visitDate: '',
  advisorName: '',
  visitCropStage: '',
  cropObservations: '',
  visitRecommendations: '',
  visitApplicationType: '',
  farmerFeedback: '',
  visitPhotographs: '',
  nextFollowUpDate: '',
  farmerPracticeActivity: '',
  farmerPracticeNotes: '',
  farmerPracticeDate: '',
  problemFieldPhotos: '',
  problemSymptoms: '',
  problemSeverity: '',
  problemActionsTaken: '',
  problemResolved: '',
  waterAvailability: '',
  irrigationSchedules: '',
  rainfallAlert: '',
  heatAlert: '',
  weatherAlerts: '',
  soilTestReport: '',
  soilReportFileName: '',
  soilReportFileData: '',
  nutrientRecommendations: '',
  fertilizerHistory: '',
  nextSoilTestDate: '',
  harvestingDate: '',
  harvestedQuantity: '',
  sellingPrice: '',
  buyerName: '',
  marketExpenses: '',
  cropWiseReturns: '',
  localMarketPriceInfo: '',
  harvestPicking: '',
  whatsappConsent: '',
  advisoryMessages: '',
  trainingAttendance: '',
  communicationReminders: '',
  schemeInformation: '',
  pendingActions: '',
  problemSummary: '',
  solutionSummary: '',
  stageRecommendedDate: '',
  stageAppliedDate: '',
  progressRecommendedDate: '',
  progressAppliedDate: '',
  advisoryRecommendedDate: '',
  advisoryAppliedDate: '',
  practiceRecommendedDate: '',
  practiceAppliedDate: '',
  pestRecommendedDate: '',
  pestAppliedDate: '',
  irrigationRecommendedDate: '',
  irrigationAppliedDate: '',
  soilRecommendedDate: '',
  soilAppliedDate: '',
  harvestRecommendedDate: '',
  harvestAppliedDate: '',
  communicationRecommendedDate: '',
  communicationAppliedDate: '',
  yieldRecommendedDate: '',
  yieldAppliedDate: '',
  solutionRecommendedDate: '',
  solutionAppliedDate: '',
};

const BASE_CROP_STAGES = [
  'Land preparation',
  'Nursery',
  'Planting / establishment',
  'Germination',
  'Transplanting',
  'Vegetative growth',
  'Bud initiation',
  'Flowering',
  'Fruit setting',
  'Fruit development',
  'Fruit maturation',
  'Veraison / colour development',
  'Grain filling',
  'Tasseling and silking',
  'Pod setting',
  'Pod development',
  'Harvesting',
  'Post-harvest',
  'Dormancy',
  'Pruning',
  'Bud break',
  'Shoot growth',
  'Physiological maturity',
];

const EMPTY_FORM_DATA = {
  id: '',
  // 1. Farm Profile — all fields empty (not hardcoded)
  slNo: '',
  farmerId: '',
  name: '',
  mobileNumber: '',
  emailId: '',
  date: '',
  surveyNumber: '',
  address: '',
  pinCode: '',
  villagePanchayat: '',
  taluk: '',
  district: '',
  state: '',
  language: '',
  jobWorkLocation: '',
  acres: '',
  soilType: '',
  irrigationType: '',
  waterSource: '',

  // 2. Crop Selection — all fields empty (not hardcoded)
  cropType: '',
  crop: '',
  variety: '',
  plantingDate: '',
  cropAge: '',
  cropAcreage: '',
  gpsLocation: '',
  gpsLatitude: '',
  gpsLongitude: '',
  gpsAccuracy: '',
  plantCount: '',
  spacing: '',
  currentCropStage: '',
  additionalCrops: [] as CropSelectionItem[],

  // 3. Crop Requirements and Services — all fields empty (not hardcoded)
  cropCycleDays: '',
  cropStage: '',
  mainRequirement: '',
  problemType: '',
  serviceAvailability: '',
  solutionType: '',
  applicationMethod: '',
  serviceType: '',
  farmMaterial: '',
  equipment: '',
  harvestPlanning: '',
  packagingType: '',

  // Legacy / API sync fields
  vleFpoNo: '',
  distanceFromVle: '',
  irrigation: [] as string[],
  jobWork: [] as string[],
  popAttached: '',

  // =========================================================================
  // 2. Additional Features to Build into the Farmer Profile App (Farmer Lifecycle)
  // =========================================================================
  // 1. Farmer Visit and Advisory History
  visitDate: '',
  advisorName: '',
  visitCropStage: '',
  cropObservations: '',
  visitRecommendations: '',
  visitApplicationType: '',
  farmerFeedback: '',
  visitPhotographs: '',
  nextFollowUpDate: '',

  // 2. Practice by Farmers by His Experience
  farmerPracticeActivity: '',
  farmerPracticeNotes: '',
  farmerPracticeDate: '',

  // 3. Pest, Disease and Crop Problem Tracking
  problemFieldPhotos: '',
  problemSymptoms: '',
  problemSeverity: '',
  problemActionsTaken: '',
  problemResolved: '',

  // 3. Irrigation and Weather Alerts
  waterAvailability: '',
  irrigationSchedules: '',
  rainfallAlert: '',
  heatAlert: '',
  weatherAlerts: '',

  // 4. Soil Health and Fertilizer Recommendations
  soilTestReport: '',
  soilReportFileName: '',
  soilReportFileData: '',
  nutrientRecommendations: '',
  fertilizerHistory: '',
  nextSoilTestDate: '',

  // 5. Harvest, Yield and Market Information
  harvestingDate: '',
  harvestedQuantity: '',
  sellingPrice: '',
  buyerName: '',
  marketExpenses: '',
  cropWiseReturns: '',
  localMarketPriceInfo: '',
  harvestPicking: '',

  // 6. Farmer Communication and Follow-ups
  whatsappConsent: '',
  advisoryMessages: '',
  trainingAttendance: '',
  communicationReminders: '',
  schemeInformation: '',
  pendingActions: '',

  // 7. Problem and Solution Summary
  problemSummary: '',
  solutionSummary: '',
  stageRecommendedDate: '',
  stageAppliedDate: '',
  progressRecommendedDate: '',
  progressAppliedDate: '',
  advisoryRecommendedDate: '',
  advisoryAppliedDate: '',
  practiceRecommendedDate: '',
  practiceAppliedDate: '',
  pestRecommendedDate: '',
  pestAppliedDate: '',
  irrigationRecommendedDate: '',
  irrigationAppliedDate: '',
  soilRecommendedDate: '',
  soilAppliedDate: '',
  harvestRecommendedDate: '',
  harvestAppliedDate: '',
  communicationRecommendedDate: '',
  communicationAppliedDate: '',
  yieldRecommendedDate: '',
  yieldAppliedDate: '',
  solutionRecommendedDate: '',
  solutionAppliedDate: '',

  // 8. Farmer Life Cycle Value
  totalPurchaseCount: '',
  productsPurchaseCount: '',
  servicesPurchaseCount: '',
  lifetimePurchaseValue: '',
  farmerEngagementLevel: '',
  lastPurchaseDate: '',
  purchaseHistoryDetails: '',
  purchaseHistoryRecords: [] as FarmerPurchaseHistoryItem[],
  isPurchaseHistoryEnabled: true,
  isPopTableEnabled: true,
};

export default function PackageOfPracticeForm() {
  const router = useRouter();
  const { user, isLoggedIn, isLoading: authLoading, logout, login } = useAuth();
  const [ignoredScheduleProducts, setIgnoredScheduleProducts] = useState<Record<string, boolean>>({});

  const handleBuyScheduleProduct = (prod: ScheduleProductItem) => {
    if (!isLoggedIn || !user?.id) {
      router.push('/login?redirect=/package-of-practice');
      return;
    }
    const currentCart = readUserCart<any>(user.id);
    const existingIdx = currentCart.findIndex((item: any) => item.id === prod.id);
    const nextCart =
      existingIdx >= 0
        ? currentCart.map((item: any, idx: number) =>
            idx === existingIdx ? { ...item, quantity: Number(item.quantity || 1) + 1 } : item
          )
        : [
            ...currentCart,
            {
              id: prod.id,
              name: prod.name,
              slug: prod.slug || prod.id,
              price: Number(prod.price || 0),
              image: prod.image || '/images/products/default.png',
              sku: prod.sku || prod.id,
              quantity: 1,
            },
          ];
    writeUserCart(user.id, nextCart);
    router.push('/checkout');
  };

  // Active Menu Section on Left Sidebar:
  // 'form' -> 1. Farmer's Data
  // 'lifecycle' -> 2. Farmer's Lifecycle
  // 'pop' -> 3. Package of Practice
  const [activeTab, setActiveTab] = useState<'form' | 'lifecycle' | 'pop'>('form');
  const [formStep, setFormStep] = useState<1 | 2 | 3>(1);
  const [activeCropTab, setActiveCropTab] = useState<string>('primary');
  const [savedCropTabs, setSavedCropTabs] = useState<Record<string, boolean>>({});
  const [extraReqDropdown, setExtraReqDropdown] = useState<{ blockId: string; field: string } | null>(null);
  const [extraMatChoiceMap, setExtraMatChoiceMap] = useState<Record<string, 'YES' | 'NO'>>({});
  const [extraEqChoiceMap, setExtraEqChoiceMap] = useState<Record<string, 'YES' | 'NO'>>({});

  // Complete Form State — starts completely empty (no hardcoded values)
  const [formData, setFormData] = useState({ ...EMPTY_FORM_DATA });

  // Read-only Standardized POP Activity Schedule Table
  const [schedule, setSchedule] = useState<ScheduleRow[]>(POP_PRESETS.Maize.schedule);

  // Keep POP Activity Schedule automatically synced whenever Primary Crop changes (including from Conversational Chat)
  useEffect(() => {
    if (formData.crop && POP_PRESETS[formData.crop]) {
      setSchedule(POP_PRESETS[formData.crop].schedule);
    }
  }, [formData.crop]);

  // Status & UI States
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showReviewPreview, setShowReviewPreview] = useState(false);
  const [showFullForm, setShowFullForm] = useState(false);
  const [newChatSignal, setNewChatSignal] = useState(0);
  const [isLockedAfterSave, setIsLockedAfterSave] = useState(false);
  const [submissionSuccess, setSubmissionSuccess] = useState(false);
  const [submissionId, setSubmissionId] = useState('');
  const [savedDraftToast, setSavedDraftToast] = useState(false);

  // Soil Type, Irrigation Type, Crop Type, Crop, State & District Dropdown States
  const [soilDropdownOpen, setSoilDropdownOpen] = useState(false);
  const [newSoilInput, setNewSoilInput] = useState('');
  const [irrigationDropdownOpen, setIrrigationDropdownOpen] = useState(false);
  const [newIrrigationInput, setNewIrrigationInput] = useState('');
  const [cropTypeDropdownOpen, setCropTypeDropdownOpen] = useState(false);
  const [newCropTypeInput, setNewCropTypeInput] = useState('');
  const [cropDropdownOpen, setCropDropdownOpen] = useState(false);
  const [newCropInput, setNewCropInput] = useState('');
  const [varietyDropdownOpen, setVarietyDropdownOpen] = useState(false);
  const [newVarietyInput, setNewVarietyInput] = useState('');
  const [stateDropdownOpen, setStateDropdownOpen] = useState(false);
  const [newStateInput, setNewStateInput] = useState('');
  const [districtDropdownOpen, setDistrictDropdownOpen] = useState(false);
  const [newDistrictInput, setNewDistrictInput] = useState('');
  const [problemDropdownOpen, setProblemDropdownOpen] = useState(false);
  const [newProblemInput, setNewProblemInput] = useState('');
  const [serviceAvailabilityDropdownOpen, setServiceAvailabilityDropdownOpen] = useState(false);
  const [newServiceAvailabilityInput, setNewServiceAvailabilityInput] = useState('');
  const [solutionDropdownOpen, setSolutionDropdownOpen] = useState(false);
  const [newSolutionInput, setNewSolutionInput] = useState('');
  const [mainReqDropdownOpen, setMainReqDropdownOpen] = useState(false);
  const [newMainReqInput, setNewMainReqInput] = useState('');
  const [cropStageDropdownOpen, setCropStageDropdownOpen] = useState(false);
  const [newCropStageInput, setNewCropStageInput] = useState('');

  // Yes/No + Dropdown states for Materials Required & Equipment Required
  const [materialsRequiredChoice, setMaterialsRequiredChoice] = useState<'YES' | 'NO' | ''>('');
  const [materialsDropdownOpen, setMaterialsDropdownOpen] = useState(false);
  const [newMaterialInput, setNewMaterialInput] = useState('');

  const [equipmentRequiredChoice, setEquipmentRequiredChoice] = useState<'YES' | 'NO' | ''>('');
  const [equipmentDropdownOpen, setEquipmentDropdownOpen] = useState(false);
  const [newEquipmentInput, setNewEquipmentInput] = useState('');

  // Application Type & Crop Stage dropdown states inside 1. Farmer Visit and Advisory History
  const [visitCropStageDropdownOpen, setVisitCropStageDropdownOpen] = useState(false);
  const [newVisitCropStageInput, setNewVisitCropStageInput] = useState('');
  const [visitAppTypeDropdownOpen, setVisitAppTypeDropdownOpen] = useState(false);
  const [newVisitAppTypeInput, setNewVisitAppTypeInput] = useState('');

  // Catalog Products & Rental Equipment + Direct POP Checkout State
  const [catalogProducts, setCatalogProducts] = useState<any[]>([]);
  const [catalogRentals, setCatalogRentals] = useState<any[]>([]);
  const [materialSearch, setMaterialSearch] = useState('');
  const [selectedMaterialItems, setSelectedMaterialItems] = useState<
    { productId: string; title: string; price: number; quantity: number }[]
  >([]);
  const [selectedRentalItems, setSelectedRentalItems] = useState<
    { rentalProductId: string; title: string; dailyRate: number; securityDeposit: number; days: number }[]
  >([]);
  const [showPaymentSection, setShowPaymentSection] = useState(false);
  const [popPaymentMethod, setPopPaymentMethod] = useState<'RAZORPAY' | 'COD'>('RAZORPAY');
  const [popCheckoutLoading, setPopCheckoutLoading] = useState(false);
  const [popCheckoutError, setPopCheckoutError] = useState<string | null>(null);
  const [popCheckoutOrders, setPopCheckoutOrders] = useState<
    { id: string; orderNumber: string; type: 'PRODUCT' | 'RENTAL'; totalAmount: number }[]
  >([]);

  useEffect(() => {
    fetch('/api/products?limit=200')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.data)) {
          setCatalogProducts(d.data);
        }
      })
      .catch(() => {});
    fetch('/api/rentals')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.data)) {
          setCatalogRentals(d.data);
        }
      })
      .catch(() => {});
  }, []);

  const handleAddMaterialProduct = (prod: any) => {
    const price = Number(prod.price || prod.defaultVariant?.price || 0);
    setSelectedMaterialItems((prev) => {
      const existing = prev.find((i) => i.productId === prod.id);
      if (existing) {
        return prev.map((i) => (i.productId === prod.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { productId: prod.id, title: prod.title || prod.name, price, quantity: 1 }];
    });
    setFormData((prev) => ({
      ...prev,
      farmMaterial: prod.title || prod.name || prev.farmMaterial,
    }));
    setMaterialsRequiredChoice('YES');
  };

  const handleAddRentalEquipment = (eq: any) => {
    const dailyRate = Number(eq.dailyRate || eq.pricePerDay || 500);
    const securityDeposit = Number(eq.securityDeposit || 1000);
    setSelectedRentalItems((prev) => {
      const existing = prev.find((i) => i.rentalProductId === eq.id);
      if (existing) {
        return prev.map((i) =>
          i.rentalProductId === eq.id ? { ...i, days: i.days + 1 } : i
        );
      }
      return [
        ...prev,
        {
          rentalProductId: eq.id,
          title: eq.title || eq.name,
          dailyRate,
          securityDeposit,
          days: 1,
        },
      ];
    });
    setFormData((prev) => ({
      ...prev,
      equipment: eq.title || eq.name || prev.equipment,
    }));
    setEquipmentRequiredChoice('YES');
  };

  const handleDeclineMaterials = () => {
    setMaterialsRequiredChoice('NO');
    setMaterialsDropdownOpen(false);
    setSelectedMaterialItems([]);
    setFormData((prev) => ({ ...prev, farmMaterial: 'No' }));
  };

  const handleDeclineEquipment = () => {
    setEquipmentRequiredChoice('NO');
    setEquipmentDropdownOpen(false);
    setSelectedRentalItems([]);
    setFormData((prev) => ({ ...prev, equipment: 'No' }));
  };

  const getMissingPopPaymentFields = () => {
    const missing: string[] = [];
    if (!String(formData.name || (formData as any).farmerName || '').trim()) missing.push('Farmer Name');
    const cleanMob = String(formData.mobileNumber || user?.mobile || '').replace(/\D/g, '').slice(-10);
    if (cleanMob.length !== 10) missing.push('10-digit Mobile Number');
    if (!String(formData.villagePanchayat || (formData as any).village || '').trim()) missing.push('Village');
    if (!String(formData.taluk || '').trim()) missing.push('Taluk');
    if (!String(formData.state || '').trim()) missing.push('State');
    if (!String(formData.district || '').trim()) missing.push('District');
    const cleanPin = String(formData.pinCode || (formData as any).pincode || '').replace(/\D/g, '');
    if (cleanPin.length !== 6) missing.push('6-digit Pin Code');
    if (!String(formData.soilType || '').trim()) missing.push('Soil Type');
    if (!String(formData.irrigationType || '').trim()) missing.push('Irrigation Type');
    if (!String(formData.cropType || '').trim()) missing.push('Crop Type');
    if (!String(formData.crop || '').trim()) missing.push('Crop');
    if (selectedMaterialItems.length === 0 && selectedRentalItems.length === 0) {
      missing.push('At least 1 Product or Equipment item');
    }
    return missing;
  };

  const missingPopPaymentFields = getMissingPopPaymentFields();
  const isPopFormReadyForPayment = missingPopPaymentFields.length === 0;

  const handlePopDirectCheckout = async () => {
    setPopCheckoutError(null);
    if (selectedMaterialItems.length === 0 && selectedRentalItems.length === 0) {
      setPopCheckoutError('Please select at least one product or rental equipment item to pay.');
      return;
    }
    const missing = getMissingPopPaymentFields();
    if (missing.length > 0) {
      setPopCheckoutError(`Please complete all required form fields before paying: ${missing.join(', ')}.`);
      return;
    }
    const cleanMobile = String(formData.mobileNumber || user?.mobile || '').replace(/\D/g, '').slice(-10);
    const cleanPin = String(formData.pinCode || (formData as any).pincode || '580001').replace(/\D/g, '').slice(0, 6).padEnd(6, '0');
    const customerName = (formData.name || (formData as any).farmerName || user?.name || 'Registered Farmer').trim();
    const deliveryAddr = [formData.villagePanchayat || (formData as any).village, formData.taluk, formData.district, formData.state]
      .filter(Boolean)
      .join(', ') || 'Farm Gate Delivery';

    setPopCheckoutLoading(true);
    const placed: { id: string; orderNumber: string; type: 'PRODUCT' | 'RENTAL'; totalAmount: number }[] = [];

    try {
      if (selectedMaterialItems.length > 0) {
        const res = await fetch('/api/checkout/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user?.id || `usr-customer-${cleanMobile}`,
            items: selectedMaterialItems.map((m) => ({
              productId: m.productId,
              quantity: m.quantity,
              name: m.title,
              price: m.price,
            })),
            shippingAddress: {
              fullName: customerName,
              mobile: cleanMobile,
              addressLine: deliveryAddr,
              village: formData.villagePanchayat || (formData as any).village || '',
              taluk: formData.taluk || '',
              district: formData.district || 'Karnataka',
              state: formData.state || 'Karnataka',
              pincode: cleanPin,
            },
            paymentMethod: popPaymentMethod,
            notes: `Ordered from Package of Practice (${formData.crop || 'Crop'})`,
          }),
        });
        const json = await res.json();
        if (!json.success) {
          throw new Error(json.message || json.error || 'Failed to place material product order');
        }
        placed.push({
          id: json.order.id,
          orderNumber: json.order.orderNumber,
          type: 'PRODUCT',
          totalAmount: Number(json.order.totalAmount || 0),
        });
      }

      if (selectedRentalItems.length > 0) {
        const today = new Date();
        for (const r of selectedRentalItems) {
          const end = new Date(today.getTime() + r.days * 86400000);
          const startDate = today.toISOString().split('T')[0];
          const endDate = end.toISOString().split('T')[0];
          const res = await fetch('/api/rentals/book', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              rentalProductId: r.rentalProductId,
              rentalBasis: 'DAILY',
              startDate,
              endDate,
              customerName,
              customerMobile: cleanMobile,
              deliveryAddress: deliveryAddr,
              pincode: cleanPin,
              paymentMethod: popPaymentMethod === 'COD' ? 'COD' : 'ONLINE_UPI',
            }),
          });
          const json = await res.json();
          if (!json.success) {
            throw new Error(json.error || json.message || 'Failed to place rental equipment booking');
          }
          placed.push({
            id: json.data.id,
            orderNumber: json.data.bookingNumber || json.data.id,
            type: 'RENTAL',
            totalAmount: Number(json.data.totalPaid || r.dailyRate * r.days + r.securityDeposit),
          });
        }
      }

      setPopCheckoutOrders((prev) => [...placed, ...prev]);
      setSelectedMaterialItems([]);
      setSelectedRentalItems([]);
    } catch (err: any) {
      setPopCheckoutError(err?.message || 'Payment / order submission failed');
    } finally {
      setPopCheckoutLoading(false);
    }
  };

  // Close any open custom dropdown when clicking anywhere outside a dropdown container
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && target.closest('[data-pop-dropdown="true"]')) {
        return;
      }
      setSoilDropdownOpen(false);
      setIrrigationDropdownOpen(false);
      setCropTypeDropdownOpen(false);
      setCropDropdownOpen(false);
      setVarietyDropdownOpen(false);
      setStateDropdownOpen(false);
      setDistrictDropdownOpen(false);
      setProblemDropdownOpen(false);
      setServiceAvailabilityDropdownOpen(false);
      setSolutionDropdownOpen(false);
      setMainReqDropdownOpen(false);
      setCropStageDropdownOpen(false);
      setMaterialsDropdownOpen(false);
      setEquipmentDropdownOpen(false);
      setVisitCropStageDropdownOpen(false);
      setVisitAppTypeDropdownOpen(false);
      setExtraCropTypeOpenId(null);
      setExtraCropOpenId(null);
      setExtraVarietyOpenId(null);
      setExtraCurrentCropStageOpenId(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  // Dropdown states inside 2. Practice by Farmers by His Experience
  const [farmerPracticeDropdownOpen, setFarmerPracticeDropdownOpen] = useState(false);
  const [newFarmerPracticeInput, setNewFarmerPracticeInput] = useState('');

  // Harvested Quantity dropdown state inside 5. Harvest, Yield and Market Information
  const [harvestQuantityDropdownOpen, setHarvestQuantityDropdownOpen] = useState(false);
  const [newHarvestQuantityInput, setNewHarvestQuantityInput] = useState('');

  // Dropdown states for dynamically added Additional Crop Selection blocks
  const [currentCropStageDropdownOpen, setCurrentCropStageDropdownOpen] = useState(false);
  const [newCurrentCropStageInput, setNewCurrentCropStageInput] = useState('');
  const [extraCropTypeOpenId, setExtraCropTypeOpenId] = useState<string | null>(null);
  const [extraCropOpenId, setExtraCropOpenId] = useState<string | null>(null);
  const [extraVarietyOpenId, setExtraVarietyOpenId] = useState<string | null>(null);
  const [extraCurrentCropStageOpenId, setExtraCurrentCropStageOpenId] = useState<string | null>(
    null
  );
  const [extraCropTypeInputs, setExtraCropTypeInputs] = useState<Record<string, string>>({});
  const [extraCropInputs, setExtraCropInputs] = useState<Record<string, string>>({});
  const [extraVarietyInputs, setExtraVarietyInputs] = useState<Record<string, string>>({});
  const [extraCurrentCropStageInputs, setExtraCurrentCropStageInputs] = useState<
    Record<string, string>
  >({});

  // Selected Crop Button in Tab 2: Farmer Lifecycle ('primary' for Crop #1, or cropBlock.id for Crop #2, #3, etc.)
  const [selectedLifecycleCropId, setSelectedLifecycleCropId] = useState<string>('primary');
  // Per-crop Farmer Lifecycle state map so each crop button displays only its own Farmer Lifecycle details
  const [cropLifecycleMap, setCropLifecycleMap] = useState<Record<string, CropLifecycleData>>({});
  const [cropExtraLifecycleStagesMap, setCropExtraLifecycleStagesMap] = useState<
    Record<string, CropLifecycleData[]>
  >({});

  // Exact GPS Location Capture State for Crop Selection
  const [isCapturingGps, setIsCapturingGps] = useState<Record<string, boolean>>({});
  const [gpsError, setGpsError] = useState<Record<string, string | null>>({});

  const handleCaptureExactGps = (cropBlockId: string = 'primary') => {
    if (typeof window === 'undefined') return;

    if (!navigator.geolocation) {
      setGpsError((prev) => ({
        ...prev,
        [cropBlockId]: 'Geolocation is not supported by your browser.',
      }));
      return;
    }

    setIsCapturingGps((prev) => ({ ...prev, [cropBlockId]: true }));
    setGpsError((prev) => ({ ...prev, [cropBlockId]: null }));

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const accuracy = Math.round(position.coords.accuracy);
        const coordString = `${lat}, ${lng}`;

        if (cropBlockId === 'primary') {
          setFormData((prev) => ({
            ...prev,
            gpsLocation: coordString,
            gpsLatitude: lat,
            gpsLongitude: lng,
            gpsAccuracy: accuracy,
          }));
        } else {
          setFormData((prev) => ({
            ...prev,
            additionalCrops: (prev.additionalCrops || []).map((item) =>
              item.id === cropBlockId
                ? {
                    ...item,
                    gpsLocation: coordString,
                    gpsLatitude: lat,
                    gpsLongitude: lng,
                    gpsAccuracy: accuracy,
                  }
                : item
            ),
          }));
        }

        setIsCapturingGps((prev) => ({ ...prev, [cropBlockId]: false }));
      },
      (error) => {
        setIsCapturingGps((prev) => ({ ...prev, [cropBlockId]: false }));
        let message = 'Unable to acquire exact GPS location.';
        switch (error.code) {
          case error.PERMISSION_DENIED:
            message = 'Location permission denied. Please allow GPS access in your browser or enter coordinates manually.';
            break;
          case error.POSITION_UNAVAILABLE:
            message = 'GPS position unavailable. Please check device location settings.';
            break;
          case error.TIMEOUT:
            message = 'GPS acquisition request timed out. Please try again.';
            break;
        }
        setGpsError((prev) => ({ ...prev, [cropBlockId]: message }));
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

  const handleUsePreviousCropLocation = (cropBlockId: string, blockIndex: number) => {
    setFormData((prev) => {
      const list = prev.additionalCrops || [];
      // Always prefer the first/primary crop's location details first; fall back to a preceding added crop if primary is empty
      let sourceLoc = prev.gpsLocation || '';
      let sourceLat: any = prev.gpsLatitude ?? '';
      let sourceLng: any = prev.gpsLongitude ?? '';
      let sourceAcc: any = prev.gpsAccuracy ?? '';
      let sourceSurvey = prev.surveyNumber || '';

      if (!sourceLoc) {
        for (let i = blockIndex - 1; i >= 0; i--) {
          if (list[i]?.gpsLocation) {
            sourceLoc = list[i].gpsLocation || '';
            sourceLat = list[i].gpsLatitude ?? '';
            sourceLng = list[i].gpsLongitude ?? '';
            sourceAcc = list[i].gpsAccuracy ?? '';
            sourceSurvey = sourceSurvey || list[i].surveyNumber || '';
            break;
          }
        }
      }

      if (!sourceLoc && !sourceSurvey) {
        setGpsError((errPrev) => ({
          ...errPrev,
          [cropBlockId]: 'No previous crop GPS location or Survey Number found yet. Please capture or enter it on Crop #1 first.',
        }));
        return prev;
      }

      setGpsError((errPrev) => ({ ...errPrev, [cropBlockId]: null }));
      return {
        ...prev,
        additionalCrops: list.map((item) =>
          item.id === cropBlockId
            ? {
                ...item,
                gpsLocation: sourceLoc || item.gpsLocation,
                gpsLatitude: sourceLat !== '' ? sourceLat : item.gpsLatitude,
                gpsLongitude: sourceLng !== '' ? sourceLng : item.gpsLongitude,
                gpsAccuracy: sourceAcc !== '' ? sourceAcc : item.gpsAccuracy,
                surveyNumber: item.surveyNumber || sourceSurvey,
              }
            : item
        ),
      };
    });
  };

  // Field Camera Modal State for photographing crops and saving to DB
  const [cameraModalConfig, setCameraModalConfig] = useState<{
    isOpen: boolean;
    sectionId: string;
    sectionName: string;
    targetFieldName: string;
  }>({
    isOpen: false,
    sectionId: 'farmer-visit-photographs',
    sectionName: 'Farmer Visit Photographs',
    targetFieldName: 'visitPhotographs',
  });

  const [capturedPhotosList, setCapturedPhotosList] = useState<CapturedPhotoItem[]>([]);

  // Load cached photos from localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem('agrimart_live_field_photos');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setCapturedPhotosList(parsed);
        }
      }
    } catch {}
  }, []);

  const handleOpenCameraModal = (
    sectionId: string,
    sectionName: string,
    targetFieldName: string
  ) => {
    setCameraModalConfig({
      isOpen: true,
      sectionId,
      sectionName,
      targetFieldName,
    });
  };

  const handlePhotoSavedFromModal = ({
    fileName,
    url,
    photoId,
  }: {
    fileName: string;
    url: string;
    photoId?: string;
  }) => {
    const targetField = cameraModalConfig.targetFieldName;
    const currentCropName =
      (selectedLifecycleCropId === 'primary'
        ? formData.crop
        : (formData.additionalCrops || []).find((c) => c.id === selectedLifecycleCropId)?.crop) ||
      formData.crop ||
      'General Crop';

    const newPhotoItem: CapturedPhotoItem = {
      id: photoId || fileName,
      fileName,
      url,
      cropId: selectedLifecycleCropId,
      cropName: currentCropName,
      sectionId: cameraModalConfig.sectionId,
      capturedAt: new Date().toISOString(),
    };

    setCapturedPhotosList((prev) => [
      newPhotoItem,
      ...prev.filter((p) => p.fileName !== fileName),
    ]);

    try {
      if (typeof window !== 'undefined') {
        const raw = localStorage.getItem('agrimart_live_field_photos');
        const existing = raw ? JSON.parse(raw) : [];
        const updated = [
          newPhotoItem,
          ...existing.filter((p: any) => p.fileName !== fileName),
        ].slice(0, 50);
        localStorage.setItem('agrimart_live_field_photos', JSON.stringify(updated));
      }
    } catch {}

    setFormData((prev: any) => {
      let currentVal = '';
      if (selectedLifecycleCropId === 'primary') {
        currentVal = String(prev[targetField] || '');
      } else {
        const item = (prev.additionalCrops || []).find(
          (c: any) => c.id === selectedLifecycleCropId
        );
        currentVal = String(item?.lifecycleData?.[targetField] || '');
      }

      const existing = currentVal
        .split(',')
        .map((s: string) => s.trim())
        .filter(Boolean);
      const updatedList = existing.includes(fileName) ? existing : [...existing, fileName];
      const clamped = updatedList.slice(0, 5);
      const clampedStr = clamped.join(', ');

      const nextAdditional = (prev.additionalCrops || []).map((item: any) => {
        if (item.id === selectedLifecycleCropId) {
          return {
            ...item,
            lifecycleData: {
              ...(item.lifecycleData || {}),
              [targetField]: clampedStr,
            },
          };
        }
        return item;
      });

      return {
        ...prev,
        [targetField]: clampedStr,
        additionalCrops: nextAdditional,
      };
    });

    // Update active crop lifecycle map (up to 5 photos per crop)
    setCropLifecycleMap((prev) => {
      const currentMapLc = prev[selectedLifecycleCropId] || EMPTY_LIFECYCLE_DATA;
      const currentVal = String((currentMapLc as any)[targetField] || '');
      const existing = currentVal
        .split(',')
        .map((s: string) => s.trim())
        .filter(Boolean);
      const updatedList = existing.includes(fileName) ? existing : [...existing, fileName];
      const clamped = updatedList.slice(0, 5);
      return {
        ...prev,
        [selectedLifecycleCropId]: {
          ...currentMapLc,
          [targetField]: clamped.join(', '),
        },
      };
    });
  };

  const handleRemovePhotoFromField = (fieldName: string, photoFileName: string) => {
    setCapturedPhotosList((prev) =>
      prev.filter((p) => p.fileName !== photoFileName && p.id !== photoFileName)
    );
    try {
      if (typeof window !== 'undefined') {
        const raw = localStorage.getItem('agrimart_live_field_photos');
        if (raw) {
          const arr = JSON.parse(raw).filter(
            (p: any) => p.fileName !== photoFileName && p.id !== photoFileName
          );
          localStorage.setItem('agrimart_live_field_photos', JSON.stringify(arr));
        }
      }
    } catch {}

    setFormData((prev: any) => {
      const currentVal = String(prev[fieldName] || '');
      const remaining = currentVal
        .split(',')
        .map((s: string) => s.trim())
        .filter((s: string) => s && s !== photoFileName);
      const remainingStr = remaining.join(', ');

      const nextAdditional = (prev.additionalCrops || []).map((item: any) => {
        if (item.id === selectedLifecycleCropId) {
          return {
            ...item,
            lifecycleData: {
              ...(item.lifecycleData || {}),
              [fieldName]: remainingStr,
            },
          };
        }
        return item;
      });

      return {
        ...prev,
        [fieldName]: remainingStr,
        additionalCrops: nextAdditional,
      };
    });

    setCropLifecycleMap((prev) => {
      const currentMapLc = prev[selectedLifecycleCropId] || EMPTY_LIFECYCLE_DATA;
      const currentVal = String((currentMapLc as any)[fieldName] || '');
      const remaining = currentVal
        .split(',')
        .map((s: string) => s.trim())
        .filter((s: string) => s && s !== photoFileName);
      return {
        ...prev,
        [selectedLifecycleCropId]: {
          ...currentMapLc,
          [fieldName]: remaining.join(', '),
        },
      };
    });
  };

  // Login / Sign Up Modal state (Phone Number or Username + Password)
  const [authMode, setAuthMode] = useState<'login' | 'signin'>('login');
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Confirmation Modal state for Adding / Deleting Crops
  const [cropConfirmModal, setCropConfirmModal] = useState<{
    isOpen: boolean;
    type: 'add' | 'delete';
    targetId?: string;
    cropName?: string;
  }>({
    isOpen: false,
    type: 'add',
  });

  const handleOpenAddCropModal = () => {
    setCropConfirmModal({
      isOpen: true,
      type: 'add',
    });
  };

  const handleOpenDeleteCropModal = (targetId: string, cropName?: string) => {
    setCropConfirmModal({
      isOpen: true,
      type: 'delete',
      targetId,
      cropName: cropName || 'this crop',
    });
  };

  const handleConfirmCropModal = () => {
    if (cropConfirmModal.type === 'add') {
      handleAddNewCropBlock();
    } else if (cropConfirmModal.type === 'delete' && cropConfirmModal.targetId) {
      if (cropConfirmModal.targetId === 'primary') {
        if (formData.additionalCrops && formData.additionalCrops.length > 0) {
          const [firstAdditional, ...remaining] = formData.additionalCrops;
          const promotedLifecycle = cropLifecycleMap[firstAdditional.id] || EMPTY_LIFECYCLE_DATA;
          setCropLifecycleMap((prev) => {
            const copy = { ...prev };
            copy['primary'] = promotedLifecycle;
            delete copy[firstAdditional.id];
            return copy;
          });
          setFormData((prev) => ({
            ...prev,
            cropType: firstAdditional.cropType,
            crop: firstAdditional.crop,
            variety: firstAdditional.variety,
            plantingDate: firstAdditional.plantingDate,
            cropAge: firstAdditional.cropAge,
            cropAcreage: firstAdditional.cropAcreage,
            plantCount: firstAdditional.plantCount,
            spacing: firstAdditional.spacing,
            currentCropStage: firstAdditional.currentCropStage || '',
            surveyNumber: firstAdditional.surveyNumber || prev.surveyNumber,
            additionalCrops: remaining,
          }));
        } else {
          setCropLifecycleMap((prev) => ({
            ...prev,
            primary: { ...EMPTY_LIFECYCLE_DATA },
          }));
          setFormData((prev) => ({
            ...prev,
            cropType: '',
            crop: '',
            variety: '',
            plantingDate: '',
            cropAge: '',
            cropAcreage: '',
            plantCount: '',
            spacing: '',
            currentCropStage: '',
          }));
        }
      } else {
        handleRemoveAdditionalCrop(cropConfirmModal.targetId);
      }
    }
    setCropConfirmModal({ isOpen: false, type: 'add' });
  };
  const [authIdentifier, setAuthIdentifier] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authFullName, setAuthFullName] = useState('');
  const [authMobile, setAuthMobile] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSuccessMessage, setAuthSuccessMessage] = useState('');

  const extractLifecycleFromState = (state: Record<string, any>): CropLifecycleData => {
    const out: any = { ...EMPTY_LIFECYCLE_DATA };
    for (const k of LIFECYCLE_FIELD_KEYS) {
      out[k] = state[k] || '';
    }
    return out;
  };

  const updateLifecycleFields = (updates: Partial<CropLifecycleData>) => {
    setFormData((prev) => {
      const next = { ...prev, ...updates };
      if (selectedLifecycleCropId !== 'primary') {
        next.additionalCrops = (prev.additionalCrops || []).map((item) =>
          item.id === selectedLifecycleCropId
            ? {
                ...item,
                lifecycleData: {
                  ...(item.lifecycleData || {}),
                  ...updates,
                },
              }
            : item
        );
      }
      return next;
    });
    setCropLifecycleMap((prev) => ({
      ...prev,
      [selectedLifecycleCropId]: {
        ...(prev[selectedLifecycleCropId] || extractLifecycleFromState(formData)),
        ...updates,
      },
    }));
  };

  const handleSelectLifecycleCrop = (targetCropId: string) => {
    if (targetCropId === selectedLifecycleCropId) return;

    const currentData = extractLifecycleFromState(formData);
    const updatedMap: Record<string, CropLifecycleData> = {
      ...cropLifecycleMap,
      [selectedLifecycleCropId]: currentData,
    };

    const targetItem = (formData.additionalCrops || []).find((c) => c.id === targetCropId);
    const rawTarget: CropLifecycleData =
      updatedMap[targetCropId] ||
      (targetItem?.lifecycleData
        ? { ...EMPTY_LIFECYCLE_DATA, ...targetItem.lifecycleData }
        : { ...EMPTY_LIFECYCLE_DATA });
    const targetData: CropLifecycleData =
      targetCropId === 'primary'
        ? {
            ...rawTarget,
            soilReportFileName: rawTarget.soilReportFileName || '',
            soilReportFileData: rawTarget.soilReportFileData || '',
          }
        : {
            ...rawTarget,
            soilReportFileName:
              rawTarget.soilReportFileName ||
              targetItem?.soilReportFileName ||
              targetItem?.lifecycleData?.soilReportFileName ||
              '',
            soilReportFileData:
              rawTarget.soilReportFileData ||
              targetItem?.soilReportFileData ||
              targetItem?.lifecycleData?.soilReportFileData ||
              '',
          };

    setCropLifecycleMap(updatedMap);
    setSelectedLifecycleCropId(targetCropId);
    setVisitCropStageDropdownOpen(false);
    setVisitAppTypeDropdownOpen(false);
    setHarvestQuantityDropdownOpen(false);
    setNewVisitCropStageInput('');
    setNewVisitAppTypeInput('');
    setNewHarvestQuantityInput('');

    setFormData((prev) => ({
      ...prev,
      ...targetData,
      additionalCrops: (prev.additionalCrops || []).map((item) => {
        if (item.id === selectedLifecycleCropId) {
          return { ...item, lifecycleData: currentData };
        }
        return item;
      }),
    }));
  };

  const handleAddNewCropBlock = () => {
    const newBlock: CropSelectionItem = {
      id: `crop-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      cropType: '',
      crop: '',
      variety: '',
      plantingDate: '',
      cropAge: '',
      cropAcreage: '',
      gpsLocation: '',
      gpsLatitude: '',
      gpsLongitude: '',
      gpsAccuracy: '',
      plantCount: '',
      spacing: '',
      currentCropStage: '',
      surveyNumber: '',
      lifecycleData: { ...EMPTY_LIFECYCLE_DATA },
    };
    setCropLifecycleMap((prev) => ({
      ...prev,
      [newBlock.id]: { ...EMPTY_LIFECYCLE_DATA },
    }));
    setFormData((prev) => ({
      ...prev,
      additionalCrops: [...(prev.additionalCrops || []), newBlock],
    }));
    setSavedCropTabs((prev) => ({
      ...prev,
      [activeCropTab]: true,
    }));
    setActiveCropTab(newBlock.id);
  };

  const handleUpdateAdditionalCrop = (
    blockId: string,
    field: keyof CropSelectionItem,
    value: any
  ) => {
    setFormData((prev) => ({
      ...prev,
      additionalCrops: (prev.additionalCrops || []).map((item) =>
        item.id === blockId ? { ...item, [field]: value } : item
      ),
    }));
  };

  const handleRemoveAdditionalCrop = (blockId: string) => {
    if (selectedLifecycleCropId === blockId) {
      handleSelectLifecycleCrop('primary');
    }
    setCropLifecycleMap((prev) => {
      const copy = { ...prev };
      delete copy[blockId];
      return copy;
    });
    setFormData((prev) => ({
      ...prev,
      additionalCrops: (prev.additionalCrops || []).filter((item) => item.id !== blockId),
    }));
    if (activeCropTab === blockId) {
      setActiveCropTab('primary');
    }
  };

  /** Renders the exact same Crop Requirements & Services rows for Crop #2..N inside their Crop Selection card */
  const renderExtraCropRequirementsAndServices = (cropBlock: CropSelectionItem, idx: number) => {
    const bid = cropBlock.id;
    const isOpen = (field: string) => extraReqDropdown?.blockId === bid && extraReqDropdown?.field === field;
    const toggleDropdown = (field: string) =>
      setExtraReqDropdown((prev) => (prev?.blockId === bid && prev?.field === field ? null : { blockId: bid, field }));

    const matChoice = extraMatChoiceMap[bid];
    const eqChoice = extraEqChoiceMap[bid];
    const isMatYes = matChoice === 'YES' || Boolean(cropBlock.farmMaterial && cropBlock.farmMaterial !== 'No');
    const isMatNo = matChoice === 'NO' || cropBlock.farmMaterial === 'No';
    const isEqYes = eqChoice === 'YES' || Boolean(cropBlock.equipment && cropBlock.equipment !== 'No');
    const isEqNo = eqChoice === 'NO' || cropBlock.equipment === 'No';

    const renderSelectRow = (
      label: string,
      fieldKey: 'cropStage' | 'mainRequirement' | 'problemFaced' | 'serviceAvailability',
      options: string[],
      placeholder: string
    ) => {
      const val = String((cropBlock as any)[fieldKey] || '');
      const open = isOpen(fieldKey);
      return (
        <div className="grid grid-cols-1 md:grid-cols-12 border-b border-sky-200">
          <label className="md:col-span-3 bg-sky-50/90 px-4 py-3.5 text-xs font-bold text-sky-950 flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
            {label}
          </label>
          <div data-pop-dropdown="true" className={`md:col-span-9 bg-white p-2 relative min-w-0 ${open ? 'z-[80]' : ''}`}>
            <div className="w-full bg-white px-3 py-1.5 border border-sky-300 focus-within:ring-2 focus-within:ring-sky-500 rounded-lg flex items-center justify-between gap-2">
              <input
                type="text"
                value={val}
                onFocus={() => setExtraReqDropdown({ blockId: bid, field: fieldKey })}
                onChange={(e) => {
                  handleUpdateAdditionalCrop(bid, fieldKey, e.target.value);
                  setExtraReqDropdown({ blockId: bid, field: fieldKey });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    setExtraReqDropdown(null);
                  }
                }}
                placeholder={placeholder}
                className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
              />
              <button
                type="button"
                onClick={() => toggleDropdown(fieldKey)}
                className="text-sky-700 text-xs font-black shrink-0 cursor-pointer px-1"
                aria-label={`Toggle ${label} options`}
              >
                {open ? '▲' : '▼'}
              </button>
            </div>
            {open && (
              <div className="absolute left-2 right-2 top-full mt-1 z-[100] bg-white border-2 border-sky-600 rounded-xl shadow-2xl overflow-hidden">
                <div className="max-h-60 overflow-y-auto divide-y divide-sky-100">
                  {options
                    .filter((opt) => !val.trim() || opt.toLowerCase().includes(val.trim().toLowerCase()))
                    .map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          handleUpdateAdditionalCrop(bid, fieldKey, opt);
                          setExtraReqDropdown(null);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                          val === opt ? 'bg-sky-600 text-white font-bold' : 'bg-white hover:bg-sky-50 text-black'
                        }`}
                      >
                        <span>{opt}</span>
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      );
    };

    return (
      <div className="divide-y divide-sky-200 bg-white text-black">
        <div className="bg-gradient-to-r from-sky-700 via-blue-700 to-indigo-800 text-white px-5 py-2.5 flex items-center justify-between">
          <span className="text-xs sm:text-sm font-extrabold tracking-wide flex items-center gap-2">
            <span>Crop Requirements and Services (Crop #{idx + 2})</span>
          </span>
          <span className="text-[11px] font-bold bg-white/15 px-3 py-0.5 rounded-full text-sky-50">
            Diagnosis, Inputs &amp; Mechanization
          </span>
        </div>

        {renderSelectRow('Crop Stage', 'cropStage', BASE_CROP_STAGES, '-- Select or Type Crop Stage --')}
        {renderSelectRow('Main Requirement', 'mainRequirement', BASE_MAIN_REQUIREMENTS, '-- Select or Type Main Requirement --')}
        {renderSelectRow('Problem Type', 'problemFaced', BASE_PROBLEM_TYPES, '-- Select or Type Problem Faced --')}
        {renderSelectRow('Service Availability', 'serviceAvailability', BASE_SERVICE_AVAILABILITIES, '-- Select or Type Service Activity --')}

        {/* Materials Required */}
        <div className="grid grid-cols-1 md:grid-cols-12">
          <label className="md:col-span-3 bg-sky-50/90 px-4 py-3.5 text-xs font-bold text-sky-950 flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
            Materials Required
          </label>
          <div className="md:col-span-9 bg-white p-2 space-y-2 relative min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-lg border border-sky-300 overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setExtraMatChoiceMap((prev) => ({ ...prev, [bid]: 'YES' }));
                    if (cropBlock.farmMaterial === 'No') handleUpdateAdditionalCrop(bid, 'farmMaterial', '');
                  }}
                  className={`px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                    isMatYes ? 'bg-sky-600 text-white' : 'bg-white text-slate-700 hover:bg-sky-50'
                  }`}
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExtraMatChoiceMap((prev) => ({ ...prev, [bid]: 'NO' }));
                    handleUpdateAdditionalCrop(bid, 'farmMaterial', 'No');
                    setExtraReqDropdown(null);
                  }}
                  className={`px-4 py-1.5 text-xs font-bold border-l border-sky-300 transition cursor-pointer ${
                    isMatNo ? 'bg-slate-700 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  No
                </button>
              </div>

              {isMatYes && (
                <div className="flex-1 min-w-[220px] flex flex-wrap items-center gap-2 relative">
                  <div data-pop-dropdown="true" className={`flex-1 min-w-[180px] relative ${isOpen('farmMaterial') ? 'z-[80]' : ''}`}>
                    <div className="w-full bg-white px-3 py-1.5 border border-sky-300 focus-within:ring-2 focus-within:ring-sky-500 rounded-lg flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={cropBlock.farmMaterial && cropBlock.farmMaterial !== 'No' ? cropBlock.farmMaterial : ''}
                        onFocus={() => setExtraReqDropdown({ blockId: bid, field: 'farmMaterial' })}
                        onChange={(e) => {
                          handleUpdateAdditionalCrop(bid, 'farmMaterial', e.target.value);
                          setExtraReqDropdown({ blockId: bid, field: 'farmMaterial' });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            setExtraReqDropdown(null);
                          }
                        }}
                        placeholder="-- Select or Type Product / Material --"
                        className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => toggleDropdown('farmMaterial')}
                        className="text-sky-700 text-xs font-black shrink-0 cursor-pointer px-1"
                        aria-label="Toggle Materials options"
                      >
                        {isOpen('farmMaterial') ? '▲' : '▼'}
                      </button>
                    </div>
                    {isOpen('farmMaterial') && (
                      <div className="absolute left-0 right-0 top-full mt-1 z-[100] bg-white border-2 border-sky-600 rounded-xl shadow-2xl overflow-hidden">
                        <div className="max-h-60 overflow-y-auto divide-y divide-sky-100">
                          {catalogProducts.map((prod) => {
                            const price = Number(prod.price || prod.defaultVariant?.price || 0);
                            return (
                              <button
                                key={prod.id}
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  handleAddMaterialProduct(prod);
                                  handleUpdateAdditionalCrop(bid, 'farmMaterial', prod.title || prod.name || '');
                                  setExtraReqDropdown(null);
                                }}
                                className="w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2 bg-white hover:bg-sky-50 text-black cursor-pointer"
                              >
                                <span className="truncate">{prod.title || prod.name}</span>
                                <span className="shrink-0 font-mono text-emerald-700 font-bold">₹{price.toLocaleString('en-IN')} + Add</span>
                              </button>
                            );
                          })}
                          {BASE_MATERIAL_OPTIONS.map((matOption) => (
                            <button
                              key={matOption}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                handleUpdateAdditionalCrop(bid, 'farmMaterial', matOption);
                                setExtraReqDropdown(null);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs font-semibold cursor-pointer ${
                                cropBlock.farmMaterial === matOption ? 'bg-sky-600 text-white font-bold' : 'bg-white hover:bg-sky-50 text-black'
                              }`}
                            >
                              {matOption}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPaymentSection(true);
                      document.getElementById('pop-payment-section')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer transition"
                  >
                    Pay
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExtraMatChoiceMap((prev) => ({ ...prev, [bid]: 'NO' }));
                      handleUpdateAdditionalCrop(bid, 'farmMaterial', 'No');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs cursor-pointer transition"
                  >
                    Decline
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Equipment Required */}
        <div className="grid grid-cols-1 md:grid-cols-12">
          <label className="md:col-span-3 bg-sky-50/90 px-4 py-3.5 text-xs font-bold text-sky-950 flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
            Equipment Required
          </label>
          <div className="md:col-span-9 bg-white p-2 space-y-2 relative min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-lg border border-sky-300 overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setExtraEqChoiceMap((prev) => ({ ...prev, [bid]: 'YES' }));
                    if (cropBlock.equipment === 'No') handleUpdateAdditionalCrop(bid, 'equipment', '');
                  }}
                  className={`px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                    isEqYes ? 'bg-sky-600 text-white' : 'bg-white text-slate-700 hover:bg-sky-50'
                  }`}
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExtraEqChoiceMap((prev) => ({ ...prev, [bid]: 'NO' }));
                    handleUpdateAdditionalCrop(bid, 'equipment', 'No');
                    setExtraReqDropdown(null);
                  }}
                  className={`px-4 py-1.5 text-xs font-bold border-l border-sky-300 transition cursor-pointer ${
                    isEqNo ? 'bg-slate-700 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  No
                </button>
              </div>

              {isEqYes && (
                <div className="flex-1 min-w-[220px] flex flex-wrap items-center gap-2 relative">
                  <div data-pop-dropdown="true" className={`flex-1 min-w-[180px] relative ${isOpen('equipment') ? 'z-[80]' : ''}`}>
                    <div className="w-full bg-white px-3 py-1.5 border border-sky-300 focus-within:ring-2 focus-within:ring-sky-500 rounded-lg flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={cropBlock.equipment && cropBlock.equipment !== 'No' ? cropBlock.equipment : ''}
                        onFocus={() => setExtraReqDropdown({ blockId: bid, field: 'equipment' })}
                        onChange={(e) => {
                          handleUpdateAdditionalCrop(bid, 'equipment', e.target.value);
                          setExtraReqDropdown({ blockId: bid, field: 'equipment' });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            setExtraReqDropdown(null);
                          }
                        }}
                        placeholder="-- Select or Type Equipment --"
                        className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => toggleDropdown('equipment')}
                        className="text-sky-700 text-xs font-black shrink-0 cursor-pointer px-1"
                        aria-label="Toggle Equipment options"
                      >
                        {isOpen('equipment') ? '▲' : '▼'}
                      </button>
                    </div>
                    {isOpen('equipment') && (
                      <div className="absolute left-0 right-0 top-full mt-1 z-[100] bg-white border-2 border-sky-600 rounded-xl shadow-2xl overflow-hidden">
                        <div className="max-h-60 overflow-y-auto divide-y divide-sky-100">
                          {catalogRentals.map((eq) => {
                            const daily = Number(eq.dailyRate || eq.pricePerDay || 500);
                            return (
                              <button
                                key={eq.id}
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  handleAddRentalEquipment(eq);
                                  handleUpdateAdditionalCrop(bid, 'equipment', eq.title || eq.name || '');
                                  setExtraReqDropdown(null);
                                }}
                                className="w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2 bg-white hover:bg-sky-50 text-black cursor-pointer"
                              >
                                <span className="truncate">{eq.title || eq.name}</span>
                                <span className="shrink-0 font-mono text-emerald-700 font-bold">₹{daily.toLocaleString('en-IN')}/day + Add</span>
                              </button>
                            );
                          })}
                          {BASE_EQUIPMENT_OPTIONS.map((eqOption) => (
                            <button
                              key={eqOption}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                handleUpdateAdditionalCrop(bid, 'equipment', eqOption);
                                setExtraReqDropdown(null);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs font-semibold cursor-pointer ${
                                cropBlock.equipment === eqOption ? 'bg-sky-600 text-white font-bold' : 'bg-white hover:bg-sky-50 text-black'
                              }`}
                            >
                              {eqOption}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPaymentSection(true);
                      document.getElementById('pop-payment-section')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer transition"
                  >
                    Pay
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExtraEqChoiceMap((prev) => ({ ...prev, [bid]: 'NO' }));
                      handleUpdateAdditionalCrop(bid, 'equipment', 'No');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs cursor-pointer transition"
                  >
                    Decline
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Harvest Planning */}
        <div className="grid grid-cols-1 md:grid-cols-12">
          <label className="md:col-span-3 bg-sky-50/90 px-4 py-3.5 text-xs font-bold text-sky-950 flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
            Harvest Planning
          </label>
          <div className="md:col-span-9 bg-white p-2 min-w-0">
            <input
              type="text"
              value={cropBlock.harvestPlanning || ''}
              onChange={(e) => handleUpdateAdditionalCrop(bid, 'harvestPlanning', e.target.value)}
              placeholder="Enter Harvest Planning"
              className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-500 rounded-lg"
            />
          </div>
        </div>

        {/* Packaging Type */}
        <div className="grid grid-cols-1 md:grid-cols-12">
          <label className="md:col-span-3 bg-sky-50/90 px-4 py-3.5 text-xs font-bold text-sky-950 flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
            Packaging Type
          </label>
          <div className="md:col-span-9 bg-white p-2 min-w-0">
            <input
              type="text"
              value={cropBlock.packagingType || ''}
              onChange={(e) => handleUpdateAdditionalCrop(bid, 'packagingType', e.target.value)}
              placeholder="Enter Packaging Type"
              className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-500 rounded-lg"
            />
          </div>
        </div>
      </div>
    );
  };

  // Districts filtered strictly by the currently selected State
  const availableStateDistricts = STATE_DISTRICTS_MAP[formData.state] || [];

  const popDraftKey = `agrimart_pop_session_draft_v1_${user?.id || 'guest'}`;
  const isDraftReadyRef = React.useRef(false);

  const restorePopDraftFromStorage = (key: string): boolean => {
    if (typeof window === 'undefined') return false;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (parsed?.formData && typeof parsed.formData === 'object') {
        setFormData({ ...EMPTY_FORM_DATA, ...parsed.formData });
      }
      if (parsed?.activeTab) setActiveTab(parsed.activeTab);
      if (parsed?.formStep) setFormStep(parsed.formStep);
      if (typeof parsed?.showFullForm === 'boolean') setShowFullForm(parsed.showFullForm);
      if (Array.isArray(parsed?.schedule) && parsed.schedule.length > 0) setSchedule(parsed.schedule);
      return true;
    } catch {
      return false;
    }
  };

  // Persist half-filled form & active tab/step across page navigation and refreshes; cleared only on New / Reset / Submit
  useEffect(() => {
    if (typeof window === 'undefined' || authLoading || !isDraftReadyRef.current || isLockedAfterSave || submissionSuccess) return;
    try {
      localStorage.setItem(
        popDraftKey,
        JSON.stringify({
          formData,
          activeTab,
          formStep,
          showFullForm,
          schedule,
          savedAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [authLoading, popDraftKey, formData, activeTab, formStep, showFullForm, schedule, isLockedAfterSave, submissionSuccess]);

  // When a particular person logs in, prefill ONLY if that person has filled data earlier (or restore half-filled localStorage draft).
  useEffect(() => {
    if (authLoading) return;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('agrimart_pop_draft_v2');
    }

    if (!user) {
      const restored = restorePopDraftFromStorage('agrimart_pop_session_draft_v1_guest');
      if (!restored) {
        setFormData({ ...EMPTY_FORM_DATA });
        setSelectedLifecycleCropId('primary');
        setCropLifecycleMap({});
        setCropExtraLifecycleStagesMap({});
        setSchedule(POP_PRESETS.Maize.schedule);
        setSubmissionSuccess(false);
        setSubmissionId('');
      }
      isDraftReadyRef.current = true;
      return;
    }

    // Immediately restore any half-filled local draft for this user while checking server
    const hasLocalDraft = restorePopDraftFromStorage(`agrimart_pop_session_draft_v1_${user.id}`);
    isDraftReadyRef.current = true;

    let cancelled = false;
    const checkUserPreviousSubmission = async () => {
      try {
        const userPhone = (user.mobile || user.phone || '').replace(/\D/g, '').slice(-10);
        const params = new URLSearchParams({
          forUser: '1',
          userId: user.id || '',
          mobile: userPhone,
          email: user.email || '',
          username: user.name || '',
        });

        const res = await fetch(`/api/package-of-practice?${params.toString()}`, {
          cache: 'no-store',
        });
        const json = await res.json();

        if (cancelled) return;

        if (!hasLocalDraft && json.success && (json.lastBackendUpdatedRecord || json.record)) {
          const rec = json.lastBackendUpdatedRecord || json.record;
          const primarySavedLc = (rec as any).cropLifecycleMap?.primary || {};
          const primarySoilFileName =
            primarySavedLc.soilReportFileName ?? rec.soilReportFileName ?? '';
          const primarySoilFileData =
            primarySavedLc.soilReportFileData ?? rec.soilReportFileData ?? '';
          const loadedForm = {
            ...EMPTY_FORM_DATA,
            id: rec.id || '',
            slNo: rec.slNo || rec.trackingCode || '',
            farmerId: rec.farmerId || '',
            name: rec.name || '',
            mobileNumber: rec.mobileNumber || '',
            emailId: rec.emailId || '',
            date: rec.date || '',
            surveyNumber: rec.surveyNumber || '',
            address: rec.address || '',
            pinCode: rec.pinCode || '',
            villagePanchayat: rec.villagePanchayat || '',
            taluk: rec.taluk || '',
            district: rec.district || '',
            state: rec.state || '',
            language: rec.language || '',
            jobWorkLocation: rec.jobWorkLocation || '',
            acres: rec.acres || '',
            soilType: rec.soilType || '',
            irrigationType: rec.irrigationType || '',
            waterSource: rec.waterSource || '',
            cropType: rec.cropType || '',
            crop: rec.crop || '',
            variety: rec.variety || '',
            plantingDate: rec.plantingDate || '',
            cropAge: rec.cropAge || '',
            cropAcreage: rec.cropAcreage || '',
            plantCount: rec.plantCount || '',
            spacing: rec.spacing || '',
            currentCropStage: rec.currentCropStage || rec.cropStage || '',
            additionalCrops: Array.isArray(rec.additionalCrops) ? rec.additionalCrops : [],
            cropCycleDays: rec.cropCycleDays || '',
            cropStage: rec.cropStage || '',
            mainRequirement: rec.mainRequirement || '',
            problemType: rec.problemType || '',
            serviceAvailability: rec.serviceAvailability || '',
            solutionType: rec.solutionType || '',
            applicationMethod: rec.applicationMethod || '',
            serviceType: rec.serviceType || '',
            farmMaterial: rec.farmMaterial || '',
            equipment: rec.equipment || '',
            harvestPlanning: rec.harvestPlanning || '',
            packagingType: rec.packagingType || '',
            vleFpoNo: rec.vleFpoNo || '',
            distanceFromVle: rec.distanceFromVle || '',
            irrigation: [],
            jobWork: [],
            popAttached: '',
            visitDate: primarySavedLc.visitDate || rec.visitDate || '',
            advisorName: primarySavedLc.advisorName || rec.advisorName || '',
            visitCropStage: primarySavedLc.visitCropStage || rec.visitCropStage || '',
            cropObservations: primarySavedLc.cropObservations || rec.cropObservations || '',
            visitRecommendations:
              primarySavedLc.visitRecommendations || rec.visitRecommendations || '',
            visitApplicationType:
              primarySavedLc.visitApplicationType || rec.visitApplicationType || '',
            farmerFeedback: primarySavedLc.farmerFeedback || rec.farmerFeedback || '',
            visitPhotographs: sanitizeFieldPhotos(primarySavedLc.visitPhotographs || rec.visitPhotographs || ''),
            nextFollowUpDate: primarySavedLc.nextFollowUpDate || rec.nextFollowUpDate || '',
            farmerPracticeActivity: primarySavedLc.farmerPracticeActivity || rec.farmerPracticeActivity || '',
            farmerPracticeNotes: primarySavedLc.farmerPracticeNotes || rec.farmerPracticeNotes || '',
            farmerPracticeDate: primarySavedLc.farmerPracticeDate || rec.farmerPracticeDate || '',
            problemFieldPhotos: sanitizeFieldPhotos(primarySavedLc.problemFieldPhotos || rec.problemFieldPhotos || ''),
            problemSymptoms: primarySavedLc.problemSymptoms || rec.problemSymptoms || '',
            problemSeverity: primarySavedLc.problemSeverity || rec.problemSeverity || '',
            problemActionsTaken:
              primarySavedLc.problemActionsTaken || rec.problemActionsTaken || '',
            problemResolved: primarySavedLc.problemResolved || rec.problemResolved || '',
            waterAvailability: primarySavedLc.waterAvailability || rec.waterAvailability || '',
            irrigationSchedules:
              primarySavedLc.irrigationSchedules || rec.irrigationSchedules || '',
            rainfallAlert: primarySavedLc.rainfallAlert || rec.rainfallAlert || '',
            heatAlert: primarySavedLc.heatAlert || rec.heatAlert || '',
            weatherAlerts: primarySavedLc.weatherAlerts || rec.weatherAlerts || '',
            soilTestReport: primarySavedLc.soilTestReport || rec.soilTestReport || '',
            soilReportFileName: primarySoilFileName,
            soilReportFileData: primarySoilFileData,
            nutrientRecommendations:
              primarySavedLc.nutrientRecommendations || rec.nutrientRecommendations || '',
            fertilizerHistory: primarySavedLc.fertilizerHistory || rec.fertilizerHistory || '',
            nextSoilTestDate: primarySavedLc.nextSoilTestDate || rec.nextSoilTestDate || '',
            harvestingDate: primarySavedLc.harvestingDate || rec.harvestingDate || '',
            harvestedQuantity: primarySavedLc.harvestedQuantity || rec.harvestedQuantity || '',
            sellingPrice: primarySavedLc.sellingPrice || rec.sellingPrice || '',
            buyerName: primarySavedLc.buyerName || rec.buyerName || '',
            marketExpenses: primarySavedLc.marketExpenses || rec.marketExpenses || '',
            cropWiseReturns: primarySavedLc.cropWiseReturns || rec.cropWiseReturns || '',
            localMarketPriceInfo:
              primarySavedLc.localMarketPriceInfo || rec.localMarketPriceInfo || '',
            harvestPicking: primarySavedLc.harvestPicking || rec.harvestPicking || '',
            whatsappConsent: primarySavedLc.whatsappConsent || rec.whatsappConsent || '',
            advisoryMessages: primarySavedLc.advisoryMessages || rec.advisoryMessages || '',
            trainingAttendance: primarySavedLc.trainingAttendance || rec.trainingAttendance || '',
            communicationReminders:
              primarySavedLc.communicationReminders || rec.communicationReminders || '',
            schemeInformation: primarySavedLc.schemeInformation || rec.schemeInformation || '',
            pendingActions: primarySavedLc.pendingActions || rec.pendingActions || '',
            problemSummary: primarySavedLc.problemSummary || rec.problemSummary || '',
            solutionSummary: primarySavedLc.solutionSummary || rec.solutionSummary || '',
            stageRecommendedDate:
              primarySavedLc.stageRecommendedDate ||
              rec.stageRecommendedDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            stageAppliedDate:
              primarySavedLc.stageAppliedDate ||
              rec.stageAppliedDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            progressRecommendedDate:
              primarySavedLc.progressRecommendedDate ||
              rec.progressRecommendedDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            progressAppliedDate:
              primarySavedLc.progressAppliedDate ||
              rec.progressAppliedDate ||
              primarySavedLc.nextFollowUpDate ||
              rec.nextFollowUpDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            advisoryRecommendedDate:
              primarySavedLc.advisoryRecommendedDate ||
              rec.advisoryRecommendedDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            advisoryAppliedDate:
              primarySavedLc.advisoryAppliedDate ||
              rec.advisoryAppliedDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            practiceRecommendedDate:
              primarySavedLc.practiceRecommendedDate ||
              rec.practiceRecommendedDate ||
              primarySavedLc.farmerPracticeDate ||
              rec.farmerPracticeDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            practiceAppliedDate:
              primarySavedLc.practiceAppliedDate ||
              rec.practiceAppliedDate ||
              primarySavedLc.farmerPracticeDate ||
              rec.farmerPracticeDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            pestRecommendedDate:
              primarySavedLc.pestRecommendedDate ||
              rec.pestRecommendedDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            pestAppliedDate:
              primarySavedLc.pestAppliedDate ||
              rec.pestAppliedDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            irrigationRecommendedDate:
              primarySavedLc.irrigationRecommendedDate ||
              rec.irrigationRecommendedDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            irrigationAppliedDate:
              primarySavedLc.irrigationAppliedDate ||
              rec.irrigationAppliedDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            soilRecommendedDate:
              primarySavedLc.soilRecommendedDate ||
              rec.soilRecommendedDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            soilAppliedDate:
              primarySavedLc.soilAppliedDate ||
              rec.soilAppliedDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            harvestRecommendedDate:
              primarySavedLc.harvestRecommendedDate ||
              rec.harvestRecommendedDate ||
              primarySavedLc.harvestingDate ||
              rec.harvestingDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            harvestAppliedDate:
              primarySavedLc.harvestAppliedDate ||
              rec.harvestAppliedDate ||
              primarySavedLc.harvestingDate ||
              rec.harvestingDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            communicationRecommendedDate:
              primarySavedLc.communicationRecommendedDate ||
              rec.communicationRecommendedDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            communicationAppliedDate:
              primarySavedLc.communicationAppliedDate ||
              rec.communicationAppliedDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            yieldRecommendedDate:
              primarySavedLc.yieldRecommendedDate ||
              rec.yieldRecommendedDate ||
              primarySavedLc.harvestingDate ||
              rec.harvestingDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            yieldAppliedDate:
              primarySavedLc.yieldAppliedDate ||
              rec.yieldAppliedDate ||
              primarySavedLc.harvestingDate ||
              rec.harvestingDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            solutionRecommendedDate:
              primarySavedLc.solutionRecommendedDate ||
              rec.solutionRecommendedDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            solutionAppliedDate:
              primarySavedLc.solutionAppliedDate ||
              rec.solutionAppliedDate ||
              primarySavedLc.visitDate ||
              rec.visitDate ||
              '',
            totalPurchaseCount:
              rec.totalPurchaseCount ||
              (Array.isArray(rec.purchaseHistoryRecords) && rec.purchaseHistoryRecords.length > 0
                ? String(rec.purchaseHistoryRecords.length)
                : ''),
            productsPurchaseCount: rec.productsPurchaseCount || '',
            servicesPurchaseCount: rec.servicesPurchaseCount || '',
            lifetimePurchaseValue: rec.lifetimePurchaseValue || '',
            farmerEngagementLevel: rec.farmerEngagementLevel || '',
            lastPurchaseDate: rec.lastPurchaseDate || '',
            purchaseHistoryDetails: rec.purchaseHistoryDetails || '',
            purchaseHistoryRecords: Array.isArray(rec.purchaseHistoryRecords)
              ? rec.purchaseHistoryRecords
              : [],
            isPurchaseHistoryEnabled:
              rec.isPurchaseHistoryEnabled !== undefined
                ? Boolean(rec.isPurchaseHistoryEnabled)
                : true,
          };
          const initialLifecycleMap: Record<string, CropLifecycleData> = {
            primary: {
              ...extractLifecycleFromState(loadedForm),
              soilReportFileName: primarySoilFileName,
              soilReportFileData: primarySoilFileData,
            },
          };
          (loadedForm.additionalCrops || []).forEach((item: CropSelectionItem) => {
            const mapLc = (rec as any).cropLifecycleMap?.[item.id] || {};
            const itemLc = item.lifecycleData || {};
            initialLifecycleMap[item.id] = {
              ...EMPTY_LIFECYCLE_DATA,
              ...mapLc,
              ...itemLc,
              soilReportFileName:
                item.soilReportFileName ||
                itemLc.soilReportFileName ||
                mapLc.soilReportFileName ||
                '',
              soilReportFileData:
                item.soilReportFileData ||
                itemLc.soilReportFileData ||
                mapLc.soilReportFileData ||
                '',
            };
          });
          setCropLifecycleMap(initialLifecycleMap);
          setSelectedLifecycleCropId((prevCropId) => {
            const existsInExtra = (loadedForm.additionalCrops || []).some(
              (c: CropSelectionItem) => c.id === prevCropId
            );
            const activeCropId = prevCropId !== 'primary' && existsInExtra ? prevCropId : 'primary';
            const activeLc = initialLifecycleMap[activeCropId] || initialLifecycleMap.primary;
            const isTableActive =
              rec.isPopTableEnabled !== undefined
                ? Boolean(rec.isPopTableEnabled)
                : json.globalPopTableEnabled !== undefined
                ? Boolean(json.globalPopTableEnabled)
                : true;
            setFormData({
              ...loadedForm,
              ...activeLc,
              isPopTableEnabled: isTableActive,
            });
            return activeCropId;
          });
          const loadedExtraStages: Record<string, CropLifecycleData[]> = {};
          const rawExtra = (rec as any).cropExtraLifecycleStagesMap || {};
          for (const [k, v] of Object.entries(rawExtra)) {
            if (Array.isArray(v)) {
              loadedExtraStages[k] = v.map((stageObj: any) => ({
                ...EMPTY_LIFECYCLE_DATA,
                ...(stageObj || {}),
              }));
            }
          }
          setCropExtraLifecycleStagesMap(loadedExtraStages);

          if (Array.isArray(rec.schedule) && rec.schedule.length > 0) {
            setSchedule(rec.schedule);
          } else if (rec.crop && POP_PRESETS[rec.crop]) {
            setSchedule(POP_PRESETS[rec.crop].schedule);
          }
        } else if (!hasLocalDraft) {
          // User has NOT filled data earlier -> keep all fields completely empty
          const isTableActive =
            json.globalPopTableEnabled !== undefined ? Boolean(json.globalPopTableEnabled) : true;
          setFormData({ ...EMPTY_FORM_DATA, isPopTableEnabled: isTableActive });
          setSelectedLifecycleCropId('primary');
          setCropLifecycleMap({});
          setCropExtraLifecycleStagesMap({});
          setSchedule(POP_PRESETS.Maize.schedule);
        }
      } catch {
        if (!cancelled) {
          setFormData({ ...EMPTY_FORM_DATA });
          setSelectedLifecycleCropId('primary');
          setCropLifecycleMap({});
          setCropExtraLifecycleStagesMap({});
        }
      }
    };

    checkUserPreviousSubmission();
    const handleWindowFocusOrVisible = () => {
      if (!document.hidden) {
        checkUserPreviousSubmission();
      }
    };
    window.addEventListener('focus', handleWindowFocusOrVisible);
    document.addEventListener('visibilitychange', handleWindowFocusOrVisible);
    const pollInterval =
      activeTab === 'lifecycle'
        ? window.setInterval(() => {
            if (!document.hidden) {
              checkUserPreviousSubmission();
            }
          }, 3000)
        : null;
    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleWindowFocusOrVisible);
      document.removeEventListener('visibilitychange', handleWindowFocusOrVisible);
      if (pollInterval) {
        window.clearInterval(pollInterval);
      }
    };
  }, [user, activeTab]);

  // Handle Form Input changes (no hardcoded field overwriting)
  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;

    if (name === 'mobileNumber') {
      setFormData((prev) => ({ ...prev, mobileNumber: value.replace(/\D/g, '').slice(0, 10) }));
      return;
    }

    if (name === 'pinCode') {
      setFormData((prev) => ({ ...prev, pinCode: value.replace(/\D/g, '').slice(0, 6) }));
      return;
    }

    if (name === 'crop') {
      setFormData((prev) => ({ ...prev, crop: value }));
      if (value && POP_PRESETS[value]) {
        setSchedule(POP_PRESETS[value].schedule);
      }
      return;
    }

    if (LIFECYCLE_FIELD_KEYS.includes(name as keyof CropLifecycleData)) {
      updateLifecycleFields({ [name]: value } as Partial<CropLifecycleData>);
      return;
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Calculate current crop progress days & percentage
  const numericAgeDays = (() => {
    const match = String(formData.cropAge || '').match(/\d+/);
    if (match) return parseInt(match[0], 10);
    if (formData.plantingDate) {
      const planted = new Date(formData.plantingDate);
      if (!isNaN(planted.getTime())) {
        return Math.max(0, Math.floor((Date.now() - planted.getTime()) / (1000 * 60 * 60 * 24)));
      }
    }
    return 0;
  })();

  const totalCycleDays = Math.max(1, parseInt(formData.cropCycleDays, 10) || 110);
  const progressPercent =
    numericAgeDays > 0
      ? Math.min(100, Math.max(5, Math.round((numericAgeDays / totalCycleDays) * 100)))
      : 0;

  const getStageStatus = (row: ScheduleRow): 'COMPLETED' | 'CURRENT' | 'UPCOMING' => {
    if (numericAgeDays <= 0) return 'UPCOMING';
    if (numericAgeDays > row.endDay) return 'COMPLETED';
    if (numericAgeDays >= row.startDay && numericAgeDays <= row.endDay) return 'CURRENT';
    return 'UPCOMING';
  };

  const handleSaveDraft = () => {
    setSavedDraftToast(true);
    setTimeout(() => setSavedDraftToast(false), 3500);
  };

  const triggerUploadedFileDownload = (targetFileName: string, fileData: string) => {
    try {
      const commaIndex = fileData.indexOf(',');
      const header = fileData.slice(0, commaIndex);
      const base64String = fileData.slice(commaIndex + 1);
      const mimeMatch = header.match(/data:([^;]+);/);
      const mimeType =
        mimeMatch?.[1] ||
        (targetFileName.toLowerCase().endsWith('.jpg') ||
        targetFileName.toLowerCase().endsWith('.jpeg')
          ? 'image/jpeg'
          : 'application/pdf');
      const byteCharacters = atob(base64String);
      const byteArrays = new Uint8Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteArrays[i] = byteCharacters.charCodeAt(i);
      }
      const blob = new Blob([byteArrays], { type: mimeType });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = targetFileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
    } catch {
      const link = document.createElement('a');
      link.href = fileData;
      link.download = targetFileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleDownloadSoilReport = async (
    fileName?: string,
    fileData?: string,
    cropName?: string,
    _soilSummary?: string,
    targetCropId?: string
  ) => {
    const cleanName = (fileName || '').trim();
    if (fileData && fileData.startsWith('data:')) {
      const targetFileName = cleanName || `${cropName || formData.crop || 'Crop'}_Soil_Report.pdf`;
      triggerUploadedFileDownload(targetFileName, fileData);
      return;
    }

    // Fetch latest record from backend in case a Soil Report was just uploaded in the backend
    try {
      const userPhone = (user?.mobile || user?.phone || formData.mobileNumber || '')
        .replace(/\D/g, '')
        .slice(-10);
      const params = new URLSearchParams({
        forUser: '1',
        userId: user?.id || '',
        mobile: userPhone,
        email: user?.email || formData.emailId || '',
      });
      const res = await fetch(`/api/package-of-practice?${params.toString()}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      const rec = json?.lastBackendUpdatedRecord || json?.record;
      if (rec) {
        const cropKey = targetCropId || selectedLifecycleCropId;
        let fetchedName = '';
        let fetchedData = '';
        if (cropKey === 'primary') {
          fetchedName =
            rec.cropLifecycleMap?.primary?.soilReportFileName || rec.soilReportFileName || '';
          fetchedData =
            rec.cropLifecycleMap?.primary?.soilReportFileData || rec.soilReportFileData || '';
        } else {
          const extraCrop = (rec.additionalCrops || []).find((c: any) => c.id === cropKey);
          fetchedName =
            extraCrop?.soilReportFileName ||
            extraCrop?.lifecycleData?.soilReportFileName ||
            rec.cropLifecycleMap?.[cropKey]?.soilReportFileName ||
            '';
          fetchedData =
            extraCrop?.soilReportFileData ||
            extraCrop?.lifecycleData?.soilReportFileData ||
            rec.cropLifecycleMap?.[cropKey]?.soilReportFileData ||
            '';
        }
        if (fetchedData && fetchedData.startsWith('data:')) {
          const finalName =
            fetchedName.trim() || `${cropName || formData.crop || 'Crop'}_Soil_Report.pdf`;
          setCropLifecycleMap((prev) => ({
            ...prev,
            [cropKey]: {
              ...(prev[cropKey] || EMPTY_LIFECYCLE_DATA),
              soilReportFileName: finalName,
              soilReportFileData: fetchedData,
            },
          }));
          if (selectedLifecycleCropId === cropKey) {
            setFormData((prev) => ({
              ...prev,
              soilReportFileName: finalName,
              soilReportFileData: fetchedData,
            }));
          }
          triggerUploadedFileDownload(finalName, fetchedData);
          return;
        }
      }
    } catch {
      // ignore network error and show message below
    }

    alert('No Soil Report (JPG / PDF) has been uploaded from the backend for this crop yet.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      alert('Please enter Farmer Name.');
      return;
    }

    const phoneValidation = validatePhoneNumber(formData.mobileNumber);
    if (!phoneValidation.valid) {
      alert(phoneValidation.error || 'Please enter a valid 10-digit Mobile Number.');
      return;
    }

    const emailValidation = validateEmailOptional(formData.emailId);
    if (!emailValidation.valid) {
      alert(emailValidation.error || 'Please enter a valid Email ID or leave it empty.');
      return;
    }

    const pinValidation = validatePinCodeOptional(formData.pinCode);
    if (!pinValidation.valid) {
      alert(pinValidation.error || 'Please enter a valid 6-digit Pin Code or leave it empty.');
      return;
    }

    // Show Review Preview before confirming save
    setShowReviewPreview(true);
  };

  const handleConfirmSave = async () => {
    const phoneValidation = validatePhoneNumber(formData.mobileNumber);
    const emailValidation = validateEmailOptional(formData.emailId);
    const pinValidation = validatePinCodeOptional(formData.pinCode);
    if (!phoneValidation.valid) {
      alert(phoneValidation.error || 'Please enter a valid 10-digit Mobile Number.');
      return;
    }
    if (!emailValidation.valid) {
      alert(emailValidation.error || 'Please enter a valid Email ID or leave it empty.');
      return;
    }
    if (!pinValidation.valid) {
      alert(pinValidation.error || 'Please enter a valid 6-digit PIN Code or leave it empty.');
      return;
    }

    setIsSubmitting(true);

    try {
      const currentActiveLifecycle = extractLifecycleFromState(formData);
      const updatedMap: Record<string, CropLifecycleData> = {
        ...cropLifecycleMap,
        [selectedLifecycleCropId]: currentActiveLifecycle,
      };
      const primaryLifecycle =
        selectedLifecycleCropId === 'primary'
          ? {
              ...currentActiveLifecycle,
              soilReportFileName:
                currentActiveLifecycle.soilReportFileName ||
                cropLifecycleMap.primary?.soilReportFileName ||
                '',
              soilReportFileData:
                currentActiveLifecycle.soilReportFileData ||
                cropLifecycleMap.primary?.soilReportFileData ||
                '',
            }
          : updatedMap['primary'] || currentActiveLifecycle;
      updatedMap.primary = primaryLifecycle;
      const syncedAdditionalCrops = (formData.additionalCrops || []).map((item) => {
        const lc =
          item.id === selectedLifecycleCropId
            ? currentActiveLifecycle
            : updatedMap[item.id] || item.lifecycleData || { ...EMPTY_LIFECYCLE_DATA };
        const soilName =
          lc.soilReportFileName ||
          item.soilReportFileName ||
          item.lifecycleData?.soilReportFileName ||
          '';
        const soilData =
          lc.soilReportFileData ||
          item.soilReportFileData ||
          item.lifecycleData?.soilReportFileData ||
          '';
        const mergedLc = {
          ...lc,
          soilReportFileName: soilName,
          soilReportFileData: soilData,
        };
        updatedMap[item.id] = mergedLc;
        return {
          ...item,
          soilReportFileName: soilName,
          soilReportFileData: soilData,
          lifecycleData: mergedLc,
        };
      });

      const response = await fetch('/api/package-of-practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          ...primaryLifecycle,
          additionalCrops: syncedAdditionalCrops,
          cropLifecycleMap: updatedMap,
          cropExtraLifecycleStagesMap,
          mobileNumber: phoneValidation.cleaned,
          emailId: emailValidation.cleaned || '',
          pinCode: pinValidation.cleaned,
          userId: user?.id || '',
          schedule,
          submittedAt: new Date().toISOString(),
        }),
      });

      const result = await response
        .json()
        .catch(() => ({ success: false, error: 'Failed to parse server response.' }));

      if (!response.ok || !result.success) {
        alert(result.error || 'Validation failed. Please check your mobile number, email, and PIN code.');
        return;
      }

      if (result.record?.id) {
        setFormData((prev) => ({
          ...prev,
          id: result.record.id,
          slNo: result.trackingCode || prev.slNo,
        }));
      }

      setSubmissionId(result.trackingCode || formData.slNo || 'SUBMITTED');
      setShowReviewPreview(false);
      setIsLockedAfterSave(true);
      setSubmissionSuccess(true);
      if (typeof window !== 'undefined') {
        localStorage.removeItem(popDraftKey);
      }
    } catch (err: any) {
      alert(err?.message || 'Network error while submitting form.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleReset = () => {
    if (confirm('Are you sure you want to clear all form entries?')) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem(popDraftKey);
      }
      setFormData({ ...EMPTY_FORM_DATA });
      setSelectedLifecycleCropId('primary');
      setCropLifecycleMap({});
      setCropExtraLifecycleStagesMap({});
      setSchedule(POP_PRESETS.Maize.schedule);
      setSubmissionSuccess(false);
      setSubmissionId('');
    }
  };

  const handleSignOut = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('agrimart_pop_draft_v2');
    }
    logout();
    setFormData({ ...EMPTY_FORM_DATA });
    setSelectedLifecycleCropId('primary');
    setCropLifecycleMap({});
    setCropExtraLifecycleStagesMap({});
    setSchedule(POP_PRESETS.Maize.schedule);
    setSubmissionSuccess(false);
    setSubmissionId('');
    setActiveTab('form');
    setAuthError('');
    setAuthSuccessMessage('Signed out successfully. Page reset to a fresh form.');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCredentialAuth = async (submitType: 'login' | 'signin') => {
    setAuthError('');
    setAuthSuccessMessage('');

    const rawIdentifier = authIdentifier.trim();
    const rawPassword = authPassword.trim();

    if (!rawIdentifier) {
      setAuthError('Please enter your Phone Number or Username.');
      return;
    }

    if (!rawPassword) {
      setAuthError('Please enter your Password.');
      return;
    }

    const digitsOnly = rawIdentifier.replace(/\D/g, '');
    const isPhoneIdentifier = digitsOnly.length === 10 && /^\d+$/.test(rawIdentifier.replace(/[\s+-]/g, ''));

    if (
      !isPhoneIdentifier &&
      rawIdentifier.replace(/[\s+-]/g, '') !== '' &&
      /^\d+$/.test(rawIdentifier.replace(/[\s+-]/g, '')) &&
      digitsOnly.length !== 10
    ) {
      setAuthError('Please enter a valid 10-digit Phone Number or a valid Username.');
      return;
    }

    try {
      const res = await fetch('/api/package-of-practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'AUTH_FARMER_ACCOUNT',
          identifier: rawIdentifier,
          password: rawPassword,
          submitType,
          fullName: authFullName.trim(),
        }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setAuthError(json.error || 'Authentication failed. Please check your credentials.');
        return;
      }

      const acc = json.account;
      if (typeof window !== 'undefined' && Array.isArray(json.farmerAccounts)) {
        localStorage.setItem('agrimart_user_accounts_v1', JSON.stringify(json.farmerAccounts));
      }

      // Start with a fresh form state before logging in; if the user has prior saved records in DB, useEffect will load them
      setFormData({ ...EMPTY_FORM_DATA });
      setSelectedLifecycleCropId('primary');
      setCropLifecycleMap({});
      setCropExtraLifecycleStagesMap({});
      setSubmissionSuccess(false);
      setSubmissionId('');

      login({
        id: acc.id,
        name: acc.name,
        mobile: acc.mobile,
        phone: acc.mobile,
        email: acc.email || '',
        role: 'CUSTOMER',
        isVerified: true,
      });

      setAuthPassword('');
      setAuthError('');
      setShowAuthModal(false);
      setAuthSuccessMessage(
        submitType === 'signin'
          ? `Signed in successfully as ${acc.name}.`
          : `Logged in successfully as ${acc.name}.`
      );
    } catch (err: any) {
      setAuthError(err?.message || 'Unable to connect to authentication server.');
    }
  };

  return (
    <div className="w-full max-w-full px-3 sm:px-5 lg:px-6 py-4 space-y-6 min-w-0 overflow-x-hidden">
      {/* Draft Notification Banner */}
      {savedDraftToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-agri-dark text-white px-5 py-3.5 rounded-2xl shadow-hover flex items-center gap-3 border border-emerald-500/40 animate-fadeSlideUp">
          <CheckCircle2 className="w-5 h-5 text-agri-yellow" />
          <span className="text-sm font-semibold">Form draft saved locally!</span>
        </div>
      )}

      {/* Top Account Status Bar */}
      {isLoggedIn ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
          <div className="flex items-center gap-2.5 text-agri-green-dark">
            <div className="w-2.5 h-2.5 rounded-full bg-agri-green animate-pulse" />
            <span>
              Logged in as: <strong>{user?.name}</strong>
              {user?.mobile ? ` (${user.mobile})` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="text-slate-600 hover:text-rose-600 font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Switch Account / Sign Out</span>
          </button>
        </div>
      ) : (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
          <div className="flex items-center gap-2.5 text-slate-700 font-semibold">
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span>
              {authSuccessMessage || 'View-Only Preview — Click any field or Log In / Sign Up to fill the Package of Practice form.'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/login?redirect=/package-of-practice"
              className="px-3.5 py-1.5 rounded-xl font-bold transition cursor-pointer border bg-emerald-700 text-white border-emerald-800 hover:bg-emerald-800 shadow-xs"
            >
              Log In
            </Link>
            <Link
              href="/login?mode=signup&redirect=/package-of-practice"
              className="px-3.5 py-1.5 rounded-xl font-bold transition cursor-pointer border bg-agri-yellow text-agri-dark border-amber-400 hover:bg-amber-400 shadow-xs"
            >
              Sign Up
            </Link>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* LEFT SIDEBAR NAVBAR + MAIN WORKSPACE (POP & Farmer Life Cycle)        */}
      {/* ===================================================================== */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside className="w-full lg:w-72 shrink-0 bg-white rounded-2xl border border-emerald-200/90 shadow-sm p-4 space-y-4 lg:sticky lg:top-6 print:hidden">
          <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-emerald-900">
              Package of Practice
            </span>
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
              AI + Forms
            </span>
          </div>

          {/* PILLAR 1: PACKAGE OF PRACTICE CHAT AI + FARMER FORM */}
          <div className="space-y-3">
            {/* Row 1: Chat AI + Compact Half-Size New Chat */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowFullForm(false);
                }}
                className={`flex-1 min-w-0 px-3 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
                  !showFullForm
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-emerald-50/80 text-emerald-950 hover:bg-emerald-100 border border-emerald-200/70'
                }`}
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span className="text-left leading-tight truncate">Package of Practice Chat AI</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowFullForm(false);
                  setNewChatSignal((n) => n + 1);
                }}
                title="Start New POP Chat"
                className="shrink-0 px-2.5 py-2.5 rounded-xl text-[11px] font-extrabold bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 flex items-center gap-1 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>New</span>
              </button>
            </div>

            {/* Row 2: Main Button 1 — Farmer Form + Sub-sections */}
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowFullForm(true);
                  setActiveTab('form');
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2.5 transition cursor-pointer ${
                  showFullForm && activeTab !== 'lifecycle'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>Farmer Form</span>
              </button>

              <div className="pl-2.5 space-y-1 border-l-2 border-emerald-200 ml-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowFullForm(true);
                    setActiveTab('form');
                    setFormStep(1);
                  }}
                  className={`w-full px-3 py-2 rounded-lg text-xs font-bold text-left flex items-center gap-2 transition cursor-pointer ${
                    showFullForm && activeTab === 'form' && formStep === 1
                      ? 'bg-emerald-100 text-emerald-950'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <ClipboardList className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                  <span>Farmer Details</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowFullForm(true);
                    setActiveTab('form');
                    setFormStep(2);
                  }}
                  className={`w-full px-3 py-2 rounded-lg text-xs font-bold text-left flex items-center gap-2 transition cursor-pointer ${
                    showFullForm && activeTab === 'form' && formStep === 2
                      ? 'bg-emerald-100 text-emerald-950'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Tractor className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                  <span>Crop Details &amp; Requirements</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowFullForm(true);
                    setActiveTab('pop');
                  }}
                  className={`w-full px-3 py-2 rounded-lg text-xs font-bold text-left flex items-center gap-2 transition cursor-pointer ${
                    showFullForm && activeTab === 'pop'
                      ? 'bg-emerald-100 text-emerald-950'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Sprout className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                  <span>POP Schedules</span>
                </button>
              </div>
            </div>
          </div>

          {/* PILLAR 2: FARMER LIFE CYCLE (VIEW ONLY) */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            {/* Main Button 2 — Farmer Life Cycle + Sub-sections */}
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowFullForm(true);
                  setActiveTab('lifecycle');
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2.5 border transition cursor-pointer ${
                  showFullForm && activeTab === 'lifecycle'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200'
                }`}
              >
                <Activity className="w-4 h-4 shrink-0" />
                <span>Farmer Life Cycle</span>
              </button>

              <div className="pl-2.5 space-y-1 border-l-2 border-amber-300 ml-3">
                {[
                  { label: 'Visit & Advisory', icon: ClipboardList },
                ].map((sub) => {
                  const SubIcon = sub.icon;
                  return (
                    <button
                      key={sub.label}
                      type="button"
                      onClick={() => {
                        setShowFullForm(true);
                        setActiveTab('lifecycle');
                      }}
                      className={`w-full px-3 py-2 rounded-lg text-xs font-bold text-left flex items-center gap-2 transition cursor-pointer ${
                        showFullForm && activeTab === 'lifecycle'
                          ? 'text-amber-950 hover:bg-amber-50'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <SubIcon className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                      <span>{sub.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>

        <div className="flex-1 min-w-0 w-full space-y-6">
          {/* POP Conversational AI Assistant — stays mounted so switching preserves chat */}
          <div className={!showFullForm ? 'block' : 'hidden'}>
            <PopConversationalAssistant
              formData={formData}
              setFormData={setFormData}
              isLoggedIn={isLoggedIn}
              signedInUser={user}
              newChatSignal={newChatSignal}
              onOpenReview={() => setShowReviewPreview(true)}
              onConfirmSave={handleConfirmSave}
              isSubmitting={isSubmitting}
              submissionSuccess={submissionSuccess}
              submissionId={submissionId}
              onPrint={handlePrint}
              onResetAll={() => {
                if (typeof window !== 'undefined') {
                  localStorage.removeItem(popDraftKey);
                }
                setFormData({ ...EMPTY_FORM_DATA });
                setSelectedLifecycleCropId('primary');
                setCropLifecycleMap({});
                setCropExtraLifecycleStagesMap({});
                setSchedule(POP_PRESETS.Maize.schedule);
                setSubmissionSuccess(false);
                setSubmissionId('');
                setIsLockedAfterSave(false);
                setSavedCropTabs({});
                setActiveCropTab('primary');
              }}
              showFullForm={showFullForm}
              onToggleFullForm={() => {
                setShowFullForm((prev) => !prev);
              }}
              onOpenScheduleTab={() => {
                setShowFullForm(true);
                setActiveTab('pop');
              }}
            />
          </div>

      {showFullForm && (
        <>
      {/* Top Hero Banner — Package of Practice (POP) */}
      <div className="bg-gradient-to-r from-agri-dark via-emerald-950 to-agri-dark text-white rounded-3xl p-8 sm:p-12 shadow-card relative overflow-hidden print:hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-8 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 bg-agri-yellow text-agri-dark text-xs font-black px-3.5 py-1 rounded-full uppercase tracking-wider shadow-sm">
              <ClipboardList className="w-3.5 h-3.5" />
              Step-by-Step Crop Guide for Farmers
            </div>

            <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
              Step-by-Step Crop Guide (POP)
            </h1>

            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Follow these simple steps for your crop — from land preparation and sowing to watering, fertilizer, pest care, and harvest.
            </p>
          </div>

          <div className="flex flex-wrap md:flex-col gap-2.5 shrink-0">
            <Button
              variant="golden"
              size="sm"
              onClick={handlePrint}
              leftIcon={<Printer className="w-4 h-4" />}
            >
              Print Official Form
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleSaveDraft}
              leftIcon={<Save className="w-4 h-4" />}
            >
              Save Draft
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              leftIcon={<RotateCcw className="w-4 h-4" />}
              className="bg-white/10 text-white border-white/20 hover:bg-white/20"
            >
              Reset Form
            </Button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SEQUENTIAL STEP-BY-STEP PROGRESS HEADER (NO SIDEBAR MENU)                 */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl border border-emerald-200 shadow-xs p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { step: 1 as const, label: '1. Farmer Details', tab: 'form' as const },
            { step: 2 as const, label: '2. Crop Details & Requirements', tab: 'form' as const },
          ].map((item) => {
            const isActive = activeTab === 'form' && formStep === item.step;
            const isDone = activeTab !== 'form' || formStep > item.step;
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => {
                  setActiveTab('form');
                  setFormStep(item.step);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border ${
                  isActive
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                    : isDone
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {isDone && !isActive && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setActiveTab('pop')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
              activeTab === 'pop'
                ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            3. POP Schedule ({formData.crop || 'Maize'})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab(activeTab === 'lifecycle' ? 'form' : 'lifecycle')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
            activeTab === 'lifecycle'
              ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs'
              : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
          }`}
        >
          {activeTab === 'lifecycle' ? '← Back to Intake Steps' : 'Farmer Lifecycle (View Only)'}
        </button>
      </div>

      {/* Main Content Column */}
      <div className="w-full max-w-full min-w-0 space-y-6">
      {/* Main Form Content */}
      {isLockedAfterSave && (
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2.5 text-xs text-emerald-950 font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>
              Your Package of Practice has been saved and locked from editing here. To edit any details, please visit{' '}
              <strong>My Account &rarr; Farm Profile (Customer Data Form)</strong>.
            </span>
          </div>
          <a
            href="/account/farm-profile"
            className="shrink-0 inline-flex items-center gap-1.5 bg-agri-green hover:bg-agri-green-dark text-white font-bold text-xs px-4 py-2 rounded-xl transition"
          >
            Edit in Customer Data Form &rarr;
          </a>
        </div>
      )}

      <div
        className="w-full max-w-full min-w-0 relative"
        onClickCapture={(e) => {
          if (!authLoading && !isLoggedIn) {
            e.preventDefault();
            e.stopPropagation();
            setAuthError('');
            setShowAuthModal(true);
          }
        }}
        onFocusCapture={(e) => {
          if (!authLoading && !isLoggedIn) {
            (e.target as HTMLElement)?.blur?.();
            setAuthError('');
            setShowAuthModal(true);
          }
        }}
      >
      <form onSubmit={handleSubmit} className="w-full max-w-full min-w-0 space-y-8 print:hidden">
        <fieldset disabled={isLockedAfterSave} className="w-full max-w-full min-w-0 space-y-8 disabled:opacity-90">
        {activeTab === 'form' && (
          <>
        {/* FARMER DATA FORMS CONTAINER — Colorful Section Headers & Tinted Labels with Crisp Black Input Text */}
        <div className="w-full max-w-full min-w-0 bg-white text-black rounded-3xl border-2 border-emerald-600/40 shadow-card">
          <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white px-6 py-6 text-center border-b-2 border-emerald-700 rounded-t-[22px]">
            <div className="inline-flex items-center gap-2 bg-amber-400 text-emerald-950 text-[11px] font-black px-3 py-1 rounded-full uppercase tracking-wider mb-2">
              <ClipboardList className="w-3.5 h-3.5" />
              Official Agronomy & Farmer Intake
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-wider uppercase text-white">
              FARMER DATA FORMS
            </h2>
            <p className="text-xs text-emerald-100 font-medium mt-1">
              Complete Farm Profile, Crop Selection & Crop Requirements Intake
            </p>
          </div>

          <div className="p-4 sm:p-6 lg:p-8 space-y-8 min-w-0">
          {/* ===================================================== */}
          {/* 1. FARM PROFILE (Emerald Theme)                       */}
          {/* ===================================================== */}
          {formStep === 1 && (
          <>
          <div
            className={`w-full max-w-full min-w-0 rounded-2xl border-2 border-emerald-600 shadow-sm relative ${
              stateDropdownOpen || districtDropdownOpen || soilDropdownOpen || irrigationDropdownOpen
                ? 'z-30'
                : 'z-0'
            }`}
          >
            <div className="bg-gradient-to-r from-emerald-700 to-teal-700 text-white px-5 py-3 rounded-t-[14px] flex items-center justify-between">
              <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-amber-400 text-emerald-950 font-black text-sm flex items-center justify-center shadow-xs">
                  1
                </span>
                <span>Farm Profile</span>
              </h3>
              <span className="text-[11px] font-bold bg-white/15 px-3 py-1 rounded-full text-emerald-50">
                Farmer & Land Registry
              </span>
            </div>

            <div className="bg-white text-black rounded-b-[14px]">
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-emerald-200">
                {/* Farmer Name */}
                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  Farmer Name <span className="text-red-600 ml-1">*</span>
                </label>
                <div className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="Enter Farmer Name"
                    required
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-lg"
                  />
                </div>

                {/* Farmer ID */}
                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  Farmer ID
                </label>
                <div className="md:col-span-4 bg-white p-2 min-w-0">
                  <input
                    type="text"
                    name="farmerId"
                    value={formData.farmerId}
                    onChange={handleInputChange}
                    placeholder="Enter Farmer ID"
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-mono font-semibold text-black placeholder:text-neutral-400 border border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-lg"
                  />
                </div>
              </div>

              {/* Row 2: Mobile Number | Email ID */}
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-emerald-200">
                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  Mobile Number <span className="text-red-600 ml-1">*</span>
                </label>
                <div className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  <input
                    type="tel"
                    name="mobileNumber"
                    value={formData.mobileNumber}
                    onChange={handleInputChange}
                    placeholder="Enter 10-digit Mobile Number"
                    maxLength={10}
                    required
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-lg"
                  />
                </div>

                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  Email ID
                </label>
                <div className="md:col-span-4 bg-white p-2 min-w-0">
                  <input
                    type="email"
                    name="emailId"
                    value={formData.emailId}
                    onChange={handleInputChange}
                    placeholder="Enter Email ID"
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-lg"
                  />
                </div>
              </div>

              {/* Row 3: Date */}
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-emerald-200">
                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  Date
                </label>
                <div className="md:col-span-10 bg-white p-2 min-w-0">
                  <input
                    type="date"
                    name="date"
                    value={formData.date}
                    onChange={handleInputChange}
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black border border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-lg"
                  />
                </div>
              </div>

              {/* Row 4: Address (Full Width) */}
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-emerald-200">
                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-4 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  Address
                </label>
                <div className="md:col-span-10 bg-white p-2 min-w-0">
                  <input
                    type="text"
                    name="address"
                    value={formData.address}
                    onChange={handleInputChange}
                    placeholder="Enter Complete Address"
                    className="w-full bg-white px-2.5 py-2 text-sm font-semibold text-black placeholder:text-neutral-400 border border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-lg"
                  />
                </div>
              </div>

              {/* Row 5: Pin Code | Village */}
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-emerald-200">
                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  Pin Code
                </label>
                <div className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  <input
                    type="text"
                    name="pinCode"
                    value={formData.pinCode}
                    onChange={handleInputChange}
                    placeholder="Enter 6-digit Pin Code"
                    maxLength={6}
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-lg"
                  />
                </div>

                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  Village
                </label>
                <div className="md:col-span-4 bg-white p-2 min-w-0">
                  <input
                    type="text"
                    name="villagePanchayat"
                    value={formData.villagePanchayat}
                    onChange={handleInputChange}
                    placeholder="Enter Village"
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-lg"
                  />
                </div>
              </div>

              {/* Row 6: Taluk | District */}
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-emerald-200">
                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  Taluk
                </label>
                <div className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  <input
                    type="text"
                    name="taluk"
                    value={formData.taluk}
                    onChange={handleInputChange}
                    placeholder="Enter Taluk"
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-lg"
                  />
                </div>

                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  District
                </label>
                <div data-pop-dropdown="true" className={`md:col-span-4 bg-white p-2 relative min-w-0 ${districtDropdownOpen ? 'z-[80]' : ''}`}>
                  {/* Custom Dropdown Trigger Button for District */}
                  <div className="w-full bg-white px-3 py-1.5 border border-emerald-300 focus-within:ring-2 focus-within:ring-emerald-500 rounded-lg flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={formData.district || ''}
                      onFocus={() => setDistrictDropdownOpen(true)}
                      onChange={(e) => { const val = e.target.value; setNewDistrictInput(val); setFormData((prev) => ({ ...prev, district: val })); setDistrictDropdownOpen(true); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setDistrictDropdownOpen(false); } }}
                      placeholder={formData.state ? `-- Select or Type ${formData.state} District --` : '-- Select or Type District --'}
                      className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setDistrictDropdownOpen((prev) => !prev)}
                      className="text-emerald-700 text-xs font-black shrink-0 cursor-pointer px-1"
                      aria-label="Toggle District options"
                    >
                      {districtDropdownOpen ? '▲' : '▼'}
                    </button>
                  </div>

                  {/* Dropdown Menu with "Other District" + Text Box on 1st Row & ONLY Selected State's Districts */}
                  {districtDropdownOpen && (
                    <div className="absolute left-2 right-2 top-full mt-1 z-[100] bg-white border-2 border-emerald-600 rounded-xl shadow-2xl overflow-hidden">
                      <div className="max-h-60 overflow-y-auto divide-y divide-emerald-100">

                        {/* District Options List — Strictly Only the Selected State's Districts */}
                        {availableStateDistricts.length > 0 ? (
                          availableStateDistricts.filter((dist) => !newDistrictInput.trim() || dist.toLowerCase().includes(newDistrictInput.trim().toLowerCase())).map((dist) => {
                            const isSelected = formData.district === dist;
                            return (
                              <button
                                key={dist}
                                type="button"
                                onClick={() => {
                                  setNewDistrictInput('');
                                  setFormData((prev) => ({ ...prev, district: dist }));
                                  setDistrictDropdownOpen(false);
                                }}
                                className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-emerald-600 text-white font-bold'
                                    : 'bg-white hover:bg-emerald-50 text-black'
                                }`}
                              >
                                <span>{dist}</span>
                              </button>
                            );
                          })
                        ) : (
                          <div className="px-3.5 py-2.5 text-xs text-neutral-500 italic bg-emerald-50/30">
                            {formData.state
                              ? `Custom state "${formData.state}" selected — enter district in Other District above.`
                              : 'Please select a State first to display that state’s districts.'}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Row 7: State | Language */}
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-emerald-200">
                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  State
                </label>
                <div data-pop-dropdown="true" className={`md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-emerald-200 relative min-w-0 ${stateDropdownOpen ? 'z-[80]' : ''}`}>
                  {/* Custom Dropdown Trigger Button for State */}
                  <div className="w-full bg-white px-3 py-1.5 border border-emerald-300 focus-within:ring-2 focus-within:ring-emerald-500 rounded-lg flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={formData.state || ''}
                      onFocus={() => setStateDropdownOpen(true)}
                      onChange={(e) => { const val = e.target.value; setNewStateInput(val); setFormData((prev) => ({ ...prev, state: val, district: STATE_DISTRICTS_MAP[val]?.includes(prev.district) ? prev.district : '' })); setStateDropdownOpen(true); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setStateDropdownOpen(false); } }}
                      placeholder={'-- Select or Type State --'}
                      className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setStateDropdownOpen((prev) => !prev)}
                      className="text-emerald-700 text-xs font-black shrink-0 cursor-pointer px-1"
                      aria-label="Toggle State options"
                    >
                      {stateDropdownOpen ? '▲' : '▼'}
                    </button>
                  </div>

                  {/* Dropdown Menu with "Other State" + Text Box on 1st Row & All Indian States */}
                  {stateDropdownOpen && (
                    <div className="absolute left-2 right-2 top-full mt-1 z-[100] bg-white border-2 border-emerald-600 rounded-xl shadow-2xl overflow-hidden">
                      <div className="max-h-60 overflow-y-auto divide-y divide-emerald-100">

                        {/* All Indian States Options List */}
                        {INDIAN_STATES.filter((st) => !newStateInput.trim() || st.toLowerCase().includes(newStateInput.trim().toLowerCase())).map((st) => {
                          const isSelected = formData.state === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => {
                                setNewStateInput('');
                                setFormData((prev) => {
                                  const nextDistricts = STATE_DISTRICTS_MAP[st] || [];
                                  return {
                                    ...prev,
                                    state: st,
                                    district: nextDistricts.includes(prev.district)
                                      ? prev.district
                                      : '',
                                  };
                                });
                                setStateDropdownOpen(false);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                isSelected
                                  ? 'bg-emerald-600 text-white font-bold'
                                  : 'bg-white hover:bg-emerald-50 text-black'
                              }`}
                            >
                              <span>{st}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  Language
                </label>
                <div className="md:col-span-4 bg-white p-2 min-w-0">
                  <input
                    type="text"
                    name="language"
                    value={formData.language}
                    onChange={handleInputChange}
                    placeholder="Enter Language"
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-lg"
                  />
                </div>
              </div>

              {/* Row 8: Location (Full Width) */}
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-emerald-200">
                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-4 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  Location
                </label>
                <div className="md:col-span-10 bg-white p-2 min-w-0">
                  <input
                    type="text"
                    name="jobWorkLocation"
                    value={formData.jobWorkLocation}
                    onChange={handleInputChange}
                    placeholder="Enter Farm Location / Landmark"
                    className="w-full bg-white px-2.5 py-2 text-sm font-semibold text-black placeholder:text-neutral-400 border border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-lg"
                  />
                </div>
              </div>

              {/* Row 9: Farm Acreage | Soil Type */}
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-emerald-200">
                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  Farm Acreage
                </label>
                <div className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  <input
                    type="text"
                    name="acres"
                    value={formData.acres}
                    onChange={handleInputChange}
                    placeholder="Enter Farm Acreage"
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-lg"
                  />
                </div>

                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  Soil Type
                </label>
                <div data-pop-dropdown="true" className="md:col-span-4 bg-white p-2 relative min-w-0">
                  {/* Custom Dropdown Trigger Button */}
                  <div className="w-full bg-white px-3 py-1.5 border border-emerald-300 focus-within:ring-2 focus-within:ring-emerald-500 rounded-lg flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={formData.soilType || ''}
                      onFocus={() => setSoilDropdownOpen(true)}
                      onChange={(e) => { const val = e.target.value; setNewSoilInput(val); setFormData((prev) => ({ ...prev, soilType: val })); setSoilDropdownOpen(true); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setSoilDropdownOpen(false); } }}
                      placeholder={'-- Select or Type Soil Type --'}
                      className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setSoilDropdownOpen((prev) => !prev)}
                      className="text-emerald-700 text-xs font-black shrink-0 cursor-pointer px-1"
                      aria-label="Toggle Soil options"
                    >
                      {soilDropdownOpen ? '▲' : '▼'}
                    </button>
                  </div>

                  {/* Dropdown Menu with "Other Soil" + Text Box on the 1st Row at the Top of the Column */}
                  {soilDropdownOpen && (
                    <div className="absolute left-2 right-2 top-full mt-1 z-[100] bg-white border-2 border-emerald-600 rounded-xl shadow-2xl overflow-hidden">
                      <div className="max-h-60 overflow-y-auto divide-y divide-emerald-100">

                        {/* Soil Type Options List (Only standard soil options in scroll) */}
                        {BASE_SOIL_TYPES.filter((soilOption) => !newSoilInput.trim() || soilOption.toLowerCase().includes(newSoilInput.trim().toLowerCase())).map((soilOption) => {
                          const isSelected = formData.soilType === soilOption;
                          return (
                            <button
                              key={soilOption}
                              type="button"
                              onClick={() => {
                                setNewSoilInput('');
                                setFormData((prev) => ({ ...prev, soilType: soilOption }));
                                setSoilDropdownOpen(false);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                isSelected
                                  ? 'bg-emerald-600 text-white font-bold'
                                  : 'bg-white hover:bg-emerald-50 text-black'
                              }`}
                            >
                              <span>{soilOption}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Row 10: Irrigation Type | Water Source */}
              <div className="grid grid-cols-1 md:grid-cols-12">
                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  Irrigation Type
                </label>
                <div data-pop-dropdown="true" className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-emerald-200 relative min-w-0">
                  {/* Custom Dropdown Trigger Button for Irrigation Type */}
                  <div className="w-full bg-white px-3 py-1.5 border border-emerald-300 focus-within:ring-2 focus-within:ring-emerald-500 rounded-lg flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={formData.irrigationType || ''}
                      onFocus={() => setIrrigationDropdownOpen(true)}
                      onChange={(e) => { const val = e.target.value; setNewIrrigationInput(val); setFormData((prev) => ({ ...prev, irrigationType: val })); setIrrigationDropdownOpen(true); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setIrrigationDropdownOpen(false); } }}
                      placeholder={'-- Select or Type Irrigation Type --'}
                      className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setIrrigationDropdownOpen((prev) => !prev)}
                      className="text-emerald-700 text-xs font-black shrink-0 cursor-pointer px-1"
                      aria-label="Toggle Irrigation options"
                    >
                      {irrigationDropdownOpen ? '▲' : '▼'}
                    </button>
                  </div>

                  {/* Dropdown Menu with "Other Irrigation" + Text Box on the 1st Row at the Top of the Column */}
                  {irrigationDropdownOpen && (
                    <div className="absolute left-2 right-2 top-full mt-1 z-[100] bg-white border-2 border-emerald-600 rounded-xl shadow-2xl overflow-hidden">
                      <div className="max-h-60 overflow-y-auto divide-y divide-emerald-100">

                        {/* Irrigation Type Options List */}
                        {BASE_IRRIGATION_TYPES.filter((irrOption) => !newIrrigationInput.trim() || irrOption.toLowerCase().includes(newIrrigationInput.trim().toLowerCase())).map((irrOption) => {
                          const isSelected = formData.irrigationType === irrOption;
                          return (
                            <button
                              key={irrOption}
                              type="button"
                              onClick={() => {
                                setNewIrrigationInput('');
                                setFormData((prev) => ({ ...prev, irrigationType: irrOption }));
                                setIrrigationDropdownOpen(false);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                isSelected
                                  ? 'bg-emerald-600 text-white font-bold'
                                  : 'bg-white hover:bg-emerald-50 text-black'
                              }`}
                            >
                              <span>{irrOption}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <label className="md:col-span-2 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-950 flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                  Water Source
                </label>
                <div className="md:col-span-4 bg-white p-2 min-w-0">
                  <input
                    type="text"
                    name="waterSource"
                    value={formData.waterSource}
                    onChange={handleInputChange}
                    placeholder="Enter Water Source"
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-lg"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => {
                setFormStep(2);
                window.scrollTo({ top: 180, behavior: 'smooth' });
              }}
              rightIcon={<ArrowRight className="w-4 h-4" />}
              className="px-6 font-black shadow-sm"
            >
              Next: Crop Details &amp; Requirements
            </Button>
          </div>
          </>
          )}

          {/* ===================================================== */}
          {/* 2. CROP SELECTION & REQUIREMENTS (Single Active Tab)  */}
          {/* ===================================================== */}
          {formStep === 2 && (() => {
            const resolvedCropTab =
              activeCropTab === 'primary' ||
              (formData.additionalCrops || []).some((c) => c.id === activeCropTab)
                ? activeCropTab
                : 'primary';

            return (
          <>
          {/* Sequential Crop Tabs Bar — 1 active crop card at a time */}
          <div className="bg-white rounded-2xl border border-amber-200 shadow-2xs p-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveCropTab('primary')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition cursor-pointer ${
                  resolvedCropTab === 'primary'
                    ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                    : 'bg-amber-50 text-amber-950 border-amber-200 hover:bg-amber-100'
                }`}
              >
                <span>Crop #1{formData.crop ? `: ${formData.crop}` : ''}</span>
                {(savedCropTabs.primary || Boolean(formData.crop)) && (
                  <CheckCircle2
                    className={`w-3.5 h-3.5 ${
                      resolvedCropTab === 'primary' ? 'text-white' : 'text-emerald-600'
                    }`}
                  />
                )}
              </button>

              {(formData.additionalCrops || []).map((cb, idx) => {
                const isSelectedTab = resolvedCropTab === cb.id;
                const isSavedTab = Boolean(savedCropTabs[cb.id] || cb.crop);
                return (
                  <button
                    key={cb.id}
                    type="button"
                    onClick={() => setActiveCropTab(cb.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition cursor-pointer ${
                      isSelectedTab
                        ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                        : 'bg-amber-50 text-amber-950 border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    <span>Crop #{idx + 2}{cb.crop ? `: ${cb.crop}` : ''}</span>
                    {isSavedTab && (
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${
                          isSelectedTab ? 'text-white' : 'text-emerald-600'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleOpenAddCropModal}
              className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
            >
              <span>+ Add New Crop</span>
            </button>
          </div>

          {resolvedCropTab === 'primary' && (
          <div className={`w-full max-w-full min-w-0 rounded-2xl border-2 border-amber-500 shadow-sm relative ${cropTypeDropdownOpen || cropDropdownOpen || varietyDropdownOpen || cropStageDropdownOpen || problemDropdownOpen || mainReqDropdownOpen || solutionDropdownOpen || serviceAvailabilityDropdownOpen || materialsDropdownOpen || equipmentDropdownOpen ? 'z-30' : 'z-0'}`}>
            <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-orange-600 text-white px-5 py-3 rounded-t-[14px] flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-white text-amber-900 font-black text-sm flex items-center justify-center shadow-xs">
                  2
                </span>
                <span>Crop Selection</span>
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenAddCropModal}
                  className="bg-white hover:bg-amber-50 text-amber-950 font-black text-xs px-3.5 py-1.5 rounded-full shadow-sm border border-amber-200 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <span>+ Add New Crop</span>
                </button>
                {(formData.crop || formData.cropType || (formData.additionalCrops && formData.additionalCrops.length > 0)) && (
                  <button
                    type="button"
                    onClick={() => handleOpenDeleteCropModal('primary', formData.crop || 'Crop #1')}
                    className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-3 py-1.5 rounded-full shadow-sm transition cursor-pointer flex items-center gap-1"
                    title="Delete this crop"
                  >
                    <span>Delete Crop</span>
                  </button>
                )}
              </div>
            </div>

            <div className="bg-white text-black">
              {/* Row 1: Crop type | Crop */}
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-amber-200">
                <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                  Crop type
                </label>
                <div data-pop-dropdown="true" className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-amber-200 relative min-w-0">
                  {/* Custom Dropdown Trigger Button for Crop Type */}
                  <div className="w-full bg-white px-3 py-1.5 border border-amber-300 focus-within:ring-2 focus-within:ring-amber-500 rounded-lg flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={formData.cropType || ''}
                      onFocus={() => setCropTypeDropdownOpen(true)}
                      onChange={(e) => { const val = e.target.value; setNewCropTypeInput(val); setFormData((prev) => ({ ...prev, cropType: val })); setCropTypeDropdownOpen(true); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setCropTypeDropdownOpen(false); } }}
                      placeholder={'-- Select or Type Crop Type --'}
                      className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setCropTypeDropdownOpen((prev) => !prev)}
                      className="text-amber-700 text-xs font-black shrink-0 cursor-pointer px-1"
                      aria-label="Toggle CropType options"
                    >
                      {cropTypeDropdownOpen ? '▲' : '▼'}
                    </button>
                  </div>

                  {/* Dropdown Menu with "Other Crop Type" + Text Box on the 1st Row at the Top of the Column */}
                  {cropTypeDropdownOpen && (
                    <div className="absolute left-2 right-2 top-full mt-1 z-[100] bg-white border-2 border-amber-500 rounded-xl shadow-2xl overflow-hidden">
                      <div className="max-h-60 overflow-y-auto divide-y divide-amber-100">

                        {/* Crop Type Options List */}
                        {BASE_CROP_TYPES.filter((cropTypeOption) => !newCropTypeInput.trim() || cropTypeOption.toLowerCase().includes(newCropTypeInput.trim().toLowerCase())).map((cropTypeOption) => {
                          const isSelected = formData.cropType === cropTypeOption;
                          return (
                            <button
                              key={cropTypeOption}
                              type="button"
                              onClick={() => {
                                setNewCropTypeInput('');
                                setFormData((prev) => ({ ...prev, cropType: cropTypeOption }));
                                setCropTypeDropdownOpen(false);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                isSelected
                                  ? 'bg-amber-500 text-slate-950 font-bold'
                                  : 'bg-white hover:bg-amber-50 text-black'
                              }`}
                            >
                              <span>{cropTypeOption}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                  Crop
                </label>
                <div data-pop-dropdown="true" className="md:col-span-4 bg-white p-2 relative min-w-0">
                  {/* Custom Dropdown Trigger Button for Crop */}
                  <div className="w-full bg-white px-3 py-1.5 border border-amber-300 focus-within:ring-2 focus-within:ring-amber-500 rounded-lg flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={formData.crop || ''}
                      onFocus={() => setCropDropdownOpen(true)}
                      onChange={(e) => { const val = e.target.value; setNewCropInput(val); setFormData((prev) => ({ ...prev, crop: val })); setCropDropdownOpen(true); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setCropDropdownOpen(false); } }}
                      placeholder={'-- Select or Type Crop --'}
                      className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setCropDropdownOpen((prev) => !prev)}
                      className="text-amber-700 text-xs font-black shrink-0 cursor-pointer px-1"
                      aria-label="Toggle Crop options"
                    >
                      {cropDropdownOpen ? '▲' : '▼'}
                    </button>
                  </div>

                  {/* Dropdown Menu with "Other Crop" + Text Box on the 1st Row at the Top of the Column */}
                  {cropDropdownOpen && (
                    <div className="absolute left-2 right-2 top-full mt-1 z-[100] bg-white border-2 border-amber-500 rounded-xl shadow-2xl overflow-hidden">
                      <div className="max-h-60 overflow-y-auto divide-y divide-amber-100">

                        {/* Crop Options List */}
                        {BASE_CROPS.filter((cropOption) => !newCropInput.trim() || cropOption.toLowerCase().includes(newCropInput.trim().toLowerCase())).map((cropOption) => {
                          const isSelected = formData.crop === cropOption;
                          return (
                            <button
                              key={cropOption}
                              type="button"
                              onClick={() => {
                                setNewCropInput('');
                                setFormData((prev) => ({ ...prev, crop: cropOption }));
                                if (POP_PRESETS[cropOption]) {
                                  setSchedule(POP_PRESETS[cropOption].schedule);
                                }
                                setCropDropdownOpen(false);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                isSelected
                                  ? 'bg-amber-500 text-slate-950 font-bold'
                                  : 'bg-white hover:bg-amber-50 text-black'
                              }`}
                            >
                              <span>{cropOption}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Row 2: Variety | Planting Date */}
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-amber-200">
                <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                  Variety
                </label>
                <div data-pop-dropdown="true" className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-amber-200 relative min-w-0">
                  {/* Custom Dropdown Trigger Button for Variety */}
                  <div className="w-full bg-white px-3 py-1.5 border border-amber-300 focus-within:ring-2 focus-within:ring-amber-500 rounded-lg flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={formData.variety || ''}
                      onFocus={() => setVarietyDropdownOpen(true)}
                      onChange={(e) => { const val = e.target.value; setNewVarietyInput(val); setFormData((prev) => ({ ...prev, variety: val })); setVarietyDropdownOpen(true); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setVarietyDropdownOpen(false); } }}
                      placeholder={'-- Select or Type Variety --'}
                      className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setVarietyDropdownOpen((prev) => !prev)}
                      className="text-amber-700 text-xs font-black shrink-0 cursor-pointer px-1"
                      aria-label="Toggle Variety options"
                    >
                      {varietyDropdownOpen ? '▲' : '▼'}
                    </button>
                  </div>

                  {/* Dropdown Menu with Variety Options */}
                  {varietyDropdownOpen && (
                    <div className="absolute left-2 right-2 top-full mt-1 z-[100] bg-white border-2 border-amber-500 rounded-xl shadow-2xl overflow-hidden">
                      <div className="max-h-64 overflow-y-auto divide-y divide-amber-100">
                        {CROP_VARIETIES_BY_CATEGORY.map((group) => {
                          const q = newVarietyInput.trim().toLowerCase();
                          const filteredVarieties = q
                            ? group.varieties.filter((v) => v.toLowerCase().includes(q))
                            : group.varieties;
                          if (filteredVarieties.length === 0) return null;
                          return (
                            <div key={group.category} className="py-1">
                              <div className="px-3.5 py-1 bg-amber-100/70 text-[10px] font-black uppercase tracking-wider text-amber-950">
                                {group.category}
                              </div>
                              {filteredVarieties.map((varOption) => {
                                const isSelected = formData.variety === varOption;
                                return (
                                  <button
                                    key={varOption}
                                    type="button"
                                    onClick={() => {
                                      setNewVarietyInput('');
                                      setFormData((prev) => ({ ...prev, variety: varOption }));
                                      setVarietyDropdownOpen(false);
                                    }}
                                    className={`w-full px-3.5 py-1.5 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                      isSelected
                                        ? 'bg-amber-500 text-slate-950 font-bold'
                                        : 'bg-white hover:bg-amber-50 text-black'
                                    }`}
                                  >
                                    <span>{varOption}</span>
                                    {isSelected && <span className="text-xs font-black">✓</span>}
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                  Planting Date
                </label>
                <div className="md:col-span-4 bg-white p-2 min-w-0">
                  <input
                    type="date"
                    name="plantingDate"
                    value={formData.plantingDate}
                    onChange={handleInputChange}
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                  />
                </div>
              </div>

              {/* Row 3: Crop Age | Crop Acreage */}
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-amber-200">
                <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                  Crop Age
                </label>
                <div className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                  <input
                    type="text"
                    name="cropAge"
                    value={formData.cropAge}
                    onChange={handleInputChange}
                    placeholder="Enter Crop Age"
                    className="w-full bg-white px-2.5 py-1.5 text-sm text-black font-semibold placeholder:text-neutral-400 border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                  />
                </div>

                <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                  Crop Acreage
                </label>
                <div className="md:col-span-4 bg-white p-2 min-w-0">
                  <input
                    type="text"
                    name="cropAcreage"
                    value={formData.cropAcreage}
                    onChange={handleInputChange}
                    placeholder="Enter Crop Acreage"
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                  />
                </div>
              </div>

              {/* Row 4: Plant Count | GPS Location (Directly below Crop Acreage) */}
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-amber-200">
                <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                  Plant Count
                </label>
                <div className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                  <input
                    type="text"
                    name="plantCount"
                    value={formData.plantCount}
                    onChange={handleInputChange}
                    placeholder="Enter Plant Count"
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                  />
                </div>

                <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-emerald-700 mr-1.5 shrink-0" />
                  GPS Location
                </label>
                <div className="md:col-span-4 bg-white p-2 min-w-0">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        name="gpsLocation"
                        value={formData.gpsLocation || ''}
                        onChange={handleInputChange}
                        placeholder="e.g. 12.971598, 77.594562"
                        className="flex-1 min-w-0 bg-white px-2.5 py-1.5 text-xs sm:text-sm font-mono font-semibold text-black placeholder:text-neutral-400 border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => handleCaptureExactGps('primary')}
                        disabled={isCapturingGps['primary']}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-60"
                        title="Click to take exact GPS coordinates of this crop location"
                      >
                        {isCapturingGps['primary'] ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span className="hidden sm:inline">Detecting...</span>
                          </>
                        ) : (
                          <>
                            <Navigation className="w-3.5 h-3.5 text-amber-300" />
                            <span>Capture GPS</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                      {formData.gpsLocation ? (
                        <div className="flex items-center gap-2">
                          <span className="text-emerald-700 font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                            {formData.gpsAccuracy ? `Exact GPS Locked (±${formData.gpsAccuracy}m)` : 'GPS Coordinates Captured'}
                          </span>
                          <a
                            href={`https://www.google.com/maps?q=${encodeURIComponent(formData.gpsLocation)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline font-semibold"
                          >
                            View on Map ↗
                          </a>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Click "Capture GPS" to detect exact plot coordinates</span>
                      )}
                    </div>
                    {gpsError['primary'] && (
                      <div className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        <span>{gpsError['primary']}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Row 5: Spacing | Current Crop Stage */}
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-amber-200">
                <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                  Spacing
                </label>
                <div className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                  <input
                    type="text"
                    name="spacing"
                    value={formData.spacing}
                    onChange={handleInputChange}
                    placeholder="Enter Spacing"
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                  />
                </div>

                <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                  Current Crop Stage
                </label>
                <div className="md:col-span-4 bg-white p-2 min-w-0">
                  <input
                    type="text"
                    name="currentCropStage"
                    value={formData.currentCropStage || ''}
                    onChange={handleInputChange}
                    placeholder="Enter Current Crop Stage"
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                  />
                </div>
              </div>

              {/* Row 6: Survey Number */}
              <div className="grid grid-cols-1 md:grid-cols-12">
                <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                  Survey Number
                </label>
                <div className="md:col-span-10 bg-white p-2 min-w-0">
                  <input
                    type="text"
                    name="surveyNumber"
                    value={formData.surveyNumber || ''}
                    onChange={handleInputChange}
                    placeholder="Enter Survey Number"
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                  />
                </div>
              </div>

              {/* ===================================================== */}
              {/* CROP REQUIREMENTS AND SERVICES (Inside Crop Selection)*/}
              {/* ===================================================== */}
              <div className="bg-gradient-to-r from-sky-700 via-blue-700 to-indigo-800 text-white px-5 py-2.5 flex items-center justify-between">
                <span className="text-xs sm:text-sm font-extrabold tracking-wide flex items-center gap-2">
                  <span>Crop Requirements and Services</span>
                </span>
                <span className="text-[11px] font-bold bg-white/15 px-3 py-0.5 rounded-full text-sky-50">
                  Diagnosis, Inputs &amp; Mechanization
                </span>
              </div>

              {/* Crop Stage */}
              <div className="grid grid-cols-1 md:grid-cols-12">
                <label className="md:col-span-3 bg-sky-50/90 px-4 py-3.5 text-xs font-bold text-sky-950 flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
                  Crop Stage
                </label>
                <div data-pop-dropdown="true" className={`md:col-span-9 bg-white p-2 relative min-w-0 ${cropStageDropdownOpen ? 'z-[80]' : ''}`}>
                  {/* Custom Dropdown Trigger Button for Crop Stage */}
                  <div className="w-full bg-white px-3 py-1.5 border border-sky-300 focus-within:ring-2 focus-within:ring-sky-500 rounded-lg flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={formData.cropStage || ''}
                      onFocus={() => { setMainReqDropdownOpen(false); setProblemDropdownOpen(false); setServiceAvailabilityDropdownOpen(false); setCropStageDropdownOpen(true); }}
                      onChange={(e) => { const val = e.target.value; setNewCropStageInput(val); setFormData((prev) => ({ ...prev, cropStage: val })); setCropStageDropdownOpen(true); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setCropStageDropdownOpen(false); } }}
                      placeholder={'-- Select or Type Crop Stage --'}
                      className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => { setMainReqDropdownOpen(false); setProblemDropdownOpen(false); setServiceAvailabilityDropdownOpen(false); setCropStageDropdownOpen((prev) => !prev); }}
                      className="text-sky-700 text-xs font-black shrink-0 cursor-pointer px-1"
                      aria-label="Toggle CropStage options"
                    >
                      {cropStageDropdownOpen ? '▲' : '▼'}
                    </button>
                  </div>

                  {/* Dropdown Menu with "Other Stage" + Text Box on the 1st Row at the Top of the Column */}
                  {cropStageDropdownOpen && (
                    <div className="absolute left-2 right-2 top-full mt-1 z-[100] bg-white border-2 border-sky-600 rounded-xl shadow-2xl overflow-hidden">
                      <div className="max-h-60 overflow-y-auto divide-y divide-sky-100">

                        {/* Crop Stage Options List */}
                        {BASE_CROP_STAGES.filter((stageOption) => !newCropStageInput.trim() || stageOption.toLowerCase().includes(newCropStageInput.trim().toLowerCase())).map((stageOption) => {
                          const isSelected = formData.cropStage === stageOption;
                          return (
                            <button
                              key={stageOption}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                setNewCropStageInput('');
                                setFormData((prev) => ({ ...prev, cropStage: stageOption }));
                                setCropStageDropdownOpen(false);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                isSelected
                                  ? 'bg-sky-600 text-white font-bold'
                                  : 'bg-white hover:bg-sky-50 text-black'
                              }`}
                            >
                              <span>{stageOption}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Main Requirement */}
              <div className="grid grid-cols-1 md:grid-cols-12">
                <label className="md:col-span-3 bg-sky-50/90 px-4 py-3.5 text-xs font-bold text-sky-950 flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
                  Main Requirement
                </label>
                <div data-pop-dropdown="true" className={`md:col-span-9 bg-white p-2 relative min-w-0 ${mainReqDropdownOpen ? 'z-[80]' : ''}`}>
                  {/* Custom Dropdown Trigger Button for Main Requirement */}
                  <div className="w-full bg-white px-3 py-1.5 border border-sky-300 focus-within:ring-2 focus-within:ring-sky-500 rounded-lg flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={formData.mainRequirement || ''}
                      onFocus={() => { setCropStageDropdownOpen(false); setProblemDropdownOpen(false); setServiceAvailabilityDropdownOpen(false); setMainReqDropdownOpen(true); }}
                      onChange={(e) => { const val = e.target.value; setNewMainReqInput(val); setFormData((prev) => ({ ...prev, mainRequirement: val })); setMainReqDropdownOpen(true); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setMainReqDropdownOpen(false); } }}
                      placeholder={'-- Select or Type Main Requirement --'}
                      className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => { setCropStageDropdownOpen(false); setProblemDropdownOpen(false); setServiceAvailabilityDropdownOpen(false); setMainReqDropdownOpen((prev) => !prev); }}
                      className="text-sky-700 text-xs font-black shrink-0 cursor-pointer px-1"
                      aria-label="Toggle MainReq options"
                    >
                      {mainReqDropdownOpen ? '▲' : '▼'}
                    </button>
                  </div>

                  {/* Dropdown Menu with "Other Requirement" + Text Box on the 1st Row at the Top of the Column */}
                  {mainReqDropdownOpen && (
                    <div className="absolute left-2 right-2 top-full mt-1 z-[100] bg-white border-2 border-sky-600 rounded-xl shadow-2xl overflow-hidden">
                      <div className="max-h-60 overflow-y-auto divide-y divide-sky-100">

                        {/* Main Requirement Options List */}
                        {BASE_MAIN_REQUIREMENTS.filter((reqOption) => !newMainReqInput.trim() || reqOption.toLowerCase().includes(newMainReqInput.trim().toLowerCase())).map((reqOption) => {
                          const isSelected = formData.mainRequirement === reqOption;
                          return (
                            <button
                              key={reqOption}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                setNewMainReqInput('');
                                setFormData((prev) => ({ ...prev, mainRequirement: reqOption }));
                                setMainReqDropdownOpen(false);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                isSelected
                                  ? 'bg-sky-600 text-white font-bold'
                                  : 'bg-white hover:bg-sky-50 text-black'
                              }`}
                            >
                              <span>{reqOption}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Problem Type */}
              <div className="grid grid-cols-1 md:grid-cols-12">
                <label className="md:col-span-3 bg-sky-50/90 px-4 py-3.5 text-xs font-bold text-sky-950 flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
                  Problem Type
                </label>
                <div data-pop-dropdown="true" className={`md:col-span-9 bg-white p-2 relative min-w-0 ${problemDropdownOpen ? 'z-[80]' : ''}`}>
                  {/* Custom Dropdown Trigger Button for Problem Type */}
                  <div className="w-full bg-white px-3 py-1.5 border border-sky-300 focus-within:ring-2 focus-within:ring-sky-500 rounded-lg flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={formData.problemType || formData.problemFaced || ''}
                      onFocus={() => { setCropStageDropdownOpen(false); setMainReqDropdownOpen(false); setServiceAvailabilityDropdownOpen(false); setProblemDropdownOpen(true); }}
                      onChange={(e) => { const val = e.target.value; setNewProblemInput(val); setFormData((prev) => ({ ...prev, problemType: val, problemFaced: val })); setProblemDropdownOpen(true); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setProblemDropdownOpen(false); } }}
                      placeholder={'-- Select or Type Problem Faced --'}
                      className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => { setCropStageDropdownOpen(false); setMainReqDropdownOpen(false); setServiceAvailabilityDropdownOpen(false); setProblemDropdownOpen((prev) => !prev); }}
                      className="text-sky-700 text-xs font-black shrink-0 cursor-pointer px-1"
                      aria-label="Toggle Problem options"
                    >
                      {problemDropdownOpen ? '▲' : '▼'}
                    </button>
                  </div>

                  {/* Dropdown Menu with "Other Problem" + Text Box on the 1st Row at the Top of the Column */}
                  {problemDropdownOpen && (
                    <div className="absolute left-2 right-2 top-full mt-1 z-[100] bg-white border-2 border-sky-600 rounded-xl shadow-2xl overflow-hidden">
                      <div className="max-h-60 overflow-y-auto divide-y divide-sky-100">

                        {/* Problem Type Options List */}
                        {BASE_PROBLEM_TYPES.filter((probOption) => !newProblemInput.trim() || probOption.toLowerCase().includes(newProblemInput.trim().toLowerCase())).map((probOption) => {
                          const isSelected = (formData.problemType || formData.problemFaced) === probOption;
                          return (
                            <button
                              key={probOption}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                setNewProblemInput('');
                                setFormData((prev) => ({ ...prev, problemType: probOption, problemFaced: probOption }));
                                setProblemDropdownOpen(false);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                isSelected
                                  ? 'bg-sky-600 text-white font-bold'
                                  : 'bg-white hover:bg-sky-50 text-black'
                              }`}
                            >
                              <span>{probOption}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Service Availability */}
              <div className="grid grid-cols-1 md:grid-cols-12">
                <label className="md:col-span-3 bg-sky-50/90 px-4 py-3.5 text-xs font-bold text-sky-950 flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
                  Service Availability
                </label>
                <div data-pop-dropdown="true" className={`md:col-span-9 bg-white p-2 relative min-w-0 ${serviceAvailabilityDropdownOpen ? 'z-[80]' : ''}`}>
                  {/* Custom Dropdown Trigger Button for Service Availability */}
                  <div className="w-full bg-white px-3 py-1.5 border border-sky-300 focus-within:ring-2 focus-within:ring-sky-500 rounded-lg flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={formData.serviceAvailability || ''}
                      onFocus={() => { setCropStageDropdownOpen(false); setMainReqDropdownOpen(false); setProblemDropdownOpen(false); setServiceAvailabilityDropdownOpen(true); }}
                      onChange={(e) => { const val = e.target.value; setNewServiceAvailabilityInput(val); setFormData((prev) => ({ ...prev, serviceAvailability: val })); setServiceAvailabilityDropdownOpen(true); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setServiceAvailabilityDropdownOpen(false); } }}
                      placeholder={'-- Select or Type Service Activity --'}
                      className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => { setCropStageDropdownOpen(false); setMainReqDropdownOpen(false); setProblemDropdownOpen(false); setServiceAvailabilityDropdownOpen((prev) => !prev); }}
                      className="text-sky-700 text-xs font-black shrink-0 cursor-pointer px-1"
                      aria-label="Toggle ServiceAvailability options"
                    >
                      {serviceAvailabilityDropdownOpen ? '▲' : '▼'}
                    </button>
                  </div>

                  {/* Dropdown Menu with "Other Service" + Text Box on the 1st Row at the Top of the Column */}
                  {serviceAvailabilityDropdownOpen && (
                    <div className="absolute left-2 right-2 top-full mt-1 z-[100] bg-white border-2 border-sky-600 rounded-xl shadow-2xl overflow-hidden">
                      <div className="max-h-60 overflow-y-auto divide-y divide-sky-100">

                        {/* Service Availability Options List */}
                        {BASE_SERVICE_AVAILABILITIES.filter((servOption) => !newServiceAvailabilityInput.trim() || servOption.toLowerCase().includes(newServiceAvailabilityInput.trim().toLowerCase())).map((servOption) => {
                          const isSelected = formData.serviceAvailability === servOption;
                          return (
                            <button
                              key={servOption}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                setNewServiceAvailabilityInput('');
                                setFormData((prev) => ({ ...prev, serviceAvailability: servOption }));
                                setServiceAvailabilityDropdownOpen(false);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                isSelected
                                  ? 'bg-sky-600 text-white font-bold'
                                  : 'bg-white hover:bg-sky-50 text-black'
                              }`}
                            >
                              <span>{servOption}</span>
                              {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Materials Required (Yes/No + Dropdown when Yes) */}
              <div className="grid grid-cols-1 md:grid-cols-12">
                <label className="md:col-span-3 bg-sky-50/90 px-4 py-3.5 text-xs font-bold text-sky-950 flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
                  Materials Required
                </label>
                <div className="md:col-span-9 bg-white p-2 space-y-2 relative min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex rounded-lg border border-sky-300 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => {
                          setMaterialsRequiredChoice('YES');
                          if (formData.farmMaterial === 'No') {
                            setFormData((prev) => ({ ...prev, farmMaterial: '' }));
                          }
                        }}
                        className={`px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                          materialsRequiredChoice === 'YES' ||
                          (formData.farmMaterial && formData.farmMaterial !== 'No')
                            ? 'bg-sky-600 text-white'
                            : 'bg-white text-slate-700 hover:bg-sky-50'
                        }`}
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={handleDeclineMaterials}
                        className={`px-4 py-1.5 text-xs font-bold border-l border-sky-300 transition cursor-pointer ${
                          materialsRequiredChoice === 'NO' || formData.farmMaterial === 'No'
                            ? 'bg-slate-700 text-white'
                            : 'bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        No
                      </button>
                    </div>

                    {(materialsRequiredChoice === 'YES' ||
                      (formData.farmMaterial && formData.farmMaterial !== 'No')) && (
                      <div className="flex-1 min-w-[220px] flex flex-wrap items-center gap-2 relative">
                        <div data-pop-dropdown="true" className="flex-1 min-w-[180px] relative">
                        <div className="w-full bg-white px-3 py-1.5 border border-sky-300 focus-within:ring-2 focus-within:ring-sky-500 rounded-lg flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={formData.farmMaterial && formData.farmMaterial !== 'No' ? formData.farmMaterial : ''}
                            onFocus={() => setMaterialsDropdownOpen(true)}
                            onChange={(e) => {
                              const val = e.target.value;
                              setNewMaterialInput(val);
                              setMaterialSearch(val);
                              setFormData((prev) => ({ ...prev, farmMaterial: val }));
                              setMaterialsDropdownOpen(true);
                            }}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setMaterialsDropdownOpen(false); } }}
                            placeholder="-- Select or Type Product / Material --"
                            className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setMaterialsDropdownOpen((prev) => !prev)}
                            className="text-sky-700 text-xs font-black shrink-0 cursor-pointer px-1"
                            aria-label="Toggle Materials options"
                          >
                            {materialsDropdownOpen ? '▲' : '▼'}
                          </button>
                        </div>

                        {materialsDropdownOpen && (
                          <div className="absolute left-0 right-0 top-full mt-1 z-[100] bg-white border-2 border-sky-600 rounded-xl shadow-2xl overflow-hidden">
                            <div className="p-2 border-b border-sky-100 bg-sky-50/50 flex items-center justify-between gap-2"><span className="text-[11px] font-bold text-sky-900">Select Products (Multi-Select)</span><button
                                type="button"
                                onClick={() => setMaterialsDropdownOpen(false)}
                                className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold cursor-pointer shrink-0"
                              >
                                Done ({selectedMaterialItems.length})
                              </button></div>
                            <div className="max-h-64 overflow-y-auto divide-y divide-sky-100">

                              {catalogProducts
                                .filter((p) => {
                                  if (!materialSearch.trim()) return true;
                                  const q = materialSearch.trim().toLowerCase();
                                  return (
                                    String(p.title || p.name || '').toLowerCase().includes(q) ||
                                    String(p.categoryName || '').toLowerCase().includes(q)
                                  );
                                })
                                .map((prod) => {
                                  const price = Number(prod.price || prod.defaultVariant?.price || 0);
                                  const inCart = selectedMaterialItems.find((i) => i.productId === prod.id);
                                  return (
                                    <button
                                      key={prod.id}
                                      type="button"
                                      onClick={() => handleAddMaterialProduct(prod)}
                                      className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2 transition cursor-pointer ${
                                        inCart ? 'bg-emerald-50 text-emerald-950' : 'bg-white hover:bg-sky-50 text-black'
                                      }`}
                                    >
                                      <span className="truncate">{prod.title || prod.name}</span>
                                      <span className="shrink-0 font-mono text-emerald-700 font-bold">
                                        ₹{price.toLocaleString('en-IN')} {inCart ? `(×${inCart.quantity} added)` : '+ Add'}
                                      </span>
                                    </button>
                                  );
                                })}

                              {BASE_MATERIAL_OPTIONS.filter((matOption) => !(newMaterialInput || materialSearch).trim() || matOption.toLowerCase().includes((newMaterialInput || materialSearch).trim().toLowerCase())).map((matOption) => {
                                const isSelected = formData.farmMaterial === matOption;
                                return (
                                  <button
                                    key={matOption}
                                    type="button"
                                    onClick={() => {
                                      setNewMaterialInput('');
                                      setFormData((prev) => ({ ...prev, farmMaterial: matOption }));
                                      setMaterialsDropdownOpen(false);
                                    }}
                                    className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                      isSelected
                                        ? 'bg-sky-600 text-white font-bold'
                                        : 'bg-white hover:bg-sky-50 text-black'
                                    }`}
                                  >
                                    <span>{matOption}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        </div>
                        <button
                          type="button"
                          disabled={!isPopFormReadyForPayment}
                          title={
                            isPopFormReadyForPayment
                              ? 'Proceed to payment'
                              : `Complete required fields first: ${missingPopPaymentFields.join(', ')}`
                          }
                          onClick={() => {
                            if (!isPopFormReadyForPayment) return;
                            setShowPaymentSection(true);
                            document.getElementById('pop-payment-section')?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs cursor-pointer transition disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          Pay
                        </button>
                        <button
                          type="button"
                          onClick={handleDeclineMaterials}
                          className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs cursor-pointer transition"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Equipment Required (Yes/No + Dropdown when Yes) */}
              <div className="grid grid-cols-1 md:grid-cols-12">
                <label className="md:col-span-3 bg-sky-50/90 px-4 py-3.5 text-xs font-bold text-sky-950 flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
                  Equipment Required
                </label>
                <div className="md:col-span-9 bg-white p-2 space-y-2 relative min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex rounded-lg border border-sky-300 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => {
                          setEquipmentRequiredChoice('YES');
                          if (formData.equipment === 'No') {
                            setFormData((prev) => ({ ...prev, equipment: '' }));
                          }
                        }}
                        className={`px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                          equipmentRequiredChoice === 'YES' ||
                          (formData.equipment && formData.equipment !== 'No')
                            ? 'bg-sky-600 text-white'
                            : 'bg-white text-slate-700 hover:bg-sky-50'
                        }`}
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={handleDeclineEquipment}
                        className={`px-4 py-1.5 text-xs font-bold border-l border-sky-300 transition cursor-pointer ${
                          equipmentRequiredChoice === 'NO' || formData.equipment === 'No'
                            ? 'bg-slate-700 text-white'
                            : 'bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        No
                      </button>
                    </div>

                    {(equipmentRequiredChoice === 'YES' ||
                      (formData.equipment && formData.equipment !== 'No')) && (
                      <div className="flex-1 min-w-[220px] flex flex-wrap items-center gap-2 relative">
                        <div data-pop-dropdown="true" className="flex-1 min-w-[180px] relative">
                        <div className="w-full bg-white px-3 py-1.5 border border-sky-300 focus-within:ring-2 focus-within:ring-sky-500 rounded-lg flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={formData.equipment && formData.equipment !== 'No' ? formData.equipment : ''}
                            onFocus={() => setEquipmentDropdownOpen(true)}
                            onChange={(e) => {
                              const val = e.target.value;
                              setNewEquipmentInput(val);
                              setFormData((prev) => ({ ...prev, equipment: val }));
                              setEquipmentDropdownOpen(true);
                            }}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setEquipmentDropdownOpen(false); } }}
                            placeholder="-- Select or Type Equipment --"
                            className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setEquipmentDropdownOpen((prev) => !prev)}
                            className="text-sky-700 text-xs font-black shrink-0 cursor-pointer px-1"
                            aria-label="Toggle Equipment options"
                          >
                            {equipmentDropdownOpen ? '▲' : '▼'}
                          </button>
                        </div>

                        {equipmentDropdownOpen && (
                          <div className="absolute left-0 right-0 top-full mt-1 z-[100] bg-white border-2 border-sky-600 rounded-xl shadow-2xl overflow-hidden">
                            <div className="max-h-60 overflow-y-auto divide-y divide-sky-100">

                              {catalogRentals.map((eq) => {
                                const daily = Number(eq.dailyRate || eq.pricePerDay || 500);
                                const inCart = selectedRentalItems.find((i) => i.rentalProductId === eq.id);
                                return (
                                  <button
                                    key={eq.id}
                                    type="button"
                                    onClick={() => handleAddRentalEquipment(eq)}
                                    className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2 transition cursor-pointer ${
                                      inCart ? 'bg-emerald-50 text-emerald-950' : 'bg-white hover:bg-sky-50 text-black'
                                    }`}
                                  >
                                    <span className="truncate">{eq.title || eq.name}</span>
                                    <span className="shrink-0 font-mono text-emerald-700 font-bold">
                                      ₹{daily.toLocaleString('en-IN')}/day {inCart ? `(${inCart.days}d added)` : '+ Add'}
                                    </span>
                                  </button>
                                );
                              })}

                              {BASE_EQUIPMENT_OPTIONS.filter((eqOption) => !newEquipmentInput.trim() || eqOption.toLowerCase().includes(newEquipmentInput.trim().toLowerCase())).map((eqOption) => {
                                const isSelected = formData.equipment === eqOption;
                                return (
                                  <button
                                    key={eqOption}
                                    type="button"
                                    onClick={() => {
                                      setNewEquipmentInput('');
                                      setFormData((prev) => ({ ...prev, equipment: eqOption }));
                                      setEquipmentDropdownOpen(false);
                                    }}
                                    className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                      isSelected
                                        ? 'bg-sky-600 text-white font-bold'
                                        : 'bg-white hover:bg-sky-50 text-black'
                                    }`}
                                  >
                                    <span>{eqOption}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        </div>
                        <button
                          type="button"
                          disabled={!isPopFormReadyForPayment}
                          title={
                            isPopFormReadyForPayment
                              ? 'Proceed to payment'
                              : `Complete required fields first: ${missingPopPaymentFields.join(', ')}`
                          }
                          onClick={() => {
                            if (!isPopFormReadyForPayment) return;
                            setShowPaymentSection(true);
                            document.getElementById('pop-payment-section')?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs cursor-pointer transition disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          Pay
                        </button>
                        <button
                          type="button"
                          onClick={handleDeclineEquipment}
                          className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs cursor-pointer transition"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Harvest Planning */}
              <div className="grid grid-cols-1 md:grid-cols-12">
                <label className="md:col-span-3 bg-sky-50/90 px-4 py-3.5 text-xs font-bold text-sky-950 flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
                  Harvest Planning
                </label>
                <div className="md:col-span-9 bg-white p-2 min-w-0">
                  <input
                    type="text"
                    name="harvestPlanning"
                    value={formData.harvestPlanning}
                    onChange={handleInputChange}
                    placeholder="Enter Harvest Planning"
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-500 rounded-lg"
                  />
                </div>
              </div>

              {/* Packaging Type */}
              <div className="grid grid-cols-1 md:grid-cols-12">
                <label className="md:col-span-3 bg-sky-50/90 px-4 py-3.5 text-xs font-bold text-sky-950 flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
                  Packaging Type
                </label>
                <div className="md:col-span-9 bg-white p-2 min-w-0">
                  <input
                    type="text"
                    name="packagingType"
                    value={formData.packagingType}
                    onChange={handleInputChange}
                    placeholder="Enter Packaging Type"
                    className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-500 rounded-lg"
                  />
                </div>
              </div>

              {/* Save Crop #1 Footer inside Card */}
              <div className="bg-emerald-50/80 px-5 py-3 rounded-b-[14px] flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-emerald-950 flex items-center gap-1.5">
                  {savedCropTabs.primary ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Crop #1 ({formData.crop || 'Primary Crop'}) saved in tab.</span>
                    </>
                  ) : (
                    <span>Finish this crop’s details &amp; requirements, then save it before adding another crop.</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSavedCropTabs((prev) => ({ ...prev, primary: true }));
                      setSavedDraftToast(true);
                      setTimeout(() => setSavedDraftToast(false), 2500);
                    }}
                    className="px-4 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savedCropTabs.primary ? 'Crop #1 Saved ✓' : 'Save Crop #1'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenAddCropModal}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs font-black inline-flex items-center gap-1 shadow-2xs transition cursor-pointer"
                  >
                    <span>+ Add New Crop</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
          )}


          {/* ===================================================================== */}
          {/* ADDITIONAL CROP SELECTION BLOCKS (Opened when clicking + Add New Crop) */}
          {/* ===================================================================== */}
          {(formData.additionalCrops || []).map((cropBlock, idx) => {
            if (resolvedCropTab !== cropBlock.id) return null;
            const isExtraTypeOpen = extraCropTypeOpenId === cropBlock.id;
            const isExtraCropOpen = extraCropOpenId === cropBlock.id;
            const isExtraVarietyOpen = extraVarietyOpenId === cropBlock.id;
            const isExtraStageOpen = extraCurrentCropStageOpenId === cropBlock.id;
            const customTypeVal = extraCropTypeInputs[cropBlock.id] || '';
            const customCropVal = extraCropInputs[cropBlock.id] || '';
            const customVarietyVal = extraVarietyInputs[cropBlock.id] || '';
            const customStageVal = extraCurrentCropStageInputs[cropBlock.id] || '';

            return (
              <div key={cropBlock.id} className="rounded-2xl border-2 border-amber-500 shadow-sm">
                <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-orange-600 text-white px-5 py-3 rounded-t-[14px] flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-lg bg-white text-amber-900 font-black text-sm flex items-center justify-center shadow-xs">
                      2.{idx + 2}
                    </span>
                    <span>Crop Selection (Crop #{idx + 2})</span>
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleOpenAddCropModal}
                      className="bg-white hover:bg-amber-50 text-amber-950 font-black text-xs px-3.5 py-1.5 rounded-full shadow-sm border border-amber-200 transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>+ Add New Crop</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenDeleteCropModal(cropBlock.id, cropBlock.crop || `Crop #${idx + 2}`)}
                      className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-3 py-1.5 rounded-full shadow-sm transition cursor-pointer"
                    >
                      <span>Delete Crop</span>
                    </button>
                  </div>
                </div>

                <div className="bg-white text-black">
                  {/* Row 1: Crop type | Crop */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-amber-200">
                    <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Crop type
                    </label>
                    <div data-pop-dropdown="true" className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-amber-200 relative min-w-0">
                      <div className="w-full bg-white px-3 py-1.5 border border-amber-300 focus-within:ring-2 focus-within:ring-amber-500 rounded-lg flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={cropBlock.cropType || ''}
                          onFocus={() => setExtraCropTypeOpenId(cropBlock.id)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setExtraCropTypeInputs((prev) => ({ ...prev, [cropBlock.id]: val }));
                            handleUpdateAdditionalCrop(cropBlock.id, 'cropType', val);
                            setExtraCropTypeOpenId(cropBlock.id);
                          }}
                          placeholder="-- Select or Type Crop Type --"
                          className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                        />
                        <button type="button" onClick={() => setExtraCropTypeOpenId((prev) => (prev === cropBlock.id ? null : cropBlock.id))} className="text-amber-700 text-xs font-black shrink-0 cursor-pointer px-1">{isExtraTypeOpen ? '▲' : '▼'}</button>
                      </div>

                      {isExtraTypeOpen && (
                        <div className="absolute left-2 right-2 top-full mt-1 z-[100] bg-white border-2 border-amber-500 rounded-xl shadow-2xl overflow-hidden">
                          <div className="max-h-60 overflow-y-auto divide-y divide-amber-100">

                            {BASE_CROP_TYPES.map((cropTypeOption) => {
                              const isSelected = cropBlock.cropType === cropTypeOption;
                              return (
                                <button
                                  key={cropTypeOption}
                                  type="button"
                                  onClick={() => {
                                    setExtraCropTypeInputs((prev) => ({ ...prev, [cropBlock.id]: '' }));
                                    handleUpdateAdditionalCrop(cropBlock.id, 'cropType', cropTypeOption);
                                    setExtraCropTypeOpenId(null);
                                  }}
                                  className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                    isSelected
                                      ? 'bg-amber-500 text-slate-950 font-bold'
                                      : 'bg-white hover:bg-amber-50 text-black'
                                  }`}
                                >
                                  <span>{cropTypeOption}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Crop
                    </label>
                    <div data-pop-dropdown="true" className="md:col-span-4 bg-white p-2 relative min-w-0">
                      <div className="w-full bg-white px-3 py-1.5 border border-amber-300 focus-within:ring-2 focus-within:ring-amber-500 rounded-lg flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={cropBlock.crop || ''}
                          onFocus={() => setExtraCropOpenId(cropBlock.id)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setExtraCropInputs((prev) => ({ ...prev, [cropBlock.id]: val }));
                            handleUpdateAdditionalCrop(cropBlock.id, 'crop', val);
                            setExtraCropOpenId(cropBlock.id);
                          }}
                          placeholder="-- Select or Type Crop --"
                          className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                        />
                        <button type="button" onClick={() => setExtraCropOpenId((prev) => (prev === cropBlock.id ? null : cropBlock.id))} className="text-amber-700 text-xs font-black shrink-0 cursor-pointer px-1">{isExtraCropOpen ? '▲' : '▼'}</button>
                      </div>

                      {isExtraCropOpen && (
                        <div className="absolute left-2 right-2 top-full mt-1 z-[100] bg-white border-2 border-amber-500 rounded-xl shadow-2xl overflow-hidden">
                          <div className="max-h-60 overflow-y-auto divide-y divide-amber-100">

                            {BASE_CROPS.map((cropOption) => {
                              const isSelected = cropBlock.crop === cropOption;
                              return (
                                <button
                                  key={cropOption}
                                  type="button"
                                  onClick={() => {
                                    setExtraCropInputs((prev) => ({ ...prev, [cropBlock.id]: '' }));
                                    handleUpdateAdditionalCrop(cropBlock.id, 'crop', cropOption);
                                    setExtraCropOpenId(null);
                                  }}
                                  className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                    isSelected
                                      ? 'bg-amber-500 text-slate-950 font-bold'
                                      : 'bg-white hover:bg-amber-50 text-black'
                                  }`}
                                >
                                  <span>{cropOption}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Row 2: Variety | Planting Date */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-amber-200">
                    <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Variety
                    </label>
                    <div data-pop-dropdown="true" className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-amber-200 relative min-w-0">
                      <div className="w-full bg-white px-3 py-1.5 border border-amber-300 focus-within:ring-2 focus-within:ring-amber-500 rounded-lg flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={cropBlock.variety || ''}
                          onFocus={() => setExtraVarietyOpenId(cropBlock.id)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setExtraVarietyInputs((prev) => ({ ...prev, [cropBlock.id]: val }));
                            handleUpdateAdditionalCrop(cropBlock.id, 'variety', val);
                            setExtraVarietyOpenId(cropBlock.id);
                          }}
                          placeholder="-- Select or Type Variety --"
                          className="w-full bg-transparent text-sm font-semibold text-black placeholder:text-neutral-400 placeholder:font-normal focus:outline-none"
                        />
                        <button type="button" onClick={() => setExtraVarietyOpenId((prev) => (prev === cropBlock.id ? null : cropBlock.id))} className="text-amber-700 text-xs font-black shrink-0 cursor-pointer px-1">{isExtraVarietyOpen ? '▲' : '▼'}</button>
                      </div>

                      {isExtraVarietyOpen && (
                        <div className="absolute left-2 right-2 top-full mt-1 z-[100] bg-white border-2 border-amber-500 rounded-xl shadow-2xl overflow-hidden">
                          <div className="max-h-64 overflow-y-auto divide-y divide-amber-100">
                            {CROP_VARIETIES_BY_CATEGORY.map((group) => {
                              const q = customVarietyVal.trim().toLowerCase();
                              const filteredVarieties = q
                                ? group.varieties.filter((v) => v.toLowerCase().includes(q))
                                : group.varieties;
                              if (filteredVarieties.length === 0) return null;
                              return (
                                <div key={group.category} className="py-1">
                                  <div className="px-3.5 py-1 bg-amber-100/70 text-[10px] font-black uppercase tracking-wider text-amber-950">
                                    {group.category}
                                  </div>
                                  {filteredVarieties.map((varOption) => {
                                    const isSelected = cropBlock.variety === varOption;
                                    return (
                                      <button
                                        key={varOption}
                                        type="button"
                                        onClick={() => {
                                          setExtraVarietyInputs((prev) => ({ ...prev, [cropBlock.id]: '' }));
                                          handleUpdateAdditionalCrop(cropBlock.id, 'variety', varOption);
                                          setExtraVarietyOpenId(null);
                                        }}
                                        className={`w-full px-3.5 py-1.5 text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                                          isSelected
                                            ? 'bg-amber-500 text-slate-950 font-bold'
                                            : 'bg-white hover:bg-amber-50 text-black'
                                        }`}
                                      >
                                        <span>{varOption}</span>
                                        {isSelected && <span className="text-xs font-black">✓</span>}
                                      </button>
                                    );
                                  })}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Planting Date
                    </label>
                    <div className="md:col-span-4 bg-white p-2 min-w-0">
                      <input
                        type="date"
                        value={cropBlock.plantingDate}
                        onChange={(e) =>
                          handleUpdateAdditionalCrop(cropBlock.id, 'plantingDate', e.target.value)
                        }
                        className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                      />
                    </div>
                  </div>

                  {/* Row 3: Crop Age | Crop Acreage */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-amber-200">
                    <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Crop Age
                    </label>
                    <div className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      <input
                        type="text"
                        value={cropBlock.cropAge}
                        onChange={(e) =>
                          handleUpdateAdditionalCrop(cropBlock.id, 'cropAge', e.target.value)
                        }
                        placeholder="Enter Crop Age"
                        className="w-full bg-white px-2.5 py-1.5 text-sm text-black font-semibold placeholder:text-neutral-400 border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                      />
                    </div>

                    <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Crop Acreage
                    </label>
                    <div className="md:col-span-4 bg-white p-2 min-w-0">
                      <input
                        type="text"
                        value={cropBlock.cropAcreage}
                        onChange={(e) =>
                          handleUpdateAdditionalCrop(cropBlock.id, 'cropAcreage', e.target.value)
                        }
                        placeholder="Enter Crop Acreage"
                        className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                      />
                    </div>
                  </div>

                  {/* Row 4: Plant Count | GPS Location (Directly below Crop Acreage) */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-amber-200">
                    <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Plant Count
                    </label>
                    <div className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      <input
                        type="text"
                        value={cropBlock.plantCount}
                        onChange={(e) =>
                          handleUpdateAdditionalCrop(cropBlock.id, 'plantCount', e.target.value)
                        }
                        placeholder="Enter Plant Count"
                        className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                      />
                    </div>

                    <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-emerald-700 mr-1.5 shrink-0" />
                      GPS Location
                    </label>
                    <div className="md:col-span-4 bg-white p-2 min-w-0">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-start gap-1.5">
                          <input
                            type="text"
                            value={cropBlock.gpsLocation || ''}
                            onChange={(e) =>
                              handleUpdateAdditionalCrop(cropBlock.id, 'gpsLocation', e.target.value)
                            }
                            placeholder="e.g. 12.971598, 77.594562"
                            className="flex-1 min-w-0 bg-white px-2.5 py-1.5 text-xs sm:text-sm font-mono font-semibold text-black placeholder:text-neutral-400 border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                          />
                          <div className="flex flex-col gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleCaptureExactGps(cropBlock.id)}
                              disabled={isCapturingGps[cropBlock.id]}
                              className="w-full px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-60"
                              title="Capture current GPS coordinates for this crop"
                            >
                              {isCapturingGps[cropBlock.id] ? (
                                <>
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                  <span>Detecting...</span>
                                </>
                              ) : (
                                <>
                                  <Navigation className="w-3.5 h-3.5 text-amber-300" />
                                  <span>Capture GPS</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUsePreviousCropLocation(cropBlock.id, idx)}
                              className="w-full px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer"
                              title="Auto-fill GPS location & Survey Number from the first crop"
                            >
                              <MapPin className="w-3.5 h-3.5 text-amber-700" />
                              <span>Use Old Location</span>
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                          {cropBlock.gpsLocation ? (
                            <div className="flex items-center gap-2">
                              <span className="text-emerald-700 font-bold flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                {cropBlock.gpsAccuracy ? `Exact GPS Locked (±${cropBlock.gpsAccuracy}m)` : 'GPS Coordinates Captured'}
                              </span>
                              <a
                                href={`https://www.google.com/maps?q=${encodeURIComponent(cropBlock.gpsLocation)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:underline font-semibold"
                              >
                                View on Map ↗
                              </a>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Choose &ldquo;Current GPS&rdquo; for a new location or &ldquo;Use Old Location&rdquo; to copy from previous crop</span>
                          )}
                        </div>
                        {gpsError[cropBlock.id] && (
                          <div className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            <span>{gpsError[cropBlock.id]}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Row 5: Spacing | Current Crop Stage */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-amber-200">
                    <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Spacing
                    </label>
                    <div className="md:col-span-4 bg-white p-2 border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      <input
                        type="text"
                        value={cropBlock.spacing || ''}
                        onChange={(e) =>
                          handleUpdateAdditionalCrop(cropBlock.id, 'spacing', e.target.value)
                        }
                        placeholder="Enter Spacing"
                        className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                      />
                    </div>

                    <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Current Crop Stage
                    </label>
                    <div className="md:col-span-4 bg-white p-2 min-w-0">
                      <input
                        type="text"
                        value={cropBlock.currentCropStage || ''}
                        onChange={(e) =>
                          handleUpdateAdditionalCrop(
                            cropBlock.id,
                            'currentCropStage',
                            e.target.value
                          )
                        }
                        placeholder="Enter Current Crop Stage"
                        className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                      />
                    </div>
                  </div>

                  {/* Row 6: Survey Number */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-amber-200">
                    <label className="md:col-span-2 bg-amber-50/90 px-4 py-3 text-xs font-bold text-amber-950 flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Survey Number
                    </label>
                    <div className="md:col-span-10 bg-white p-2 min-w-0">
                      <input
                        type="text"
                        value={cropBlock.surveyNumber || ''}
                        onChange={(e) =>
                          handleUpdateAdditionalCrop(
                            cropBlock.id,
                            'surveyNumber',
                            e.target.value
                          )
                        }
                        placeholder="Enter Survey Number"
                        className="w-full bg-white px-2.5 py-1.5 text-sm font-semibold text-black placeholder:text-neutral-400 border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
                      />
                    </div>
                  </div>

                  {/* Full Crop Requirements and Services (Identical to Crop #1) */}
                  {renderExtraCropRequirementsAndServices(cropBlock, idx)}

                  {/* Save Additional Crop Footer inside Card */}
                  <div className="bg-emerald-50/80 px-5 py-3 rounded-b-[14px] border-t border-amber-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-emerald-950 flex items-center gap-1.5">
                      {savedCropTabs[cropBlock.id] ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Crop #{idx + 2} ({cropBlock.crop || 'Added Crop'}) saved in tab.</span>
                        </>
                      ) : (
                        <span>Finish this crop’s details &amp; requirements, then save it.</span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSavedCropTabs((prev) => ({ ...prev, [cropBlock.id]: true }));
                          setSavedDraftToast(true);
                          setTimeout(() => setSavedDraftToast(false), 2500);
                        }}
                        className="px-4 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{savedCropTabs[cropBlock.id] ? `Crop #${idx + 2} Saved ✓` : `Save Crop #${idx + 2}`}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleOpenAddCropModal}
                        className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs font-black inline-flex items-center gap-1 shadow-2xs transition cursor-pointer"
                      >
                        <span>+ Add New Crop</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}


          </>
            );
          })()}

          </div>
        </div>

        {formStep === 2 && (
          <>
        {/* Dedicated Section 4: Direct Payment & Order Checkout (Conditional on Material / Equipment selection) */}
        {(showPaymentSection ||
          selectedMaterialItems.length > 0 ||
          selectedRentalItems.length > 0 ||
          popCheckoutOrders.length > 0) && (
          <div
            id="pop-payment-section"
            className="w-full max-w-full min-w-0 rounded-2xl border-2 border-emerald-600 bg-white shadow-md overflow-hidden print:hidden"
          >
            <div className="bg-gradient-to-r from-emerald-700 to-teal-700 text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-amber-300 text-emerald-950 font-black text-sm flex items-center justify-center shadow-xs">
                  4
                </span>
                <span>Payment &amp; Direct Order Checkout</span>
              </h3>
              <span className="text-[11px] font-bold bg-white/15 px-3 py-1 rounded-full text-emerald-50">
                Routes to My Account &rarr; Orders &amp; Bills
              </span>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-800">
              {selectedMaterialItems.length > 0 && (
                <div className="space-y-2">
                  <div className="font-extrabold text-slate-900 uppercase tracking-wide text-[11px]">
                    Selected Raw Material Products
                  </div>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {selectedMaterialItems.map((m) => (
                      <div key={m.productId} className="p-3 flex flex-wrap items-center justify-between gap-2 bg-white">
                        <div>
                          <div className="font-bold text-slate-900">{m.title}</div>
                          <div className="text-[11px] text-slate-500">₹{m.price.toLocaleString('en-IN')} / unit</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedMaterialItems((prev) =>
                                prev
                                  .map((i) => (i.productId === m.productId ? { ...i, quantity: i.quantity - 1 } : i))
                                  .filter((i) => i.quantity > 0)
                              )
                            }
                            className="w-6 h-6 rounded border border-slate-300 font-bold hover:bg-slate-100 cursor-pointer"
                          >
                            -
                          </button>
                          <span className="font-mono font-bold px-1">{m.quantity}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedMaterialItems((prev) =>
                                prev.map((i) => (i.productId === m.productId ? { ...i, quantity: i.quantity + 1 } : i))
                              )
                            }
                            className="w-6 h-6 rounded border border-slate-300 font-bold hover:bg-slate-100 cursor-pointer"
                          >
                            +
                          </button>
                          <span className="font-mono font-bold text-emerald-700 ml-2">
                            ₹{(m.price * m.quantity).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedRentalItems.length > 0 && (
                <div className="space-y-2">
                  <div className="font-extrabold text-slate-900 uppercase tracking-wide text-[11px]">
                    Selected Rental Equipment
                  </div>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {selectedRentalItems.map((r) => (
                      <div key={r.rentalProductId} className="p-3 flex flex-wrap items-center justify-between gap-2 bg-white">
                        <div>
                          <div className="font-bold text-slate-900">{r.title}</div>
                          <div className="text-[11px] text-slate-500">
                            ₹{r.dailyRate.toLocaleString('en-IN')}/day + ₹{r.securityDeposit.toLocaleString('en-IN')} refundable deposit
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedRentalItems((prev) =>
                                prev
                                  .map((i) => (i.rentalProductId === r.rentalProductId ? { ...i, days: i.days - 1 } : i))
                                  .filter((i) => i.days > 0)
                              )
                            }
                            className="w-6 h-6 rounded border border-slate-300 font-bold hover:bg-slate-100 cursor-pointer"
                          >
                            -
                          </button>
                          <span className="font-mono font-bold px-1">{r.days}d</span>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedRentalItems((prev) =>
                                prev.map((i) => (i.rentalProductId === r.rentalProductId ? { ...i, days: i.days + 1 } : i))
                              )
                            }
                            className="w-6 h-6 rounded border border-slate-300 font-bold hover:bg-slate-100 cursor-pointer"
                          >
                            +
                          </button>
                          <span className="font-mono font-bold text-emerald-700 ml-2">
                            ₹{(r.dailyRate * r.days + r.securityDeposit).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(selectedMaterialItems.length > 0 || selectedRentalItems.length > 0) && (() => {
                const matSubtotal = selectedMaterialItems.reduce((s, m) => s + m.price * m.quantity, 0);
                const matTax = Math.round(matSubtotal * 0.05);
                const rentSubtotal = selectedRentalItems.reduce(
                  (s, r) => s + r.dailyRate * r.days + r.securityDeposit,
                  0
                );
                const grandTotal = matSubtotal + matTax + rentSubtotal;
                return (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-700">Payment Method</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPopPaymentMethod('RAZORPAY')}
                          className={`px-3 py-1.5 rounded-lg font-bold border cursor-pointer ${
                            popPaymentMethod === 'RAZORPAY'
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          UPI / Online
                        </button>
                        <button
                          type="button"
                          onClick={() => setPopPaymentMethod('COD')}
                          className={`px-3 py-1.5 rounded-lg font-bold border cursor-pointer ${
                            popPaymentMethod === 'COD'
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          Cash on Delivery
                        </button>
                      </div>
                    </div>

                    <div className="border-t border-slate-200 pt-2 space-y-1">
                      {matSubtotal > 0 && (
                        <>
                          <div className="flex justify-between">
                            <span>Materials Subtotal</span>
                            <span className="font-mono font-semibold">₹{matSubtotal.toLocaleString('en-IN')}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Agri GST (5%)</span>
                            <span className="font-mono font-semibold">₹{matTax.toLocaleString('en-IN')}</span>
                          </div>
                        </>
                      )}
                      {rentSubtotal > 0 && (
                        <div className="flex justify-between">
                          <span>Rental &amp; Refundable Deposit</span>
                          <span className="font-mono font-semibold">₹{rentSubtotal.toLocaleString('en-IN')}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-sm font-extrabold text-slate-950 pt-1 border-t border-slate-200">
                        <span>Total Payable</span>
                        <span className="font-mono text-emerald-700">₹{grandTotal.toLocaleString('en-IN')}</span>
                      </div>
                    </div>

                    {!isPopFormReadyForPayment && (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold">
                        You can keep adding multiple products and equipment above, but payment is locked until all required form fields are filled:{' '}
                        <strong>{missingPopPaymentFields.join(', ')}</strong>.
                      </div>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={popCheckoutLoading || !isPopFormReadyForPayment}
                        onClick={handlePopDirectCheckout}
                        className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs shadow-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition"
                      >
                        {popCheckoutLoading ? 'Processing Payment...' : `Pay ₹${grandTotal.toLocaleString('en-IN')} & Place Order`}
                      </button>
                    </div>
                  </div>
                );
              })()}

              {popCheckoutError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                  {popCheckoutError}
                </div>
              )}

              {popCheckoutOrders.length > 0 && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-extrabold text-emerald-900 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                      Payment &amp; Order Placed Successfully!
                    </div>
                    {popCheckoutOrders.length > 1 && (
                      <Link
                        href={`/account/orders/${popCheckoutOrders[0].id}/invoice?ids=${popCheckoutOrders.map((o) => o.id).join(',')}`}
                        className="px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-extrabold text-[11px] shadow-xs"
                      >
                        View Consolidated Bill (All {popCheckoutOrders.length} Orders in One Sheet)
                      </Link>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {popCheckoutOrders.map((o) => (
                      <div
                        key={o.id}
                        className="flex flex-wrap items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-emerald-200"
                      >
                        <div>
                          <span className="font-mono font-bold text-slate-900">#{o.orderNumber}</span>{' '}
                          <span className="text-slate-500">({o.type})</span> &bull;{' '}
                          <span className="font-bold text-emerald-700">
                            ₹{o.totalAmount.toLocaleString('en-IN')} ({popPaymentMethod === 'COD' ? 'COD Pending' : 'Paid'})
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/account/orders/${o.id}/invoice`}
                            className="px-2.5 py-1 rounded bg-emerald-700 text-white font-bold hover:bg-emerald-800"
                          >
                            View Invoice / Bill
                          </Link>
                          <Link
                            href="/account/orders"
                            className="px-2.5 py-1 rounded border border-emerald-300 text-emerald-800 font-bold hover:bg-emerald-100"
                          >
                            My Orders &rarr;
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Submit Actions — Placed Above Package of Practice (POP) Activity Schedule Table */}
        <div className="bg-gradient-to-r from-emerald-950 via-teal-900 to-emerald-950 rounded-2xl border-2 border-emerald-500/40 p-6 sm:p-7 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg print:hidden">
          <div className="flex items-center gap-3.5 text-center sm:text-left">
            <div className="w-12 h-12 rounded-2xl bg-amber-400 text-emerald-950 flex items-center justify-center shrink-0 shadow-md">
              <Send className="w-6 h-6" />
            </div>
            <div className="space-y-0.5">
              <div className="font-black text-white text-sm sm:text-base">
                Ready to submit Farmer Data Form & POP?
              </div>
              <div className="text-xs text-emerald-200">
                Submission immediately alerts your assigned VLE, regional warehouse, and procurement agronomist.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFormStep(1);
                  window.scrollTo({ top: 180, behavior: 'smooth' });
                }}
                leftIcon={<ArrowLeft className="w-4 h-4" />}
                className="bg-white/10 text-white border-white/25 hover:bg-white/20"
              >
                Back to Farmer Details
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  handleOpenAddCropModal();
                  setFormStep(2);
                  window.scrollTo({ top: 180, behavior: 'smooth' });
                }}
                className="bg-amber-400 text-emerald-950 border-amber-300 hover:bg-amber-300 font-black"
              >
                + Add Another Crop
              </Button>
            </div>
            {!isLockedAfterSave && (
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSaveDraft}
                  leftIcon={<Save className="w-4 h-4" />}
                  className="bg-white/10 text-white border-white/25 hover:bg-white/20"
                >
                  Save as Draft
                </Button>
                <Button
                  type="submit"
                  variant="golden"
                  size="lg"
                  isLoading={isSubmitting}
                  leftIcon={<Send className="w-4 h-4" />}
                  className="px-8 font-black shadow-md"
                >
                  Submit Digital Form
                </Button>
              </div>
            )}
          </div>
        </div>
          </>
          )}
          </>
        )}

        {/* ===================================================================== */}
        {/* TAB 3: PACKAGE OF PRACTICE (POP) ACTIVITY SCHEDULE TABLE              */}
        {/* Read-Only on Front Page — Shows Full Crop Progress, Details & Solution */}
        {/* ===================================================================== */}
        {activeTab === 'pop' && formData.isPopTableEnabled !== false && (
          <div className="bg-white rounded-2xl border border-agri-border shadow-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-agri-border">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-agri-pale flex items-center justify-center text-agri-green font-black">
                4
              </div>
              <div>
                <h2 className="text-lg font-bold text-agri-dark">
                  Package of Practice (POP) Activity Schedule Table
                </h2>
                <p className="text-xs text-agri-secondary">
                  Stage-Wise Agronomic Details & Verified Solutions (Read-Only View)
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-agri-green-dark text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-agri-green" />
              <span>University Verified POP Schedule ({formData.crop || 'Maize'})</span>
            </div>
          </div>

          {/* Read-Only Schedule Table (No Add Stage Row button, No Action column, No front-page editing) */}
          <div className="w-full max-w-full overflow-x-auto rounded-xl border border-agri-border shadow-inner">
            <table className="w-full text-left text-xs border-collapse min-w-[1250px]">
              <thead className="bg-agri-dark text-white font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="p-3 border-r border-white/10 w-36">Sown Date & Stage</th>
                  <th className="p-3 border-r border-white/10 w-28">Crop Progress</th>
                  <th className="p-3 border-r border-white/10 w-44">Soil Preparation</th>
                  <th className="p-3 border-r border-white/10 w-44">Manuring</th>
                  <th className="p-3 border-r border-white/10 w-36">Irrigation</th>
                  <th className="p-3 border-r border-white/10 w-40">Weeding Schedule</th>
                  <th className="p-3 border-r border-white/10 w-44">Spraying Schedule</th>
                  <th className="p-3 border-r border-white/10 w-40">Maintenance</th>
                  <th className="p-3 border-r border-white/10 w-40">Harvesting</th>
                  <th className="p-3 w-56 bg-emerald-950 text-emerald-300">
                    Crop Problem & Recommended Solution
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-agri-border bg-white">
                {schedule
                  .filter((row) => row.isEnabled !== false)
                  .map((row) => {
                  const status = getStageStatus(row);
                  return (
                    <tr
                      key={row.id}
                      className={`transition-colors align-top ${
                        status === 'CURRENT'
                          ? 'bg-amber-50/40'
                          : status === 'COMPLETED'
                          ? 'bg-emerald-50/20'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="p-3 border-r border-agri-border/60">
                        <div className="font-bold text-agri-green-dark text-xs">
                          {row.sownDate}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-600 mt-0.5">
                          {row.stageName}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                          {row.dayRange}
                        </div>
                      </td>

                      <td className="p-3 border-r border-agri-border/60">
                        {status === 'COMPLETED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3" />
                            Completed
                          </span>
                        )}
                        {status === 'CURRENT' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                            <Clock className="w-3 h-3" />
                            Active Stage
                          </span>
                        )}
                        {status === 'UPCOMING' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-300 text-[10px] font-semibold">
                            Upcoming
                          </span>
                        )}
                      </td>

                      {(['soilPrep', 'manuring', 'irrigation', 'weedingSchedule', 'sprayingSchedule', 'maintenanceSchedule', 'harvestingSchedule'] as const).map((colKey) => {
                        const attached = Array.isArray(row.activityProducts?.[colKey])
                          ? row.activityProducts![colKey]
                          : [];
                        return (
                          <td key={colKey} className="p-3 border-r border-agri-border/60 text-[11px] text-slate-700 leading-relaxed space-y-2">
                            <div>{row[colKey]}</div>
                            {attached.length > 0 && (
                              <div className="space-y-1.5 pt-1">
                                {attached.map((prod) => {
                                  const ignoreKey = `${row.id}:${colKey}:${prod.id}`;
                                  if (!prod.mandatory && ignoredScheduleProducts[ignoreKey]) return null;
                                  return (
                                    <div
                                      key={prod.id}
                                      className={`p-2 rounded-xl border space-y-1.5 ${
                                        prod.mandatory
                                          ? 'bg-amber-50/70 border-amber-300'
                                          : 'bg-slate-50 border-slate-200'
                                      }`}
                                    >
                                      <div className="flex items-start justify-between gap-1.5">
                                        <span className="font-bold text-[11px] text-slate-900 leading-tight">
                                          {prod.name}
                                        </span>
                                        <span
                                          className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase shrink-0 ${
                                            prod.mandatory
                                              ? 'bg-rose-600 text-white'
                                              : 'bg-slate-200 text-slate-700'
                                          }`}
                                        >
                                          {prod.mandatory ? 'Mandatory' : 'Optional'}
                                        </span>
                                      </div>
                                      <div className="text-[11px] font-extrabold text-emerald-800">
                                        ₹{Number(prod.price || 0).toLocaleString('en-IN')}
                                      </div>
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleBuyScheduleProduct(prod)}
                                          className="flex-1 py-1 px-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-bold cursor-pointer transition"
                                        >
                                          Buy Now
                                        </button>
                                        {!prod.mandatory && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setIgnoredScheduleProducts((prev) => ({
                                                ...prev,
                                                [ignoreKey]: true,
                                              }))
                                            }
                                            className="py-1 px-2 rounded-lg bg-white hover:bg-slate-100 text-slate-600 border border-slate-300 text-[10px] font-bold cursor-pointer transition"
                                          >
                                            Ignore
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                        );
                      })}
                      <td className="p-3 bg-emerald-50/40 text-[11px] leading-relaxed space-y-1.5">
                        <div>
                          <span className="font-bold text-rose-700">Problem: </span>
                          <span className="text-slate-700">{row.keyProblem}</span>
                        </div>
                        <div>
                          <span className="font-bold text-emerald-800">Solution: </span>
                          <span className="text-emerald-950 font-medium">{row.recommendedSolution}</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-agri-secondary">
            <span>
              Showing <strong>{schedule.filter((row) => row.isEnabled !== false).length}</strong> standardized POP crop stages with progress & solutions
            </span>
            <span className="text-[11px] text-slate-500 italic">
              Read-only university schedule — managed and synchronized via Agri-Mart Admin & Agronomy Registry
            </span>
          </div>
        </div>
      )}

        {/* ========================================================================= */}
        {/* TAB 2: FARMER LIFECYCLE                                                   */}
        {/* 2. Additional Features to Build into the Farmer Profile App               */}
        {/* Colorful Section Headers & Tinted Labels with Crisp Black Input Text      */}
        {/* ========================================================================= */}
        {activeTab === 'lifecycle' && (
          <div className="w-full max-w-full min-w-0 bg-white text-black rounded-3xl border-2 border-emerald-600/40 shadow-card overflow-hidden">
            {/* Colorful Top Header Banner */}
            <div className="bg-gradient-to-r from-emerald-950 via-teal-900 to-indigo-950 text-white px-6 py-6 text-center border-b-2 border-emerald-700">
              <div className="inline-flex items-center gap-2 bg-amber-400 text-emerald-950 text-[11px] font-black px-3.5 py-1 rounded-full uppercase tracking-wider mb-2 shadow-xs">
                <Eye className="w-3.5 h-3.5" />
                Farmer Lifecycle — View-Only Mode
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-wider uppercase text-white">
                2. Additional Features to Build into the Farmer Profile App (View Only)
              </h2>
              <p className="text-xs text-emerald-100 font-medium mt-1">
                FARMER LIFECYCLE — Visit & Advisory, Farmer Experience, Pest & Disease Tracking, Irrigation & Weather Alerts, Soil Health, Harvest & Market, and Farmer Communication
              </p>
              <div className="mt-3 inline-block bg-emerald-900/90 text-amber-300 text-xs font-semibold px-4 py-1.5 rounded-xl border border-amber-400/40">
                🔒 <strong>View-Only Notice:</strong> Lifecycle records and agronomist advisories are view-only on the frontend and are managed / editable exclusively in the Backend Procurement & Agronomy Portal.
              </div>
            </div>

            <div className="p-4 sm:p-6 lg:p-8 space-y-8 min-w-0">
              {/* Linked Farmer Reference Row (synced with Tab 1) */}
              <div className="border-2 border-emerald-500 rounded-2xl overflow-hidden bg-emerald-50/50 shadow-xs">
                <div className="bg-gradient-to-r from-emerald-700 to-teal-700 text-white px-4 py-2 text-xs font-extrabold uppercase tracking-wider flex items-center justify-between">
                  <span>Farmer Reference (Synced with Tab 1: Farmer Data Form)</span>
                  <span className="text-[10px] text-amber-300 font-bold">Auto-Synced</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-12">
                  <div className="md:col-span-2 bg-emerald-100/80 text-emerald-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-emerald-300 min-w-0">
                    Farmer Name
                  </div>
                  <div className="md:col-span-4 p-2 border-b md:border-b-0 md:border-r border-emerald-300 bg-white min-w-0">
                    <input
                      type="text"
                      name="name"
                      readOnly
                      value={formData.name || '—'}
                      className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-slate-300 rounded-lg cursor-default select-none"
                    />
                  </div>
                  <div className="md:col-span-2 bg-emerald-100/80 text-emerald-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-emerald-300 min-w-0">
                    Mobile Number
                  </div>
                  <div className="md:col-span-4 p-2 bg-white min-w-0">
                    <input
                      type="tel"
                      name="mobileNumber"
                      readOnly
                      value={formData.mobileNumber || '—'}
                      className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-slate-300 rounded-lg cursor-default select-none"
                    />
                  </div>
                </div>
              </div>

              {/* ===================================================================== */}
              {/* CROP SELECTOR BUTTONS & SELECTED CROP DETAILS ABOVE SECTION 1         */}
              {/* ===================================================================== */}
              {(() => {
                const allCropsList = [
                  {
                    id: 'primary',
                    index: 1,
                    cropType: formData.cropType,
                    crop: formData.crop,
                    variety: formData.variety,
                    plantingDate: formData.plantingDate,
                    cropAge: formData.cropAge,
                    cropAcreage: formData.cropAcreage,
                    plantCount: formData.plantCount,
                    spacing: formData.spacing,
                    surveyNumber: formData.surveyNumber,
                  },
                  ...(formData.additionalCrops || []).map((item, idx) => ({
                    id: item.id,
                    index: idx + 2,
                    cropType: item.cropType,
                    crop: item.crop,
                    variety: item.variety,
                    plantingDate: item.plantingDate,
                    cropAge: item.cropAge,
                    cropAcreage: item.cropAcreage,
                    plantCount: item.plantCount,
                    spacing: item.spacing,
                    surveyNumber: item.surveyNumber || formData.surveyNumber,
                  })),
                ];

                const activeCrop =
                  allCropsList.find((c) => c.id === selectedLifecycleCropId) || allCropsList[0];

                return (
                  <div className="rounded-2xl border-2 border-amber-500 bg-gradient-to-br from-amber-50/70 via-white to-emerald-50/50 shadow-sm overflow-hidden">
                    {/* Header + Crop Buttons Bar */}
                    <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-orange-600 text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Sprout className="w-5 h-5 text-white shrink-0" />
                        <span className="text-sm sm:text-base font-extrabold tracking-wide">
                          Select Crop to View & Edit Farmer Lifecycle Details ({allCropsList.length}{' '}
                          {allCropsList.length === 1 ? 'Crop' : 'Crops'} Added)
                        </span>
                      </div>
                      <span className="text-[11px] font-black bg-white/20 px-3 py-1 rounded-full text-white">
                        Click a crop button below to switch lifecycle records (View Only)
                      </span>
                    </div>

                    {/* Crop Buttons Row */}
                    <div className="p-4 bg-amber-50/60 border-b border-amber-200 flex flex-wrap items-center gap-3">
                      {allCropsList.map((cropEntry) => {
                        const isSelected = activeCrop.id === cropEntry.id;
                        const labelName = cropEntry.crop || `Crop ${cropEntry.index}`;
                        return (
                          <button
                            key={cropEntry.id}
                            type="button"
                            onClick={() => handleSelectLifecycleCrop(cropEntry.id)}
                            className={`px-5 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center transition-all cursor-pointer shadow-xs border-2 ${
                              isSelected
                                ? 'bg-gradient-to-r from-emerald-700 to-teal-700 text-white border-emerald-800 shadow-md scale-[1.02]'
                                : 'bg-white hover:bg-amber-100/80 text-slate-900 border-amber-400'
                            }`}
                          >
                            <span>{labelName}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected Crop Collected Details Card */}
                    <div className="bg-white text-black">
                      <div className="bg-emerald-900 text-white px-4 py-2 text-xs font-extrabold uppercase tracking-wider flex flex-wrap items-center justify-between gap-2">
                        <span>
                          Selected Crop #{activeCrop.index} Details:{' '}
                          <strong className="text-amber-300">
                            {activeCrop.crop || `Crop #${activeCrop.index}`}
                          </strong>
                        </span>
                        <span className="text-[10px] text-emerald-200 font-bold">
                          Showing Farmer Lifecycle below for Crop #{activeCrop.index} only
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9 divide-y sm:divide-y-0 sm:divide-x divide-amber-200 border-b border-amber-200 text-xs">
                        <div className="p-2.5">
                          <div className="text-[10px] font-bold text-amber-900 uppercase">
                            Crop Type
                          </div>
                          <div className="font-extrabold text-black mt-0.5 truncate">
                            {activeCrop.cropType || '—'}
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="text-[10px] font-bold text-amber-900 uppercase">
                            Crop Name
                          </div>
                          <div className="font-extrabold text-emerald-800 mt-0.5 truncate">
                            {activeCrop.crop || '—'}
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="text-[10px] font-bold text-amber-900 uppercase">
                            Variety
                          </div>
                          <div className="font-bold text-black mt-0.5 truncate">
                            {activeCrop.variety || '—'}
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="text-[10px] font-bold text-amber-900 uppercase">
                            Planting Date
                          </div>
                          <div className="font-bold text-black mt-0.5 truncate">
                            {activeCrop.plantingDate || '—'}
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="text-[10px] font-bold text-amber-900 uppercase">
                            Crop Age
                          </div>
                          <div className="font-bold text-black mt-0.5 truncate">
                            {activeCrop.cropAge || '—'}
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="text-[10px] font-bold text-amber-900 uppercase">
                            Crop Acreage
                          </div>
                          <div className="font-bold text-black mt-0.5 truncate">
                            {activeCrop.cropAcreage || '—'}
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="text-[10px] font-bold text-amber-900 uppercase">
                            Plant Count
                          </div>
                          <div className="font-bold text-black mt-0.5 truncate">
                            {activeCrop.plantCount || '—'}
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="text-[10px] font-bold text-amber-900 uppercase">
                            Spacing
                          </div>
                          <div className="font-bold text-black mt-0.5 truncate">
                            {activeCrop.spacing || '—'}
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="text-[10px] font-bold text-amber-900 uppercase">
                            Survey Number
                          </div>
                          <div className="font-bold text-black mt-0.5 truncate">
                            {activeCrop.surveyNumber || '—'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ===================================================== */}
              {/* 1. Farmer Visit and Advisory History (Emerald Theme)  */}
              {/* ===================================================== */}
              <div className="rounded-2xl border-2 border-emerald-600 shadow-sm">
                <div className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700 text-white px-5 py-3.5 rounded-t-[14px] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-amber-400 text-emerald-950 font-black text-sm flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>Farmer Visit and Advisory History</span>
                    </h3>
                    <p className="text-xs text-emerald-100 mt-0.5">
                      Record each field visit, advisor name, crop observations, recommendations, farmer feedback, photographs, and next follow-up date.
                    </p>
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full text-amber-300 shrink-0 self-start sm:self-center">
                    Field Advisory (View Only)
                  </span>
                </div>

                <div className="bg-white text-black">
                  {/* Row 1: Field Visit Date & Advisor Name */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-emerald-200">
                    <div className="md:col-span-2 bg-emerald-50/90 text-emerald-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                      Field Visit Date
                    </div>
                    <div className="md:col-span-4 p-2 border-b md:border-b-0 md:border-r border-emerald-200 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.visitDate || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-emerald-300/80 rounded-lg cursor-default"
                      />
                    </div>
                    <div className="md:col-span-2 bg-emerald-50/90 text-emerald-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                      Advisor Name
                    </div>
                    <div className="md:col-span-4 p-2 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.advisorName || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-emerald-300/80 rounded-lg cursor-default"
                      />
                    </div>
                  </div>

                  {/* Row above Crop Observations: Crop Stage Dropdown (View Only) */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-emerald-200">
                    <div className="md:col-span-2 bg-emerald-50/90 text-emerald-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                      Crop Stage
                    </div>
                    <div className="md:col-span-10 p-2 bg-white min-w-0">
                      <div className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-emerald-300/80 rounded-lg cursor-default">
                        {formData.visitCropStage || '—'}
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Crop Observations & Recommendations */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-emerald-200">
                    <div className="md:col-span-2 bg-emerald-50/90 text-emerald-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                      Crop Observations
                    </div>
                    <div className="md:col-span-4 p-2 border-b md:border-b-0 md:border-r border-emerald-200 bg-white min-w-0">
                      <textarea
                        readOnly
                        rows={2}
                        value={formData.cropObservations || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-emerald-300/80 rounded-lg cursor-default resize-none"
                      />
                    </div>
                    <div className="md:col-span-2 bg-emerald-50/90 text-emerald-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                      Recommendations
                    </div>
                    <div className="md:col-span-4 p-2 bg-white min-w-0">
                      <textarea
                        readOnly
                        rows={2}
                        value={formData.visitRecommendations || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-emerald-950 bg-slate-50 border border-emerald-300/80 rounded-lg cursor-default resize-none"
                      />
                    </div>
                  </div>

                  {/* Row after Recommendations: Application Type (View Only) */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-emerald-200">
                    <div className="md:col-span-2 bg-emerald-50/90 text-emerald-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                      Application Type
                    </div>
                    <div className="md:col-span-10 p-2 bg-white min-w-0">
                      <div className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-emerald-300/80 rounded-lg cursor-default">
                        {formData.visitApplicationType || '—'}
                      </div>
                    </div>
                  </div>

                  {/* Row 3: Farmer Feedback, Photographs & Next Follow-up Date */}
                  <div className="grid grid-cols-1 md:grid-cols-12">
                    <div className="md:col-span-2 bg-emerald-50/90 text-emerald-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                      Farmer Feedback
                    </div>
                    <div className="md:col-span-3 p-2 border-b md:border-b-0 md:border-r border-emerald-200 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.farmerFeedback || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-emerald-300/80 rounded-lg cursor-default"
                      />
                    </div>
                    <div className="md:col-span-2 bg-emerald-50/90 text-emerald-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                      Photographs
                    </div>
                    <div className="md:col-span-2 p-2 border-b md:border-b-0 md:border-r border-emerald-200 bg-white min-w-0">
                      {(() => {
                        const photoList = sanitizeFieldPhotos(formData.visitPhotographs)
                          .split(',')
                          .map((s: string) => s.trim())
                          .filter(Boolean);
                        const count = photoList.length;

                        return (
                          <div className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-emerald-300/80 rounded-lg flex items-center justify-between">
                            <span className={count > 0 ? "text-emerald-950 font-bold text-xs" : "text-slate-400 font-medium text-xs"}>
                              {count === 0 ? "0 Photos" : `${count} Photo(s)`}
                            </span>
                            {count > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenCameraModal(
                                    'farmer-visit-photographs',
                                    'Farmer Visit Photographs',
                                    'visitPhotographs'
                                  )
                                }
                                className="px-2 py-0.5 rounded-md text-[11px] font-black bg-emerald-100 hover:bg-emerald-200 text-emerald-800 flex items-center gap-1 cursor-pointer transition-colors"
                                title="View captured photos"
                              >
                                <Eye className="w-3 h-3" />
                                <span>View</span>
                              </button>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                    <div className="md:col-span-1 bg-emerald-50/90 text-emerald-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-emerald-200 min-w-0">
                      Next Follow-up
                    </div>
                    <div className="md:col-span-2 p-2 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.nextFollowUpDate || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-emerald-300/80 rounded-lg cursor-default"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. Practice by Farmers by His Experience (Amber Theme)*/}
              {/* ===================================================== */}
              <div className="rounded-2xl border-2 border-amber-500 shadow-sm overflow-hidden">
                <div className="bg-gradient-to-r from-amber-700 via-amber-600 to-yellow-700 text-white px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-white text-amber-950 font-black text-sm flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>Practice by Farmers by His Experience</span>
                    </h3>
                    <p className="text-xs text-amber-100 mt-0.5">
                      Record activities or actions independently carried out by farmers based on their own experience, without any recommendation from the agronomist.
                    </p>
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full text-white shrink-0 self-start sm:self-center">
                    Farmer Experience (View Only)
                  </span>
                </div>

                <div className="bg-white text-black divide-y divide-amber-200">
                  {/* Row 1: Data to Select (Dropdown) + Date */}
                  <div className="grid grid-cols-1 md:grid-cols-12">
                    <div className="md:col-span-3 bg-amber-50/90 text-amber-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Farmer Practice / Activity
                    </div>
                    <div className="md:col-span-6 p-2 border-b md:border-b-0 md:border-r border-amber-200 bg-white min-w-0">
                      <div className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-amber-300 rounded-lg cursor-default">
                        {formData.farmerPracticeActivity ? (
                          <span className="font-bold text-amber-950 bg-amber-100 px-2.5 py-0.5 rounded border border-amber-300 text-xs inline-block">
                            {formData.farmerPracticeActivity}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic text-xs">No practice recorded</span>
                        )}
                      </div>
                    </div>

                    <div className="md:col-span-1 bg-amber-50/90 text-amber-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Date
                    </div>
                    <div className="md:col-span-2 p-2 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.farmerPracticeDate || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-amber-300 rounded-lg cursor-default"
                      />
                    </div>
                  </div>

                  {/* Row 2: Message Box to write detailed actions & notes */}
                  <div className="grid grid-cols-1 md:grid-cols-12">
                    <div className="md:col-span-3 bg-amber-50/90 text-amber-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Farmer Experience Notes &amp; Actions
                    </div>
                    <div className="md:col-span-9 p-2 bg-white min-w-0">
                      <textarea
                        readOnly
                        rows={3}
                        value={formData.farmerPracticeNotes || ''}
                        placeholder="No independent farmer practice notes recorded yet (Editable in Backend Portal)"
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-amber-300 rounded-lg cursor-default resize-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Pest, Disease and Crop Problem Tracking (Rose)     */}
              {/* ===================================================== */}
              <div className="rounded-2xl border-2 border-rose-600 overflow-hidden shadow-sm">
                <div className="bg-gradient-to-r from-rose-700 via-red-600 to-orange-700 text-white px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-white text-rose-900 font-black text-sm flex items-center justify-center shrink-0">
                        3
                      </span>
                      <span>Pest, Disease and Crop Problem Tracking</span>
                    </h3>
                    <p className="text-xs text-rose-100 mt-0.5">
                      Upload field photos, record symptoms and severity, document actions taken, and track whether the problem was resolved.
                    </p>
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full text-amber-200 shrink-0 self-start sm:self-center">
                    Plant Protection (View Only)
                  </span>
                </div>

                <div className="bg-white text-black">
                  {/* Row 1: Field Photos, Symptoms & Severity */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-rose-200">
                    <div className="md:col-span-2 bg-rose-50/90 text-rose-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-rose-200 min-w-0">
                      Field Photos
                    </div>
                    <div className="md:col-span-3 p-2 border-b md:border-b-0 md:border-r border-rose-200 bg-white min-w-0">
                      {(() => {
                        const photoList = sanitizeFieldPhotos(formData.problemFieldPhotos)
                          .split(',')
                          .map((s: string) => s.trim())
                          .filter(Boolean);
                        const count = photoList.length;

                        return (
                          <div className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-rose-300 rounded-lg flex items-center justify-between">
                            <span className={count > 0 ? "text-rose-950 font-bold text-xs" : "text-slate-400 font-medium text-xs"}>
                              {count === 0 ? "0 Photos" : `${count} Problem Photo(s)`}
                            </span>
                            {count > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenCameraModal(
                                    'pest-disease-tracking',
                                    'Pest & Disease Field Photos',
                                    'problemFieldPhotos'
                                  )
                                }
                                className="px-2 py-0.5 rounded-md text-[11px] font-black bg-rose-100 hover:bg-rose-200 text-rose-800 flex items-center gap-1 cursor-pointer transition-colors"
                                title="View problem photos"
                              >
                                <Eye className="w-3 h-3" />
                                <span>View</span>
                              </button>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                    <div className="md:col-span-2 bg-rose-50/90 text-rose-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-rose-200 min-w-0">
                      Symptoms
                    </div>
                    <div className="md:col-span-2 p-2 border-b md:border-b-0 md:border-r border-rose-200 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.problemSymptoms || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-rose-300 rounded-lg cursor-default"
                      />
                    </div>
                    <div className="md:col-span-1 bg-rose-50/90 text-rose-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-rose-200 min-w-0">
                      Severity
                    </div>
                    <div className="md:col-span-2 p-2 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.problemSeverity || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-rose-300 rounded-lg cursor-default"
                      />
                    </div>
                  </div>

                  {/* Row 2: Actions Taken & Problem Resolved Status */}
                  <div className="grid grid-cols-1 md:grid-cols-12">
                    <div className="md:col-span-2 bg-rose-50/90 text-rose-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-rose-200 min-w-0">
                      Actions Taken
                    </div>
                    <div className="md:col-span-5 p-2 border-b md:border-b-0 md:border-r border-rose-200 bg-white min-w-0">
                      <textarea
                        readOnly
                        rows={2}
                        value={formData.problemActionsTaken || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-rose-300 rounded-lg cursor-default resize-none"
                      />
                    </div>
                    <div className="md:col-span-2 bg-rose-50/90 text-rose-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-rose-200 min-w-0">
                      Problem Resolved?
                    </div>
                    <div className="md:col-span-3 p-2 bg-white flex items-center min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.problemResolved || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-rose-300 rounded-lg cursor-default"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. Irrigation and Weather Alerts (Sky / Blue Theme)   */}
              {/* ===================================================== */}
              <div className="rounded-2xl border-2 border-sky-600 overflow-hidden shadow-sm">
                <div className="bg-gradient-to-r from-sky-700 via-blue-600 to-indigo-700 text-white px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-amber-300 text-sky-950 font-black text-sm flex items-center justify-center shrink-0">
                        4
                      </span>
                      <span>Irrigation and Weather Alerts</span>
                    </h3>
                    <p className="text-xs text-sky-100 mt-0.5">
                      Record water availability and irrigation schedules. Provide relevant rainfall, heat, and weather alerts based on the farm&apos;s location.
                    </p>
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full text-sky-100 shrink-0 self-start sm:self-center">
                    Water & Climate (View Only)
                  </span>
                </div>

                <div className="bg-white text-black">
                  {/* Row 1: Water Availability & Irrigation Schedules */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-sky-200">
                    <div className="md:col-span-2 bg-sky-50/90 text-sky-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
                      Water Availability
                    </div>
                    <div className="md:col-span-4 p-2 border-b md:border-b-0 md:border-r border-sky-200 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.waterAvailability || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-sky-300 rounded-lg cursor-default"
                      />
                    </div>
                    <div className="md:col-span-2 bg-sky-50/90 text-sky-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
                      Irrigation Schedules
                    </div>
                    <div className="md:col-span-4 p-2 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.irrigationSchedules || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-sky-300 rounded-lg cursor-default"
                      />
                    </div>
                  </div>

                  {/* Row 2: Rainfall Alert, Heat Alert & Location Weather Alerts */}
                  <div className="grid grid-cols-1 md:grid-cols-12">
                    <div className="md:col-span-2 bg-sky-50/90 text-sky-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
                      Rainfall Alert
                    </div>
                    <div className="md:col-span-2 p-2 border-b md:border-b-0 md:border-r border-sky-200 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.rainfallAlert || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-sky-300 rounded-lg cursor-default"
                      />
                    </div>
                    <div className="md:col-span-2 bg-sky-50/90 text-sky-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
                      Heat Alert
                    </div>
                    <div className="md:col-span-2 p-2 border-b md:border-b-0 md:border-r border-sky-200 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.heatAlert || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-sky-300 rounded-lg cursor-default"
                      />
                    </div>
                    <div className="md:col-span-2 bg-sky-50/90 text-sky-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-sky-200 min-w-0">
                      Weather Alerts (Location)
                    </div>
                    <div className="md:col-span-2 p-2 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.weatherAlerts || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-sky-300 rounded-lg cursor-default"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 5. Soil Health and Fertilizer Recommendations (Amber) */}
              {/* ===================================================== */}
              <div className="rounded-2xl border-2 border-amber-600 overflow-hidden shadow-sm">
                <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-orange-600 text-white px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-white text-amber-900 font-black text-sm flex items-center justify-center shrink-0">
                        5
                      </span>
                      <span>Soil Health and Fertilizer Recommendations</span>
                    </h3>
                    <p className="text-xs text-amber-50 mt-0.5">
                      Keep test reports, crop-specific nutrient recommendations, fertilizer application history, and the next testing date in one place.
                    </p>
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-black/20 px-3 py-1 rounded-full text-amber-50 shrink-0 self-start sm:self-center">
                    Soil & Nutrition (View Only)
                  </span>
                </div>

                <div className="bg-white text-black">
                  {/* Row 1: Test Reports & Next Testing Date */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-amber-200">
                    <div className="md:col-span-2 bg-amber-50/90 text-amber-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Soil Test Reports
                    </div>
                    <div className="md:col-span-4 p-2 border-b md:border-b-0 md:border-r border-amber-200 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.soilTestReport || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-amber-300 rounded-lg cursor-default"
                      />
                    </div>
                    <div className="md:col-span-2 bg-amber-50/90 text-amber-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Next Testing Date
                    </div>
                    <div className="md:col-span-4 p-2 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.nextSoilTestDate || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-amber-300 rounded-lg cursor-default"
                      />
                    </div>
                  </div>

                  {/* Row 2: Crop-Specific Nutrient Recommendations & Fertilizer Application History */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-amber-200">
                    <div className="md:col-span-2 bg-amber-50/90 text-amber-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Crop-Specific Nutrient Recommendations
                    </div>
                    <div className="md:col-span-4 p-2 border-b md:border-b-0 md:border-r border-amber-200 bg-white min-w-0">
                      <textarea
                        readOnly
                        rows={2}
                        value={formData.nutrientRecommendations || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-amber-300 rounded-lg cursor-default resize-none"
                      />
                    </div>
                    <div className="md:col-span-2 bg-amber-50/90 text-amber-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                      Fertilizer Application History
                    </div>
                    <div className="md:col-span-4 p-2 bg-white min-w-0">
                      <textarea
                        readOnly
                        rows={2}
                        value={formData.fertilizerHistory || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-amber-300 rounded-lg cursor-default resize-none"
                      />
                    </div>
                  </div>

                  {/* Row 3: Download Soil Report (JPG or PDF Format) — Crop-Specific */}
                  {(() => {
                    const matchedExtraCrop =
                      selectedLifecycleCropId === 'primary'
                        ? null
                        : (formData.additionalCrops || []).find(
                            (c) => c.id === selectedLifecycleCropId
                          );
                    const activeCropLabel =
                      selectedLifecycleCropId === 'primary'
                        ? formData.crop || 'Crop #1'
                        : matchedExtraCrop?.crop || 'Selected Crop';
                    const activeCropSoilFileName =
                      selectedLifecycleCropId === 'primary'
                        ? cropLifecycleMap.primary?.soilReportFileName ||
                          formData.soilReportFileName ||
                          ''
                        : matchedExtraCrop?.soilReportFileName ||
                          matchedExtraCrop?.lifecycleData?.soilReportFileName ||
                          cropLifecycleMap[selectedLifecycleCropId]?.soilReportFileName ||
                          '';
                    const activeCropSoilFileData =
                      selectedLifecycleCropId === 'primary'
                        ? cropLifecycleMap.primary?.soilReportFileData ||
                          formData.soilReportFileData ||
                          ''
                        : matchedExtraCrop?.soilReportFileData ||
                          matchedExtraCrop?.lifecycleData?.soilReportFileData ||
                          cropLifecycleMap[selectedLifecycleCropId]?.soilReportFileData ||
                          '';
                    const activeCropSoilSummary =
                      selectedLifecycleCropId === 'primary'
                        ? cropLifecycleMap.primary?.soilTestReport || formData.soilTestReport || ''
                        : matchedExtraCrop?.lifecycleData?.soilTestReport ||
                          cropLifecycleMap[selectedLifecycleCropId]?.soilTestReport ||
                          formData.soilTestReport ||
                          '';

                    return (
                      <div className="grid grid-cols-1 md:grid-cols-12">
                        <div className="md:col-span-2 bg-amber-50/90 text-amber-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-amber-200 min-w-0">
                          Download Soil Report (JPG / PDF)
                        </div>
                        <div className="md:col-span-10 p-3 bg-white flex flex-wrap items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleDownloadSoilReport(
                                activeCropSoilFileName,
                                activeCropSoilFileData,
                                activeCropLabel,
                                activeCropSoilSummary,
                                selectedLifecycleCropId
                              )
                            }
                            className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs px-4 py-2 rounded-lg shadow-xs transition cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                            <span>Download Soil Report (JPG / PDF)</span>
                          </button>

                          {activeCropSoilFileName && activeCropSoilFileData ? (
                            <div className="inline-flex items-center gap-2.5 bg-amber-50 border border-amber-300 px-3 py-1.5 rounded-lg text-xs font-semibold text-amber-950">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span>{activeCropSoilFileName}</span>
                              <span className="text-[11px] bg-amber-200/80 text-amber-950 font-bold px-2 py-0.5 rounded">
                                {activeCropLabel}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-neutral-500 font-medium">
                              No Soil Report (JPG / PDF) uploaded from backend yet.
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* ===================================================== */}
              {/* 6. Harvest, Yield and Market Information (Purple)     */}
              {/* ===================================================== */}
              <div className="rounded-2xl border-2 border-purple-600 shadow-sm">
                <div className="bg-gradient-to-r from-purple-700 via-violet-700 to-indigo-800 text-white px-5 py-3.5 rounded-t-[14px] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-amber-300 text-purple-950 font-black text-sm flex items-center justify-center shrink-0">
                        6
                      </span>
                      <span>Harvest, Yield and Market Information</span>
                    </h3>
                    <p className="text-xs text-purple-100 mt-0.5">
                      Record harvesting date, harvested quantity, selling price (per kg), market expenses, and crop-wise returns. Add relevant local market price information.
                    </p>
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full text-amber-200 shrink-0 self-start sm:self-center">
                    Yield & Market Returns (View Only)
                  </span>
                </div>

                <div className="bg-white text-black rounded-b-[14px]">
                  {/* Row 1 (Starting): Harvesting Date (Separate Field) */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-purple-200">
                    <div className="md:col-span-2 bg-purple-50/90 text-purple-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-purple-200 min-w-0">
                      Harvesting Date
                    </div>
                    <div className="md:col-span-10 p-2 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.harvestingDate || '—'}
                        className="w-full sm:max-w-xs px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-purple-300 rounded-lg cursor-default"
                      />
                    </div>
                  </div>

                  {/* Row 2: Harvested Quantity, Selling Price (per kg) & Harvest Picking */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-purple-200">
                    <div className="md:col-span-2 bg-purple-50/90 text-purple-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-purple-200 min-w-0">
                      Harvested Quantity
                    </div>
                    <div className="md:col-span-2 p-2 border-b md:border-b-0 md:border-r border-purple-200 bg-white min-w-0">
                      <div className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-purple-300 rounded-lg cursor-default">
                        {formData.harvestedQuantity || '—'}
                      </div>
                    </div>
                    <div className="md:col-span-2 bg-purple-50/90 text-purple-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-purple-200 min-w-0">
                      Selling Price (per kg)
                    </div>
                    <div className="md:col-span-2 p-2 border-b md:border-b-0 md:border-r border-purple-200 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.sellingPrice || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-purple-300 rounded-lg cursor-default"
                      />
                    </div>
                    <div className="md:col-span-2 bg-purple-50/90 text-purple-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-purple-200 min-w-0">
                      Harvest Picking
                    </div>
                    <div className="md:col-span-2 p-2 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.harvestPicking || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-purple-300 rounded-lg cursor-default"
                      />
                    </div>
                  </div>

                  {/* Row 3: Market Expenses, Crop-Wise Returns & Local Market Price Information */}
                  <div className="grid grid-cols-1 md:grid-cols-12">
                    <div className="md:col-span-2 bg-purple-50/90 text-purple-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-purple-200 min-w-0">
                      Market Expenses
                    </div>
                    <div className="md:col-span-2 p-2 border-b md:border-b-0 md:border-r border-purple-200 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.marketExpenses || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-purple-300 rounded-lg cursor-default"
                      />
                    </div>
                    <div className="md:col-span-2 bg-purple-50/90 text-purple-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-purple-200 min-w-0">
                      Crop-Wise Returns
                    </div>
                    <div className="md:col-span-2 p-2 border-b md:border-b-0 md:border-r border-purple-200 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.cropWiseReturns || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-purple-300 rounded-lg cursor-default"
                      />
                    </div>
                    <div className="md:col-span-2 bg-purple-50/90 text-purple-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-purple-200 min-w-0">
                      Local Market Price Info
                    </div>
                    <div className="md:col-span-2 p-2 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.localMarketPriceInfo || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-purple-300 rounded-lg cursor-default"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 7. Farmer Communication and Follow-ups (Teal / Cyan)  */}
              {/* ===================================================== */}
              <div className="rounded-2xl border-2 border-teal-600 overflow-hidden shadow-sm">
                <div className="bg-gradient-to-r from-teal-700 via-cyan-700 to-emerald-800 text-white px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-amber-300 text-teal-950 font-black text-sm flex items-center justify-center shrink-0">
                        7
                      </span>
                      <span>Farmer Communication and Follow-ups</span>
                    </h3>
                    <p className="text-xs text-teal-100 mt-0.5">
                      Record WhatsApp consent, advisory messages, training attendance, reminders, and pending actions.
                    </p>
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full text-amber-200 shrink-0 self-start sm:self-center">
                    WhatsApp & Follow-Ups (View Only)
                  </span>
                </div>

                <div className="bg-white text-black">
                  {/* Row 1: WhatsApp Consent, Advisory Messages & Training Attendance */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-teal-200">
                    <div className="md:col-span-2 bg-teal-50/90 text-teal-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-teal-200 min-w-0">
                      WhatsApp Consent
                    </div>
                    <div className="md:col-span-2 p-2 border-b md:border-b-0 md:border-r border-teal-200 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.whatsappConsent || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-teal-300 rounded-lg cursor-default"
                      />
                    </div>
                    <div className="md:col-span-2 bg-teal-50/90 text-teal-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-teal-200 min-w-0">
                      Advisory Messages
                    </div>
                    <div className="md:col-span-2 p-2 border-b md:border-b-0 md:border-r border-teal-200 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.advisoryMessages || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-teal-300 rounded-lg cursor-default"
                      />
                    </div>
                    <div className="md:col-span-2 bg-teal-50/90 text-teal-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-teal-200 min-w-0">
                      Training Attendance
                    </div>
                    <div className="md:col-span-2 p-2 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.trainingAttendance || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-teal-300 rounded-lg cursor-default"
                      />
                    </div>
                  </div>

                  {/* Row 2: Reminders & Pending Actions */}
                  <div className="grid grid-cols-1 md:grid-cols-12">
                    <div className="md:col-span-2 bg-teal-50/90 text-teal-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-teal-200 min-w-0">
                      Reminders
                    </div>
                    <div className="md:col-span-4 p-2 border-b md:border-b-0 md:border-r border-teal-200 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.communicationReminders || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-teal-300 rounded-lg cursor-default"
                      />
                    </div>
                    <div className="md:col-span-2 bg-teal-50/90 text-teal-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-teal-200 min-w-0">
                      Pending Actions
                    </div>
                    <div className="md:col-span-4 p-2 bg-white min-w-0">
                      <input
                        type="text"
                        readOnly
                        value={formData.pendingActions || '—'}
                        className="w-full px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-teal-300 rounded-lg cursor-default"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Action Bar inside Farmer Lifecycle Tab: View-Only Navigation */}
              <div className="bg-gradient-to-r from-emerald-950 via-teal-900 to-emerald-950 rounded-2xl border-2 border-emerald-500/40 p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg text-white">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-amber-400 text-emerald-950 flex items-center justify-center shrink-0 shadow-md">
                    <Eye className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm sm:text-base font-black text-white">
                      Farmer Lifecycle — View-Only Mode
                    </h4>
                    <p className="text-xs text-emerald-200">
                      Farmer registrations are submitted from Tab 1. Field visits, expert advisory, and lifecycle updates are managed in the Backend Portal.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-end">
                  <Button
                    type="button"
                    variant="golden"
                    size="lg"
                    onClick={() => {
                      setActiveTab('form');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    leftIcon={<ArrowLeft className="w-4 h-4" />}
                    className="font-black shadow-md cursor-pointer"
                  >
                    Back to Main Form (Tab 1)
                  </Button>
                </div>
              </div>

              {/* 8. Problem and Solution Summary Section (Below Submit)*/}
              {/* Read-Only on Frontend — Edited in Backend Only        */}
              {/* ===================================================== */}
              <div className="rounded-2xl border-2 border-indigo-600 overflow-hidden shadow-sm">
                <div className="bg-gradient-to-r from-indigo-800 via-blue-800 to-emerald-800 text-white px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-amber-300 text-indigo-950 font-black text-sm flex items-center justify-center shrink-0">
                        8
                      </span>
                      <span>Problem and Solution Summary</span>
                    </h3>
                    <p className="text-xs text-indigo-100 mt-0.5">
                      Read-only view of Problem Summary and Solution Summary (managed and edited in Backend only).
                    </p>
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full text-amber-300 shrink-0 self-start sm:self-center">
                    View Only (Backend Managed)
                  </span>
                </div>

                <div className="bg-white text-black">
                  {/* Only the Problem Summary & Solution Summary Row — Read-Only View */}
                  <div className="grid grid-cols-1 md:grid-cols-12">
                    <div className="md:col-span-2 bg-indigo-50/90 text-indigo-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-indigo-200 min-w-0">
                      Problem Summary
                    </div>
                    <div className="md:col-span-4 p-3 border-b md:border-b-0 md:border-r border-indigo-200 bg-slate-50/60 min-w-0">
                      <div className="w-full min-h-[76px] px-3 py-2 text-sm font-semibold text-black bg-white border border-indigo-200 rounded-lg whitespace-pre-wrap">
                        {formData.problemSummary ? (
                          formData.problemSummary
                        ) : (
                          <span className="text-neutral-400 font-normal">
                            No Problem Summary entered yet (Editable in Backend only)
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="md:col-span-2 bg-indigo-50/90 text-indigo-950 p-3 font-bold text-xs flex items-center border-b md:border-b-0 md:border-r border-indigo-200 min-w-0">
                      Solution Summary
                    </div>
                    <div className="md:col-span-4 p-3 bg-slate-50/60 min-w-0">
                      <div className="w-full min-h-[76px] px-3 py-2 text-sm font-semibold text-black bg-white border border-indigo-200 rounded-lg whitespace-pre-wrap">
                        {formData.solutionSummary ? (
                          formData.solutionSummary
                        ) : (
                          <span className="text-neutral-400 font-normal">
                            No Solution Summary entered yet (Editable in Backend only)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ===================================================================== */}
              {/* BOTTOM OVERVIEW TABLE: FILLED FARMER LIFECYCLE DETAILS SUMMARY        */}
              {/* ===================================================================== */}
              {(() => {
                const allCropsList = [
                  {
                    id: 'primary',
                    index: 1,
                    cropType: formData.cropType,
                    crop: formData.crop,
                    variety: formData.variety,
                    plantingDate: formData.plantingDate,
                    cropAge: formData.cropAge,
                    cropAcreage: formData.cropAcreage,
                    plantCount: formData.plantCount,
                    spacing: formData.spacing,
                    surveyNumber: formData.surveyNumber,
                  },
                  ...(formData.additionalCrops || []).map((item, idx) => ({
                    id: item.id,
                    index: idx + 2,
                    cropType: item.cropType,
                    crop: item.crop,
                    variety: item.variety,
                    plantingDate: item.plantingDate,
                    cropAge: item.cropAge,
                    cropAcreage: item.cropAcreage,
                    plantCount: item.plantCount,
                    spacing: item.spacing,
                    surveyNumber: item.surveyNumber || formData.surveyNumber,
                  })),
                ];

                const activeCrop =
                  allCropsList.find((c) => c.id === selectedLifecycleCropId) || allCropsList[0];

                const activeCropStages: CropLifecycleData[] = [
                  extractLifecycleFromState(formData),
                  ...(cropExtraLifecycleStagesMap[activeCrop.id] || []),
                ];

                const renderOverviewCompulsoryDates = (
                  lcItem: CropLifecycleData,
                  recKey: keyof CropLifecycleData,
                  appKey: keyof CropLifecycleData,
                  fallbackRec: string = '',
                  fallbackApp: string = ''
                ) => {
                  const recVal = (lcItem[recKey] as string) || fallbackRec || '';
                  const appVal = (lcItem[appKey] as string) || fallbackApp || '';

                  return (
                    <div className="mt-2 pt-1.5 border-t border-slate-200/80 space-y-1 bg-slate-50/90 p-1.5 rounded-md border border-slate-200/60">
                      <div className="text-[10px] leading-tight flex items-center justify-between gap-1">
                        <span className="font-extrabold text-indigo-900">
                          1. Recommended Date<span className="text-rose-600">*</span>:
                        </span>
                        <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200">
                          {recVal || '—'}
                        </span>
                      </div>
                      <div className="text-[10px] leading-tight flex items-center justify-between gap-1">
                        <span className="font-extrabold text-emerald-900">
                          2. Applied Date<span className="text-rose-600">*</span>:
                        </span>
                        <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                          {appVal || '—'}
                        </span>
                      </div>
                    </div>
                  );
                };

                return (
                  <div className="w-full max-w-full min-w-0 rounded-2xl border-2 border-emerald-700 bg-white shadow-sm overflow-hidden">
                    <div className="bg-gradient-to-r from-emerald-950 via-teal-900 to-emerald-950 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <ClipboardList className="w-5 h-5 text-amber-300 shrink-0" />
                        <span className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                          Filled Farmer Lifecycle Details Overview — Crop #{activeCrop.index}:{' '}
                          <strong className="text-amber-300">
                            {activeCrop.crop || `Crop #${activeCrop.index}`}
                          </strong>
                        </span>
                      </div>
                      <span className="text-[11px] font-bold bg-white/15 px-3 py-1 rounded-full text-emerald-100">
                        Showing Crop #{activeCrop.index} of {allCropsList.length} • {activeCropStages.length}{' '}
                        {activeCropStages.length === 1 ? 'Stage' : 'Stages'}
                      </span>
                    </div>

                    <div className="p-4 bg-white">
                      <div className="w-full max-w-full overflow-x-auto rounded-xl border border-agri-border shadow-inner">
                        <table className="w-full text-left text-xs border-collapse min-w-[1250px]">
                          <thead className="bg-agri-dark text-white font-bold uppercase tracking-wider text-[10px]">
                            <tr>
                              <th className="p-3 border-r border-white/10 w-36">
                                Visit Date &amp; Stage
                              </th>
                              <th className="p-3 border-r border-white/10 w-28">
                                Crop Progress
                              </th>
                              <th className="p-3 border-r border-white/10 w-44">
                                Visit &amp; Advisory
                              </th>
                              <th className="p-3 border-r border-white/10 w-48 bg-amber-950/60 text-amber-300">
                                Practice by Farmer&apos;s Experience
                              </th>
                              <th className="p-3 border-r border-white/10 w-44">
                                Pest &amp; Disease Tracking
                              </th>
                              <th className="p-3 border-r border-white/10 w-36">
                                Irrigation &amp; Weather
                              </th>
                              <th className="p-3 border-r border-white/10 w-40">
                                Soil Health &amp; Fertilizer
                              </th>
                              <th className="p-3 border-r border-white/10 w-44">
                                Harvest &amp; Market Info
                              </th>
                              <th className="p-3 border-r border-white/10 w-40">
                                Communication &amp; Follow-up
                              </th>
                              <th className="p-3 border-r border-white/10 w-40">
                                Yield &amp; Returns
                              </th>
                              <th className="p-3 w-56 bg-emerald-950 text-emerald-300">
                                Crop Problem &amp; Recommended Solution
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-agri-border bg-white">
                            {activeCropStages.map((lc, stageRowIdx) => {
                              const cropRow = activeCrop;
                              const isCurrent = stageRowIdx === 0;

                              const resolvedText = (lc.problemResolved || '').toLowerCase();
                              const isResolved =
                                resolvedText.includes('yes') || resolvedText.includes('resolved');
                              const hasVisitData = Boolean(
                                lc.visitDate ||
                                  lc.visitCropStage ||
                                  lc.cropObservations ||
                                  lc.problemSummary
                              );

                              return (
                                <tr
                                  key={`${cropRow.id}-stage-${stageRowIdx}`}
                                  className={`transition-colors align-top ${
                                    isCurrent ? 'bg-amber-50/40' : 'hover:bg-slate-50/80'
                                  }`}
                                >
                                  {/* 1. Visit Date & Stage */}
                                  <td className="p-3 border-r border-agri-border/60">
                                    <div className="font-bold text-agri-green-dark text-xs">
                                      {lc.visitDate ||
                                        (stageRowIdx === 0 && cropRow.plantingDate
                                          ? cropRow.plantingDate
                                          : `Stage #${stageRowIdx + 1}`)}
                                    </div>
                                    <div className="text-[11px] font-semibold text-slate-600 mt-0.5">
                                      {lc.visitCropStage || 'Stage Not Recorded'}
                                    </div>
                                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                                      {cropRow.crop || `Crop #${cropRow.index}`}
                                      {cropRow.variety ? ` (${cropRow.variety})` : ''}
                                      {' • '}Stage #{stageRowIdx + 1}
                                    </div>
                                    {renderOverviewCompulsoryDates(
                                      lc,
                                      'stageRecommendedDate',
                                      'stageAppliedDate',
                                      lc.visitDate,
                                      lc.visitDate
                                    )}
                                  </td>

                                  {/* 2. Crop Progress */}
                                  <td className="p-3 border-r border-agri-border/60">
                                    {isResolved ? (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold">
                                        <CheckCircle2 className="w-3 h-3" />
                                        Resolved
                                      </span>
                                    ) : hasVisitData ? (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                                        <Clock className="w-3 h-3" />
                                        Active Stage
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-300 text-[10px] font-semibold">
                                        Upcoming
                                      </span>
                                    )}
                                    {lc.nextFollowUpDate && (
                                      <div className="text-[10px] font-mono text-slate-500 mt-1.5">
                                        Next: {lc.nextFollowUpDate}
                                      </div>
                                    )}
                                    {renderOverviewCompulsoryDates(
                                      lc,
                                      'progressRecommendedDate',
                                      'progressAppliedDate',
                                      lc.visitDate,
                                      lc.nextFollowUpDate || lc.visitDate
                                    )}
                                  </td>

                                  {/* 3. Visit & Advisory */}
                                  <td className="p-3 border-r border-agri-border/60 text-[11px] text-slate-700 leading-relaxed space-y-1">
                                    {lc.advisorName && (
                                      <div>
                                        <strong className="text-slate-900">Advisor:</strong>{' '}
                                        {lc.advisorName}
                                      </div>
                                    )}
                                    <div>{lc.cropObservations || '—'}</div>
                                    {lc.visitRecommendations && (
                                      <div className="text-emerald-800 font-medium">
                                        Rec: {lc.visitRecommendations}
                                      </div>
                                    )}
                                    {lc.visitApplicationType && (
                                      <div className="text-[10px] text-slate-500">
                                        Method: {lc.visitApplicationType}
                                      </div>
                                    )}
                                    {renderOverviewCompulsoryDates(
                                      lc,
                                      'advisoryRecommendedDate',
                                      'advisoryAppliedDate',
                                      lc.visitDate,
                                      lc.visitDate
                                    )}
                                  </td>

                                  {/* Practice by Farmers by His Experience */}
                                  <td className="p-3 border-r border-agri-border/60 text-[11px] text-slate-700 leading-relaxed space-y-1.5 bg-amber-50/20">
                                    {lc.farmerPracticeActivity ? (
                                      <div className="font-bold text-amber-950 bg-amber-100/90 px-2 py-0.5 rounded border border-amber-300 text-[10px] inline-block">
                                        {lc.farmerPracticeActivity}
                                      </div>
                                    ) : (
                                      <div className="text-slate-400 italic text-[10px]">No practice recorded</div>
                                    )}
                                    {lc.farmerPracticeDate && (
                                      <div className="text-[10px] font-mono text-slate-500">
                                        Date: {lc.farmerPracticeDate}
                                      </div>
                                    )}
                                    {lc.farmerPracticeNotes ? (
                                      <div className="text-slate-800 bg-white p-2 rounded-lg border border-amber-200 text-[11px] whitespace-pre-wrap leading-snug shadow-xs">
                                        {lc.farmerPracticeNotes}
                                      </div>
                                    ) : (
                                      <div className="text-slate-400 text-[10px]">—</div>
                                    )}
                                    {renderOverviewCompulsoryDates(
                                      lc,
                                      'practiceRecommendedDate',
                                      'practiceAppliedDate',
                                      lc.farmerPracticeDate || lc.visitDate,
                                      lc.farmerPracticeDate || lc.visitDate
                                    )}
                                  </td>

                                  {/* 4. Pest & Disease Tracking */}
                                  <td className="p-3 border-r border-agri-border/60 text-[11px] text-slate-700 leading-relaxed space-y-1">
                                    <div>{lc.problemSymptoms || '—'}</div>
                                    {lc.problemSeverity && (
                                      <div>
                                        <strong className="text-rose-700">Severity:</strong>{' '}
                                        {lc.problemSeverity}
                                      </div>
                                    )}
                                    {lc.problemActionsTaken && (
                                      <div>
                                        <strong className="text-slate-900">Action:</strong>{' '}
                                        {lc.problemActionsTaken}
                                      </div>
                                    )}
                                    {renderOverviewCompulsoryDates(
                                      lc,
                                      'pestRecommendedDate',
                                      'pestAppliedDate',
                                      lc.visitDate,
                                      lc.visitDate
                                    )}
                                  </td>

                                  {/* 5. Irrigation & Weather */}
                                  <td className="p-3 border-r border-agri-border/60 text-[11px] text-slate-700 leading-relaxed space-y-1">
                                    {lc.waterAvailability && (
                                      <div>
                                        <strong className="text-slate-900">Water:</strong>{' '}
                                        {lc.waterAvailability}
                                      </div>
                                    )}
                                    <div>{lc.irrigationSchedules || '—'}</div>
                                    {(lc.rainfallAlert || lc.heatAlert || lc.weatherAlerts) && (
                                      <div className="text-[10px] text-sky-800 font-medium">
                                        {[lc.rainfallAlert, lc.heatAlert, lc.weatherAlerts]
                                          .filter(Boolean)
                                          .join(' • ')}
                                      </div>
                                    )}
                                    {renderOverviewCompulsoryDates(
                                      lc,
                                      'irrigationRecommendedDate',
                                      'irrigationAppliedDate',
                                      lc.visitDate,
                                      lc.visitDate
                                    )}
                                  </td>

                                  {/* 6. Soil Health & Fertilizer */}
                                  <td className="p-3 border-r border-agri-border/60 text-[11px] text-slate-700 leading-relaxed space-y-1">
                                    {lc.soilTestReport && (
                                      <div>
                                        <strong className="text-slate-900">Soil:</strong>{' '}
                                        {lc.soilTestReport}
                                      </div>
                                    )}
                                    <div>{lc.nutrientRecommendations || '—'}</div>
                                    {lc.fertilizerHistory && (
                                      <div className="text-[10px] text-slate-500">
                                        History: {lc.fertilizerHistory}
                                      </div>
                                    )}
                                    {renderOverviewCompulsoryDates(
                                      lc,
                                      'soilRecommendedDate',
                                      'soilAppliedDate',
                                      lc.visitDate,
                                      lc.visitDate
                                    )}
                                  </td>

                                  {/* 7. Harvest & Market Info */}
                                  <td className="p-3 border-r border-agri-border/60 text-[11px] text-slate-700 leading-relaxed space-y-1">
                                    {lc.harvestingDate && (
                                      <div>
                                        <strong className="text-slate-900">Date:</strong>{' '}
                                        {lc.harvestingDate}
                                      </div>
                                    )}
                                    {lc.harvestedQuantity && (
                                      <div>
                                        <strong className="text-slate-900">Qty:</strong>{' '}
                                        {lc.harvestedQuantity}
                                      </div>
                                    )}
                                    {lc.harvestPicking && (
                                      <div>
                                        <strong className="text-slate-900">Picking:</strong>{' '}
                                        {lc.harvestPicking}
                                      </div>
                                    )}
                                    <div>{lc.localMarketPriceInfo || '—'}</div>
                                    {renderOverviewCompulsoryDates(
                                      lc,
                                      'harvestRecommendedDate',
                                      'harvestAppliedDate',
                                      lc.harvestingDate || lc.visitDate,
                                      lc.harvestingDate || lc.visitDate
                                    )}
                                  </td>

                                  {/* 8. Communication & Follow-up */}
                                  <td className="p-3 border-r border-agri-border/60 text-[11px] text-slate-700 leading-relaxed space-y-1">
                                    {lc.whatsappConsent && (
                                      <div>
                                        <strong className="text-slate-900">WhatsApp:</strong>{' '}
                                        {lc.whatsappConsent}
                                      </div>
                                    )}
                                    <div>{lc.advisoryMessages || '—'}</div>
                                    {lc.pendingActions && (
                                      <div className="text-[10px] text-amber-800 font-medium">
                                        Pending: {lc.pendingActions}
                                      </div>
                                    )}
                                    {renderOverviewCompulsoryDates(
                                      lc,
                                      'communicationRecommendedDate',
                                      'communicationAppliedDate',
                                      lc.visitDate,
                                      lc.visitDate
                                    )}
                                  </td>

                                  {/* 9. Yield & Returns */}
                                  <td className="p-3 border-r border-agri-border/60 text-[11px] text-slate-700 leading-relaxed space-y-1">
                                    {lc.sellingPrice && (
                                      <div>
                                        <strong className="text-slate-900">Price:</strong>{' '}
                                        {lc.sellingPrice}
                                      </div>
                                    )}
                                    {lc.marketExpenses && (
                                      <div>
                                        <strong className="text-slate-900">Expenses:</strong>{' '}
                                        {lc.marketExpenses}
                                      </div>
                                    )}
                                    <div className="font-bold text-emerald-800">
                                      {lc.cropWiseReturns || '—'}
                                    </div>
                                    {renderOverviewCompulsoryDates(
                                      lc,
                                      'yieldRecommendedDate',
                                      'yieldAppliedDate',
                                      lc.harvestingDate || lc.visitDate,
                                      lc.harvestingDate || lc.visitDate
                                    )}
                                  </td>

                                  {/* 10. Crop Problem & Recommended Solution */}
                                  <td className="p-3 bg-emerald-50/40 text-[11px] leading-relaxed space-y-1.5">
                                    <div>
                                      <span className="font-bold text-rose-700">Problem: </span>
                                      <span className="text-slate-700">
                                        {lc.problemSummary || lc.problemSymptoms || '—'}
                                      </span>
                                    </div>
                                    <div>
                                      <span className="font-bold text-emerald-800">Solution: </span>
                                      <span className="text-emerald-950 font-medium">
                                        {lc.solutionSummary ||
                                          lc.visitRecommendations ||
                                          lc.problemActionsTaken ||
                                          '—'}
                                      </span>
                                    </div>
                                    {renderOverviewCompulsoryDates(
                                      lc,
                                      'solutionRecommendedDate',
                                      'solutionAppliedDate',
                                      lc.visitDate,
                                      lc.visitDate
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* =========================================================
                        8. FARMER LIFE CYCLE VALUE (View-Only on Frontend, at the bottom of Filled Farmer Lifecycle Details Overview)
                    ========================================================= */}
                    {formData.isPurchaseHistoryEnabled !== false && (
                      <div className="bg-white rounded-2xl border-2 border-indigo-500/40 shadow-md overflow-hidden mt-4">
                        <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-emerald-900 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span className="w-8 h-8 rounded-xl bg-amber-400 text-indigo-950 font-black text-sm flex items-center justify-center shadow-sm">
                              8
                            </span>
                            <div>
                              <h3 className="text-sm sm:text-base font-black text-white tracking-tight flex flex-wrap items-center gap-2">
                                Farmer Life Cycle Value
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-400/20 text-amber-200 border border-amber-300/30">
                                  Purchase History & Lifetime Value
                                </span>
                              </h3>
                              <p className="text-[11px] text-indigo-100/90">
                                Tracks your purchase history, total products and services purchased from Agrimart, and overall lifetime engagement value.
                              </p>
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-amber-200 border border-white/20 text-[10px] font-black uppercase tracking-wider">
                            View Only • Managed by Agrimart Backend
                          </span>
                        </div>

                        <div className="p-5 space-y-5 bg-gradient-to-b from-indigo-50/30 to-white">
                          {/* Summary KPI Cards (View-Only) */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5">
                            <div className="bg-white rounded-xl border border-indigo-200 p-3.5 shadow-xs">
                              <span className="block text-[10px] font-black uppercase tracking-wider text-indigo-900 mb-1">
                                Total Times Purchased
                              </span>
                              <div className="text-xl font-black text-indigo-950">
                                {formData.totalPurchaseCount ||
                                  (formData.purchaseHistoryRecords?.length
                                    ? String(formData.purchaseHistoryRecords.length)
                                    : '0')}{' '}
                                <span className="text-xs font-bold text-indigo-600">Times</span>
                              </div>
                              <p className="text-[10px] text-slate-500 mt-1">
                                Products & services from Agrimart
                              </p>
                            </div>

                            <div className="bg-white rounded-xl border border-emerald-200 p-3.5 shadow-xs">
                              <span className="block text-[10px] font-black uppercase tracking-wider text-emerald-800 mb-1">
                                Products Purchased
                              </span>
                              <div className="text-xl font-black text-emerald-900">
                                {formData.productsPurchaseCount || '0'}{' '}
                                <span className="text-xs font-bold text-emerald-600">Orders</span>
                              </div>
                              <p className="text-[10px] text-slate-500 mt-1">
                                Seeds, fertilizers & crop protection
                              </p>
                            </div>

                            <div className="bg-white rounded-xl border border-amber-200 p-3.5 shadow-xs">
                              <span className="block text-[10px] font-black uppercase tracking-wider text-amber-900 mb-1">
                                Services / Rentals
                              </span>
                              <div className="text-xl font-black text-amber-900">
                                {formData.servicesPurchaseCount || '0'}{' '}
                                <span className="text-xs font-bold text-amber-700">Bookings</span>
                              </div>
                              <p className="text-[10px] text-slate-500 mt-1">
                                Rent equipment & farm job work
                              </p>
                            </div>

                            <div className="bg-white rounded-xl border border-emerald-300 p-3.5 shadow-xs">
                              <span className="block text-[10px] font-black uppercase tracking-wider text-emerald-900 mb-1">
                                Lifetime Value (LTV)
                              </span>
                              <div className="text-xl font-black text-emerald-700">
                                {formData.lifetimePurchaseValue || '₹0'}
                              </div>
                              <p className="text-[10px] text-slate-500 mt-1">
                                Cumulative Agrimart spend
                              </p>
                            </div>

                            <div className="bg-white rounded-xl border border-purple-200 p-3.5 shadow-xs">
                              <span className="block text-[10px] font-black uppercase tracking-wider text-purple-900 mb-1">
                                Overall Engagement
                              </span>
                              <div className="inline-flex items-center px-2.5 py-1 rounded-lg bg-purple-100 text-purple-900 font-extrabold text-xs border border-purple-200 mt-0.5">
                                {formData.farmerEngagementLevel || 'Not Recorded'}
                              </div>
                              <p className="text-[10px] text-slate-500 mt-1">
                                Farmer retention & loyalty tier
                              </p>
                            </div>

                            <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
                              <span className="block text-[10px] font-black uppercase tracking-wider text-slate-700 mb-1">
                                Last Purchase Date
                              </span>
                              <div className="text-sm font-black text-slate-900 font-mono mt-1">
                                {formData.lastPurchaseDate || '—'}
                              </div>
                              <p className="text-[10px] text-slate-500 mt-1">
                                Most recent Agrimart transaction
                              </p>
                            </div>
                          </div>

                          {/* Purchase History Table (View-Only) */}
                          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                            <div className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between">
                              <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                                Agrimart Products & Services Purchase History Ledger
                              </span>
                              <span className="text-[11px] font-bold text-slate-300">
                                {(formData.purchaseHistoryRecords || []).length} Purchase Record(s)
                              </span>
                            </div>
                            <div className="w-full max-w-full overflow-x-auto">
                              <table className="w-full text-left border-collapse min-w-[900px]">
                                <thead>
                                  <tr className="bg-slate-100 text-slate-700 text-[10px] font-extrabold uppercase tracking-wider border-b border-slate-200">
                                    <th className="py-2.5 px-3 border-r border-slate-200 w-[50px]">#</th>
                                    <th className="py-2.5 px-3 border-r border-slate-200 w-[130px]">Purchase Date</th>
                                    <th className="py-2.5 px-3 border-r border-slate-200 w-[160px]">Category (Product / Service)</th>
                                    <th className="py-2.5 px-3 border-r border-slate-200 min-w-[230px]">Products or Services Purchased</th>
                                    <th className="py-2.5 px-3 border-r border-slate-200 w-[145px]">Order / Invoice No.</th>
                                    <th className="py-2.5 px-3 border-r border-slate-200 w-[120px]">Qty / Acreage</th>
                                    <th className="py-2.5 px-3 border-r border-slate-200 w-[115px]">Amount (₹)</th>
                                    <th className="py-2.5 px-3 border-r border-slate-200 w-[115px]">Status</th>
                                    <th className="py-2.5 px-3 min-w-[180px]">Engagement Remarks</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 text-xs">
                                  {(formData.purchaseHistoryRecords || []).length === 0 ? (
                                    <tr>
                                      <td colSpan={9} className="py-6 text-center text-slate-400 italic text-xs">
                                        No purchase records recorded by the Agrimart team yet.
                                      </td>
                                    </tr>
                                  ) : (
                                    (formData.purchaseHistoryRecords || []).map((pur, idx) => (
                                      <tr key={pur.id || idx} className="hover:bg-indigo-50/20 align-top">
                                        <td className="p-2.5 border-r border-slate-200 font-black text-slate-600 text-center">
                                          #{idx + 1}
                                        </td>
                                        <td className="p-2.5 border-r border-slate-200 font-mono text-[11px] text-slate-800">
                                          {pur.purchaseDate || '—'}
                                        </td>
                                        <td className="p-2.5 border-r border-slate-200">
                                          <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                            {pur.purchaseCategory || 'Product Purchase'}
                                          </span>
                                        </td>
                                        <td className="p-2.5 border-r border-slate-200 font-semibold text-slate-900">
                                          {pur.itemsOrServices || '—'}
                                        </td>
                                        <td className="p-2.5 border-r border-slate-200 font-mono text-[11px] text-slate-700">
                                          {pur.orderInvoiceNo || '—'}
                                        </td>
                                        <td className="p-2.5 border-r border-slate-200 text-[11px] text-slate-700">
                                          {pur.quantityOrDuration || '—'}
                                        </td>
                                        <td className="p-2.5 border-r border-slate-200 font-black text-emerald-800">
                                          {pur.amount || '—'}
                                        </td>
                                        <td className="p-2.5 border-r border-slate-200">
                                          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                            {pur.paymentStatus || 'Paid'}
                                          </span>
                                        </td>
                                        <td className="p-2.5 text-[11px] text-slate-600">
                                          {pur.remarks || '—'}
                                        </td>
                                      </tr>
                                    ))
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </div>

                          {/* Purchase Details & Overall Engagement Summary (View-Only) */}
                          <div className="bg-white rounded-xl border border-indigo-200/80 p-4 shadow-xs">
                            <span className="block text-xs font-black uppercase tracking-wider text-indigo-950 mb-1.5">
                              Purchase Details & Overall Farmer Engagement Summary
                            </span>
                            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                              {formData.purchaseHistoryDetails ||
                                'No additional purchase engagement notes recorded.'}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        )}
        </fieldset>
      </form>
      </div>
      </div>
        </>
      )}
        </div>
      </div>

      {/* SUBMISSION SUCCESS MODAL */}
      {/* REVIEW & CONFIRM MODAL BEFORE SAVING */}
      {showReviewPreview && (
        <div className="fixed inset-0 z-50 bg-agri-dark/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-agri-border space-y-5 animate-scaleIn max-h-[90vh] overflow-y-auto">
            <div className="border-b border-slate-200 pb-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                Review Before Confirming
              </span>
              <h3 className="text-xl font-black text-agri-dark mt-0.5">
                Preview Your Package of Practice Details
              </h3>
              <p className="text-xs text-slate-500">
                Please verify all entered information below. You can go back to edit or confirm to save.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-agri-cream rounded-2xl p-4 border border-agri-border/80">
              <div><span className="text-slate-500">Farmer Name:</span> <strong className="text-slate-900 block">{formData.name || '—'}</strong></div>
              <div><span className="text-slate-500">Mobile Number:</span> <strong className="text-slate-900 block">{formData.mobileNumber || '—'}</strong></div>
              <div><span className="text-slate-500">Email ID:</span> <strong className="text-slate-900 block">{formData.emailId || '—'}</strong></div>
              <div><span className="text-slate-500">State / District:</span> <strong className="text-slate-900 block">{[formData.state, formData.district].filter(Boolean).join(', ') || '—'}</strong></div>
              <div><span className="text-slate-500">Taluk / Village:</span> <strong className="text-slate-900 block">{[formData.taluk, formData.villagePanchayat].filter(Boolean).join(', ') || '—'}</strong></div>
              <div><span className="text-slate-500">PIN Code:</span> <strong className="text-slate-900 block">{formData.pinCode || '—'}</strong></div>
              <div className="sm:col-span-2"><span className="text-slate-500">Address:</span> <strong className="text-slate-900 block">{formData.address || '—'}</strong></div>
              <div><span className="text-slate-500">Primary Crop:</span> <strong className="text-slate-900 block">{formData.crop || '—'} {formData.variety ? `(${formData.variety})` : ''}</strong></div>
              <div><span className="text-slate-500">Land Area (Acres):</span> <strong className="text-slate-900 block">{formData.acres || '—'}</strong></div>
              <div><span className="text-slate-500">Irrigation Type:</span> <strong className="text-slate-900 block">{formData.irrigationType || '—'}</strong></div>
              <div><span className="text-slate-500">Soil Type:</span> <strong className="text-slate-900 block">{formData.soilType || '—'}</strong></div>
              <div><span className="text-slate-500">Planting / Sown Date:</span> <strong className="text-slate-900 block">{formData.plantingDate || '—'}</strong></div>
              <div><span className="text-slate-500">Crop Cycle (Days):</span> <strong className="text-slate-900 block">{formData.cropCycleDays || '—'}</strong></div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setShowReviewPreview(false)}
                disabled={isSubmitting}
              >
                Go Back &amp; Edit
              </Button>
              <Button
                type="button"
                variant="primary"
                className="flex-1"
                onClick={handleConfirmSave}
                isLoading={isSubmitting}
              >
                {isSubmitting ? 'Saving...' : 'Confirm & Save Data'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {submissionSuccess && (
        <div className="fixed inset-0 z-50 bg-agri-dark/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-agri-border space-y-6 animate-scaleIn">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-agri-green flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
            </div>

            <div className="text-center space-y-2">
              <h3 className="text-2xl font-black text-agri-dark">
                Registration Successful!
              </h3>
              <p className="text-xs sm:text-sm text-agri-secondary">
                The Farmer Data Form and Package of Practice (POP) has been logged in the Agri-Mart Procurement & Agronomy Registry.
              </p>
            </div>

            <div className="bg-agri-cream rounded-2xl p-4 border border-agri-border/80 space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-agri-border/60">
                <span className="text-slate-500">Tracking Reference No:</span>
                <strong className="text-agri-green font-mono font-bold text-sm">
                  {submissionId}
                </strong>
              </div>
              <div className="flex justify-between py-1 border-b border-agri-border/60">
                <span className="text-slate-500">Farmer Name & ID:</span>
                <strong className="text-agri-dark">
                  {formData.name} ({formData.farmerId})
                </strong>
              </div>
              <div className="flex justify-between py-1 border-b border-agri-border/60">
                <span className="text-slate-500">District / Taluk / Village:</span>
                <span className="text-agri-dark font-medium">
                  {formData.district}, {formData.taluk}, {formData.villagePanchayat}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-agri-border/60">
                <span className="text-slate-500">Crop & Variety:</span>
                <span className="text-agri-dark font-medium">
                  {formData.crop} ({formData.variety})
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Recommended Solution:</span>
                <span className="text-agri-green-dark font-bold">{formData.solutionType}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                variant="golden"
                className="flex-1"
                onClick={handlePrint}
                leftIcon={<Printer className="w-4 h-4" />}
              >
                Print Slip
              </Button>
              <Button
                variant="primary"
                className="flex-1"
                onClick={() => setSubmissionSuccess(false)}
              >
                Close & View Form
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* PRINT STYLESHEET VIEW (Visible ONLY during window.print()) */}
      <div className="hidden print:block font-serif text-black p-4 space-y-4">
        <div className="text-center pb-3 border-b-2 border-black">
          <h1 className="text-xl font-bold uppercase tracking-wider text-black">
            FARMER DATA FORMS &amp; PACKAGE OF PRACTICE (POP)
          </h1>
          <p className="text-xs">AGRI MART MEGA - GREENSHIELD INDUSTRIES PVT LTD</p>
        </div>

        <div className="font-bold text-xs uppercase">1. Farm Profile</div>
        <table className="w-full border-collapse border border-black text-xs">
          <tbody>
            <tr>
              <td className="border border-black p-1.5 font-bold w-1/5">Farmer Name:</td>
              <td className="border border-black p-1.5 w-3/10">{formData.name}</td>
              <td className="border border-black p-1.5 font-bold w-1/5">Farmer ID:</td>
              <td className="border border-black p-1.5 w-3/10">{formData.farmerId}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Mobile Number:</td>
              <td className="border border-black p-1.5">{formData.mobileNumber}</td>
              <td className="border border-black p-1.5 font-bold">Email ID:</td>
              <td className="border border-black p-1.5">{formData.emailId || '-'}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Date:</td>
              <td className="border border-black p-1.5">{formData.date}</td>
              <td className="border border-black p-1.5 font-bold">Survey Number:</td>
              <td className="border border-black p-1.5">{formData.surveyNumber}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Address:</td>
              <td className="border border-black p-1.5" colSpan={3}>{formData.address}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Pin Code:</td>
              <td className="border border-black p-1.5">{formData.pinCode}</td>
              <td className="border border-black p-1.5 font-bold">Village:</td>
              <td className="border border-black p-1.5">{formData.villagePanchayat}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Taluk:</td>
              <td className="border border-black p-1.5">{formData.taluk}</td>
              <td className="border border-black p-1.5 font-bold">District:</td>
              <td className="border border-black p-1.5">{formData.district}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">State:</td>
              <td className="border border-black p-1.5">{formData.state}</td>
              <td className="border border-black p-1.5 font-bold">Language:</td>
              <td className="border border-black p-1.5">{formData.language}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Location:</td>
              <td className="border border-black p-1.5" colSpan={3}>{formData.jobWorkLocation}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Farm Acreage:</td>
              <td className="border border-black p-1.5">{formData.acres}</td>
              <td className="border border-black p-1.5 font-bold">Soil Type:</td>
              <td className="border border-black p-1.5">{formData.soilType}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Irrigation Type:</td>
              <td className="border border-black p-1.5">{formData.irrigationType}</td>
              <td className="border border-black p-1.5 font-bold">Water Source:</td>
              <td className="border border-black p-1.5">{formData.waterSource}</td>
            </tr>
          </tbody>
        </table>

        <div className="font-bold text-xs uppercase">2. Crop Selection</div>
        <table className="w-full border-collapse border border-black text-xs">
          <tbody>
            <tr>
              <td className="border border-black p-1.5 font-bold w-1/5">Type of Crop:</td>
              <td className="border border-black p-1.5 w-3/10">{formData.crop}</td>
              <td className="border border-black p-1.5 font-bold w-1/5">Variety:</td>
              <td className="border border-black p-1.5 w-3/10">{formData.variety}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Planting Date:</td>
              <td className="border border-black p-1.5">{formData.plantingDate}</td>
              <td className="border border-black p-1.5 font-bold">Crop Age:</td>
              <td className="border border-black p-1.5">{formData.cropAge}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Crop Acreage:</td>
              <td className="border border-black p-1.5">{formData.cropAcreage}</td>
              <td className="border border-black p-1.5 font-bold">GPS Location:</td>
              <td className="border border-black p-1.5">{formData.gpsLocation || '—'}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Plant Count:</td>
              <td className="border border-black p-1.5">{formData.plantCount}</td>
              <td className="border border-black p-1.5 font-bold">Spacing:</td>
              <td className="border border-black p-1.5">{formData.spacing || '—'}</td>
            </tr>
          </tbody>
        </table>

        <div className="font-bold text-xs uppercase">3. Crop Requirements and Services</div>
        <table className="w-full border-collapse border border-black text-xs">
          <tbody>
            <tr>
              <td className="border border-black p-1.5 font-bold w-1/4">Crop Stage:</td>
              <td className="border border-black p-1.5">{formData.cropStage}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Main Requirement:</td>
              <td className="border border-black p-1.5">{formData.mainRequirement}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Problem Type:</td>
              <td className="border border-black p-1.5">{formData.problemType}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Service Availability:</td>
              <td className="border border-black p-1.5">{formData.serviceAvailability || '—'}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Application Method:</td>
              <td className="border border-black p-1.5">{formData.applicationMethod}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Service Type:</td>
              <td className="border border-black p-1.5">{formData.serviceType}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Farm Material:</td>
              <td className="border border-black p-1.5">{formData.farmMaterial}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Equipment:</td>
              <td className="border border-black p-1.5">{formData.equipment}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Harvest Planning:</td>
              <td className="border border-black p-1.5">{formData.harvestPlanning}</td>
            </tr>
            <tr>
              <td className="border border-black p-1.5 font-bold">Packaging Type:</td>
              <td className="border border-black p-1.5">{formData.packagingType}</td>
            </tr>
          </tbody>
        </table>

        {formData.isPopTableEnabled !== false && (
          <>
            <div className="font-bold text-xs uppercase">
              4. Package of Practice (POP) Activity Schedule Table:
            </div>

            <table className="w-full border-collapse border border-black text-[10px]">
              <thead>
                <tr className="bg-slate-100 font-bold">
                  <th className="border border-black p-1">Sown Date & Stage</th>
                  <th className="border border-black p-1">Soil Preparation</th>
                  <th className="border border-black p-1">Manuring</th>
                  <th className="border border-black p-1">Irrigation</th>
                  <th className="border border-black p-1">Weeding Schedule</th>
                  <th className="border border-black p-1">Spraying Schedule</th>
                  <th className="border border-black p-1">Maintenance</th>
                  <th className="border border-black p-1">Harvesting</th>
                  <th className="border border-black p-1">Problem & Solution</th>
                </tr>
              </thead>
              <tbody>
                {schedule
                  .filter((r) => r.isEnabled !== false)
                  .map((r, i) => (
                    <tr key={i}>
                      <td className="border border-black p-1 font-bold">
                        {r.sownDate} ({r.stageName})
                      </td>
                      <td className="border border-black p-1">{r.soilPrep}</td>
                      <td className="border border-black p-1">{r.manuring}</td>
                      <td className="border border-black p-1">{r.irrigation}</td>
                      <td className="border border-black p-1">{r.weedingSchedule}</td>
                      <td className="border border-black p-1">{r.sprayingSchedule}</td>
                      <td className="border border-black p-1">{r.maintenanceSchedule}</td>
                      <td className="border border-black p-1">{r.harvestingSchedule}</td>
                      <td className="border border-black p-1">
                        <strong>Problem:</strong> {r.keyProblem} <br />
                        <strong>Solution:</strong> {r.recommendedSolution}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </>
        )}

        <div className="mt-8 pt-6 flex justify-between text-xs">
          <div>Farmer Signature / Thumb Impression: ___________________</div>
          <div>Authorized VLE / FPO Signature: ___________________</div>
        </div>
      </div>

      {/* Pop-up Confirmation Modal for Adding / Deleting Crops */}
      <CropConfirmationModal
        isOpen={cropConfirmModal.isOpen}
        type={cropConfirmModal.type}
        cropName={cropConfirmModal.cropName}
        onConfirm={handleConfirmCropModal}
        onCancel={() => setCropConfirmModal({ isOpen: false, type: 'add' })}
      />

      {/* Field Camera Capture & Crop Photographic Gallery Modal */}
      <FieldCameraCaptureModal
        isOpen={cameraModalConfig.isOpen}
        onClose={() => setCameraModalConfig((prev) => ({ ...prev, isOpen: false }))}
        farmerName={formData.name || user?.name || 'Farmer'}
        farmerId={formData.farmerId || user?.id || ''}
        mobileNumber={formData.mobileNumber || user?.mobile || ''}
        totalAcreage={formData.acres || '10'}
        activeCropId={selectedLifecycleCropId}
        activeCropName={
          (selectedLifecycleCropId === 'primary'
            ? formData.crop
            : (formData.additionalCrops || []).find((c) => c.id === selectedLifecycleCropId)?.crop) ||
          formData.crop ||
          'General Crop'
        }
        activeCropAcreage={
          (selectedLifecycleCropId === 'primary'
            ? formData.cropAcreage
            : (formData.additionalCrops || []).find((c) => c.id === selectedLifecycleCropId)?.cropAcreage) ||
          formData.cropAcreage ||
          ''
        }
        activeVariety={
          (selectedLifecycleCropId === 'primary'
            ? formData.variety
            : (formData.additionalCrops || []).find((c) => c.id === selectedLifecycleCropId)?.variety) ||
          formData.variety ||
          ''
        }
        activeCropType={
          (selectedLifecycleCropId === 'primary'
            ? formData.cropType
            : (formData.additionalCrops || []).find((c) => c.id === selectedLifecycleCropId)?.cropType) ||
          formData.cropType ||
          ''
        }
        sectionId={cameraModalConfig.sectionId}
        sectionName={cameraModalConfig.sectionName}
        targetFieldName={cameraModalConfig.targetFieldName}
        allCropsSummary={[
          {
            cropId: 'primary',
            cropName: formData.crop || 'Crop 1',
            cropAcreage: formData.cropAcreage || formData.acres || '',
            variety: formData.variety || '',
            cropType: formData.cropType || '',
          },
          ...(formData.additionalCrops || []).map((c, i) => ({
            cropId: c.id,
            cropName: c.crop || `Crop #${i + 2}`,
            cropAcreage: c.cropAcreage || '',
            variety: c.variety || '',
            cropType: c.cropType || '',
          })),
        ]}
        currentFieldPhotos={
          selectedLifecycleCropId === 'primary'
            ? String((formData as any)[cameraModalConfig.targetFieldName] || '')
            : String(
                cropLifecycleMap[selectedLifecycleCropId]?.[
                  cameraModalConfig.targetFieldName as keyof CropLifecycleData
                ] ||
                  (formData.additionalCrops || []).find((c) => c.id === selectedLifecycleCropId)?.lifecycleData?.[
                    cameraModalConfig.targetFieldName as keyof CropLifecycleData
                  ] ||
                  (formData as any)[cameraModalConfig.targetFieldName] ||
                  ''
              )
        }
        capturedPhotos={capturedPhotosList}
        onPhotoSaved={handlePhotoSavedFromModal}
        onPhotoDeleted={(photoFileName) =>
          handleRemovePhotoFromField(cameraModalConfig.targetFieldName, photoFileName)
        }
      />

      {/* LOGIN / SIGN IN POP-UP MODAL WHEN CLICKING TO EDIT BEFORE LOGIN */}
      {showAuthModal && !isLoggedIn && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn print:hidden">
          <div className="bg-white rounded-3xl max-w-md w-full border-2 border-emerald-500/40 shadow-2xl overflow-hidden text-xs">
            <div className="px-6 py-4 bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-agri-yellow shrink-0" />
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wide">
                    Login Required to Edit Form
                  </h3>
                  <p className="text-[11px] text-emerald-100">
                    Log in or sign up to fill and save your Package of Practice
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="text-emerald-200 hover:text-white cursor-pointer p-1"
                aria-label="Close login modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-slate-600 text-xs leading-relaxed">
                You are currently viewing the Package of Practice form in read-only mode. Please{' '}
                <strong className="text-slate-900">Log In</strong> or{' '}
                <strong className="text-slate-900">Sign Up</strong> on our account page to unlock editing and continue.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <Link
                  href="/login?redirect=/package-of-practice"
                  className="py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-sm shadow-sm transition flex items-center justify-center gap-2"
                >
                  <Lock className="w-4 h-4" />
                  <span>Log In</span>
                </Link>
                <Link
                  href="/login?mode=signup&redirect=/package-of-practice"
                  className="py-3 px-4 rounded-xl bg-agri-yellow hover:bg-amber-400 text-agri-dark border border-amber-400 font-black text-sm shadow-sm transition flex items-center justify-center gap-2"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>Sign Up</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
