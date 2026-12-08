import { NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';

export const dynamic = 'force-dynamic';

const DEFAULT_GST_PROFILES = [
  {
    id: 'gst-agri-5',
    name: 'Agricultural Essentials (5% GST)',
    taxType: 'SGST/UTGST + CGST',
    calculationType: 'PERCENTAGE',
    gstRate: 5,
    cgstRate: 2.5,
    sgstRate: 2.5,
    flatAmount: 0,
    hsnCode: '8432.29',
    showGstOnInvoice: true,
    showHsnOnInvoice: true,
    isDefault: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'gst-reduced-12',
    name: 'Reduced Rate (12% GST)',
    taxType: 'SGST/UTGST + CGST',
    calculationType: 'PERCENTAGE',
    gstRate: 12,
    cgstRate: 6,
    sgstRate: 6,
    flatAmount: 0,
    hsnCode: '8424.82',
    showGstOnInvoice: true,
    showHsnOnInvoice: true,
    isDefault: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'gst-standard-18',
    name: 'Standard Rate (18% GST)',
    taxType: 'SGST/UTGST + CGST',
    calculationType: 'PERCENTAGE',
    gstRate: 18,
    cgstRate: 9,
    sgstRate: 9,
    flatAmount: 0,
    hsnCode: '8433.59',
    showGstOnInvoice: true,
    showHsnOnInvoice: true,
    isDefault: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'gst-exempt-0',
    name: 'Exempt Seeds & Biocides (0% GST)',
    taxType: 'Exempt (0% GST)',
    calculationType: 'PERCENTAGE',
    gstRate: 0,
    cgstRate: 0,
    sgstRate: 0,
    flatAmount: 0,
    hsnCode: '1209.91',
    showGstOnInvoice: true,
    showHsnOnInvoice: true,
    isDefault: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

function ensureGstProfiles() {
  const data = (devDb as any).data;
  if (!Array.isArray(data.gstProfiles) || data.gstProfiles.length === 0) {
    data.gstProfiles = [...DEFAULT_GST_PROFILES];
    try {
      (devDb as any).save?.();
    } catch {}
  }
  return data.gstProfiles;
}

export async function GET() {
  const list = ensureGstProfiles();
  return NextResponse.json({ success: true, data: list });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ success: false, error: 'GST name is required.' }, { status: 400 });
    }
    const list = ensureGstProfiles();
    const gstRate = Number(body.gstRate ?? 5);
    const cgstRate =
      body.cgstRate !== undefined
        ? Number(body.cgstRate)
        : Number((gstRate / 2).toFixed(2));
    const sgstRate =
      body.sgstRate !== undefined
        ? Number(body.sgstRate)
        : Number((gstRate / 2).toFixed(2));
    const newProfile = {
      id: `gst-${Date.now()}`,
      name,
      taxType: String(body.taxType || 'SGST/UTGST + CGST'),
      gstRate,
      cgstRate,
      sgstRate,
      hsnCode: String(body.hsnCode || '').trim(),
      showGstOnInvoice: body.showGstOnInvoice !== false,
      showHsnOnInvoice: body.showHsnOnInvoice !== false,
      isDefault: Boolean(body.isDefault),
      createdAt: new Date().toISOString(),
    };
    list.push(newProfile);
    (devDb as any).save?.();
    return NextResponse.json({ success: true, data: newProfile });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create GST' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const list = ensureGstProfiles();
    const idx = list.findIndex((g: any) => g.id === body.id);
    if (idx === -1) {
      return NextResponse.json({ success: false, error: 'GST profile not found.' }, { status: 404 });
    }
    const gstRate = Number(body.gstRate ?? list[idx].gstRate ?? 5);
    list[idx] = {
      ...list[idx],
      name: body.name !== undefined ? String(body.name).trim() : list[idx].name,
      taxType: body.taxType !== undefined ? String(body.taxType) : list[idx].taxType,
      gstRate,
      cgstRate:
        body.cgstRate !== undefined
          ? Number(body.cgstRate)
          : Number((gstRate / 2).toFixed(2)),
      sgstRate:
        body.sgstRate !== undefined
          ? Number(body.sgstRate)
          : Number((gstRate / 2).toFixed(2)),
      hsnCode: body.hsnCode !== undefined ? String(body.hsnCode).trim() : list[idx].hsnCode,
      showGstOnInvoice: body.showGstOnInvoice !== undefined ? Boolean(body.showGstOnInvoice) : list[idx].showGstOnInvoice,
      showHsnOnInvoice: body.showHsnOnInvoice !== undefined ? Boolean(body.showHsnOnInvoice) : list[idx].showHsnOnInvoice,
      updatedAt: new Date().toISOString(),
    };
    (devDb as any).save?.();
    return NextResponse.json({ success: true, data: list[idx] });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update GST' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const list = ensureGstProfiles();
    const profile = list.find((g: any) => g.id === body.id);
    if (!profile) {
      return NextResponse.json({ success: false, error: 'GST profile not found.' }, { status: 404 });
    }
    const products = (devDb as any).data.products || [];
    for (const p of products) {
      p.taxCategory = profile.name;
      p.gstDisplayName = profile.name;
      p.gstRate = Number(profile.gstRate ?? 5);
      p.cgstRate = Number(profile.cgstRate ?? 2.5);
      p.sgstRate = Number(profile.sgstRate ?? 2.5);
      if (profile.hsnCode) p.hsnCode = profile.hsnCode;
      p.showGstOnInvoice = profile.showGstOnInvoice !== false;
      p.showHsnOnInvoice = profile.showHsnOnInvoice !== false;
    }
    list.forEach((g: any) => {
      g.isDefault = g.id === profile.id;
    });
    (devDb as any).save?.();
    return NextResponse.json({
      success: true,
      updatedCount: products.length,
      message: `Applied "${profile.name}" to all ${products.length} products in the catalogue.`,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to apply GST globally' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const list = ensureGstProfiles();
    const next = list.filter((g: any) => g.id !== id);
    (devDb as any).data.gstProfiles = next;
    (devDb as any).save?.();
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete GST' }, { status: 500 });
  }
}
