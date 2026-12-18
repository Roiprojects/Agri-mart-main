import fs from 'fs';
import os from 'os';
import path from 'path';
import { devDb } from '@/lib/dev-db';

export interface MobileAppEnabledPortals {
  storefront: boolean;
  packageOfPractice: boolean;
  driver: boolean;
  warehouse: boolean;
  franchisee: boolean;
}

export interface MobileAppConfig {
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  minSupportedVersionCode: number;
  forceUpdate: boolean;
  releaseNotes: string;
  serverUrl: string;
  localServerUrl: string;
  useSameBackend: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  announcementBanner: string;
  announcementEnabled: boolean;
  enabledPortals: MobileAppEnabledPortals;
  apkDownloadUrl: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface ApkFileStatus {
  apkAvailable: boolean;
  apkFileName: string;
  apkPath: string;
  apkFolderPath: string;
  apkSizeBytes: number;
  apkSizeFormatted: string;
  apkUpdatedAt: string | null;
}

export const DEFAULT_APK_FOLDER =
  process.env.AGRIMART_APK_FOLDER || path.join(os.homedir(), 'Desktop', 'Agrimart APK');

export const DEFAULT_MOBILE_APP_CONFIG: MobileAppConfig = {
  appName: 'Agri-Mart Mega',
  packageId: 'in.agrimart.mega',
  versionName: '1.0.0',
  versionCode: 1,
  minSupportedVersionCode: 1,
  forceUpdate: false,
  releaseNotes:
    'Initial Agri-Mart Mega Android release synced with the shared Agri-Mart backend — includes Storefront, Conversational Package of Practice AI Chat, Driver OTP Handover, Warehouse, and Franchisee Portals.',
  serverUrl: process.env.NEXT_PUBLIC_SITE_URL || 'http://192.168.1.5:3001',
  localServerUrl: 'http://192.168.1.5:3001',
  useSameBackend: true,
  maintenanceMode: false,
  maintenanceMessage:
    'Agri-Mart Mega is undergoing a brief scheduled upgrade. Please check back in a few minutes.',
  announcementBanner: 'New: Chat with our Package of Practice AI Assistant directly in the app!',
  announcementEnabled: true,
  enabledPortals: {
    storefront: true,
    packageOfPractice: true,
    driver: true,
    warehouse: true,
    franchisee: true,
  },
  apkDownloadUrl: '/api/admin/mobile-app/download',
  updatedAt: new Date().toISOString(),
  updatedBy: 'Super Admin',
};

export function getMobileAppConfig(): MobileAppConfig {
  const raw = devDb.getRawData() as any;
  if (!raw.mobileAppConfig) {
    raw.mobileAppConfig = { ...DEFAULT_MOBILE_APP_CONFIG };
    devDb.save();
  }
  return {
    ...DEFAULT_MOBILE_APP_CONFIG,
    ...raw.mobileAppConfig,
    enabledPortals: {
      ...DEFAULT_MOBILE_APP_CONFIG.enabledPortals,
      ...(raw.mobileAppConfig?.enabledPortals || {}),
    },
    useSameBackend: true,
  };
}

export function updateMobileAppConfig(patch: Partial<MobileAppConfig>): MobileAppConfig {
  const raw = devDb.getRawData() as any;
  const current = getMobileAppConfig();
  const next: MobileAppConfig = {
    ...current,
    ...patch,
    versionCode:
      patch.versionCode !== undefined
        ? Math.max(1, Number(patch.versionCode) || current.versionCode)
        : current.versionCode,
    minSupportedVersionCode:
      patch.minSupportedVersionCode !== undefined
        ? Math.max(1, Number(patch.minSupportedVersionCode) || current.minSupportedVersionCode)
        : current.minSupportedVersionCode,
    enabledPortals: {
      ...current.enabledPortals,
      ...(patch.enabledPortals || {}),
    },
    useSameBackend: true,
    updatedAt: new Date().toISOString(),
  };
  raw.mobileAppConfig = next;
  devDb.save();
  return next;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getApkFileStatus(): ApkFileStatus {
  const candidatePaths = [
    process.env.AGRIMART_APK_PATH || '',
    path.join(DEFAULT_APK_FOLDER, 'output', 'AgriMart-debug.apk'),
    path.join(DEFAULT_APK_FOLDER, 'output', 'AgriMart-release.apk'),
    path.join(
      DEFAULT_APK_FOLDER,
      'android',
      'app',
      'build',
      'outputs',
      'apk',
      'debug',
      'app-debug.apk'
    ),
  ].filter(Boolean);

  for (const p of candidatePaths) {
    try {
      if (fs.existsSync(p)) {
        const stat = fs.statSync(p);
        if (stat.isFile() && stat.size > 0) {
          return {
            apkAvailable: true,
            apkFileName: path.basename(p),
            apkPath: p,
            apkFolderPath: DEFAULT_APK_FOLDER,
            apkSizeBytes: stat.size,
            apkSizeFormatted: formatBytes(stat.size),
            apkUpdatedAt: stat.mtime.toISOString(),
          };
        }
      }
    } catch {
      // check next path
    }
  }

  return {
    apkAvailable: false,
    apkFileName: 'AgriMart-debug.apk',
    apkPath: path.join(DEFAULT_APK_FOLDER, 'output', 'AgriMart-debug.apk'),
    apkFolderPath: DEFAULT_APK_FOLDER,
    apkSizeBytes: 0,
    apkSizeFormatted: '0 B',
    apkUpdatedAt: null,
  };
}

export function getSharedBackendMetrics() {
  const raw = devDb.getRawData() as any;
  return {
    products: Array.isArray(raw.products) ? raw.products.length : 0,
    categories: Array.isArray(raw.categories) ? raw.categories.length : 0,
    orders: Array.isArray(raw.orders) ? raw.orders.length : 0,
    warehouses: Array.isArray(raw.warehouses) ? raw.warehouses.length : 0,
    popForms: Array.isArray(raw.popForms) ? raw.popForms.length : 0,
    staff: Array.isArray(raw.staffMembers) ? raw.staffMembers.length : 0,
    databaseMode: 'Shared Agri-Mart Backend (Same API & Datastore)',
  };
}
