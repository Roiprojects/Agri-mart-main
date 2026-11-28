'use client';

import React from 'react';
import Link from 'next/link';
import { Lock, LogIn, UserPlus, ShieldCheck } from 'lucide-react';

interface AuthRequiredGateProps {
  title?: string;
  description?: string;
  redirectPath: string;
}

export function AuthRequiredGate({
  title = 'Sign in required to continue',
  description = 'Please sign in to your account or create a new account before placing an order, renting equipment, or booking a service.',
  redirectPath,
}: AuthRequiredGateProps) {
  const encoded = encodeURIComponent(redirectPath);

  return (
    <div className="bg-white border border-agri-stone/30 rounded-2xl p-6 sm:p-8 shadow-sm text-center max-w-xl mx-auto my-6 space-y-4">
      <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-agri-green flex items-center justify-center mx-auto">
        <Lock className="w-5 h-5" />
      </div>
      <div className="space-y-1.5">
        <h2 className="text-lg font-bold text-agri-dark">{title}</h2>
        <p className="text-xs sm:text-sm text-agri-stone leading-relaxed">{description}</p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <Link
          href={`/login?mode=login&redirect=${encoded}`}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-agri-green hover:bg-emerald-700 text-white text-sm font-semibold transition shadow-sm"
        >
          <LogIn className="w-4 h-4" />
          <span>Sign In</span>
        </Link>

        <Link
          href={`/login?mode=signup&redirect=${encoded}`}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-agri-stone/40 text-agri-dark text-sm font-semibold transition"
        >
          <UserPlus className="w-4 h-4 text-agri-green" />
          <span>Sign Up (Create Account)</span>
        </Link>
      </div>

      <div className="flex items-center justify-center gap-1.5 text-[11px] text-agri-stone pt-2">
        <ShieldCheck className="w-3.5 h-3.5 text-agri-green" />
        <span>You will be redirected back automatically after signing in.</span>
      </div>
    </div>
  );
}
