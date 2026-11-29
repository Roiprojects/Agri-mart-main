import { NextRequest, NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';
import { requireAuth } from '@/lib/auth-server';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if ('errorResponse' in auth) return auth.errorResponse;

  const notifications = devDb.getCustomerNotifications(auth.user.id);
  return NextResponse.json({ success: true, count: notifications.length, data: notifications });
}
