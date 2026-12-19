'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  User,
  Package,
  ChevronRight,
  MapPin,
  Heart,
  Bell,
  Wallet,
  Tractor,
  Wrench,
  Sprout,
  Power,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { dispatchAuthChanged } from '@/lib/auth-client';

interface ProfileUser {
  id: string;
  fullName: string;
  firstName: string;
  lastName: string;
  gender: string;
  email: string;
  mobileNumber: string;
}

export default function AccountProfileClient({
  initialUser,
  counts,
}: {
  initialUser: ProfileUser;
  counts: { orders: number; rentals: number; services: number };
}) {
  const router = useRouter();
  const [user, setUser] = useState<ProfileUser>(initialUser);

  // Section edit toggles — locked by default so SAVE never reappears on refresh until Edit + changes
  const [editingPersonal, setEditingPersonal] = useState(false);
  const [editingEmail, setEditingEmail] = useState(false);
  const [editingMobile, setEditingMobile] = useState(false);

  const [firstName, setFirstName] = useState(initialUser.firstName || '');
  const [lastName, setLastName] = useState(initialUser.lastName || '');
  const [gender, setGender] = useState(initialUser.gender || '');
  const [email, setEmail] = useState(initialUser.email || '');
  const [mobileNumber, setMobileNumber] = useState(initialUser.mobileNumber || '');

  const [savingSection, setSavingSection] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [confirmAction, setConfirmAction] = useState<'deactivate' | 'delete' | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const isPersonalDirty =
    firstName.trim() !== (user.firstName || '').trim() ||
    lastName.trim() !== (user.lastName || '').trim() ||
    (gender || '') !== (user.gender || '');
  const isEmailDirty = email.trim() !== (user.email || '').trim();
  const isMobileDirty = mobileNumber.trim() !== (user.mobileNumber || '').trim();

  const saveProfile = async (section: 'personal' | 'email' | 'mobile') => {
    setFeedback(null);
    setSavingSection(section);
    try {
      const payload =
        section === 'personal'
          ? { firstName: firstName.trim(), lastName: lastName.trim(), gender }
          : section === 'email'
          ? { email: email.trim() }
          : { mobileNumber: mobileNumber.trim() };

      const res = await fetch('/api/customer/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: 'error', message: json.error || 'Could not save changes.' });
        return;
      }

      const updated = json.user;
      setUser({
        id: updated.id,
        fullName: updated.fullName,
        firstName: updated.firstName || '',
        lastName: updated.lastName || '',
        gender: updated.gender || '',
        email: updated.email || '',
        mobileNumber: updated.mobileNumber || '',
      });
      setFirstName(updated.firstName || '');
      setLastName(updated.lastName || '');
      setGender(updated.gender || '');
      setEmail(updated.email || '');
      setMobileNumber(updated.mobileNumber || '');

      if (section === 'personal') setEditingPersonal(false);
      if (section === 'email') setEditingEmail(false);
      if (section === 'mobile') setEditingMobile(false);

      dispatchAuthChanged();
      router.refresh();
      setFeedback({ type: 'success', message: 'Profile updated successfully.' });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Network error while saving.' });
    } finally {
      setSavingSection(null);
    }
  };

  const handleDeactivate = async () => {
    setActionBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/customer/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'deactivate' }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: 'error', message: json.error || 'Could not deactivate account.' });
        return;
      }
      dispatchAuthChanged();
      router.push('/login?deactivated=1');
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to deactivate account.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleDelete = async () => {
    setActionBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/customer/profile', {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: 'error', message: json.error || 'Could not delete account.' });
        return;
      }
      dispatchAuthChanged();
      router.push('/');
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to delete account.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    dispatchAuthChanged();
    router.push('/');
  };

  return (
    <div className="bg-slate-100 min-h-[calc(100vh-120px)] py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row gap-4 items-start">
        {/* Left Sidebar */}
        <aside className="w-full lg:w-[290px] shrink-0 space-y-3">
          {/* Greeting Card */}
          <div className="bg-gradient-to-r from-emerald-800 to-emerald-950 text-white rounded-2xl shadow-sm p-4 flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-amber-400 flex items-center justify-center text-slate-950 font-black text-base shrink-0 border-2 border-white">
              <User className="w-6 h-6 text-slate-900" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-amber-300 font-bold uppercase tracking-wider">Hello,</div>
              <div className="text-sm font-extrabold text-white truncate">
                {user.fullName || 'Agri Mart Member'}
              </div>
            </div>
          </div>

          {/* Navigation Menu */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden divide-y divide-slate-100">
            {/* MY ORDERS */}
            <Link
              href="/account/orders"
              className="flex items-center justify-between px-5 py-4 hover:bg-emerald-50/50 transition group"
            >
              <div className="flex items-center gap-3.5">
                <Package className="w-5 h-5 text-agri-green" />
                <span className="text-sm font-bold text-slate-700 group-hover:text-agri-green uppercase tracking-wide">
                  MY ORDERS
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-400">
                {counts.orders > 0 && (
                  <span className="text-[11px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                    {counts.orders}
                  </span>
                )}
                <ChevronRight className="w-4 h-4" />
              </div>
            </Link>

            {/* ACCOUNT SETTINGS */}
            <div className="py-2">
              <div className="px-5 py-2.5 flex items-center gap-3.5 text-slate-500">
                <User className="w-5 h-5 text-agri-green" />
                <span className="text-xs font-bold uppercase tracking-wider">ACCOUNT SETTINGS</span>
              </div>
              <div className="text-sm">
                <Link
                  href="/account"
                  className="block pl-14 pr-5 py-2.5 bg-emerald-50 text-agri-green font-semibold border-r-4 border-agri-green"
                >
                  Profile Information
                </Link>
                <Link
                  href="/account/addresses"
                  className="block pl-14 pr-5 py-2.5 text-slate-700 hover:bg-emerald-50/50 hover:text-agri-green transition"
                >
                  Manage Addresses
                </Link>
                <Link
                  href="/account/farm-profile"
                  className="block pl-14 pr-5 py-2.5 text-slate-700 hover:bg-emerald-50/50 hover:text-agri-green transition"
                >
                  Farm Profile
                </Link>
              </div>
            </div>

            {/* MY STUFF */}
            <div className="py-2">
              <div className="px-5 py-2.5 flex items-center gap-3.5 text-slate-500">
                <Sprout className="w-5 h-5 text-agri-green" />
                <span className="text-xs font-bold uppercase tracking-wider">MY STUFF</span>
              </div>
              <div className="text-sm">
                <Link
                  href="/account/wishlist"
                  className="flex items-center gap-2.5 pl-14 pr-5 py-2.5 text-slate-700 hover:bg-emerald-50/50 hover:text-agri-green transition"
                >
                  <Heart className="w-4 h-4 text-slate-400" />
                  <span>My Wishlist</span>
                </Link>
                <Link
                  href="/account/notifications"
                  className="flex items-center gap-2.5 pl-14 pr-5 py-2.5 text-slate-700 hover:bg-emerald-50/50 hover:text-agri-green transition"
                >
                  <Bell className="w-4 h-4 text-slate-400" />
                  <span>All Notifications</span>
                </Link>
                <Link
                  href="/account/rentals"
                  className="flex items-center justify-between pl-14 pr-5 py-2.5 text-slate-700 hover:bg-emerald-50/50 hover:text-agri-green transition"
                >
                  <span className="flex items-center gap-2.5">
                    <Tractor className="w-4 h-4 text-slate-400" />
                    <span>Equipment Rentals</span>
                  </span>
                  {counts.rentals > 0 && (
                    <span className="text-[11px] font-bold text-slate-500">{counts.rentals}</span>
                  )}
                </Link>
                <Link
                  href="/account/services"
                  className="flex items-center justify-between pl-14 pr-5 py-2.5 text-slate-700 hover:bg-emerald-50/50 hover:text-agri-green transition"
                >
                  <span className="flex items-center gap-2.5">
                    <Wrench className="w-4 h-4 text-slate-400" />
                    <span>Farm Services</span>
                  </span>
                  {counts.services > 0 && (
                    <span className="text-[11px] font-bold text-slate-500">{counts.services}</span>
                  )}
                </Link>
              </div>
            </div>

            {/* PAYMENTS */}
            <div className="py-2">
              <div className="px-5 py-2.5 flex items-center gap-3.5 text-slate-500">
                <Wallet className="w-5 h-5 text-agri-green" />
                <span className="text-xs font-bold uppercase tracking-wider">PAYMENTS</span>
              </div>
              <div className="text-sm">
                <Link
                  href="/account/wallet"
                  className="flex items-center justify-between pl-14 pr-5 py-2.5 text-slate-700 hover:bg-emerald-50/50 hover:text-agri-green transition"
                >
                  <span>Agri Wallet</span>
                  <span className="text-xs font-bold text-emerald-700">₹0</span>
                </Link>
              </div>
            </div>

            {/* Logout */}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3.5 px-5 py-4 text-sm font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
            >
              <Power className="w-5 h-5 text-agri-green" />
              <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* Right Main Panel */}
        <main className="flex-1 w-full bg-white rounded-2xl shadow-sm border border-slate-200/80 p-6 sm:p-8 space-y-8">
          {feedback && (
            <div
              className={`rounded-lg px-4 py-3 text-xs font-semibold flex items-center gap-2 border ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Personal Information */}
          <section className="space-y-4">
            <div className="flex items-center gap-5">
              <h2 className="text-lg font-bold text-slate-900">Personal Information</h2>
              <button
                type="button"
                onClick={() => {
                  if (editingPersonal) {
                    setFirstName(user.firstName || '');
                    setLastName(user.lastName || '');
                    setGender(user.gender || '');
                    setEditingPersonal(false);
                  } else {
                    setEditingPersonal(true);
                  }
                }}
                className="text-xs font-semibold text-agri-green hover:underline cursor-pointer"
              >
                {editingPersonal ? 'Cancel' : 'Edit'}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center max-w-2xl">
              <input
                type="text"
                placeholder="First Name"
                value={firstName}
                disabled={!editingPersonal}
                onChange={(e) => setFirstName(e.target.value)}
                className="flex-1 px-4 py-3 text-sm border border-slate-300 rounded-xl bg-white disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:border-agri-green"
              />
              <input
                type="text"
                placeholder="Last Name"
                value={lastName}
                disabled={!editingPersonal}
                onChange={(e) => setLastName(e.target.value)}
                className="flex-1 px-4 py-3 text-sm border border-slate-300 rounded-xl bg-white disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:border-agri-green"
              />
              {editingPersonal && isPersonalDirty && (
                <button
                  type="button"
                  disabled={savingSection === 'personal'}
                  onClick={() => saveProfile('personal')}
                  className="bg-agri-green hover:bg-agri-green-dark text-white font-bold text-xs tracking-wider uppercase px-8 py-3.5 rounded-xl transition cursor-pointer disabled:opacity-60"
                >
                  {savingSection === 'personal' ? 'SAVING...' : 'SAVE'}
                </button>
              )}
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-xs font-medium text-slate-700">Your Gender</div>
              <div className="flex items-center gap-6 text-sm text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="gender"
                    value="Male"
                    disabled={!editingPersonal}
                    checked={gender === 'Male'}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-4 h-4 text-agri-green accent-emerald-700"
                  />
                  <span>Male</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="gender"
                    value="Female"
                    disabled={!editingPersonal}
                    checked={gender === 'Female'}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-4 h-4 text-agri-green accent-emerald-700"
                  />
                  <span>Female</span>
                </label>
              </div>
            </div>
          </section>

          {/* Email Address */}
          <section className="space-y-4">
            <div className="flex items-center gap-5">
              <h2 className="text-lg font-bold text-slate-900">Email Address</h2>
              <button
                type="button"
                onClick={() => {
                  if (editingEmail) {
                    setEmail(user.email || '');
                    setEditingEmail(false);
                  } else {
                    setEditingEmail(true);
                  }
                }}
                className="text-xs font-semibold text-agri-green hover:underline cursor-pointer"
              >
                {editingEmail ? 'Cancel' : 'Edit'}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center max-w-lg">
              <input
                type="email"
                placeholder="Email Address"
                value={email}
                disabled={!editingEmail}
                onChange={(e) => setEmail(e.target.value)}
                className="flex-1 px-4 py-3 text-sm border border-slate-300 rounded-xl bg-white disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:border-agri-green"
              />
              {editingEmail && isEmailDirty && (
                <button
                  type="button"
                  disabled={savingSection === 'email'}
                  onClick={() => saveProfile('email')}
                  className="bg-agri-green hover:bg-agri-green-dark text-white font-bold text-xs tracking-wider uppercase px-8 py-3.5 rounded-xl transition cursor-pointer disabled:opacity-60"
                >
                  {savingSection === 'email' ? 'SAVING...' : 'SAVE'}
                </button>
              )}
            </div>
          </section>

          {/* Mobile Number */}
          <section className="space-y-4">
            <div className="flex items-center gap-5">
              <h2 className="text-lg font-bold text-slate-900">Mobile Number</h2>
              <button
                type="button"
                onClick={() => {
                  if (editingMobile) {
                    setMobileNumber(user.mobileNumber || '');
                    setEditingMobile(false);
                  } else {
                    setEditingMobile(true);
                  }
                }}
                className="text-xs font-semibold text-agri-green hover:underline cursor-pointer"
              >
                {editingMobile ? 'Cancel' : 'Edit'}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center max-w-lg">
              <input
                type="tel"
                placeholder="10-digit Mobile Number"
                maxLength={13}
                value={mobileNumber}
                disabled={!editingMobile}
                onChange={(e) => setMobileNumber(e.target.value)}
                className="flex-1 px-4 py-3 text-sm border border-slate-300 rounded-xl bg-white disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:border-agri-green"
              />
              {editingMobile && isMobileDirty && (
                <button
                  type="button"
                  disabled={savingSection === 'mobile'}
                  onClick={() => saveProfile('mobile')}
                  className="bg-agri-green hover:bg-agri-green-dark text-white font-bold text-xs tracking-wider uppercase px-8 py-3.5 rounded-xl transition cursor-pointer disabled:opacity-60"
                >
                  {savingSection === 'mobile' ? 'SAVING...' : 'SAVE'}
                </button>
              )}
            </div>
          </section>

          {/* Deactivate / Delete Account */}
          <section className="pt-4 border-t border-slate-100 space-y-4">
            <div className="flex flex-col items-start gap-3">
              <button
                type="button"
                onClick={() => setConfirmAction('deactivate')}
                className="text-sm font-semibold text-agri-green hover:underline cursor-pointer"
              >
                Deactivate Account
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction('delete')}
                className="text-sm font-semibold text-rose-600 hover:underline cursor-pointer"
              >
                Delete Account
              </button>
            </div>

            {confirmAction && (
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 max-w-xl space-y-3">
                <p className="text-xs font-semibold text-slate-800">
                  {confirmAction === 'deactivate'
                    ? 'Are you sure you want to deactivate your account? You will be logged out and can reactivate it anytime by logging back in.'
                    : 'Are you sure you want to permanently delete your account? This action cannot be undone.'}
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={confirmAction === 'deactivate' ? handleDeactivate : handleDelete}
                    className={`px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer disabled:opacity-60 ${
                      confirmAction === 'deactivate'
                        ? 'bg-agri-green hover:bg-agri-green-dark'
                        : 'bg-rose-600 hover:bg-rose-700'
                    }`}
                  >
                    {actionBusy
                      ? 'Processing...'
                      : confirmAction === 'deactivate'
                      ? 'Confirm Deactivate'
                      : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => setConfirmAction(null)}
                    className="px-4 py-2 rounded text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
