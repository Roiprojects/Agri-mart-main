'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { dispatchAuthChanged } from '@/lib/auth-client';
import { validateEmailRequired, validatePhoneNumber } from '@/lib/validation';
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  User,
  LogIn,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';

function AuthPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'login';
  const redirectUrl = searchParams.get('redirect') || '/account';

  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [verificationLink, setVerificationLink] = useState('');

  // Login (Phone + OTP) state
  const [loginMobile, setLoginMobile] = useState('');
  const [loginOtp, setLoginOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState('');
  const [rememberMe, setRememberMe] = useState(false);

  // Sign Up state
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showSignupPass, setShowSignupPass] = useState(false);

  useEffect(() => {
    setMode(searchParams.get('mode') === 'signup' ? 'signup' : 'login');
  }, [searchParams]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setDevOtpHint('');

    const phoneCheck = validatePhoneNumber(loginMobile);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'Please enter a valid 10-digit mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: phoneCheck.cleaned || loginMobile.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || json.error || 'Failed to send OTP.');
        return;
      }

      setOtpSent(true);
      setLoginMobile(json.mobile || phoneCheck.cleaned || loginMobile.trim());
      if (json.devOtp) {
        setDevOtpHint(String(json.devOtp));
      }
      setSuccess(json.message || 'OTP sent to your registered mobile number.');
    } catch (err: any) {
      setError(err?.message || 'Network error while sending OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtpLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const phoneCheck = validatePhoneNumber(loginMobile);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'Please enter a valid 10-digit mobile number.');
      return;
    }

    if (!/^\d{6}$/.test(loginOtp.trim())) {
      setError('Please enter the 6-digit OTP sent to your mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          mobile: phoneCheck.cleaned || loginMobile.trim(),
          code: loginOtp.trim(),
          rememberMe,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || json.error || 'Invalid OTP.');
        return;
      }

      dispatchAuthChanged();
      setSuccess('Logged in successfully! Redirecting...');

      if (json.user?.role === 'ADMIN' && redirectUrl === '/account') {
        router.push('/admin');
      } else if (json.user?.role === 'EMPLOYEE' && redirectUrl === '/account') {
        router.push('/warehouse');
      } else {
        router.push(redirectUrl);
      }
    } catch (err: any) {
      setError(err?.message || 'Network error while verifying OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setVerificationLink('');

    if (!fullName.trim() || !signupEmail.trim() || !mobileNumber.trim() || !signupPassword || !confirmPassword) {
      setError('Please fill in all required fields.');
      return;
    }

    const emailCheck = validateEmailRequired(signupEmail);
    if (!emailCheck.valid) {
      setError(emailCheck.error || 'Please enter a valid email address.');
      return;
    }

    const phoneCheck = validatePhoneNumber(mobileNumber);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'Please enter a valid 10-digit mobile number.');
      return;
    }

    if (signupPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!agreeTerms) {
      setError('Please agree to the Terms and Conditions.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: signupEmail.trim(),
          mobileNumber: mobileNumber.trim(),
          password: signupPassword,
          confirmPassword,
          agreeTerms,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'Registration failed.');
        return;
      }

      setLoginEmail(signupEmail.trim());
      setLoginPassword('');
      if (json.verificationLink) setVerificationLink(json.verificationLink);
      setSuccess('Account created successfully! Please sign in with your new credentials.');
      setMode('login');
    } catch (err: any) {
      setError(err?.message || 'Network error while creating account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] bg-agri-cream flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white border border-agri-stone/25 rounded-2xl shadow-md overflow-hidden">
        {/* Top Switcher: BOTH Sign In and Sign Up clearly visible */}
        <div className="grid grid-cols-2 border-b border-agri-stone/20 bg-slate-50">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-3.5 text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-agri-green border-b-2 border-agri-green'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <LogIn className="w-4 h-4" />
            <span>Login</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError('');
            }}
            className={`py-3.5 text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
              mode === 'signup'
                ? 'bg-white text-agri-green border-b-2 border-agri-green'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Sign In</span>
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-1">
            <h1 className="text-xl font-bold text-agri-dark">
              {mode === 'login' ? 'Welcome Back' : 'Create Your Account'}
            </h1>
            <p className="text-xs text-agri-stone">
              {mode === 'login'
                ? 'Log in using your registered 10-digit mobile number and OTP to access your orders, cart, and profile.'
                : 'Register a new account with your unique mobile number and email to shop, rent machinery, and track orders.'}
            </p>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-3.5 py-2.5 text-xs space-y-1">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                <span>{success}</span>
              </div>
              {verificationLink && (
                <div className="pl-6">
                  <Link href={verificationLink} className="text-agri-green font-semibold underline">
                    Verify Email Now
                  </Link>
                </div>
              )}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={otpSent ? handleVerifyOtpLogin : handleSendOtp} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Registered Mobile Number</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    disabled={otpSent}
                    value={loginMobile}
                    onChange={(e) => setLoginMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="10-digit mobile number"
                    className="w-full border border-slate-300 rounded-xl pl-9 pr-3 py-2.5 text-sm outline-none focus:border-agri-green disabled:bg-slate-50"
                  />
                </div>
              </div>

              {otpSent && (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-semibold text-slate-700">Enter 6-Digit OTP</label>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpSent(false);
                          setLoginOtp('');
                          setDevOtpHint('');
                          setError('');
                          setSuccess('');
                        }}
                        className="text-agri-green font-semibold hover:underline cursor-pointer"
                      >
                        Change Number
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        maxLength={6}
                        value={loginOtp}
                        onChange={(e) => setLoginOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Enter 6-digit OTP"
                        className="w-full border border-slate-300 rounded-xl pl-9 pr-3 py-2.5 text-sm tracking-widest font-bold outline-none focus:border-agri-green"
                      />
                    </div>
                    {devOtpHint && (
                      <p className="text-[11px] text-emerald-700 font-semibold mt-1">
                        Verification OTP: <span className="font-mono">{devOtpHint}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded text-agri-green"
                      />
                      <span>Remember Me</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={submitting}
                      className="text-agri-green font-semibold hover:underline cursor-pointer"
                    >
                      Resend OTP
                    </button>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-agri-green hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                <span>
                  {submitting
                    ? otpSent
                      ? 'Verifying OTP...'
                      : 'Sending OTP...'
                    : otpSent
                    ? 'Verify & Login'
                    : 'Send OTP'}
                </span>
              </button>

              <p className="text-center text-slate-600 pt-1">
                New here?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError('');
                  }}
                  className="text-agri-green font-bold hover:underline cursor-pointer"
                >
                  Create an account (Sign In)
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleSignUp} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-sm outline-none focus:border-agri-green"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-sm outline-none focus:border-agri-green"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mobile Number</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-sm outline-none focus:border-agri-green"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showSignupPass ? 'text' : 'password'}
                    required
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="Min 8 chars, uppercase, lowercase & number"
                    className="w-full border border-slate-300 rounded-xl pl-9 pr-10 py-2 text-sm outline-none focus:border-agri-green"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignupPass(!showSignupPass)}
                    aria-label={showSignupPass ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showSignupPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Confirm Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showSignupPass ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-sm outline-none focus:border-agri-green"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2 text-slate-600 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  className="mt-0.5 rounded text-agri-green"
                />
                <span>
                  I agree to the{' '}
                  <Link href="/terms" className="text-agri-green font-semibold hover:underline">
                    Terms and Conditions
                  </Link>
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-agri-green hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
              </button>

              <p className="text-center text-slate-600 pt-1">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className="text-agri-green font-bold hover:underline cursor-pointer"
                >
                  Login
                </button>
              </p>
            </form>
          )}

          <div className="border-t border-slate-100 pt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-agri-green" />
            <span>Protected with HTTP-only session cookies &amp; scrypt password hashing</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-sm text-slate-500">Loading...</div>}>
      <AuthPageContent />
    </Suspense>
  );
}
