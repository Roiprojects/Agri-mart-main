import { NextResponse } from 'next/server';
import { getApkFileStatus, getMobileAppConfig } from '@/lib/mobile-app-config';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  try {
    const config = getMobileAppConfig();
    const apk = getApkFileStatus();

    return NextResponse.json(
      {
        success: true,
        config,
        apk: {
          available: apk.apkAvailable,
          fileName: apk.apkFileName,
          sizeBytes: apk.apkSizeBytes,
          sizeFormatted: apk.apkSizeFormatted,
          updatedAt: apk.apkUpdatedAt,
          downloadUrl: config.apkDownloadUrl,
        },
        sharedBackend: true,
        timestamp: new Date().toISOString(),
      },
      { headers: CORS_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load mobile configuration.' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
