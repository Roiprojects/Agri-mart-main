import { NextRequest, NextResponse } from 'next/server';
import {
  clearAuthCookies,
  deleteUserAccount,
  getSessionUserFromRequest,
  isHttpsRequest,
  SESSION_COOKIE_NAME,
  setUserAccountStatus,
  SIGNED_TOKEN_COOKIE_NAME,
  signUserToken,
  toPublicUser,
  updateUserProfile,
} from '@/lib/auth-server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const user = await getSessionUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ success: false, error: 'Not authenticated' }, { status: 401 });
  }
  return NextResponse.json({ success: true, user: toPublicUser(user) });
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getSessionUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const res = await updateUserProfile(
      user.id,
      {
        firstName: body.firstName,
        lastName: body.lastName,
        gender: body.gender,
        email: body.email,
        mobileNumber: body.mobileNumber,
      },
      user
    );

    if (!res.success || !res.user) {
      return NextResponse.json(
        { success: false, error: res.error || 'Could not update profile.' },
        { status: 400 }
      );
    }

    const response = NextResponse.json({
      success: true,
      user: toPublicUser(res.user),
    });

    // Refresh signed JWT cookie so serverless reads also reflect updated profile fields
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const signedJwt = signUserToken(res.user, expiresAt);
    response.cookies.set(SIGNED_TOKEN_COOKIE_NAME, signedJwt, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttpsRequest(request),
      path: '/',
      expires: expiresAt,
    });

    return response;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update profile' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getSessionUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    if (body.action === 'deactivate') {
      await setUserAccountStatus(user.id, 'DEACTIVATED');
      const response = NextResponse.json({
        success: true,
        message: 'Your account has been deactivated. You can reactivate it anytime by logging back in.',
      });
      clearAuthCookies(response);
      response.cookies.set(SESSION_COOKIE_NAME, '', { path: '/', maxAge: 0 });
      return response;
    }

    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Account action failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getSessionUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, error: 'Not authenticated' }, { status: 401 });
    }

    await deleteUserAccount(user.id);
    const response = NextResponse.json({
      success: true,
      message: 'Your account has been permanently deleted.',
    });
    clearAuthCookies(response);
    return response;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to delete account' },
      { status: 500 }
    );
  }
}
