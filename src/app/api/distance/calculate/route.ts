import { NextRequest, NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';
import { geocodeLocation } from '../geocode/route';

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

async function computeMapRoute(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): Promise<{ distanceKm: number; durationMinutes: number; provider: string; mapUrl: string }> {
  const mapUrl = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${from.lat}%2C${from.lng}%3B${to.lat}%2C${to.lng}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=false`,
      { signal: controller.signal, cache: 'no-store' }
    );
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const route = data?.routes?.[0];
      if (route && typeof route.distance === 'number') {
        return {
          distanceKm: Math.round((route.distance / 1000) * 10) / 10,
          durationMinutes: Math.max(1, Math.round((route.duration || 0) / 60)),
          provider: 'OSRM_MAP_API',
          mapUrl,
        };
      }
    }
  } catch {
    // Fallback to Haversine * 1.25 road factor
  }

  const straightKm = haversineKm(from.lat, from.lng, to.lat, to.lng);
  const roadKm = Math.round(straightKm * 1.25 * 10) / 10;
  return {
    distanceKm: roadKm,
    durationMinutes: Math.max(5, Math.round((roadKm / 45) * 60)),
    provider: 'HAVERSINE_ROAD_ESTIMATE',
    mapUrl,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const warehouses = (devDb as any).data?.warehouses || [];

    // Mode 1: Warehouse-to-Warehouse distance calculation
    if (body.fromWarehouseId && body.toWarehouseId) {
      const fromWh = warehouses.find((w: any) => w.id === body.fromWarehouseId);
      const toWh = warehouses.find((w: any) => w.id === body.toWarehouseId);
      if (!fromWh || !toWh) {
        return NextResponse.json({ success: false, message: 'Warehouse not found.' }, { status: 404 });
      }
      const route = await computeMapRoute(
        { lat: Number(fromWh.latitude), lng: Number(fromWh.longitude) },
        { lat: Number(toWh.latitude), lng: Number(toWh.longitude) }
      );
      return NextResponse.json({
        success: true,
        mode: 'WAREHOUSE_TO_WAREHOUSE',
        fromWarehouse: { id: fromWh.id, name: fromWh.name, latitude: fromWh.latitude, longitude: fromWh.longitude },
        toWarehouse: { id: toWh.id, name: toWh.name, latitude: toWh.latitude, longitude: toWh.longitude },
        ...route,
      });
    }

    // Mode 2: User Address -> Warehouse(s) distance calculation
    let userLat = body.latitude !== undefined ? Number(body.latitude) : NaN;
    let userLng = body.longitude !== undefined ? Number(body.longitude) : NaN;
    let geocodeProvider = 'CLIENT_COORDS';

    if (!Number.isFinite(userLat) || !Number.isFinite(userLng)) {
      const query = [body.addressLine, body.village, body.taluk, body.district, body.state || 'Karnataka']
        .filter(Boolean)
        .join(', ');
      const geo = await geocodeLocation(query, body.pincode);
      if (!geo) {
        return NextResponse.json({ success: false, message: 'Could not geocode user address.' }, { status: 404 });
      }
      userLat = geo.lat;
      userLng = geo.lng;
      geocodeProvider = geo.provider;
    }

    const activeWarehouses = warehouses.filter((w: any) => w.isActive !== false && w.latitude && w.longitude);
    if (body.warehouseId) {
      const wh = activeWarehouses.find((w: any) => w.id === body.warehouseId);
      if (!wh) {
        return NextResponse.json({ success: false, message: 'Target warehouse not found.' }, { status: 404 });
      }
      const route = await computeMapRoute({ lat: userLat, lng: userLng }, { lat: Number(wh.latitude), lng: Number(wh.longitude) });
      return NextResponse.json({
        success: true,
        mode: 'USER_TO_WAREHOUSE',
        userCoords: { lat: userLat, lng: userLng, provider: geocodeProvider },
        warehouse: { id: wh.id, name: wh.name, code: wh.code, latitude: wh.latitude, longitude: wh.longitude },
        ...route,
      });
    }

    // Rank all active warehouses by straight-line first, then compute OSRM Map API route for the nearest 3
    const preRanked = activeWarehouses
      .map((wh: any) => ({
        wh,
        straightKm: haversineKm(userLat, userLng, Number(wh.latitude), Number(wh.longitude)),
      }))
      .sort((a: any, b: any) => a.straightKm - b.straightKm);

    const topCandidates = preRanked.slice(0, 3);
    const calculated = await Promise.all(
      topCandidates.map(async ({ wh }: any) => {
        const route = await computeMapRoute({ lat: userLat, lng: userLng }, { lat: Number(wh.latitude), lng: Number(wh.longitude) });
        return {
          warehouseId: wh.id,
          warehouseName: wh.name,
          warehouseCode: wh.code,
          latitude: Number(wh.latitude),
          longitude: Number(wh.longitude),
          ...route,
        };
      })
    );

    calculated.sort((a, b) => a.distanceKm - b.distanceKm);
    const nearest = calculated[0] || null;

    return NextResponse.json({
      success: true,
      mode: 'USER_TO_NEAREST_WAREHOUSE',
      userCoords: { lat: userLat, lng: userLng, provider: geocodeProvider },
      nearest,
      warehouses: calculated,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || 'Distance calculation failed.' }, { status: 500 });
  }
}
