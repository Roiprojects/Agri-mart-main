import { NextRequest, NextResponse } from 'next/server';

const FALLBACK_COORDS: Record<string, { lat: number; lng: number; label: string; postcode?: string }> = {
  hubballi: { lat: 15.3647, lng: 75.124, label: 'Hubballi, Karnataka', postcode: '580020' },
  dharwad: { lat: 15.4589, lng: 75.0078, label: 'Dharwad, Karnataka', postcode: '580001' },
  belagavi: { lat: 15.8497, lng: 74.4977, label: 'Belagavi, Karnataka', postcode: '590001' },
  davanagere: { lat: 14.4644, lng: 75.9218, label: 'Davanagere, Karnataka', postcode: '577001' },
  haveri: { lat: 14.7954, lng: 75.4018, label: 'Haveri, Karnataka', postcode: '581110' },
  byadgi: { lat: 14.6776, lng: 75.4876, label: 'Byadgi, Haveri, Karnataka', postcode: '581106' },
  ranebennur: { lat: 14.6213, lng: 75.6226, label: 'Ranebennur, Haveri, Karnataka', postcode: '581115' },
  shiggaon: { lat: 14.9912, lng: 75.2244, label: 'Shiggaon, Haveri, Karnataka', postcode: '581205' },
  mandya: { lat: 12.5218, lng: 76.8951, label: 'Mandya, Karnataka', postcode: '571401' },
  mysuru: { lat: 12.2958, lng: 76.6394, label: 'Mysuru, Karnataka', postcode: '570001' },
  bengaluru: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru, Karnataka', postcode: '560001' },
  ballari: { lat: 15.1394, lng: 76.9214, label: 'Ballari, Karnataka', postcode: '583101' },
  raichur: { lat: 16.212, lng: 77.3439, label: 'Raichur, Karnataka', postcode: '584101' },
  kalaburagi: { lat: 17.3297, lng: 76.8343, label: 'Kalaburagi, Karnataka', postcode: '585101' },
  vijayapura: { lat: 16.8302, lng: 75.71, label: 'Vijayapura, Karnataka', postcode: '586101' },
  bagalkot: { lat: 16.1691, lng: 75.6615, label: 'Bagalkot, Karnataka', postcode: '587101' },
  gadag: { lat: 15.4315, lng: 75.6355, label: 'Gadag, Karnataka', postcode: '582101' },
  mangaluru: { lat: 12.9141, lng: 74.856, label: 'Mangaluru, Karnataka', postcode: '575001' },
  udupi: { lat: 13.3409, lng: 74.7421, label: 'Udupi, Karnataka', postcode: '576101' },
  '580': { lat: 15.3647, lng: 75.124, label: 'Hubballi-Dharwad Region' },
  '581': { lat: 14.7954, lng: 75.4018, label: 'Haveri Region' },
  '590': { lat: 15.8497, lng: 74.4977, label: 'Belagavi Region' },
  '591': { lat: 16.1667, lng: 74.823, label: 'Belagavi Rural Region' },
  '577': { lat: 14.4644, lng: 75.9218, label: 'Davanagere Region' },
  '571': { lat: 12.5218, lng: 76.8951, label: 'Mandya Region' },
  '570': { lat: 12.2958, lng: 76.6394, label: 'Mysuru Region' },
  '560': { lat: 12.9716, lng: 77.5946, label: 'Bengaluru Region' },
};

