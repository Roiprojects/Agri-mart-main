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
  mainRequirement?: string;
  farmMaterial?: string;
  equipment?: string;
  cropCycleDays?: string;
  serviceAvailability?: string;
  solutionType?: string;
  applicationMethod?: string;
  serviceType?: string;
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

export const POP_PRESETS: Record<string, CropPresetData> = {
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

export const BASE_CROP_STAGES = [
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
