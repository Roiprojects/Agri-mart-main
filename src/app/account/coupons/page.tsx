'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Ticket, Copy, CheckCircle2, ShoppingCart } from 'lucide-react';
import { useAuth } from '@/lib/auth-client';
import { AuthRequiredGate } from '@/components/auth/AuthRequiredGate';

const UNIVERSAL_COUPONS = [
  {
    code: 'MEGA1000',
    title: 'Flat ₹1,000 Off on Farm Machinery',
    description: 'Valid on power weeders, chaff cutters, brush cutters, and orders above ₹10,000.',
    expiry: 'Valid till 31 Dec 2026',
  },
  {
    code: 'AGRI500',
    title: '₹500 Off on Fertilizers & Crop Care',
    description: 'Applicable on orders above ₹3,500 across bio-fertilizers and micronutrients.',
    expiry: 'Valid till 31 Dec 2026',
  },
  {
    code: 'KISAN10',
    title: '10% Instant Discount (Up to ₹750)',
    description: 'Available for all registered Agri Mart Mega members on prepaid orders.',
    expiry: 'Valid till 31 Dec 2026',
  },
];

export default function CustomerCouponsPage() {
  const { user, isLoggedIn, isLoading: authLoading } = useAuth();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  if (!authLoading && !isLoggedIn) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <AuthRequiredGate
          title="Login required to view your coupons"
          description="Please log in or sign in to view and apply discount coupons for your account."
          redirectPath="/account/coupons"
        />
      </div>
    );
  }

  const handleCopy = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 text-xs">
      <Link href="/account" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline">
        <ArrowLeft className="w-4 h-4" /> Back to My Profile
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">My Coupons &amp; Offers</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Active discount coupons for {user?.fullName || user?.name || 'your account'}.
          </p>
        </div>
        <Link
          href="/cart"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-agri-green hover:bg-emerald-700 text-white font-bold transition self-start"
        >
          <ShoppingCart className="w-4 h-4" />
          <span>Go to Cart</span>
        </Link>
      </div>

      <div className="space-y-3">
        {UNIVERSAL_COUPONS.map((c) => (
          <div
            key={c.code}
            className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Ticket className="w-4 h-4 text-agri-green" />
                <span className="font-extrabold text-sm text-slate-900">{c.title}</span>
              </div>
              <p className="text-slate-600">{c.description}</p>
              <div className="text-[11px] text-slate-400">{c.expiry}</div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-dashed border-emerald-400 font-mono font-bold text-emerald-800">
                {c.code}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(c.code)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold transition cursor-pointer"
              >
                {copiedCode === c.code ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
