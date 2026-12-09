import { NextRequest, NextResponse } from 'next/server';

const FALLBACK_COORDS: Record<string, { lat: number; lng: number; label: string }> = {
  hubballi: { lat: 15.3647, lng: 75.124, label: 'Hubballi, Karnataka' },
  dharwad: { lat: 15.4589, lng: 75.0078, label: 'Dharwad, Karnataka' },
  belagavi: { lat: 15.8497, lng: 74.4977, label: 'Belagavi, Karnataka' },
  davanagere: { lat: 14.4644, lng: 75.9218, label: 'Davanagere, Karnataka' },
  haveri: { lat: 14.7954, lng: 75.4018, label: 'Haveri, Karnataka' },
  byadgi: { lat: 14.6776, lng: 75.4876, label: 'Byadgi, Haveri, Karnataka' },
  ranebennur: { lat: 14.6213, lng: 75.6226, label: 'Ranebennur, Haveri, Karnataka' },
  shiggaon: { lat: 14.9912, lng: 75.2244, label: 'Shiggaon, Haveri, Karnataka' },
  mandya: { lat: 12.5218, lng: 76.8951, label: 'Mandya, Karnataka' },
  mysuru: { lat: 12.2958, lng: 76.6394, label: 'Mysuru, Karnataka' },
  bengaluru: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru, Karnataka' },
  ballari: { lat: 15.1394, lng: 76.9214, label: 'Ballari, Karnataka' },
  raichur: { lat: 16.212, lng: 77.3439, label: 'Raichur, Karnataka' },
  kalaburagi: { lat: 17.3297, lng: 76.8343, label: 'Kalaburagi, Karnataka' },
  vijayapura: { lat: 16.8302, lng: 75.71, label: 'Vijayapura, Karnataka' },
  bagalkot: { lat: 16.1691, lng: 75.6615, label: 'Bagalkot, Karnataka' },
  gadag: { lat: 15.4315, lng: 75.6355, label: 'Gadag, Karnataka' },
  mangaluru: { lat: 12.9141, lng: 74.856, label: 'Mangaluru, Karnataka' },
  udupi: { lat: 13.3409, lng: 74.7421, label: 'Udupi, Karnataka' },
  '580': { lat: 15.3647, lng: 75.124, label: 'Hubballi-Dharwad Region' },
  '581': { lat: 14.7954, lng: 75.4018, label: 'Haveri Region' },
  '590': { lat: 15.8497, lng: 74.4977, label: 'Belagavi Region' },
  '591': { lat: 16.1667, lng: 74.823, label: 'Belagavi Rural Region' },
  '577': { lat: 14.4644, lng: 75.9218, label: 'Davanagere Region' },
  '571': { lat: 12.5218, lng: 76.8951, label: 'Mandya Region' },
  '570': { lat: 12.2958, lng: 76.6394, label: 'Mysuru Region' },
  '560': { lat: 12.9716, lng: 77.5946, label: 'Bengaluru Region' },
};

export async function geocodeLocation(query: string, pincode?: string): Promise<{ lat: number; lng: number; displayName: string; provider: string } | null> {
  const cleanQuery = query.trim();
  const cleanPin = String(pincode || '').replace(/\D/g, '').slice(0, 6);
  const searchStr = [cleanQuery, cleanPin, 'India'].filter(Boolean).join(', ');

  if (searchStr && searchStr !== 'India') {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(searchStr)}`,
        {
          headers: { 'User-Agent': 'AgriMart-Logistics/1.0 (https://agrimart.in)' },
          signal: controller.signal,
          cache: 'no-store',
        }
      );
      clearTimeout(timer);
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list) && list.length > 0 && list[0].lat && list[0].lon) {
          return {
            lat: Number(Number(list[0].lat).toFixed(6)),
            lng: Number(Number(list[0].lon).toFixed(6)),
            displayName: list[0].display_name || searchStr,
            provider: 'OPENSTREETMAP_NOMINATIM',
          };
        }
      }
    } catch {
      // Fallback to local regional coordinates below
    }
  }

  const lower = cleanQuery.toLowerCase();
  for (const [k, v] of Object.entries(FALLBACK_COORDS)) {
    if (k.length > 3 && lower.includes(k)) {
      return { lat: v.lat, lng: v.lng, displayName: v.label, provider: 'LOCAL_FALLBACK' };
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
