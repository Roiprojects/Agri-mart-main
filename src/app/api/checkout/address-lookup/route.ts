import { NextRequest, NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';

function normalizePhone(val?: string) {
  return String(val || '').replace(/\D/g, '').slice(-10);
}

function normalizeName(val?: string) {
  return String(val || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const name = normalizeName(searchParams.get('name') || '');
  const mobile = normalizePhone(searchParams.get('mobile') || '');

  if (!name || mobile.length !== 10) {
    return NextResponse.json({ found: false });
  }

  const data = (devDb as any).data || {};
  const orders: any[] = Array.isArray(data.orders) ? data.orders : [];
  const savedAddresses: any[] = Array.isArray(data.customerAddresses) ? data.customerAddresses : [];

  // Search most recent historical orders first (only real filled addresses)
  for (let i = orders.length - 1; i >= 0; i--) {
    const o = orders[i];
    const candidates = [o.billingAddress, o.shippingAddress].filter(Boolean);
    for (const addr of candidates) {
      if (
        normalizePhone(addr.mobile) === mobile &&
        normalizeName(addr.fullName) === name &&
        String(addr.addressLine || '').trim()
      ) {
        return NextResponse.json({
          found: true,
          source: 'ORDER_HISTORY',
          address: {
            fullName: addr.fullName,
            mobile: normalizePhone(addr.mobile),
            email: addr.email || '',
            addressLine: addr.addressLine || '',
            village: addr.village || '',
            taluk: addr.taluk || '',
            district: addr.district || '',
            pincode: addr.pincode || '',
          },
        });
      }
    }
  }

  // Fallback to saved customer address book entries
  for (let i = savedAddresses.length - 1; i >= 0; i--) {
    const addr = savedAddresses[i];
    if (
      normalizePhone(addr.mobile || addr.phone) === mobile &&
      normalizeName(addr.fullName) === name &&
      String(addr.addressLine || '').trim()
    ) {
      return NextResponse.json({
        found: true,
        source: 'SAVED_ADDRESS',
        address: {
          fullName: addr.fullName,
          mobile: normalizePhone(addr.mobile || addr.phone),
          email: addr.email || '',
          addressLine: addr.addressLine || '',
          village: addr.village || '',
          taluk: addr.taluk || '',
          district: addr.district || '',
          pincode: addr.pincode || '',
        },
      });
    }
  }

  return NextResponse.json({ found: false });
}
