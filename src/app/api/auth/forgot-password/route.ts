import { NextRequest, NextResponse } from 'next/server';
import {
  createPasswordResetToken,
  findUserByEmail,
  validateEmailFormat,
} from '@/lib/auth-server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();

    if (!email || !validateEmailFormat(email)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid registered email address.' },
        { status: 400 }
      );
    }

    const user = await findUserByEmail(email);
    let resetLink: string | undefined;

    if (user && user.accountStatus !== 'SUSPENDED') {
      const rawToken = await createPasswordResetToken(user.id);
      resetLink = `/reset-password?token=${rawToken}`;
    }

    return NextResponse.json({
      success: true,
      message:
        'If an account exists for this email, a password reset link has been generated.',
      resetLink: process.env.NODE_ENV !== 'production' ? resetLink : undefined,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to initiate password reset.' },
      { status: 500 }
    );
  }
}
