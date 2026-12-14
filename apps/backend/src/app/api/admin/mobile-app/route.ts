import { NextRequest, NextResponse } from 'next/server';
import {
  getApkFileStatus,
  getMobileAppConfig,
  getSharedBackendMetrics,
  updateMobileAppConfig,
} from '@/lib/mobile-app-config';

export async function GET() {
  try {
    const config = getMobileAppConfig();
    const apkStatus = getApkFileStatus();
    const metrics = getSharedBackendMetrics();

    return NextResponse.json({
      success: true,
      config,
      apkStatus,
      metrics,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to read mobile app admin settings.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const updated = updateMobileAppConfig({
      appName: body.appName !== undefined ? String(body.appName).trim() : undefined,
      packageId: body.packageId !== undefined ? String(body.packageId).trim() : undefined,
      versionName: body.versionName !== undefined ? String(body.versionName).trim() : undefined,
      versionCode: body.versionCode !== undefined ? Number(body.versionCode) : undefined,
      minSupportedVersionCode:
        body.minSupportedVersionCode !== undefined
          ? Number(body.minSupportedVersionCode)
          : undefined,
      forceUpdate: body.forceUpdate !== undefined ? Boolean(body.forceUpdate) : undefined,
      releaseNotes: body.releaseNotes !== undefined ? String(body.releaseNotes) : undefined,
      serverUrl: body.serverUrl !== undefined ? String(body.serverUrl).trim() : undefined,
      localServerUrl:
        body.localServerUrl !== undefined ? String(body.localServerUrl).trim() : undefined,
      maintenanceMode:
        body.maintenanceMode !== undefined ? Boolean(body.maintenanceMode) : undefined,
      maintenanceMessage:
        body.maintenanceMessage !== undefined ? String(body.maintenanceMessage) : undefined,
      announcementBanner:
        body.announcementBanner !== undefined ? String(body.announcementBanner) : undefined,
      announcementEnabled:
        body.announcementEnabled !== undefined ? Boolean(body.announcementEnabled) : undefined,
      enabledPortals: body.enabledPortals,
      updatedBy: body.updatedBy ? String(body.updatedBy) : 'Admin Portal',
    });

    return NextResponse.json({
      success: true,
      message: 'Mobile App (APK) settings updated and synced live to /api/mobile-config.',
      config: updated,
      apkStatus: getApkFileStatus(),
      metrics: getSharedBackendMetrics(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update mobile app settings.' },
      { status: 500 }
    );
  }
}
