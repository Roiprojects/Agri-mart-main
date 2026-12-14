import fs from 'fs';
import { NextResponse } from 'next/server';
import { getApkFileStatus } from '@/lib/mobile-app-config';

export async function GET() {
  const status = getApkFileStatus();
  if (!status.apkAvailable) {
    return NextResponse.json(
      {
        success: false,
        error:
          'APK file has not been compiled yet. Run build-apk.ps1 inside C:\\Users\\HP\\Desktop\\Agrimart APK.',
        expectedPath: status.apkPath,
      },
      { status: 404 }
    );
  }

  try {
    const fileBuffer = fs.readFileSync(status.apkPath);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Disposition': `attachment; filename="${status.apkFileName}"`,
        'Content-Length': String(fileBuffer.length),
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Unable to read APK file.' },
      { status: 500 }
    );
  }
}
