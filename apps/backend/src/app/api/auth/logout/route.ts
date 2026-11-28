import { NextRequest, NextResponse } from 'next/server';
import {
  clearAuthCookies,
  deleteSessionByRawToken,
  SESSION_COOKIE_NAME,
} from '@/lib/auth-server';

export async function POST(request: NextRequest) {
  try {
    const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (rawToken) {
      await deleteSessionByRawToken(rawToken);
    }
    const response = NextResponse.json({ success: true, message: 'Signed out successfully.' });
    clearAuthCookies(response);
    return response;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Logout failed.' },
      { status: 500 }
    );
  }
}
