import { NextRequest, NextResponse } from 'next/server';
import { validatePhoneNumber, validatePinCode } from '@/lib/validation';

interface RequiredFieldSpec {
  key: string;
  label: string;
  question: string;
  options?: string[];
}

const REQUIRED_FLOW: RequiredFieldSpec[] = [
  { key: 'name', label: 'Farmer Name', question: 'Namaskara! I am your Agri-Mart POP AI Assistant. Tell me about your farm — starting with your full name?' },
  { key: 'mobileNumber', label: 'Mobile Number', question: 'What is your 10-digit mobile number?' },
  { key: 'pinCode', label: 'PIN Code', question: 'What is your 6-digit farm PIN code?', options: ['581106', '580026', '571401'] },
  { key: 'villagePanchayat', label: 'Village / Panchayat', question: 'Which village or panchayat is your farm located in?' },
  { key: 'district', label: 'District', question: 'Which district is your farm in?', options: ['Haveri', 'Dharwad', 'Belagavi', 'Davanagere', 'Mandya'] },
  { key: 'acres', label: 'Land Size (Acres)', question: 'How many acres of land are you cultivating?', options: ['2 Acres', '5 Acres', '10 Acres'] },
  { key: 'soilType', label: 'Soil Type', question: 'What is the soil type on your farm?', options: ['Red Sandy Loam', 'Black Cotton Soil', 'Loamy Soil', 'Clay Soil', 'Alluvial Soil'] },
  { key: 'irrigationType', label: 'Irrigation Type', question: 'Which irrigation method do you use?', options: ['Drip Irrigation', 'Sprinkler Irrigation', 'Borewell / Tubewell', 'Canal / Surface', 'Rainfed'] },
  { key: 'crop', label: 'Crop Name', question: 'Which crop are you planning or growing?', options: ['Maize', 'Paddy', 'Tomato', 'Turmeric', 'Chilli', 'Cotton', 'Sugarcane'] },
  { key: 'cropStage', label: 'Crop Stage', question: 'What is the current growth stage of the crop?', options: ['Land preparation', 'Germination', 'Vegetative growth', 'Flowering', 'Fruit setting', 'Harvesting'] },
  { key: 'problemType', label: 'Problem / Challenge', question: 'Are you facing any pest, disease, or weed problems?', options: ['Fall Armyworm (FAW)', 'Leaf Blight / Fungal', 'Nutrient Deficiency', 'Weed Competition', 'No Current Issues'] },
  { key: 'mainRequirement', label: 'Main Requirement', question: 'What is your main requirement (inputs, guidance, or machinery)?', options: ['Balanced NPK Nutrition', 'Pest & Disease Control', 'Weed Management', 'Mechanization / Harvesting'] },
  { key: 'farmMaterial', label: 'Materials Needed', question: 'Which farm materials or inputs do you need?', options: ['Certified Seeds', 'Bio-Fertilizers & NPK', 'Crop Protection / Sprays', 'None'] },
  { key: 'equipment', label: 'Equipment / Services', question: 'Do you need any farm equipment or rental services?', options: ['Battery Boom Sprayer', 'Power Weeder', 'Tractor Rotavator', 'Drone Spraying', 'None'] },
];

const KNOWN_CROPS = ['Maize', 'Paddy', 'Tomato', 'Turmeric', 'Chilli', 'Cotton', 'Sugarcane', 'Onion', 'Groundnut', 'Jowar', 'Ragi', 'Wheat', 'Potato', 'Soybean'];
const KNOWN_SOILS = ['Red Sandy Loam', 'Black Cotton Soil', 'Loamy Soil', 'Clay Soil', 'Alluvial Soil', 'Laterite Soil'];
const KNOWN_IRRIGATIONS = ['Drip Irrigation', 'Sprinkler Irrigation', 'Borewell / Tubewell', 'Canal / Surface', 'Rainfed'];

