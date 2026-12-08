'use client';

import React, { useState } from 'react';
import { Warehouse, KeyRound, Lock } from 'lucide-react';
import { WmsProvider, useWmsContext } from './WmsContext';
import { WmsHeader } from './WmsHeader';
import { WmsNavBar } from './WmsNavBar';
import { WmsErrorState } from './WmsErrorState';
import { WmsLoadingState } from './WmsLoadingState';
import { WmsButton } from './WmsButton';

function WmsShellInner({ children }: { children: React.ReactNode }) {
  const { error, loading, portalData, wmsAuthenticated, loginWmsStaff, refreshPortal } = useWmsContext();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  if (loading && !portalData) {
    return (
      <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center p-6">
        <WmsLoadingState label="Loading Warehouse Portal..." />
      </div>
    );
  }

  if (!wmsAuthenticated) {
    const staffDirectory = portalData?.staffUsers || [];
    const handleLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoginError('');
      const res = await loginWmsStaff(loginId, password);
      if (!res.ok) {
        setLoginError(res.error || 'Login failed');
      }
    };

    return (
      <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center p-4">
        <div className="bg-white border border-[#d2d6de] rounded-lg shadow-md w-full max-w-md p-6 space-y-5 text-xs">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="p-2.5 rounded bg-[#e8f4fa] border border-[#b8dcf0] text-[#2585be]">
              <Warehouse className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-800">Warehouse Operations Portal</h1>
              <p className="text-[11px] text-slate-500">Sign in with your Warehouse Staff credentials</p>
            </div>
          </div>

          {error && <WmsErrorState message={error} onRetry={refreshPortal} />}

          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Staff Login ID / Email *</label>
              <input
                type="text"
                required
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="e.g. central.admin@agrimart.in"
                className="w-full border border-[#d2d6de] rounded px-3 py-2 outline-none focus:border-[#2585be]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Password *</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full border border-[#d2d6de] rounded px-3 py-2 outline-none focus:border-[#2585be]"
              />
            </div>
            {loginError && (
              <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                {loginError}
              </div>
            )}
            <WmsButton type="submit" variant="primary" className="w-full justify-center py-2" icon={<Lock className="w-3.5 h-3.5" />}>
              Sign In to Warehouse Portal
            </WmsButton>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-800 p-4 sm:p-6 print:bg-white print:p-0">
      <div className="max-w-[1600px] mx-auto space-y-4 print:space-y-0">
        <div className="print:hidden">
          <WmsHeader />
        </div>
        <WmsNavBar />
        {error && <WmsErrorState message={error} onRetry={refreshPortal} />}
        <main className="min-h-[420px]">{children}</main>
      </div>
    </div>
  );
}

export function WmsShell({ children }: { children: React.ReactNode }) {
  return (
    <WmsProvider>
      <WmsShellInner>{children}</WmsShellInner>
    </WmsProvider>
  );
}
