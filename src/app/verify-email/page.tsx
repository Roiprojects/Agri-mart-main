'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState<'loading' | 'ok' | 'err'>('loading');
  const [message, setMessage] = useState('Verifying your email...');

  useEffect(() => {
    if (!token) {
      setStatus('err');
      setMessage('Missing verification token.');
      return;
    }
    fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then((r) => r.json())
      .then((j) => {
        if (j.success) {
          setStatus('ok');
          setMessage(j.message || 'Email verified successfully!');
        } else {
          setStatus('err');
          setMessage(j.error || 'Verification failed.');
        }
      })
      .catch(() => {
        setStatus('err');
        setMessage('Network error during verification.');
      });
  }, [token]);

  return (
    <div className="min-h-[70vh] bg-agri-cream flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white border border-agri-stone/25 rounded-2xl shadow-md p-6 sm:p-8 text-center space-y-4">
        {status === 'loading' && <Loader2 className="w-8 h-8 animate-spin text-agri-green mx-auto" />}
        {status === 'ok' && <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />}
        {status === 'err' && <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />}
        <h1 className="text-lg font-bold text-agri-dark">Email Verification</h1>
        <p className="text-xs text-slate-600">{message}</p>
        <Link href="/login" className="inline-block px-5 py-2 rounded-xl bg-agri-green text-white text-xs font-semibold">
          Go to Sign In
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-sm text-slate-500">Verifying...</div>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
