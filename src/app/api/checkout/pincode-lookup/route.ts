import { NextRequest, NextResponse } from 'next/server';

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

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const pin = String(searchParams.get('pincode') || '').replace(/\D/g, '').slice(0, 6);

  if (pin.length !== 6) {
    return NextResponse.json({ success: false, message: 'Enter a valid 6-digit PIN code.' }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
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
        const villages = Array.from(new Set(postOffices.map((p) => String(p.Name || '').trim()).filter(Boolean)));
        return NextResponse.json({
          success: true,
          pincode: pin,
          village: primary.Name || '',
          taluk: primary.Block && primary.Block !== 'NA' ? primary.Block : primary.Division || primary.District || '',
          district: primary.District || '',
          state: primary.State || 'Karnataka',
          villages,
        });
      }
    }
  } catch {
    // Fall back to local Karnataka PIN mapping when external API is unreachable
  }

  const exact = EXACT_PIN_MAP[pin];
  if (exact) {
    return NextResponse.json({
      success: true,
      pincode: pin,
      village: exact.village,
      taluk: exact.taluk,
      district: exact.district,
      state: 'Karnataka',
      villages: [exact.village],
    });
  }

  const prefix = KARNATAKA_PIN_PREFIX_MAP[pin.slice(0, 3)];
  if (prefix) {
    return NextResponse.json({
      success: true,
      pincode: pin,
      village: prefix.village,
      taluk: prefix.taluk,
      district: prefix.district,
      state: 'Karnataka',
      villages: [prefix.village],
    });
  }

  return NextResponse.json({ success: false, message: 'PIN code details not found.' }, { status: 404 });
}
