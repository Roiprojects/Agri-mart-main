import { NextRequest, NextResponse } from 'next/server';
import {
  clearLoginRateLimitForIdentifier,
  createEmailVerificationToken,
  createSession,
  createUser,
  findUserByEmail,
  findUserByMobile,
  isHttpsRequest,
  sanitizeText,
  setAuthCookies,
  toPublicUser,
  validateEmailFormat,
  validatePasswordStrength,
} from '@/lib/auth-server';
import { validatePhoneNumber } from '@/lib/validation';
import { syncFarmerLoginAccount } from '@/lib/farmer-account-sync';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const fullName = sanitizeText(body.fullName);
    const email = String(body.email || '').trim().toLowerCase();
    const mobileNumber = sanitizeText(body.mobileNumber);
    const password = String(body.password || '');
    const confirmPassword = String(body.confirmPassword || '');
    const agreeTerms = Boolean(body.agreeTerms);

    if (!fullName || !email || !mobileNumber || !password || !confirmPassword) {
      return NextResponse.json(
        { success: false, error: 'All fields are required.' },
        { status: 400 }
      );
    }

    if (!agreeTerms) {
      return NextResponse.json(
        { success: false, error: 'You must agree to the Terms and Conditions.' },
        { status: 400 }
      );
    }

    if (!validateEmailFormat(email)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const phoneCheck = validatePhoneNumber(mobileNumber);
    if (!phoneCheck.valid) {
      return NextResponse.json(
        { success: false, error: phoneCheck.error || 'Please enter a valid 10-digit mobile number.' },
        { status: 400 }
      );
    }

    const strength = validatePasswordStrength(password);
    if (!strength.valid) {
      return NextResponse.json(
        { success: false, error: strength.error },
        { status: 400 }
      );
    }

    if (password !== confirmPassword) {
      return NextResponse.json(
        { success: false, error: 'Passwords do not match.' },
        { status: 400 }
      );
    }

    const existingEmail = await findUserByEmail(email);
    if (existingEmail) {
      return NextResponse.json(
        { success: false, error: 'An account with this email is already registered.' },
        { status: 409 }
      );
    }

    const existingMobile = await findUserByMobile(phoneCheck.cleaned!);
    if (existingMobile) {
      return NextResponse.json(
        {
          success: false,
          error: 'An account with this mobile number is already registered. Please log in using your mobile number.',
        },
        { status: 409 }
      );
    }

    const user = await createUser({
      fullName,
      email,
      mobileNumber: phoneCheck.cleaned!,
      password,
    });
    syncFarmerLoginAccount({
      id: user.id,
      username: phoneCheck.cleaned!,
      name: fullName,
      mobile: phoneCheck.cleaned!,
      email,
      password,
    });
    clearLoginRateLimitForIdentifier(phoneCheck.cleaned!);

    const verifyToken = await createEmailVerificationToken(user.id);
    const verificationLink = `/verify-email?token=${verifyToken}`;
    const { rawSessionToken, csrfToken, expiresAt } = await createSession(user.id, true);

    const response = NextResponse.json(
      {
        success: true,
        message: 'Account created and logged in successfully!',
        user: toPublicUser(user),
        verificationLink: process.env.NODE_ENV !== 'production' ? verificationLink : undefined,
      },
      { status: 201 }
    );

    setAuthCookies(response, rawSessionToken, csrfToken, expiresAt, isHttpsRequest(request), user);
    return response;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Registration failed.' },
      { status: 500 }
    );
  }
}
