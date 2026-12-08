'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Truck,
  KeyRound,
  LogOut,
  RefreshCw,
  FileUp,
  CheckCircle2,
  XCircle,
  Package,
  MapPin,
  Phone,
  ShieldCheck,
  Wrench,
  Sprout,
  Upload,
  FileText,
  Users,
  UserPlus,
  CreditCard,
  Banknote,
  ExternalLink,
} from 'lucide-react';
import { WmsButton } from '@/components/wms/WmsButton';
import { WmsDialog } from '@/components/wms/WmsDialog';

type DriverTab = 'transfers' | 'customers' | 'drivers';

const SESSION_KEY = 'agrimart_driver_session_v1';

export default function DriverDeliveryPortalPage() {
  const [driverSession, setDriverSession] = useState<{
    driver: { id: string; name: string; phone: string; licenseNo: string; vehicleNo: string; loginId: string };
    warehouse: { id: string; name: string; code: string; address: string };
  } | null>(null);

  const [portalState, setPortalState] = useState<{
    assignedTransfers: { transfer: any; group: any }[];
    assignedOrders: any[];
    nearbyOrders?: any[];
    assignedRentals: any[];
    assignedServices: any[];
    allDrivers?: any[];
  } | null>(null);
  const [billModal, setBillModal] = useState<any | null>(null);
  const [driverForm, setDriverForm] = useState({
    driverId: '',
    name: '',
    phone: '',
    address: '',
    vehicleNo: '',
    licenseNo: '',
    loginId: '',
    password: '',
  });
  const [driverRegOtp, setDriverRegOtp] = useState<string | null>(null);
  const [driverRegOtpInput, setDriverRegOtpInput] = useState('');
  const [createdDriverCreds, setCreatedDriverCreds] = useState<{ loginId: string; phone: string; password: string } | null>(null);
  const [savingDriver, setSavingDriver] = useState(false);

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [loadingState, setLoadingState] = useState(false);
  const [activeTab, setActiveTab] = useState<DriverTab>('transfers');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Job 1 Modal: Upload Signed Challan Copy
  const [challanUploadModal, setChallanUploadModal] = useState<{ transfer: any; group: any } | null>(null);
  const [signedFileName, setSignedFileName] = useState('');
  const [receivedByName, setReceivedByName] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Job 2 Modal: Enter Customer 6-Digit OTP
  const [otpModal, setOtpModal] = useState<{
    taskType: 'ORDER' | 'RENTAL' | 'SERVICE';
    id: string;
    refNumber: string;
    customerName: string;
    subtitle: string;
    customerOtpCode?: string;
  } | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [triggeredOtp, setTriggeredOtp] = useState<string | null>(null);
  const [triggeringOtp, setTriggeringOtp] = useState(false);

  const notify = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const loadDriverState = useCallback(async (driverId: string, warehouseId?: string) => {
    setLoadingState(true);
    try {
      const qs = new URLSearchParams({ driverId });
      if (warehouseId) qs.set('warehouseId', warehouseId);
      const res = await fetch(`/api/driver/portal?${qs.toString()}`);
      const json = await res.json();
      if (!json.success) {
        notify('err', json.error || 'Failed to load driver trips');
        return;
      }
      setDriverSession({ driver: json.driver, warehouse: json.warehouse });
      setPortalState({
        assignedTransfers: json.assignedTransfers || [],
        assignedOrders: json.assignedOrders || [],
        assignedRentals: json.assignedRentals || [],
        assignedServices: json.assignedServices || [],
      });
    } catch (err: any) {
      notify('err', err.message || 'Network error');
    } finally {
      setLoadingState(false);
    }
  }, []);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.driverId) {
          loadDriverState(parsed.driverId, parsed.warehouseId);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [loadDriverState]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      const res = await fetch('/api/driver/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'LOGIN', loginId: loginId.trim(), password }),
      });
      const json = await res.json();
      if (!json.success) {
        notify('err', json.error || 'Invalid Driver credentials');
        return;
      }
      setDriverSession({ driver: json.driver, warehouse: json.warehouse });
      setPortalState({
        assignedTransfers: json.assignedTransfers || [],
        assignedOrders: json.assignedOrders || [],
        assignedRentals: json.assignedRentals || [],
        assignedServices: json.assignedServices || [],
      });
      try {
        window.sessionStorage.setItem(
          SESSION_KEY,
          JSON.stringify({ driverId: json.driver.id, warehouseId: json.warehouse.id })
        );
      } catch {
        // ignore
      }
      notify('ok', json.message || `Signed in as ${json.driver.name}`);
    } catch (err: any) {
      notify('err', err.message || 'Sign in failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = () => {
    setDriverSession(null);
    setPortalState(null);
    setPassword('');
    try {
      window.sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const submitSignedChallan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverSession || !challanUploadModal) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/driver/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DRIVER_UPLOAD_SIGNED_CHALLAN',
          driverId: driverSession.driver.id,
          transferId: challanUploadModal.transfer.id,
          groupId: challanUploadModal.group.id,
          signedCopyAttachment: signedFileName.trim(),
          receivedByName: receivedByName.trim(),
          notes: deliveryNotes.trim(),
        }),
      });
      const json = await res.json();
      if (!json.success) {
        notify('err', json.error || 'Upload failed');
        return;
      }
      notify('ok', json.message || 'Signed challan uploaded and delivery confirmed.');
      setChallanUploadModal(null);
      await loadDriverState(driverSession.driver.id, driverSession.warehouse.id);
    } catch (err: any) {
      notify('err', err.message || 'Network error');
    } finally {
      setSubmitting(false);
    }
  };

  const triggerCustomerOtp = async () => {
    if (!driverSession || !otpModal) return;
    setTriggeringOtp(true);
    try {
      const res = await fetch('/api/driver/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'TRIGGER_CUSTOMER_OTP',
          driverId: driverSession.driver.id,
          taskType: otpModal.taskType,
          orderId: otpModal.id,
          taskId: otpModal.id,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        notify('err', json.error || 'Failed to trigger OTP');
        return;
      }
      setTriggeredOtp(String(json.otpCode || ''));
      notify('ok', json.message || 'OTP sent to customer account!');
    } catch (err: any) {
      notify('err', err.message || 'Network error');
    } finally {
      setTriggeringOtp(false);
    }
  };

  const triggerCustomerOtpDirect = async (taskType: 'ORDER' | 'RENTAL' | 'SERVICE', id: string, refNumber: string, customerName: string, subtitle: string) => {
    if (!driverSession) return;
    setOtpInput('');
    setTriggeredOtp(null);
    setOtpModal({ taskType, id, refNumber, customerName, subtitle });
    setTriggeringOtp(true);
    try {
      const res = await fetch('/api/driver/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'TRIGGER_CUSTOMER_OTP',
          driverId: driverSession.driver.id,
          taskType,
          orderId: id,
          taskId: id,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        notify('err', json.error || 'Failed to trigger OTP');
        return;
      }
      setTriggeredOtp(String(json.otpCode || ''));
      notify('ok', json.message || 'OTP sent to customer account!');
    } catch (err: any) {
      notify('err', err.message || 'Network error');
    } finally {
      setTriggeringOtp(false);
    }
  };

  const handleClaimNearbyOrder = async (orderId: string) => {
    if (!driverSession) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/driver/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CLAIM_NEARBY_ORDER',
          driverId: driverSession.driver.id,
          orderId,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        notify('err', json.error || 'Could not claim order');
        return;
      }
      notify('ok', json.message || 'Order assigned to you!');
      await loadDriverState(driverSession.driver.id, driverSession.warehouse.id);
    } catch (err: any) {
      notify('err', err.message || 'Network error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateDriverRegOtp = async () => {
    setSavingDriver(true);
    setCreatedDriverCreds(null);
    try {
      const res = await fetch('/api/driver/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'GENERATE_DRIVER_REG_OTP',
          name: driverForm.name,
          phone: driverForm.phone,
          address: driverForm.address,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        notify('err', json.error || 'Could not generate OTP');
        return;
      }
      setDriverRegOtp(String(json.otpCode || ''));
      setDriverRegOtpInput('');
      notify('ok', json.message || 'OTP generated!');
    } catch (err: any) {
      notify('err', err.message || 'Network error');
    } finally {
      setSavingDriver(false);
    }
  };

  const handleDeleteDriver = async (targetDriverId: string) => {
    if (!driverSession) return;
    setSavingDriver(true);
    try {
      const res = await fetch('/api/driver/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DELETE_DRIVER',
          driverId: targetDriverId,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        notify('err', json.error || 'Could not remove driver');
        return;
      }
      notify('ok', 'Driver removed.');
      await loadDriverState(driverSession.driver.id, driverSession.warehouse.id);
    } catch (err: any) {
      notify('err', err.message || 'Network error');
    } finally {
      setSavingDriver(false);
    }
  };

  const handleSaveDriverCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverSession) return;
    if (!driverForm.driverId) {
      if (!driverRegOtp || driverRegOtpInput.trim() !== driverRegOtp) {
        notify('err', 'Please click Generate OTP and enter the 6-digit OTP first.');
        return;
      }
    }
    setSavingDriver(true);
    try {
      const res = await fetch('/api/driver/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SAVE_DRIVER_CREDENTIALS',
          warehouseId: driverSession.warehouse.id,
          autoGenerate: !driverForm.driverId,
          ...driverForm,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        notify('err', json.error || 'Failed to save driver credentials');
        return;
      }
      notify('ok', json.message || 'Driver credentials created!');
      if (json.credentials) setCreatedDriverCreds(json.credentials);
      setDriverRegOtp(null);
      setDriverRegOtpInput('');
      setDriverForm({ driverId: '', name: '', phone: '', address: '', vehicleNo: '', licenseNo: '', loginId: '', password: '' });
      await loadDriverState(driverSession.driver.id, driverSession.warehouse.id);
    } catch (err: any) {
      notify('err', err.message || 'Network error');
    } finally {
      setSavingDriver(false);
    }
  };

  const submitCustomerOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverSession || !otpModal) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/driver/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DRIVER_VERIFY_CUSTOMER_OTP',
          driverId: driverSession.driver.id,
          taskType: otpModal.taskType,
          orderId: otpModal.id,
          taskId: otpModal.id,
          otpCode: otpInput.trim(),
        }),
      });
      const json = await res.json();
      if (!json.success) {
        notify('err', json.error || 'OTP verification failed');
        return;
      }
      notify('ok', json.message || 'Customer OTP verified — marked Delivered!');
      setOtpModal(null);
      setOtpInput('');
      await loadDriverState(driverSession.driver.id, driverSession.warehouse.id);
    } catch (err: any) {
      notify('err', err.message || 'Network error');
    } finally {
      setSubmitting(false);
    }
  };

  // ==================== LOGIN SCREEN (NO QUICK-LOGIN BUTTONS) ====================
  if (!driverSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        {toast && (
          <div
            role="status"
            className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl border shadow-lg text-xs font-medium flex items-center gap-2 ${
              toast.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {toast.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <XCircle className="w-4 h-4 text-rose-600" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        <div className="w-full max-w-md bg-white border border-slate-200/90 rounded-2xl shadow-sm p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">Driver Delivery Portal</h1>
              <p className="text-xs text-slate-500">
                Sign in with your Warehouse Driver ID &amp; Password
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4 text-xs">
            <div>
              <label htmlFor="drv-login-id" className="block font-semibold text-slate-700 mb-1">
                Driver Login ID or Registered Mobile
              </label>
              <input
                id="drv-login-id"
                type="text"
                required
                autoComplete="username"
                autoCorrect="off"
                spellCheck={false}
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="Enter your Login ID or 10-digit mobile"
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-800 bg-slate-50/50 focus:bg-white focus:border-emerald-500 outline-none"
              />
            </div>

            <div>
              <label htmlFor="drv-login-pwd" className="block font-semibold text-slate-700 mb-1">
                Password
              </label>
              <input
                id="drv-login-pwd"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-800 bg-slate-50/50 focus:bg-white focus:border-emerald-500 outline-none"
              />
            </div>

            <WmsButton
              type="submit"
              variant="primary"
              size="md"
              loading={authLoading}
              className="w-full py-2.5"
              icon={<KeyRound className="w-4 h-4" />}
            >
              Sign In to Driver Portal
            </WmsButton>
          </form>

          <p className="text-[11px] text-slate-400 text-center pt-1">
            Credentials are created by your Warehouse Manager under Locations &amp; Drivers.
          </p>
        </div>
      </div>
    );
  }

  // ==================== AUTHENTICATED DRIVER DASHBOARD ====================
  const transfers = portalState?.assignedTransfers || [];
  const orders = portalState?.assignedOrders || [];
  const rentals = portalState?.assignedRentals || [];
  const services = portalState?.assignedServices || [];

  const pendingTransferCount = transfers.filter(({ group }) => group.status !== 'RECEIVED').length;
  const pendingCustomerCount =
    orders.filter((o) => o.fulfillment?.status !== 'DELIVERED').length +
    rentals.filter((r) => !['DELIVERED', 'COMPLETED'].includes(r.status)).length +
    services.filter((s) => s.status !== 'COMPLETED').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-4 sm:p-6">
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl border shadow-lg text-xs font-medium flex items-center gap-2 ${
            toast.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {toast.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-600" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="max-w-5xl mx-auto space-y-4">
        {/* Clean Modern Driver Header */}
        <header className="bg-white border border-slate-200/80 rounded-2xl shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">{driverSession.driver.name}</h1>
              <p className="text-xs text-slate-500">
                {driverSession.warehouse.name} • Vehicle{' '}
                <span className="font-mono font-semibold text-slate-700">
                  {driverSession.driver.vehicleNo || 'Assigned Fleet'}
                </span>{' '}
                • {driverSession.driver.phone}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <WmsButton
              variant="secondary"
              size="sm"
              loading={loadingState}
              onClick={() => loadDriverState(driverSession.driver.id, driverSession.warehouse.id)}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Refresh Trips
            </WmsButton>
            <WmsButton
              variant="danger"
              size="sm"
              onClick={handleSignOut}
              icon={<LogOut className="w-3.5 h-3.5" />}
            >
              Sign Out
            </WmsButton>
          </div>
        </header>

        {/* Driver Dashboard Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-200/80 rounded-xl p-3 shadow-2xs">
            <div className="text-[11px] font-medium text-slate-500">Pending Deliveries</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{pendingCustomerCount}</div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-xl p-3 shadow-2xs">
            <div className="text-[11px] font-medium text-slate-500">Completed Deliveries</div>
            <div className="text-xl font-bold text-emerald-700 mt-0.5">
              {orders.filter((o) => o.fulfillment?.status === 'DELIVERED').length}
            </div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-xl p-3 shadow-2xs">
            <div className="text-[11px] font-medium text-slate-500">COD to Collect</div>
            <div className="text-xl font-bold text-amber-700 mt-0.5">
              ₹
              {orders
                .filter(
                  (o) =>
                    o.fulfillment?.status !== 'DELIVERED' &&
                    String(o.paymentMethod || '').toUpperCase() === 'COD'
                )
                .reduce((s, o) => s + Number(o.totalAmount || 0), 0)
                .toLocaleString('en-IN')}
            </div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-xl p-3 shadow-2xs">
            <div className="text-[11px] font-medium text-slate-500">Stock Transfers</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{pendingTransferCount}</div>
          </div>
        </div>

        {/* Driver Portal Tab Switcher */}
        <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs p-1.5 grid grid-cols-1 sm:grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('transfers')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'transfers' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileUp className="w-4 h-4" />
            <span>1. Stock Transfers — Upload Signed Challan</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === 'transfers' ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {pendingTransferCount} pending
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('customers')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'customers' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>2. Customer Deliveries — Verify OTP</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === 'customers' ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {pendingCustomerCount} pending
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('drivers')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'drivers' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>3. Drivers &amp; Credentials</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700">
              {(portalState?.allDrivers || []).length}
            </span>
          </button>
        </div>

        {/* JOB 1: WH -> WH / FRANCHISEE STOCK TRANSFER TRIPS */}
        {activeTab === 'transfers' && (
          <div className="space-y-3">
            {transfers.length === 0 ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-10 text-center space-y-1.5">
                <Truck className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">No Stock Transfer Trips Assigned</p>
                <p className="text-xs text-slate-500">
                  When your warehouse dispatches a WH → WH or Franchisee stock transfer with you as driver, it will appear here.
                </p>
              </div>
            ) : (
              transfers.map(({ transfer, group }) => {
                const isDone = group.status === 'RECEIVED';
                const canUpload = ['IN_TRANSIT', 'PENDING_SIGNED_COPY', 'PARTIAL_RECEIPT'].includes(group.status);
                return (
                  <div
                    key={group.id}
                    className="bg-white border border-slate-200/80 rounded-2xl shadow-xs p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-slate-900">
                            {transfer.transferNumber}
                          </span>
                          {group.challan?.challanNumber && (
                            <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                              Challan: {group.challan.challanNumber}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isDone
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {isDone ? 'DELIVERED & STOCK CLEARED' : group.status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>
                            <strong>{transfer.sourceWarehouseName}</strong> →{' '}
                            <strong className="text-slate-900">{group.destinationName}</strong> ({group.destinationKind})
                          </span>
                        </div>
                      </div>

                      <div>
                        {canUpload && (
                          <WmsButton
                            variant="success"
                            size="md"
                            icon={<Upload className="w-3.5 h-3.5" />}
                            onClick={() => {
                              setSignedFileName('');
                              setReceivedByName(group.destinationName || '');
                              setDeliveryNotes('');
                              setChallanUploadModal({ transfer, group });
                            }}
                          >
                            Upload Received Signed Challan
                          </WmsButton>
                        )}
                        {group.status === 'PREPARED' && (
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-medium">
                            Awaiting Pickup OTP Gate-Out at Source Hub
                          </span>
                        )}
                        {isDone && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Signed Copy: {group.challan?.signedCopyAttachment || 'Uploaded'}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                      {(group.items || []).map((it: any) => (
                        <span
                          key={it.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-700"
                        >
                          <Package className="w-3 h-3 text-slate-400" />
                          <span className="font-medium">{it.productName}</span>
                          <span className="text-slate-400">({it.variantName})</span>
                          <strong className="text-slate-900">× {it.packedQty || it.requestedQty}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* JOB 2: DIRECT-TO-CUSTOMER DELIVERIES (ORDERS / RENTALS / SERVICES) */}
        {activeTab === 'customers' && (
          <div className="space-y-4">
            {orders.length === 0 && rentals.length === 0 && services.length === 0 ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-10 text-center space-y-1.5">
                <ShieldCheck className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">No Customer Deliveries Assigned</p>
                <p className="text-xs text-slate-500">
                  Direct customer orders, rental equipment deliveries, and service dispatches assigned to you will appear here.
                </p>
              </div>
            ) : (
              <>
                {/* E-Commerce Customer Orders */}
                {orders.map((o: any) => {
                  const ful = o.fulfillment;
                  const isDelivered = ful?.status === 'DELIVERED';
                  return (
                    <div
                      key={o.id}
                      className="bg-white border border-slate-200/80 rounded-2xl shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 text-[10px] font-bold">
                            PRODUCT ORDER
                          </span>
                          <span className="font-mono text-sm font-bold text-slate-900">#{o.orderNumber}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isDelivered
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {ful?.status || o.status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-700 font-semibold">
                          {o.shippingAddress?.fullName || 'Customer'}{' '}
                          {o.shippingAddress?.mobile && (
                            <span className="font-mono font-normal text-slate-500 ml-1.5 inline-flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {o.shippingAddress.mobile}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">
                          {o.shippingAddress?.addressLine}
                          {o.shippingAddress?.district ? `, ${o.shippingAddress.district}` : ''}
                          {o.shippingAddress?.pincode ? ` — ${o.shippingAddress.pincode}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {(o.items || []).map((it: any) => `${it.productName} × ${it.quantity}`).join(', ')}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                              String(o.paymentMethod || '').toUpperCase() === 'COD'
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            }`}
                          >
                            {String(o.paymentMethod || '').toUpperCase() === 'COD' ? (
                              <Banknote className="w-3 h-3" />
                            ) : (
                              <CreditCard className="w-3 h-3" />
                            )}
                            {String(o.paymentMethod || '').toUpperCase() === 'COD'
                              ? `Cash on Delivery — Collect ₹${Number(o.totalAmount || 0).toLocaleString('en-IN')}`
                              : `Paid via ${
                                  String(o.paymentMethod || '').toUpperCase() === 'UPI'
                                    ? 'Google Pay / UPI'
                                    : o.paymentMethod || 'Online'
                                } • ₹${Number(o.totalAmount || 0).toLocaleString('en-IN')}`}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 flex flex-wrap items-center gap-2">
                        <WmsButton
                          variant="secondary"
                          size="sm"
                          icon={<FileText className="w-3.5 h-3.5" />}
                          onClick={() => setBillModal(o)}
                        >
                          View Bill
                        </WmsButton>
                        {isDelivered ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                            <CheckCircle2 className="w-4 h-4" /> Delivered ({ful.deliveryReceiptNumber || 'OTP Verified'})
                          </span>
                        ) : (
                          <>
                            <WmsButton
                              variant="primary"
                              size="sm"
                              icon={<KeyRound className="w-3.5 h-3.5" />}
                              onClick={() =>
                                triggerCustomerOtpDirect(
                                  'ORDER',
                                  o.id,
                                  `#${o.orderNumber}`,
                                  o.shippingAddress?.fullName || 'Customer',
                                  'Ask the customer for their 6-digit Delivery OTP to confirm handover.'
                                )
                              }
                            >
                              Trigger OTP
                            </WmsButton>
                            <WmsButton
                              variant="success"
                              size="sm"
                              icon={<ShieldCheck className="w-3.5 h-3.5" />}
                              onClick={() => {
                                setOtpInput('');
                                setTriggeredOtp(null);
                                setOtpModal({
                                  taskType: 'ORDER',
                                  id: o.id,
                                  refNumber: `#${o.orderNumber}`,
                                  customerName: o.shippingAddress?.fullName || 'Customer',
                                  subtitle: 'Ask the customer for their 6-digit Delivery OTP to confirm handover.',
                                  customerOtpCode: o.fulfillment?.customerOtpCode,
                                });
                              }}
                            >
                              Enter OTP
                            </WmsButton>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Rental Product Deliveries */}
                {rentals.map((rb: any) => {
                  const isDelivered = rb.status === 'DELIVERED' || rb.status === 'COMPLETED';
                  return (
                    <div
                      key={rb.id}
                      className="bg-white border border-slate-200/80 rounded-2xl shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 text-[10px] font-bold">
                            <Wrench className="w-3 h-3" /> RENT PRODUCT
                          </span>
                          <span className="font-mono text-sm font-bold text-slate-900">
                            {rb.bookingNumber || rb.id}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                            {rb.status}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-800">
                          {rb.equipmentName || rb.productName || 'Rental Equipment'} — {rb.customerName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {rb.customerPhone || ''} {rb.deliveryAddress ? `• ${rb.deliveryAddress}` : ''}
                        </div>
                      </div>
                      <div className="shrink-0">
                        {isDelivered ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                            <CheckCircle2 className="w-4 h-4" /> Delivered
                          </span>
                        ) : (
                          <WmsButton
                            variant="success"
                            size="md"
                            icon={<ShieldCheck className="w-4 h-4" />}
                            onClick={() => {
                              setOtpInput('');
                              setTriggeredOtp(null);
                              setOtpModal({
                                taskType: 'RENTAL',
                                id: rb.id,
                                refNumber: rb.bookingNumber || rb.id,
                                customerName: rb.customerName || 'Customer',
                                subtitle: 'Enter the customer 6-digit Rental Handover OTP to mark equipment delivered.',
                                customerOtpCode: rb.customerOtpCode,
                              });
                            }}
                          >
                            Enter Customer OTP
                          </WmsButton>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Rent Service Dispatches */}
                {services.map((sr: any) => {
                  const isDone = sr.status === 'COMPLETED';
                  return (
                    <div
                      key={sr.id}
                      className="bg-white border border-slate-200/80 rounded-2xl shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 text-[10px] font-bold">
                            <Sprout className="w-3 h-3" /> RENT SERVICE
                          </span>
                          <span className="font-mono text-sm font-bold text-slate-900">
                            {sr.requestNumber || sr.id}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                            {sr.status}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-800">
                          {sr.serviceName || sr.serviceType || 'Field Service'} — {sr.farmerName || sr.customerName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {sr.phone || sr.customerPhone || ''} {sr.village ? `• ${sr.village}` : ''}
                        </div>
                      </div>
                      <div className="shrink-0">
                        {isDone ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                            <CheckCircle2 className="w-4 h-4" /> Completed
                          </span>
                        ) : (
                          <WmsButton
                            variant="success"
                            size="md"
                            icon={<ShieldCheck className="w-4 h-4" />}
                            onClick={() => {
                              setOtpInput('');
                              setTriggeredOtp(null);
                              setOtpModal({
                                taskType: 'SERVICE',
                                id: sr.id,
                                refNumber: sr.requestNumber || sr.id,
                                customerName: sr.farmerName || sr.customerName || 'Farmer',
                                subtitle: 'Enter the 6-digit Customer OTP after finishing the service.',
                                customerOtpCode: sr.customerOtpCode,
                              });
                            }}
                          >
                            Enter Customer OTP
                          </WmsButton>
                        )}
                      </div>
                    </div>
                  );
                })}
                {/* Nearby Unassigned Orders Near Driver's Hub */}
                {Array.isArray(portalState?.nearbyOrders) && portalState!.nearbyOrders!.length > 0 && (
                  <div className="pt-4 space-y-2.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600" /> Nearby Orders Available to Deliver ({portalState!.nearbyOrders!.length})
                    </div>
                    {portalState!.nearbyOrders!.map((no: any) => (
                      <div
                        key={`near-${no.id}`}
                        className="bg-emerald-50/40 border border-emerald-200 rounded-2xl shadow-2xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              NEARBY ORDER
                            </span>
                            <span className="font-mono text-sm font-bold text-slate-900">#{no.orderNumber}</span>
                            <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 text-[10px] font-bold">
                              ₹{Number(no.totalAmount || 0).toLocaleString('en-IN')} ({String(no.paymentMethod || 'UPI').toUpperCase()})
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-slate-800">
                            {no.shippingAddress?.fullName || 'Customer'}{' '}
                            {no.shippingAddress?.mobile ? `• ${no.shippingAddress.mobile}` : ''}
                          </div>
                          <div className="text-xs text-slate-500">
                            {no.shippingAddress?.addressLine}
                            {no.shippingAddress?.district ? `, ${no.shippingAddress.district}` : ''}
                            {no.shippingAddress?.pincode ? ` — ${no.shippingAddress.pincode}` : ''}
                          </div>
                        </div>
                        <div className="shrink-0 flex items-center gap-2">
                          <WmsButton
                            variant="secondary"
                            size="sm"
                            icon={<FileText className="w-3.5 h-3.5" />}
                            onClick={() => setBillModal(no)}
                          >
                            View Bill
                          </WmsButton>
                          <WmsButton
                            variant="success"
                            size="sm"
                            loading={submitting}
                            onClick={() => handleClaimNearbyOrder(no.id)}
                          >
                            Accept &amp; Deliver
                          </WmsButton>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Modal 1: Upload Received Signed Challan Copy */}
      <WmsDialog
        open={Boolean(challanUploadModal)}
        onClose={() => setChallanUploadModal(null)}
        title={
          challanUploadModal
            ? `Upload Signed Challan — ${challanUploadModal.transfer.transferNumber}`
            : 'Upload Signed Challan'
        }
        subtitle={
          challanUploadModal
            ? `Destination: ${challanUploadModal.group.destinationName} • Credits destination stock & clears your custody`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        {challanUploadModal && (
          <form onSubmit={submitSignedChallan} className="space-y-3">
            <div>
              <label htmlFor="pod-file" className="block font-semibold text-slate-700 mb-1">
                Photo / PDF of Receiver-Signed Challan Copy *
              </label>
              <input
                id="pod-file"
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setSignedFileName(file.name);
                }}
                className="w-full text-xs border border-slate-200 rounded-lg p-2 bg-slate-50"
              />
              <input
                type="text"
                required
                value={signedFileName}
                onChange={(e) => setSignedFileName(e.target.value)}
                placeholder="Or enter scanned filename / POD reference (e.g. challan-signed.jpg)"
                className="w-full mt-2 border border-slate-200 rounded-lg px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label htmlFor="pod-recv" className="block font-semibold text-slate-700 mb-1">
                Received By (Warehouse / Franchisee Staff Name) *
              </label>
              <input
                id="pod-recv"
                required
                value={receivedByName}
                onChange={(e) => setReceivedByName(e.target.value)}
                placeholder="Name of receiver who signed the challan"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label htmlFor="pod-notes" className="block font-semibold text-slate-700 mb-1">
                Delivery Notes (Optional)
              </label>
              <input
                id="pod-notes"
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                placeholder="e.g. Handed over intact at gate"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <WmsButton type="button" onClick={() => setChallanUploadModal(null)}>
                Cancel
              </WmsButton>
              <WmsButton type="submit" variant="success" loading={submitting} icon={<Upload className="w-3.5 h-3.5" />}>
                Confirm Delivery &amp; Clear Stock
              </WmsButton>
            </div>
          </form>
        )}
      </WmsDialog>

        {/* JOB 3: DRIVERS & CREDENTIALS DASHBOARD */}
        {activeTab === 'drivers' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-600" /> Registered Drivers &amp; Login IDs
                </h2>
                <span className="text-[11px] text-slate-500">
                  {(portalState?.allDrivers || []).length} driver(s)
                </span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {(portalState?.allDrivers || []).map((drv: any) => (
                  <div key={drv.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50">
                    <div>
                      <div className="font-bold text-slate-900">{drv.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {drv.warehouseName} • {drv.phone} • Vehicle: <span className="font-mono">{drv.vehicleNo || '—'}</span>
                        {drv.licenseNo ? ` • Lic: ${drv.licenseNo}` : ''}
                      </div>
                      <div className="text-[11px] text-emerald-800 font-mono mt-0.5">
                        Phone Login: <strong>{drv.phone}</strong> • Alt ID: <strong>{drv.loginId || drv.phone}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <WmsButton
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setDriverForm({
                            driverId: drv.id,
                            name: drv.name || '',
                            phone: drv.phone || '',
                            address: drv.address || '',
                            vehicleNo: drv.vehicleNo || '',
                            licenseNo: drv.licenseNo || '',
                            loginId: drv.loginId || '',
                            password: '',
                          })
                        }
                      >
                        Edit
                      </WmsButton>
                      {drv.id !== driverSession.driver.id && (
                        <WmsButton
                          variant="danger"
                          size="sm"
                          onClick={() => handleDeleteDriver(drv.id)}
                        >
                          Remove
                        </WmsButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleSaveDriverCredentials}
              className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl shadow-xs p-4 space-y-3 text-xs h-fit"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-emerald-600" />
                  {driverForm.driverId ? 'Edit Driver & Login Credentials' : 'Add Driver & Assign Email Login'}
                </h3>
                {driverForm.driverId && (
                  <button
                    type="button"
                    onClick={() => {
                      setDriverRegOtp(null);
                      setDriverRegOtpInput('');
                      setDriverForm({ driverId: '', name: '', phone: '', address: '', vehicleNo: '', licenseNo: '', loginId: '', password: '' });
                    }}
                    className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
              {createdDriverCreds && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1 text-xs">
                  <div className="font-bold text-emerald-900">Driver Credentials Created — Share with Driver:</div>
                  <div className="font-mono text-emerald-800">
                    Phone / Login ID: <strong>{createdDriverCreds.phone}</strong>
                  </div>
                  <div className="font-mono text-emerald-800">
                    Password: <strong>{createdDriverCreds.password}</strong>
                  </div>
                </div>
              )}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Driver Full Name *</label>
                <input
                  type="text"
                  required
                  value={driverForm.name}
                  onChange={(e) => setDriverForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Ramesh Naik"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Address *</label>
                <input
                  type="text"
                  required={!driverForm.driverId}
                  value={driverForm.address}
                  onChange={(e) => setDriverForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="e.g. Hubballi, Karnataka"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:border-emerald-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone Number (Login) *</label>
                  <input
                    type="text"
                    required
                    value={driverForm.phone}
                    onChange={(e) => setDriverForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="9845071234"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Vehicle Number</label>
                  <input
                    type="text"
                    value={driverForm.vehicleNo}
                    onChange={(e) => setDriverForm((p) => ({ ...p, vehicleNo: e.target.value }))}
                    placeholder="KA-25-AB-4421"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
              {!driverForm.driverId && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-700">Phone Verification OTP</span>
                    <button
                      type="button"
                      disabled={savingDriver}
                      onClick={handleGenerateDriverRegOtp}
                      className="px-2.5 py-1 rounded bg-[#2489c5] hover:bg-[#1f72a3] text-white font-semibold text-[11px] cursor-pointer disabled:opacity-60"
                    >
                      Generate OTP
                    </button>
                  </div>
                  {driverRegOtp && (
                    <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
                      <span>
                        Generated OTP: <strong className="font-mono text-sm tracking-widest text-emerald-900">{driverRegOtp}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setDriverRegOtpInput(driverRegOtp)}
                        className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-semibold cursor-pointer"
                      >
                        Use OTP
                      </button>
                    </div>
                  )}
                  <input
                    type="text"
                    maxLength={6}
                    value={driverRegOtpInput}
                    onChange={(e) => setDriverRegOtpInput(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="Enter 6-digit OTP to auto-create credentials"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono text-center tracking-widest outline-none focus:border-emerald-600"
                  />
                </div>
              )}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Driving License No</label>
                <input
                  type="text"
                  value={driverForm.licenseNo}
                  onChange={(e) => setDriverForm((p) => ({ ...p, licenseNo: e.target.value }))}
                  placeholder="DL-KA25-2021-00912"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Assigned Email / Alt Login ID <span className="text-slate-400 font-normal">(Optional — defaults to Phone)</span>
                </label>
                <input
                  type="text"
                  value={driverForm.loginId}
                  onChange={(e) => setDriverForm((p) => ({ ...p, loginId: e.target.value }))}
                  placeholder="driver.name@agrimart.in or leave blank for Phone login"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Portal Password {driverForm.driverId ? '(leave blank to keep current)' : '(default: driver@123)'}
                </label>
                <input
                  type="text"
                  value={driverForm.password}
                  onChange={(e) => setDriverForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="driver@123"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono outline-none focus:border-emerald-600"
                />
              </div>
              <WmsButton type="submit" variant="success" loading={savingDriver} className="w-full justify-center">
                {driverForm.driverId ? 'Update Driver & Credentials' : 'Create Driver & Assign Email Login'}
              </WmsButton>
            </form>
          </div>
        )}

      {/* Modal: Driver Order Bill Preview (Matches Billing System + Payment Mode) */}
      <WmsDialog
        open={Boolean(billModal)}
        onClose={() => setBillModal(null)}
        title={billModal ? `Order Bill — #${billModal.orderNumber}` : 'Order Bill'}
        subtitle={billModal ? `Customer: ${billModal.shippingAddress?.fullName || 'Customer'} (${billModal.shippingAddress?.mobile || ''})` : ''}
        maxWidthClass="max-w-lg"
      >
        {billModal && (
          <div className="space-y-3 text-xs">
            <div
              className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                String(billModal.paymentMethod || '').toUpperCase() === 'COD'
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-950'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {String(billModal.paymentMethod || '').toUpperCase() === 'COD' ? (
                  <Banknote className="w-4 h-4 text-amber-700 shrink-0" />
                ) : (
                  <CreditCard className="w-4 h-4 text-emerald-700 shrink-0" />
                )}
                <span>
                  Payment Mode:{' '}
                  {String(billModal.paymentMethod || '').toUpperCase() === 'COD'
                    ? 'Cash on Delivery (COD)'
                    : String(billModal.paymentMethod || '').toUpperCase() === 'UPI'
                    ? 'Google Pay / UPI'
                    : String(billModal.paymentMethod || '').toUpperCase() === 'CARD'
                    ? 'Credit / Debit Card'
                    : billModal.paymentMethod || 'Online Payment'}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded bg-white border text-[10px] font-extrabold uppercase">
                {String(billModal.paymentMethod || '').toUpperCase() === 'COD'
                  ? `Collect ₹${Number(billModal.totalAmount || 0).toLocaleString('en-IN')}`
                  : billModal.paymentStatus || 'PAID'}
              </span>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-200 font-bold text-slate-800">
                Order Items ({(billModal.items || []).length})
              </div>
              <div className="p-3.5 space-y-2.5 divide-y divide-slate-100">
                {(billModal.items || []).map((it: any, idx: number) => (
                  <div key={it.id || idx} className={idx > 0 ? 'pt-2.5 flex justify-between gap-2' : 'flex justify-between gap-2'}>
                    <div>
                      <div className="font-bold text-slate-900">{it.productName}</div>
                      <div className="text-[11px] text-slate-500">
                        SKU: {it.sku || 'AGRI-ITEM'}
                        {it.variantTitle ? ` • ${it.variantTitle}` : ''}
                      </div>
                      {Array.isArray(it.specifications) && it.specifications.length > 0 && (
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          {it.specifications.map((s: any) => `${s.label}: ${s.value}`).join(' • ')}
                        </div>
                      )}
                      {it.discountName && (
                        <div className="text-[10px] font-semibold text-emerald-700 mt-0.5">
                          Discount: {it.discountName}
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-bold text-slate-900">
                        ₹{Number(it.totalPrice ?? (it.originalUnitPrice ?? it.unitPrice ?? 0) * (it.quantity || 1)).toLocaleString('en-IN')}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {it.quantity || 1} × ₹{Number(it.originalUnitPrice ?? it.unitPrice ?? 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="bg-slate-50/60 border-t border-slate-200 px-3.5 py-3 space-y-1 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>₹{Number(billModal.subtotalAmount || 0).toLocaleString('en-IN')}</span>
                </div>
                {Number(billModal.discountAmount || 0) > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Discount</span>
                    <span>-₹{Number(billModal.discountAmount || 0).toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Delivery Fee</span>
                  <span>₹{Number(billModal.deliveryFee || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Tax / GST (5%)</span>
                  <span>₹{Number(billModal.taxAmount || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between font-extrabold text-sm text-slate-900 pt-1.5 border-t border-slate-200">
                  <span>Total Amount</span>
                  <span className="text-emerald-700">₹{Number(billModal.totalAmount || 0).toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-1">
              <a
                href={`/account/orders/${billModal.id}/invoice`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#2489c5] hover:underline font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open Full Printable Invoice
              </a>
              <WmsButton type="button" onClick={() => setBillModal(null)}>
                Close
              </WmsButton>
            </div>
          </div>
        )}
      </WmsDialog>

      {/* Modal 2: Verify Customer 6-Digit OTP */}
      <WmsDialog
        open={Boolean(otpModal)}
        onClose={() => setOtpModal(null)}
        title={otpModal ? `Verify Customer OTP — ${otpModal.refNumber}` : 'Verify Customer OTP'}
        subtitle={otpModal?.subtitle}
        maxWidthClass="max-w-sm"
      >
        {otpModal && (
          <form onSubmit={submitCustomerOtp} className="space-y-3">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2">
              <span>
                Customer: <strong className="text-slate-900">{otpModal.customerName}</strong>
              </span>
              <button
                type="button"
                disabled={triggeringOtp}
                onClick={triggerCustomerOtp}
                className="px-2.5 py-1 rounded-md bg-[#2489c5] hover:bg-[#1f72a3] text-white font-semibold text-[11px] transition cursor-pointer disabled:opacity-60 shrink-0"
              >
                {triggeringOtp ? 'Triggering...' : 'Trigger OTP'}
              </button>
            </div>
            {triggeredOtp && (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                    OTP Sent to Customer Account
                  </div>
                  <div className="font-mono text-base font-extrabold tracking-widest text-emerald-900">
                    {triggeredOtp}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOtpInput(triggeredOtp)}
                  className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] cursor-pointer"
                >
                  Use OTP
                </button>
              </div>
            )}
            <div>
              <label htmlFor="drv-cust-otp" className="block font-semibold text-slate-700 mb-1">
                6-Digit Customer OTP *
              </label>
              <input
                id="drv-cust-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="Enter 6-digit OTP"
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-center font-mono text-lg tracking-widest font-bold"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <WmsButton type="button" onClick={() => setOtpModal(null)}>
                Cancel
              </WmsButton>
              <WmsButton type="submit" variant="success" loading={submitting} icon={<ShieldCheck className="w-3.5 h-3.5" />}>
                Verify &amp; Mark Delivered
              </WmsButton>
            </div>
          </form>
        )}
      </WmsDialog>
    </div>
  );
}
