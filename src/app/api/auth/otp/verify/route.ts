import { NextRequest, NextResponse } from 'next/server';
import {
  createSession,
  findUserByMobile,
  isHttpsRequest,
  setAuthCookies,
  toPublicUser,
  verifyLoginOtp,
} from '@/lib/auth-server';
import { validatePhoneNumber } from '@/lib/validation';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { mobile, code, rememberMe } = body;

    const phoneCheck = validatePhoneNumber(mobile);
    if (!phoneCheck.valid) {
      return NextResponse.json(
        { success: false, message: phoneCheck.error || 'Please enter a valid 10-digit mobile number.' },
        { status: 400 }
      );
    }
    const cleanMobile = phoneCheck.cleaned!;

    if (!code || !/^\d{6}$/.test(String(code).trim())) {
      return NextResponse.json(
        { success: false, message: 'Please enter the 6-digit OTP code.' },
        { status: 400 }
      );
    }

    const user = await findUserByMobile(cleanMobile);
    if (!user) {
      return NextResponse.json(
        { success: false, message: 'No account found with this mobile number. Please Sign In (register) first.' },
        { status: 404 }
      );
    }

    if (user.accountStatus === 'SUSPENDED') {
      return NextResponse.json(
        { success: false, message: 'Your account has been suspended. Please contact support.' },
        { status: 403 }
      );
    }

    const otpCheck = verifyLoginOtp(cleanMobile, String(code).trim());
    if (!otpCheck.valid) {
      return NextResponse.json(
        { success: false, message: otpCheck.error || 'Invalid OTP code.' },
        { status: 400 }
      );
    }

    const { rawSessionToken, csrfToken, expiresAt } = await createSession(user.id, Boolean(rememberMe));
    const response = NextResponse.json({
      success: true,
      message: 'Logged in successfully.',
      user: toPublicUser(user),
    });

    setAuthCookies(response, rawSessionToken, csrfToken, expiresAt, isHttpsRequest(request));
    return response;
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'OTP verification failed' },
      { status: 500 }
    );
  }
}
