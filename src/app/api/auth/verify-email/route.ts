import { NextRequest, NextResponse } from 'next/server';
import {
  consumeEmailVerificationToken,
  markUserEmailVerified,
} from '@/lib/auth-server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const token = String(body.token || '').trim();
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Verification token is required.' },
        { status: 400 }
      );
    }

    const userId = await consumeEmailVerificationToken(token);
    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired verification token.' },
        { status: 400 }
      );
    }

    await markUserEmailVerified(userId);
    return NextResponse.json({
      success: true,
      message: 'Email verified successfully.',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Email verification failed.' },
      { status: 500 }
    );
  }
}
