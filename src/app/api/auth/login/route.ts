import { NextRequest, NextResponse } from 'next/server';
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  createSession,
  findUserByEmail,
  isHttpsRequest,
  recordFailedLoginAttempt,
  setAuthCookies,
  toPublicUser,
  validateEmailFormat,
  verifyPassword,
} from '@/lib/auth-server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const rememberMe = Boolean(body.rememberMe);

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Email address and password are required.' },
        { status: 400 }
      );
    }

    if (!validateEmailFormat(email)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const ip = request.headers.get('x-forwarded-for') || 'local';
    const rateKey = `${ip}:${email}`;
    const rate = checkLoginRateLimit(rateKey);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Too many failed login attempts. Try again in ${rate.retryAfterSec} seconds.`,
        },
        { status: 429 }
      );
    }

    const user = await findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      recordFailedLoginAttempt(rateKey);
      return NextResponse.json(
        { success: false, error: 'Invalid email address or password.' },
        { status: 401 }
      );
    }

    if (user.accountStatus === 'SUSPENDED') {
      return NextResponse.json(
        { success: false, error: 'Your account has been suspended. Please contact support.' },
        { status: 403 }
      );
    }

    clearLoginRateLimit(rateKey);
    const { rawSessionToken, csrfToken, expiresAt } = await createSession(user.id, rememberMe);

    const response = NextResponse.json({
      success: true,
      message: 'Signed in successfully.',
      user: toPublicUser(user),
    });

    setAuthCookies(response, rawSessionToken, csrfToken, expiresAt, isHttpsRequest(request));
    return response;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Sign in failed.' },
      { status: 500 }
    );
  }
}
