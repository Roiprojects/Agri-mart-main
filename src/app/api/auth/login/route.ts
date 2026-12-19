import { NextRequest, NextResponse } from 'next/server';
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  createSession,
  findUserByEmail,
  findUserByMobile,
  isHttpsRequest,
  recordFailedLoginAttempt,
  setAuthCookies,
  setUserAccountStatus,
  toPublicUser,
  validateEmailFormat,
  verifyPassword,
} from '@/lib/auth-server';
import { validatePhoneNumber } from '@/lib/validation';
import { syncFarmerLoginAccount } from '@/lib/farmer-account-sync';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const rawMobile = body.mobileNumber ?? body.mobile ?? '';
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const rememberMe = Boolean(body.rememberMe);

    if ((!rawMobile && !email) || !password) {
      return NextResponse.json(
        { success: false, error: 'Mobile number and password are required.' },
        { status: 400 }
      );
    }

    let rateIdentifier = '';
    let user = null;

    if (rawMobile) {
      const phoneCheck = validatePhoneNumber(String(rawMobile));
      if (!phoneCheck.valid) {
        return NextResponse.json(
          { success: false, error: phoneCheck.error || 'Please enter a valid 10-digit mobile number.' },
          { status: 400 }
        );
      }
      rateIdentifier = phoneCheck.cleaned!;
      const ip = request.headers.get('x-forwarded-for') || 'local';
      const rateKey = `${ip}:${rateIdentifier}`;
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
      user = await findUserByMobile(rateIdentifier);
    } else {
      if (!validateEmailFormat(email)) {
        return NextResponse.json(
          { success: false, error: 'Please enter a valid email address.' },
          { status: 400 }
        );
      }
      rateIdentifier = email;
      const ip = request.headers.get('x-forwarded-for') || 'local';
      const rateKey = `${ip}:${rateIdentifier}`;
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
      user = await findUserByEmail(email);
    }

    const ip = request.headers.get('x-forwarded-for') || 'local';
    const rateKey = `${ip}:${rateIdentifier}`;

    if (!user || !verifyPassword(password, user.passwordHash)) {
      recordFailedLoginAttempt(rateKey);
      return NextResponse.json(
        { success: false, error: 'Invalid mobile number or password.' },
        { status: 401 }
      );
    }

    if (user.accountStatus === 'SUSPENDED') {
      return NextResponse.json(
        { success: false, error: 'Your account has been suspended. Please contact support.' },
        { status: 403 }
      );
    }

    let reactivated = false;
    if (user.accountStatus === 'DEACTIVATED') {
      if (body.reactivate === true) {
        const updated = await setUserAccountStatus(user.id, 'ACTIVE');
        if (updated) user = updated;
        else user.accountStatus = 'ACTIVE';
        reactivated = true;
      } else {
        return NextResponse.json(
          {
            success: false,
            code: 'ACCOUNT_DEACTIVATED',
            error: 'Your account is deactivated. Click "Activate Account" to reactivate and sign in.',
          },
          { status: 403 }
        );
      }
    }

    clearLoginRateLimit(rateKey);
    syncFarmerLoginAccount({
      id: user.id,
      username: user.mobileNumber || user.email || user.fullName,
      name: user.fullName,
      mobile: user.mobileNumber,
      email: user.email,
      password,
    });
    const { rawSessionToken, csrfToken, expiresAt } = await createSession(user.id, rememberMe);

    const response = NextResponse.json({
      success: true,
      reactivated,
      message: reactivated ? 'Account reactivated and logged in successfully.' : 'Logged in successfully.',
      user: toPublicUser(user),
    });

    setAuthCookies(response, rawSessionToken, csrfToken, expiresAt, isHttpsRequest(request), user);
    return response;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Login failed.' },
      { status: 500 }
    );
  }
}
