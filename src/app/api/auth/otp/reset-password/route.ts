import { NextRequest, NextResponse } from 'next/server';
import {
  clearLoginRateLimitForIdentifier,
  consumePasswordResetToken,
  createPasswordResetToken,
  findUserByMobile,
  getSessionUserFromRequest,
  normalizeMobile10,
  updateUserPassword,
  validatePasswordStrength,
  verifyLoginOtp,
} from '@/lib/auth-server';
import { validatePhoneNumber } from '@/lib/validation';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = body.action || (body.newPassword ? 'UPDATE_PASSWORD' : 'VERIFY_OTP');
    const phoneCheck = validatePhoneNumber(body.mobile);
    if (!phoneCheck.valid) {
      return NextResponse.json(
        { success: false, error: phoneCheck.error || 'Please enter a valid 10-digit mobile number.' },
        { status: 400 }
      );
    }
    const cleanMobile = phoneCheck.cleaned!;

    let user = await findUserByMobile(cleanMobile);
    if (!user) {
      const sessUser = await getSessionUserFromRequest(request);
      if (sessUser && normalizeMobile10(sessUser.mobileNumber) === cleanMobile) {
        user = sessUser;
      }
    }
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'No account found with this mobile number.' },
        { status: 404 }
      );
    }

    if (action === 'VERIFY_OTP') {
      const code = String(body.code || '').trim();
      if (!/^\d{6}$/.test(code)) {
        return NextResponse.json(
          { success: false, error: 'Please enter the 6-digit OTP sent to your mobile number.' },
          { status: 400 }
        );
      }

      const otpCheck = verifyLoginOtp(cleanMobile, code);
      if (!otpCheck.valid) {
        return NextResponse.json(
          { success: false, error: otpCheck.error || 'Invalid or expired OTP.' },
          { status: 400 }
        );
      }

      const resetToken = await createPasswordResetToken(user.id);
      return NextResponse.json({
        success: true,
        resetToken,
        message: 'OTP verified. Please enter your new password.',
      });
    }

    // UPDATE_PASSWORD
    const { resetToken, newPassword, confirmPassword } = body;
    if (!resetToken) {
      return NextResponse.json(
        { success: false, error: 'OTP verification is required before changing your password.' },
        { status: 400 }
      );
    }

    const strength = validatePasswordStrength(String(newPassword || ''));
    if (!strength.valid) {
      return NextResponse.json(
        { success: false, error: strength.error },
        { status: 400 }
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { success: false, error: 'Passwords do not match.' },
        { status: 400 }
      );
    }

    const tokenUserId = await consumePasswordResetToken(String(resetToken));
    if (!tokenUserId || tokenUserId !== user.id) {
      return NextResponse.json(
        { success: false, error: 'Reset session expired or invalid. Please request a new OTP.' },
        { status: 400 }
      );
    }

    await updateUserPassword(user.id, String(newPassword));
    clearLoginRateLimitForIdentifier(cleanMobile);

    return NextResponse.json({
      success: true,
      message: 'Password updated successfully! You can now log in with your mobile number and new password.',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to reset password.' },
      { status: 500 }
    );
  }
}
