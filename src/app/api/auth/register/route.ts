import { NextRequest, NextResponse } from 'next/server';
import {
  createEmailVerificationToken,
  createUser,
  findUserByEmail,
  sanitizeText,
  toPublicUser,
  validateEmailFormat,
  validatePasswordStrength,
} from '@/lib/auth-server';
import { validatePhoneNumber } from '@/lib/validation';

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

    const existing = await findUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { success: false, error: 'An account with this email is already registered.' },
        { status: 409 }
      );
    }

    const user = await createUser({
      fullName,
      email,
      mobileNumber,
      password,
    });

    const verifyToken = await createEmailVerificationToken(user.id);
    const verificationLink = `/verify-email?token=${verifyToken}`;

    return NextResponse.json(
      {
        success: true,
        message: 'Account created successfully! Please sign in.',
        user: toPublicUser(user),
        verificationLink: process.env.NODE_ENV !== 'production' ? verificationLink : undefined,
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Registration failed.' },
      { status: 500 }
    );
  }
}
