'use client';

import React, { useEffect, useState } from 'react';
import {
  Smartphone,
  Download,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Database,
  Globe,
  ShieldCheck,
  Bell,
  FolderOpen,
  Copy,
  Check,
  Sparkles,
  Server,
  Wrench,
} from 'lucide-react';

interface EnabledPortals {
  storefront: boolean;
  packageOfPractice: boolean;
  driver: boolean;
  warehouse: boolean;
  franchisee: boolean;
}

interface MobileAppConfig {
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
  enabledPortals: EnabledPortals;
  apkDownloadUrl: string;
  updatedAt: string;
}

interface ApkStatus {
  apkAvailable: boolean;
  apkFileName: string;
  apkPath: string;
  apkFolderPath: string;
  apkSizeBytes: number;
  apkSizeFormatted: string;
  apkUpdatedAt: string | null;
}

interface SharedMetrics {
  products: number;
  categories: number;
  orders: number;
  warehouses: number;
  popForms: number;
  staff: number;
  databaseMode: string;
}

export default function AdminMobileAppPage() {
  const [config, setConfig] = useState<MobileAppConfig | null>(null);
  const [apkStatus, setApkStatus] = useState<ApkStatus | null>(null);
  const [metrics, setMetrics] = useState<SharedMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/mobile-app', { cache: 'no-store' });
      const json = await res.json();
      if (json.success) {
        setConfig(json.config);
        setApkStatus(json.apkStatus);
        setMetrics(json.metrics);
      }
    } catch {
      setToast({ type: 'error', text: 'Failed to load Mobile App (APK) settings.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch('/api/admin/mobile-app', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const json = await res.json();
      if (json.success) {
        setConfig(json.config);
        setApkStatus(json.apkStatus);
        setMetrics(json.metrics);
        setToast({
          type: 'success',
          text: 'APK settings saved and live-synced to /api/mobile-config!',
        });
      } else {
        setToast({ type: 'error', text: json.error || 'Could not save settings.' });
      }
    } catch {
      setToast({ type: 'error', text: 'Network error while saving settings.' });
    } finally {
      setSaving(false);
    }
  };

  const copyBuildCommand = () => {
    const cmd = `cd "${apkStatus?.apkFolderPath || 'C:\\Users\\HP\\Desktop\\Agrimart APK'}"; .\\build-apk.ps1`;
    navigator.clipboard?.writeText(cmd);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  if (loading || !config) {
    return (
      <div className="flex items-center justify-center min-h-[380px] text-slate-500 gap-2 text-sm">
        <RefreshCw className="w-4 h-4 animate-spin text-emerald-700" />
        <span>Loading Mobile App (APK) Control Center...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Header Bar */}
      <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 text-white rounded-2xl p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-emerald-950 flex items-center justify-center shrink-0 shadow-sm">
            <Smartphone className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-black tracking-tight">Mobile App (APK) Control Center</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-400/20 text-emerald-100 border border-emerald-400/30">
                Same Backend &amp; Database
              </span>
            </div>
            <p className="text-xs text-emerald-100/90 mt-1">
              Manage the Agri-Mart Android APK ({config.packageId}) directly from this Admin Panel — zero separate backend required.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Status</span>
          </button>

          {apkStatus?.apkAvailable ? (
            <a
              href="/api/admin/mobile-app/download"
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-black inline-flex items-center gap-1.5 shadow-sm transition"
            >
              <Download className="w-4 h-4" />
              <span>Download APK ({apkStatus.apkSizeFormatted})</span>
            </a>
          ) : (
            <span className="px-3.5 py-2 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-100 text-xs font-bold inline-flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5" />
              <span>APK Compiling / Pending</span>
            </span>
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-emerald-950 text-xs font-black inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-bold flex items-center gap-2 border ${
            toast.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-rose-50 text-rose-900 border-rose-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Top Live Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>APK Package &amp; Version</span>
            <Smartphone className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-lg font-black text-slate-900">
            v{config.versionName} <span className="text-xs font-semibold text-slate-400">(Code {config.versionCode})</span>
          </div>
          <div className="text-[11px] font-mono text-emerald-700">{config.packageId}</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Compiled APK Binary</span>
            <Download className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-lg font-black text-slate-900">
            {apkStatus?.apkAvailable ? apkStatus.apkSizeFormatted : 'Not Built Yet'}
          </div>
          <div className="text-[11px] text-slate-500 truncate">
            {apkStatus?.apkAvailable
              ? `Ready: ${apkStatus.apkFileName}`
              : 'Waiting for Desktop APK build'}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Shared Database Sync</span>
            <Database className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-lg font-black text-slate-900">
            {metrics?.products || 0} Products · {metrics?.orders || 0} Orders
          </div>
          <div className="text-[11px] text-slate-500">
            {metrics?.popForms || 0} POP Forms · {metrics?.warehouses || 0} Warehouses
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Live App Status</span>
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-lg font-black text-slate-900">
            {config.maintenanceMode ? (
              <span className="text-amber-600">Maintenance Mode</span>
            ) : (
              <span className="text-emerald-700">Online &amp; Active</span>
            )}
          </div>
          <div className="text-[11px] text-slate-500">
            Force Update: <strong>{config.forceUpdate ? 'Enabled' : 'Off'}</strong>
          </div>
        </div>
      </div>

      {/* Main Configuration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Same Backend Server Configuration */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Server className="w-4 h-4 text-emerald-700" />
            <h2 className="text-sm font-black text-slate-900">
              Shared Backend Connection (Same Procedure &amp; DB)
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">App Display Name</label>
              <input
                type="text"
                value={config.appName}
                onChange={(e) => setConfig({ ...config, appName: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Android Package ID</label>
              <input
                type="text"
                value={config.packageId}
                onChange={(e) => setConfig({ ...config, packageId: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 font-mono focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Production Backend / Web App URL
              </label>
              <input
                type="url"
                value={config.serverUrl}
                onChange={(e) => setConfig({ ...config, serverUrl: e.target.value })}
                placeholder="https://www.agrimart.in"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Local / LAN Testing Server URL
              </label>
              <input
                type="url"
                value={config.localServerUrl}
                onChange={(e) => setConfig({ ...config, localServerUrl: e.target.value })}
                placeholder="http://192.168.1.x:3001"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Live Config Endpoint polled by APK on launch:{' '}
                <a
                  href="/api/mobile-config"
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono font-bold text-emerald-700 underline"
                >
                  /api/mobile-config
                </a>
              </p>
            </div>
          </div>
        </div>

        {/* 2. Version Control & Force Update */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Sparkles className="w-4 h-4 text-emerald-700" />
            <h2 className="text-sm font-black text-slate-900">
              APK Release &amp; Version Control
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Version Name</label>
              <input
                type="text"
                value={config.versionName}
                onChange={(e) => setConfig({ ...config, versionName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Version Code</label>
              <input
                type="number"
                min={1}
                value={config.versionCode}
                onChange={(e) => setConfig({ ...config, versionCode: Number(e.target.value) || 1 })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Min Supported</label>
              <input
                type="number"
                min={1}
                value={config.minSupportedVersionCode}
                onChange={(e) =>
                  setConfig({ ...config, minSupportedVersionCode: Number(e.target.value) || 1 })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <div>
              <span className="block text-xs font-bold text-slate-900">
                Require Force Update on Older APKs
              </span>
              <span className="block text-[11px] text-slate-500">
                Blocks APKs below Min Supported Version Code until updated.
              </span>
            </div>
            <input
              type="checkbox"
              checked={config.forceUpdate}
              onChange={(e) => setConfig({ ...config, forceUpdate: e.target.checked })}
              className="w-4 h-4 accent-emerald-700"
            />
          </label>

          <div className="text-xs">
            <label className="block font-bold text-slate-700 mb-1">Release Notes</label>
            <textarea
              rows={3}
              value={config.releaseNotes}
              onChange={(e) => setConfig({ ...config, releaseNotes: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* 3. Live Announcement & Maintenance Controls */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Bell className="w-4 h-4 text-emerald-700" />
            <h2 className="text-sm font-black text-slate-900">
              In-App Announcement &amp; Maintenance Mode
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 cursor-pointer">
              <div>
                <span className="block font-bold text-emerald-950">Show Announcement Banner in APK</span>
                <span className="block text-[11px] text-emerald-700">
                  Displayed on the APK launch screen without rebuilding the APK.
                </span>
              </div>
              <input
                type="checkbox"
                checked={config.announcementEnabled}
                onChange={(e) => setConfig({ ...config, announcementEnabled: e.target.checked })}
                className="w-4 h-4 accent-emerald-700"
              />
            </label>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Announcement Text</label>
              <input
                type="text"
                value={config.announcementBanner}
                onChange={(e) => setConfig({ ...config, announcementBanner: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <label className="flex items-center justify-between p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
              <div>
                <span className="block font-bold text-amber-950">Enable APK Maintenance Mode</span>
                <span className="block text-[11px] text-amber-800">
                  Temporarily pauses Android app access with the message below.
                </span>
              </div>
              <input
                type="checkbox"
                checked={config.maintenanceMode}
                onChange={(e) => setConfig({ ...config, maintenanceMode: e.target.checked })}
                className="w-4 h-4 accent-amber-600"
              />
            </label>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Maintenance Message</label>
              <textarea
                rows={2}
                value={config.maintenanceMessage}
                onChange={(e) => setConfig({ ...config, maintenanceMessage: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* 4. Mobile Portals Visibility & Desktop APK Folder Info */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Globe className="w-4 h-4 text-emerald-700" />
            <h2 className="text-sm font-black text-slate-900">
              Enabled Portals &amp; Desktop APK Folder
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {(
              [
                ['storefront', 'Customer Storefront & Cart'],
                ['packageOfPractice', 'Package of Practice AI Chat'],
                ['driver', 'Driver Delivery OTP Portal'],
                ['warehouse', 'Warehouse Operations Portal'],
                ['franchisee', 'Franchisee Partner Portal'],
              ] as [keyof EnabledPortals, string][]
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer"
              >
                <span className="font-semibold text-slate-800">{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(config.enabledPortals[key])}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      enabledPortals: {
                        ...config.enabledPortals,
                        [key]: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 accent-emerald-700"
                />
              </label>
            ))}
          </div>

          {/* Desktop Folder & One-Click Rebuild Info */}
          <div className="rounded-xl bg-slate-900 text-slate-100 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-amber-300">
                <FolderOpen className="w-4 h-4" />
                <span>Separate Desktop APK Project Folder</span>
              </div>
              <button
                type="button"
                onClick={copyBuildCommand}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedCmd ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedCmd ? 'Copied!' : 'Copy Build Cmd'}</span>
              </button>
            </div>
            <div className="font-mono text-[11px] text-slate-300 break-all">
              Folder: {apkStatus?.apkFolderPath || 'C:\\Users\\HP\\Desktop\\Agrimart APK'}
            </div>
            <div className="font-mono text-[11px] text-emerald-300 break-all">
              Output: {apkStatus?.apkPath || 'C:\\Users\\HP\\Desktop\\Agrimart APK\\output\\AgriMart-debug.apk'}
            </div>
            {apkStatus?.apkUpdatedAt && (
              <div className="text-[11px] text-slate-400">
                Last compiled: {new Date(apkStatus.apkUpdatedAt).toLocaleString('en-IN')}
              </div>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
