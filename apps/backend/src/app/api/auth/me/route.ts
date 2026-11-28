import { NextRequest, NextResponse } from 'next/server';
import { getSessionUserFromRequest, toPublicUser } from '@/lib/auth-server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const user = await getSessionUserFromRequest(request);
    if (!user) {
      return NextResponse.json(
        { success: false, authenticated: false, error: 'Not authenticated' },
        { status: 401 }
      );
    }
    return NextResponse.json({
      success: true,
      authenticated: true,
      user: toPublicUser(user),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, authenticated: false, error: err?.message || 'Session check failed' },
      { status: 500 }
    );
  }
}
