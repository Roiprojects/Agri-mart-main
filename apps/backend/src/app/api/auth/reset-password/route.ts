import { NextRequest, NextResponse } from 'next/server';
import {
  consumePasswordResetToken,
  updateUserPassword,
  validatePasswordStrength,
} from '@/lib/auth-server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const token = String(body.token || '').trim();
    const password = String(body.password || '');
    const confirmPassword = String(body.confirmPassword || '');

    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Reset token is required.' },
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

    const userId = await consumePasswordResetToken(token);
    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired password reset token.' },
        { status: 400 }
      );
    }

    await updateUserPassword(userId, password);

    return NextResponse.json({
      success: true,
      message: 'Your password has been updated. Please sign in with your new password.',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to reset password.' },
      { status: 500 }
    );
  }
}