function deterministicExtract(
  message: string,
  expectedKey: string,
  currentData: Record<string, any>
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

  // 2. Opportunistically extract 6-digit PIN code if present
  const pinMatch = text.match(/\b([1-9]\d{5})\b/);
  if (pinMatch) {
    const pinCheck = validatePinCode(pinMatch[1]);
    if (pinCheck.valid && pinCheck.cleaned) {
      extracted.pinCode = pinCheck.cleaned;
    }
  }

  // 3. Opportunistically extract acres (e.g. "5 acres", "2.5 acre")
  const acresMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:acres?|ac)\b/);
  if (acresMatch) {
    extracted.acres = acresMatch[1];
  }

  // 4. Opportunistically match soil, irrigation, crop
  for (const s of KNOWN_SOILS) {
    if (lower.includes(s.toLowerCase().split(' ')[0])) {
      extracted.soilType = s;
      break;
    }
  }
  for (const ir of KNOWN_IRRIGATIONS) {
    if (lower.includes(ir.toLowerCase().split(' ')[0])) {
      extracted.irrigationType = ir;
      break;
    }
  }
  for (const cr of KNOWN_CROPS) {
    if (lower.includes(cr.toLowerCase())) {
      extracted.crop = cr;
      break;
    }
  }

  // 5. Assign direct answer for the currently expected field if not yet extracted
  if (!extracted[expectedKey] && !currentData[expectedKey]) {
    if (expectedKey === 'mobileNumber') {
      const pCheck = validatePhoneNumber(text);
      if (!pCheck.valid) {
        return { extracted, validationError: pCheck.error || 'Please provide a valid 10-digit mobile number so I can proceed.' };
      }
      extracted.mobileNumber = pCheck.cleaned!;
    } else if (expectedKey === 'pinCode') {
      const pinCheck = validatePinCode(text);
      if (!pinCheck.valid) {
        return { extracted, validationError: pinCheck.error || 'Please provide a valid 6-digit PIN code so I can proceed.' };
      }
      extracted.pinCode = pinCheck.cleaned!;
    } else if (expectedKey === 'name') {
      const cleanedName = text.replace(/^(my name is|i am|i'm|name is|this is)\s+/i, '').trim();
      if (cleanedName.length < 2 || /^\d+$/.test(cleanedName)) {
        return { extracted, validationError: 'Could you share your full name (at least 2 letters) before we move to the next question?' };
      }
      extracted.name = cleanedName;
    } else if (expectedKey === 'acres') {
      const numMatch = text.match(/(\d+(?:\.\d+)?)/);
      if (!numMatch) {
        return { extracted, validationError: 'Please tell me the number of acres (e.g. 2 or 4.5) before we continue.' };
      }
      extracted.acres = numMatch[1];
    } else {
      extracted[expectedKey] = text;
    }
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
    const prompt = `You are an agricultural form extraction assistant.
Current form state: ${JSON.stringify(currentData)}
Current question expected key: "${expectedKey}"
User message: ${JSON.stringify(message)}

Extract ONLY fields explicitly stated by the user into valid JSON with keys from:
["name","mobileNumber","pinCode","villagePanchayat","taluk","district","acres","soilType","irrigationType","crop","variety","plantingDate","cropStage","problemType","mainRequirement","farmMaterial","equipment"].
Return ONLY a JSON object (no markdown).`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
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

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const message = String(body.message || '').trim();
    const currentData: Record<string, any> = body.currentFormData || {};
    const requestedKey = String(body.currentStepKey || 'name');

    if (!message) {
      return NextResponse.json({ success: false, error: 'Message is required.' }, { status: 400 });
    }

    const aiExtracted = await tryGeminiExtract(message, requestedKey, currentData);
    const det = deterministicExtract(message, requestedKey, currentData);

    // Merge AI extraction with deterministic extraction & validation
    const mergedExtracted: Record<string, string> = {
      ...(aiExtracted || {}),
      ...det.extracted,
    };

    // Validate mobile & pin if AI extracted them
    if (mergedExtracted.mobileNumber) {
      const pCheck = validatePhoneNumber(mergedExtracted.mobileNumber);
      if (!pCheck.valid) {
        delete mergedExtracted.mobileNumber;
        if (requestedKey === 'mobileNumber') {
          return NextResponse.json({
            success: true,
            extractedFields: {},
            reply: pCheck.error || 'Please enter a valid 10-digit mobile number before we proceed.',
            nextRequiredKey: 'mobileNumber',
            isComplete: false,
            quickOptions: [],
          });
        }
      } else {
        mergedExtracted.mobileNumber = pCheck.cleaned!;
      }
    }

    if (mergedExtracted.pinCode) {
      const pinCheck = validatePinCode(mergedExtracted.pinCode);
      if (!pinCheck.valid) {
        delete mergedExtracted.pinCode;
        if (requestedKey === 'pinCode') {
          return NextResponse.json({
            success: true,
            extractedFields: {},
            reply: pinCheck.error || 'Please enter a valid 6-digit PIN code before we proceed.',
            nextRequiredKey: 'pinCode',
            isComplete: false,
            quickOptions: ['581106', '580026', '571401'],
          });
        }
      } else {
        mergedExtracted.pinCode = pinCheck.cleaned!;
      }
    }

    if (det.validationError && !mergedExtracted[requestedKey]) {
      return NextResponse.json({
        success: true,
        extractedFields: mergedExtracted,
        reply: det.validationError,
        nextRequiredKey: requestedKey,
        isComplete: false,
        quickOptions: REQUIRED_FLOW.find((f) => f.key === requestedKey)?.options || [],
      });
    }

    const updatedData = { ...currentData, ...mergedExtracted };

    // Determine next missing required field (never advance until current field is captured!)
    const nextMissing = REQUIRED_FLOW.find((f) => !String(updatedData[f.key] || '').trim());
    const filledCount = REQUIRED_FLOW.filter((f) => Boolean(String(updatedData[f.key] || '').trim())).length;

    if (!nextMissing) {
      return NextResponse.json({
        success: true,
        extractedFields: mergedExtracted,
        reply:
          'All required Package of Practice details have been captured and auto-filled! You can now review your details, view the generated POP schedule, or submit.',
        nextRequiredKey: 'done',
        filledCount,
        totalRequired: REQUIRED_FLOW.length,
        isComplete: true,
        quickOptions: [],
      });
    }

    const capturedLabels = Object.keys(mergedExtracted)
      .map((k) => REQUIRED_FLOW.find((f) => f.key === k)?.label)
      .filter(Boolean);
    const ack = capturedLabels.length > 0 ? `Saved ${capturedLabels.join(', ')}. ` : '';

    return NextResponse.json({
      success: true,
      extractedFields: mergedExtracted,
      reply: `${ack}${nextMissing.question}`,
      nextRequiredKey: nextMissing.key,
      filledCount,
      totalRequired: REQUIRED_FLOW.length,
      isComplete: false,
      quickOptions: nextMissing.options || [],
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'AI chat failed.' }, { status: 500 });
  }
}