async function queryNominatim(searchStr: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&accept-language=en&limit=5&q=${encodeURIComponent(searchStr)}`,
      {
        headers: { 'User-Agent': 'AgriMart-Logistics/1.0 (https://agrimart.in)' },
        signal: controller.signal,
        cache: 'no-store',
      }
    );
    if (!res.ok) return null;
    const list = await res.json();
    if (!Array.isArray(list) || list.length === 0) return null;
    // Prefer the first match that includes a valid Indian 6-digit postcode
    const withPin = list.find((item: any) => /^\d{6}$/.test(String(item?.address?.postcode || '').replace(/\D/g, '')));
    return withPin || list[0];
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function lookupIndiaPostPin(term: string, stateHint = 'Karnataka'): Promise<string | null> {
  const cleanTerm = term.replace(/[^a-zA-Z\s]/g, ' ').trim();
  if (cleanTerm.length < 3) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(`https://api.postalpincode.in/postoffice/${encodeURIComponent(cleanTerm)}`, {
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = await res.json();
    const list = Array.isArray(json) && Array.isArray(json[0]?.PostOffice) ? json[0].PostOffice : [];
    if (list.length === 0) return null;
    const lowerState = stateHint.toLowerCase();
    const stateMatch = list.find((po: any) => String(po?.State || '').toLowerCase() === lowerState);
    const chosen = stateMatch || list[0];
    const pin = String(chosen?.Pincode || '').replace(/\D/g, '').slice(0, 6);
    return /^\d{6}$/.test(pin) ? pin : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function geocodeLocation(
  query: string,
  pincode?: string
): Promise<{
  lat: number;
  lng: number;
  displayName: string;
  provider: string;
  postcode?: string;
  village?: string;
  taluk?: string;
  district?: string;
  state?: string;
} | null> {
  const cleanQuery = query.trim();
  const cleanPin = String(pincode || '').replace(/\D/g, '').slice(0, 6);

  // Build progressive search candidates (most specific -> locality-only)
  const parts = cleanQuery.split(',').map((s) => s.trim()).filter(Boolean);
  const candidates: string[] = [];
  if (cleanQuery || cleanPin) {
    candidates.push([cleanQuery, cleanPin, 'India'].filter(Boolean).join(', '));
  }
  if (parts.length > 1) {
    // Strip plot/house/cross prefixes and try the locality/city parts
    candidates.push([parts.slice(-2).join(', '), 'India'].filter(Boolean).join(', '));
    candidates.push([parts[0], 'Karnataka', 'India'].filter(Boolean).join(', '));
  }

  let bestMatch: any = null;
  for (const candidate of candidates) {
    if (!candidate || candidate === 'India') continue;
    bestMatch = await queryNominatim(candidate);
    if (bestMatch) break;
  }

  if (bestMatch && bestMatch.lat && bestMatch.lon) {
    const addr = bestMatch.address || {};
    let postcode = String(addr.postcode || '').replace(/\D/g, '').slice(0, 6);
    const village = addr.suburb || addr.neighbourhood || addr.village || addr.town || addr.city_district || '';
    const taluk = addr.county || addr.state_district || village || '';
    const district = addr.state_district || addr.city || addr.county || '';
    const state = addr.state || 'Karnataka';

    if (!/^\d{6}$/.test(postcode)) {
      const term = parts[0] || village || district;
      const postPin = await lookupIndiaPostPin(term, state);
      if (postPin) postcode = postPin;
    }

    return {
      lat: Number(Number(bestMatch.lat).toFixed(6)),
      lng: Number(Number(bestMatch.lon).toFixed(6)),
      displayName: bestMatch.display_name || cleanQuery,
      provider: 'OPENSTREETMAP_NOMINATIM',
      ...(postcode ? { postcode } : {}),
      ...(village ? { village } : {}),
      ...(taluk ? { taluk } : {}),
      ...(district ? { district } : {}),
      ...(state ? { state } : {}),
    };
  }

  // Fallback: try India Post directly on first locality word/phrase
  if (parts.length > 0) {
    const postPin = await lookupIndiaPostPin(parts[0], 'Karnataka');
    if (postPin) {
      return {
        lat: 12.9716,
        lng: 77.5946,
        displayName: `${parts[0]}, Karnataka`,
        provider: 'INDIA_POST',
        postcode: postPin,
      };
    }
  }

  const lower = cleanQuery.toLowerCase();
  for (const [k, v] of Object.entries(FALLBACK_COORDS)) {
    if (k.length > 3 && lower.includes(k)) {
      return { lat: v.lat, lng: v.lng, displayName: v.label, provider: 'LOCAL_FALLBACK', ...(v.postcode ? { postcode: v.postcode } : {}) };
    }
  }
  if (cleanPin.length >= 3 && FALLBACK_COORDS[cleanPin.slice(0, 3)]) {
    const v = FALLBACK_COORDS[cleanPin.slice(0, 3)];
    return { lat: v.lat, lng: v.lng, displayName: v.label, provider: 'LOCAL_FALLBACK' };
  }

  return null;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q') || '';
  const pincode = searchParams.get('pincode') || '';
  const result = await geocodeLocation(q, pincode);
  if (!result) {
    return NextResponse.json({ success: false, message: 'Could not resolve coordinates for the entered address.' }, { status: 404 });
  }
  return NextResponse.json({ success: true, ...result });
}
