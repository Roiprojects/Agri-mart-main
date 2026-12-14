'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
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
  X,
  Scale,
} from 'lucide-react';

const SIGNUP_DRAFT_KEY = 'agrimart_signup_draft_v1';

function AuthPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'login';
  const redirectUrl = searchParams.get('redirect') || '/';

  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [deactivatedNotice, setDeactivatedNotice] = useState(false);
  const [success, setSuccess] = useState('');
  const [verificationLink, setVerificationLink] = useState('');

  // Login (Phone + Password) state
  const [loginMobile, setLoginMobile] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Sign Up state
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showSignupPass, setShowSignupPass] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const draftHydratedRef = useRef(false);

  // Restore ONLY what the user themselves entered during this session (e.g. if returning from /terms)
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(SIGNUP_DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (parsed.fullName) setFullName(String(parsed.fullName));
          if (parsed.signupEmail) setSignupEmail(String(parsed.signupEmail));
          if (parsed.mobileNumber) setMobileNumber(String(parsed.mobileNumber));
          if (parsed.signupPassword) setSignupPassword(String(parsed.signupPassword));
          if (parsed.confirmPassword) setConfirmPassword(String(parsed.confirmPassword));
          if (typeof parsed.agreeTerms === 'boolean') setAgreeTerms(parsed.agreeTerms);
          if (parsed.mode === 'signup') setMode('signup');
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      draftHydratedRef.current = true;
    }
  }, []);

  // Persist ONLY user-entered signup details in sessionStorage
  useEffect(() => {
    if (!draftHydratedRef.current) return;
    try {
      const hasAnyInput =
        Boolean(fullName || signupEmail || mobileNumber || signupPassword || confirmPassword || agreeTerms);
      if (!hasAnyInput) {
        sessionStorage.removeItem(SIGNUP_DRAFT_KEY);
      } else {
        sessionStorage.setItem(
          SIGNUP_DRAFT_KEY,
          JSON.stringify({
            mode,
            fullName,
            signupEmail,
            mobileNumber,
            signupPassword,
            confirmPassword,
            agreeTerms,
          })
        );
      }
    } catch {
      // ignore storage errors
    }
  }, [mode, fullName, signupEmail, mobileNumber, signupPassword, confirmPassword, agreeTerms]);

  useEffect(() => {
    const paramMode = searchParams.get('mode');
    if (paramMode === 'signup') {
      setMode('signup');
    } else if (paramMode === 'login') {
      setMode('login');
    }
  }, [searchParams]);

  const submitLogin = async (reactivate = false) => {
    setError('');
    setDeactivatedNotice(false);
    setSuccess('');

    if (!loginMobile.trim() || !loginPassword) {
      setError('Please enter both your mobile number and password.');
      return;
    }

    const phoneCheck = validatePhoneNumber(loginMobile);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'Please enter a valid 10-digit mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          mobileNumber: phoneCheck.cleaned || loginMobile.trim(),
          password: loginPassword,
          rememberMe,
          reactivate,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        if (json.code === 'ACCOUNT_DEACTIVATED') {
          setDeactivatedNotice(true);
        }
        setError(json.error || 'Invalid mobile number or password.');
        return;
      }

      dispatchAuthChanged();
      setSuccess(
        json.reactivated
          ? 'Account reactivated and logged in! Redirecting...'
          : 'Logged in successfully! Redirecting...'
      );

      if (json.user?.role === 'ADMIN' && redirectUrl === '/') {
        router.push('/admin');
      } else if (json.user?.role === 'EMPLOYEE' && redirectUrl === '/') {
        router.push('/warehouse');
      } else {
        router.push(redirectUrl);
      }
    } catch (err: any) {
      setError(err?.message || 'Network error while logging in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitLogin(false);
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

      try {
        sessionStorage.removeItem(SIGNUP_DRAFT_KEY);
      } catch {}
      dispatchAuthChanged();
      setSuccess('Account created and logged in! Redirecting...');
      router.push(redirectUrl);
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
            <span>Sign Up</span>
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-1">
            <h1 className="text-xl font-bold text-agri-dark">
              {mode === 'login' ? 'Welcome Back' : 'Create Your Account'}
            </h1>
            <p className="text-xs text-agri-stone">
              {mode === 'login'
                ? 'Log in with your registered 10-digit mobile number and password.'
                : 'Register a new account with your unique mobile number and email to shop, rent machinery, and track orders.'}
            </p>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-3.5 py-2.5 text-xs space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              {deactivatedNotice && mode === 'login' && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitLogin(true)}
                  className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Activating Account...' : 'Activate Account & Sign In'}
                </button>
              )}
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
            <form onSubmit={handleLogin} autoComplete="off" className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Registered Mobile Number</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    name="login_mobile_no_autofill"
                    autoComplete="off"
                    data-lpignore="true"
                    data-form-type="other"
                    readOnly
                    onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
                    required
                    maxLength={10}
                    value={loginMobile}
                    onChange={(e) => setLoginMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="10-digit mobile number"
                    className="w-full border border-slate-300 rounded-xl pl-9 pr-3 py-2.5 text-sm outline-none focus:border-agri-green"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showLoginPass ? 'text' : 'password'}
                    name="login_password_no_autofill"
                    autoComplete="off"
                    data-lpignore="true"
                    data-form-type="other"
                    readOnly
                    onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full border border-slate-300 rounded-xl pl-9 pr-10 py-2.5 text-sm outline-none focus:border-agri-green"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPass(!showLoginPass)}
                    aria-label={showLoginPass ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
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
                <Link href="/forgot-password" className="text-agri-green font-semibold hover:underline">
                  Forgot Password?
                </Link>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-agri-green hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                <span>{submitting ? 'Logging In...' : 'Login'}</span>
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
                  Create an account (Sign Up)
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleSignUp} autoComplete="off" className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    name="signup_fullname_no_autofill"
                    autoComplete="off"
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
                    name="signup_email_no_autofill"
                    autoComplete="off"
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
                    name="signup_mobile_no_autofill"
                    autoComplete="off"
                    required
                    maxLength={10}
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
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
                    name="signup_password_no_autofill"
                    autoComplete="new-password"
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
                    name="signup_confirm_password_no_autofill"
                    autoComplete="new-password"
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
                  <button
                    type="button"
                    onClick={() => setShowTermsModal(true)}
                    className="text-agri-green font-semibold hover:underline cursor-pointer"
                  >
                    Terms and Conditions
                  </button>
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

      {showTermsModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2 text-agri-green font-extrabold text-sm">
                <Scale className="w-4 h-4" />
                <span>AGRI MART MEGA — Terms &amp; Conditions</span>
              </div>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
                aria-label="Close Terms and Conditions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700 leading-relaxed">
              <div>
                <h3 className="font-bold text-slate-900 mb-1">1. Acceptance of Terms</h3>
                <p>
                  By using the AGRI MART MEGA platform, purchasing agricultural machinery, booking on-field services, or entering into farm equipment rental agreements, you agree to comply with these terms under the laws of Karnataka and India.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 mb-1">2. Equipment Rental &amp; Security Deposit Policy</h3>
                <p>
                  A refundable security deposit is required for self-operated equipment rentals and is returned within 24 hours of equipment return after technical inspection.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 mb-1">3. 1-Year AMC &amp; Warranty</h3>
                <p>
                  All new power equipment carries a 1-year manufacturer warranty against defective metallurgy and assembly errors, plus two scheduled field tune-ups.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 mb-1">4. GPS On-Field Services Execution</h3>
                <p>
                  Tractor ploughing, rotavator tilling, and drone spraying require safe parcel approach roads and viable weather conditions; weather delays are rescheduled without penalty.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 mb-1">5. Jurisdiction &amp; Disputes</h3>
                <p>
                  Any disputes arising under these terms shall be subject to the exclusive jurisdiction of the competent courts in Hubballi-Dharwad, Karnataka.
                </p>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
              <Link
                href="/terms"
                className="text-xs font-semibold text-slate-600 hover:text-agri-green underline"
              >
                Open full Terms page
              </Link>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowTermsModal(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAgreeTerms(true);
                    setShowTermsModal(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-agri-green hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  Agree &amp; Continue
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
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
