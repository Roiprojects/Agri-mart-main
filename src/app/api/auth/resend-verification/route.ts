import { NextRequest, NextResponse } from 'next/server';
import {
  createEmailVerificationToken,
  findUserByEmail,
  validateEmailFormat,
} from '@/lib/auth-server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();

    if (!email || !validateEmailFormat(email)) {
      return NextResponse.json(
        { success: false, error: 'Valid email address is required.' },
        { status: 400 }
      );
    }

    const user = await findUserByEmail(email);
    let verificationLink: string | undefined;

    if (user && !user.emailVerified) {
      const token = await createEmailVerificationToken(user.id);
      verificationLink = `/verify-email?token=${token}`;
    }

    return NextResponse.json({
      success: true,
      message: 'Verification email sent if account is unverified.',
      verificationLink: process.env.NODE_ENV !== 'production' ? verificationLink : undefined,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to resend verification email.' },
      { status: 500 }
    );
  }
}
