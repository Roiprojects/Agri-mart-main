import { NextRequest, NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';
import { requireAuth } from '@/lib/auth-server';
import { validatePhoneNumber } from '@/lib/validation';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if ('errorResponse' in auth) return auth.errorResponse;

  const addresses = devDb.getCustomerAddresses(auth.user.id);
  return NextResponse.json({ success: true, data: addresses });
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if ('errorResponse' in auth) return auth.errorResponse;

    const body = await request.json();
    const phoneCheck = validatePhoneNumber(body.mobile);
    if (!phoneCheck.valid) {
      return NextResponse.json({ success: false, message: phoneCheck.error }, { status: 400 });
    }
    const saved = devDb.saveCustomerAddress({ ...body, mobile: phoneCheck.cleaned!, userId: auth.user.id });
    return NextResponse.json({ success: true, data: saved, message: 'Address saved successfully.' });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if ('errorResponse' in auth) return auth.errorResponse;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, message: 'Address ID is required.' }, { status: 400 });
    }

    const deleted = devDb.deleteCustomerAddress(id, auth.user.id);
    return NextResponse.json({ success: deleted, message: deleted ? 'Address removed.' : 'Address not found.' });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
