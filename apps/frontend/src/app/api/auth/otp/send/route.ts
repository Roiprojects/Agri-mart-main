import { NextRequest, NextResponse } from 'next/server';
import { createLoginOtp, findUserByMobile, getSessionUserFromRequest, normalizeMobile10 } from '@/lib/auth-server';
import { validatePhoneNumber } from '@/lib/validation';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { mobile } = body;

    const phoneValidation = validatePhoneNumber(mobile);
    if (!phoneValidation.valid) {
      return NextResponse.json(
        { success: false, message: phoneValidation.error },
        { status: 400 }
      );
    }

    const cleanMobile = phoneValidation.cleaned!;
    let user = await findUserByMobile(cleanMobile);
    if (!user) {
      const sessUser = await getSessionUserFromRequest(request);
      if (sessUser && normalizeMobile10(sessUser.mobileNumber) === cleanMobile) {
        user = sessUser;
      }
    }
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: 'No account found with this mobile number. Please Sign In (register) first.',
        },
        { status: 404 }
      );
    }

    if (user.accountStatus === 'SUSPENDED') {
      return NextResponse.json(
        { success: false, message: 'Your account has been suspended. Please contact support.' },
        { status: 403 }
      );
    }

    const devCode = Math.floor(100000 + Math.random() * 900000).toString();
    createLoginOtp(cleanMobile, devCode);

    const isSandboxGateway = !process.env.SMS_DLT_ENTITY_ID || process.env.SMS_DLT_ENTITY_ID === 'dlt_entity_placeholder';

    if (isSandboxGateway) {
      console.log(`\x1b[33m[SANDBOX SMS GATEWAY]\x1b[0m OTP generated for +91-${cleanMobile}: \x1b[32m${devCode}\x1b[0m`);
    }

    return NextResponse.json({
      success: true,
      mobile: cleanMobile,
      isDevMode: isSandboxGateway,
      devOtp: isSandboxGateway ? devCode : undefined,
      message: isSandboxGateway
        ? `OTP sent to +91-${cleanMobile}. (Verification OTP: ${devCode})`
        : `OTP dispatched to +91-${cleanMobile}.`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to send OTP' },
      { status: 500 }
    );
  }
}
