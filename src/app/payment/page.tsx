'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CreditCard,
  Smartphone,
  ShieldCheck,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-client';
import { AuthRequiredGate } from '@/components/auth/AuthRequiredGate';
import { clearUserCart } from '@/lib/cart-storage';
import { saveRentalBookingOverride } from '@/lib/admin-rentals-services-storage';

interface PendingPaymentData {
  type: 'order' | 'rental' | 'service';
  title: string;
  amount: number;
  customerName: string;
  customerMobile: string;
  returnUrl: string;
  orderData?: any;
  rentalPayload?: any;
  servicePayload?: any;
}

export default function OnlinePaymentPage() {
  const router = useRouter();
  const { user, isLoggedIn, isLoading: authLoading } = useAuth();
  const [pending, setPending] = useState<PendingPaymentData | null>(null);
  const [loaded, setLoaded] = useState(false);

  // Credit Card is pre-selected by default on the left side
  const [selectedMethod, setSelectedMethod] = useState<'CARD' | 'UPI'>('CARD');

  // Credit Card form state
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardName, setCardName] = useState('');

  // UPI form state
  const [upiId, setUpiId] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedResult, setConfirmedResult] = useState<any>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = sessionStorage.getItem('agri_pending_online_payment');
        if (raw) {
          setPending(JSON.parse(raw));
        }
      } catch {
        // ignore parse errors
      } finally {
        setLoaded(true);
      }
    }
  }, []);

  if (!authLoading && !isLoggedIn) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <AuthRequiredGate
          title="Login required to complete payment"
          description="Please log in or sign in to complete your online payment."
          redirectPath="/payment"
        />
      </div>
    );
  }

  if (loaded && !pending && !confirmedResult) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-extrabold text-slate-900">No Pending Online Payment</h1>
        <p className="text-xs text-slate-500">
          Please select products in your cart, equipment to rent, or a service to book first.
        </p>
        <div className="flex items-center justify-center gap-3 text-xs">
          <Link href="/shop" className="px-4 py-2 rounded-xl bg-agri-green text-white font-bold">
            Shop Products
          </Link>
          <Link href="/rentals" className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold">
            Rent Equipment
          </Link>
        </div>
      </div>
    );
  }

  if (confirmedResult) {
    const isRental = pending?.type === 'rental';
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4 shadow-sm">
          <CheckCircle2 className="w-14 h-14 text-emerald-700 mx-auto" />
          <h1 className="text-2xl font-extrabold text-slate-900">
            {isRental ? 'Rental Booking Confirmed!' : 'Service Request Dispatched!'}
          </h1>
          <p className="text-xs text-slate-600">
            Payment of <strong>₹{(pending?.amount || 0).toLocaleString('en-IN')}</strong> via{' '}
            <strong>{selectedMethod === 'CARD' ? 'Credit Card' : 'UPI Payments'}</strong> was successful.
          </p>
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-left space-y-1.5">
            <div>
              <span className="text-slate-500">Booking ID:</span>{' '}
              <strong className="text-slate-900">{confirmedResult.bookingCode || confirmedResult.id}</strong>
            </div>
            <div>
              <span className="text-slate-500">Customer:</span>{' '}
              <strong className="text-slate-900">{pending?.customerName}</strong> ({pending?.customerMobile})
            </div>
            <div>
              <span className="text-slate-500">Status:</span>{' '}
              <strong className="text-emerald-700">{confirmedResult.status || 'CONFIRMED'}</strong>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2 text-xs">
            <Link
              href={isRental ? '/account/rentals' : '/account/services'}
              className="px-5 py-2.5 rounded-xl bg-agri-green text-white font-bold"
            >
              {isRental ? 'View My Rentals' : 'View My Services'}
            </Link>
            <Link href="/" className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold">
              Go to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending) return;
    setError('');

    if (selectedMethod === 'CARD') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 12 || digits.length > 19) {
        setError('Please enter a valid 16-digit credit card number.');
        return;
      }
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry.trim())) {
        setError('Please enter a valid expiry date in MM/YY format (month 01–12).');
        return;
      }
      const [expMonthStr, expYearStr] = cardExpiry.trim().split('/');
      const expMonth = Number(expMonthStr);
      const expYear = 2000 + Number(expYearStr);
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;
      if (expYear < currentYear || (expYear === currentYear && expMonth < currentMonth)) {
        setError('This card has expired. Please enter a valid future expiry date.');
        return;
      }
      if (!/^\d{3,4}$/.test(cardCvv.trim())) {
        setError('Please enter a valid 3 or 4 digit CVV.');
        return;
      }
      if (!/^[a-zA-Z\s.'-]{2,}$/.test(cardName.trim())) {
        setError('Please enter a valid cardholder name.');
        return;
      }
    } else if (upiId.trim() && !upiId.includes('@')) {
      setError('Please enter a valid UPI ID (e.g. name@okaxis) or leave blank for QR.');
      return;
    }

    setSubmitting(true);
    try {
      if (pending.type === 'order' && pending.orderData) {
        const verifyRes = await fetch('/api/checkout/verify-payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: pending.orderData.order.id,
            razorpayOrderId: pending.orderData.paymentDetails?.razorpayOrderId || `ord_pay_${Date.now()}`,
            razorpayPaymentId: `pay_${selectedMethod.toLowerCase()}_${Date.now()}`,
            razorpaySignature:
              pending.orderData.paymentDetails?.testSignature || 'sig_sandbox_verified_test',
          }),
        });
        const verifyData = await verifyRes.json();
        if (!verifyRes.ok || !verifyData.success) {
          setError(verifyData.message || 'Payment verification failed.');
          setSubmitting(false);
          return;
        }
        clearUserCart(user?.id);
        sessionStorage.removeItem('agri_checkout_items');
        sessionStorage.removeItem('agri_pending_online_payment');
        router.push(
          `/order-success?id=${pending.orderData.order.orderNumber}&wh=${encodeURIComponent(
            pending.orderData.order.assignedWarehouseName || ''
          )}`
        );
        return;
      }

      if (pending.type === 'rental' && pending.rentalPayload) {
        const res = await fetch('/api/rentals/book', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...pending.rentalPayload,
            paymentMethod: selectedMethod === 'CARD' ? 'CARD' : 'UPI',
          }),
        });
        const result = await res.json();
        if (!res.ok || !result.success) {
          setError(result.error || 'Failed to complete rental booking.');
          setSubmitting(false);
          return;
        }
        if (result.data) saveRentalBookingOverride(result.data);
        sessionStorage.removeItem('agri_pending_online_payment');
        setConfirmedResult(result.data);
        setSubmitting(false);
        return;
      }

      if (pending.type === 'service' && pending.servicePayload) {
        const res = await fetch('/api/services/request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...pending.servicePayload,
            paymentMethod: selectedMethod === 'CARD' ? 'CARD' : 'UPI',
          }),
        });
        const result = await res.json();
        if (!res.ok || !result.success) {
          setError(result.error || 'Failed to complete service booking.');
          setSubmitting(false);
          return;
        }
        sessionStorage.removeItem('agri_pending_online_payment');
        setConfirmedResult(result.data);
        setSubmitting(false);
      }
    } catch (err: any) {
      setError(err?.message || 'Payment processing failed.');
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 text-xs">
      <div className="flex items-center justify-between">
        <Link
          href={pending?.returnUrl || '/checkout'}
          className="inline-flex items-center gap-1.5 font-semibold text-agri-green hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
          <ShieldCheck className="w-4 h-4" />
          <span>100% Secure Online Payment</span>
        </div>
      </div>

      {/* Summary Bar */}
      {pending && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Online Payment For
            </div>
            <h1 className="text-lg font-extrabold text-slate-900">{pending.title}</h1>
            <div className="text-slate-500 mt-0.5">
              {pending.customerName} &bull; {pending.customerMobile}
            </div>
          </div>
          <div className="text-left sm:text-right">
            <div className="text-[11px] text-slate-500">Total Payable</div>
            <div className="text-2xl font-black text-agri-green">
              ₹{(pending.amount || 0).toLocaleString('en-IN')}
            </div>
          </div>
        </div>
      )}

      {/* Main 2-Column Layout: Left = Payment Methods (Credit Card first, UPI below); Right = Selected Details */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Left Side: Payment Options */}
        <div className="md:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 font-extrabold text-slate-800">
            Online Payment Options
          </div>
          <div className="divide-y divide-slate-100">
            <button
              type="button"
              onClick={() => {
                setSelectedMethod('CARD');
                setError('');
              }}
              className={`w-full px-4 py-4 flex items-center gap-3 text-left transition cursor-pointer ${
                selectedMethod === 'CARD'
                  ? 'bg-emerald-50 border-l-4 border-agri-green text-agri-green-dark font-extrabold'
                  : 'hover:bg-slate-50 text-slate-700 font-semibold'
              }`}
            >
              <CreditCard className="w-5 h-5 shrink-0 text-agri-green" />
              <div>
                <div className="text-sm">Credit Card</div>
                <div className="text-[10px] font-normal text-slate-500">Visa, Mastercard, RuPay</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedMethod('UPI');
                setError('');
              }}
              className={`w-full px-4 py-4 flex items-center gap-3 text-left transition cursor-pointer ${
                selectedMethod === 'UPI'
                  ? 'bg-emerald-50 border-l-4 border-agri-green text-agri-green-dark font-extrabold'
                  : 'hover:bg-slate-50 text-slate-700 font-semibold'
              }`}
            >
              <Smartphone className="w-5 h-5 shrink-0 text-agri-green" />
              <div>
                <div className="text-sm">UPI Payments</div>
                <div className="text-[10px] font-normal text-slate-500">GPay, PhonePe, Paytm, BHIM</div>
              </div>
            </button>
          </div>
        </div>

        {/* Right Side: Pre-selected Credit Card Details / UPI Details */}
        <form
          onSubmit={handlePay}
          autoComplete="off"
          className="md:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5"
        >
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {selectedMethod === 'CARD' ? (
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-agri-green" />
                  <span>Credit Card Details</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Enter your Visa, Mastercard, or RuPay credit card details below.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Card Number *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  required
                  maxLength={19}
                  value={cardNumber}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
                    setCardNumber(digits.replace(/(.{4})/g, '$1 ').trim());
                  }}
                  placeholder="1234 5678 9012 3456"
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-sm font-mono outline-none focus:border-agri-green"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Expiry Date (MM/YY) *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    required
                    maxLength={5}
                    value={cardExpiry}
                    onChange={(e) => {
                      let d = e.target.value.replace(/\D/g, '').slice(0, 4);
                      if (d.length >= 2) {
                        const mm = Number(d.slice(0, 2));
                        if (mm === 0) d = '01' + d.slice(2);
                        else if (mm > 12) d = '12' + d.slice(2);
                      }
                      setCardExpiry(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
                    }}
                    placeholder="MM/YY"
                    className="w-full p-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:border-agri-green"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">CVV *</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    autoComplete="new-password"
                    required
                    maxLength={4}
                    value={cardCvv}
                    onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="3 or 4 digits"
                    className="w-full p-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:border-agri-green"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cardholder Name *</label>
                <input
                  type="text"
                  autoComplete="off"
                  required
                  value={cardName}
                  onChange={(e) => setCardName(e.target.value.replace(/[^a-zA-Z\s.'-]/g, ''))}
                  placeholder="Enter cardholder name"
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:border-agri-green"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-agri-green" />
                  <span>UPI Payments</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Scan the UPI QR code or enter your UPI ID / VPA to pay via GPay, PhonePe, Paytm, or BHIM.
                </p>
              </div>

              {/* Scan & Pay UPI QR Code */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row items-center gap-4">
                <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs shrink-0">
                  <svg
                    width="112"
                    height="112"
                    viewBox="0 0 29 29"
                    aria-label="UPI Payment QR Code"
                    className="block"
                  >
                    <rect width="29" height="29" fill="#ffffff" />
                    {/* Top-left finder */}
                    <path d="M1 1h7v7H1zM2 2v5h5V2zM3 3h3v3H3z" fill="#0f172a" />
                    {/* Top-right finder */}
                    <path d="M21 1h7v7h-7zM22 2v5h5V2zM23 3h3v3h-3z" fill="#0f172a" />
                    {/* Bottom-left finder */}
                    <path d="M1 21h7v7H1zM2 22v5h5v-5zM3 23h3v3H3z" fill="#0f172a" />
                    {/* Timing & data modules */}
                    <path
                      d="M10 2h2v2h-2zM14 2h3v1h-3zM18 3h2v3h-2zM10 5h4v2h-4zM16 6h3v2h-3zM2 10h3v2H2zM7 10h4v3H7zM13 10h2v4h-2zM17 10h5v2h-5zM24 10h3v3h-3zM3 14h3v3H3zM9 14h2v2H9zM15 14h4v3h-4zM21 14h3v2h-3zM26 14h2v4h-2zM1 18h4v2H1zM7 18h5v2H7zM14 18h2v3h-2zM18 18h4v2h-4zM23 18h2v3h-2zM10 22h3v2h-3zM15 22h2v4h-2zM19 21h4v2h-4zM25 22h3v2h-3zM11 26h2v2h-2zM19 25h3v3h-3zM24 26h4v2h-4z"
                      fill="#0f172a"
                    />
                  </svg>
                </div>
                <div className="space-y-1.5 text-center sm:text-left">
                  <div className="text-xs font-extrabold text-slate-900">
                    Scan &amp; Pay ₹{(pending?.amount || 0).toLocaleString('en-IN')} via UPI
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Open Google Pay, PhonePe, Paytm, or any BHIM UPI app and scan this QR code to pay{' '}
                    <strong className="text-slate-800">agrimartmega@okaxis</strong>.
                  </p>
                  <div className="text-[10px] font-semibold text-emerald-700">
                    Or enter your UPI ID / VPA below
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Enter UPI ID / VPA (Optional if scanned)</label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="e.g. yourname@okaxis or 9876543210@ybl"
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:border-agri-green"
                />
              </div>

              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] text-emerald-900">
                Supports GPay, PhonePe, Paytm, and BHIM UPI with zero convenience fee.
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-agri-green hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
            <span>
              {submitting
                ? 'Processing Payment...'
                : `Pay ₹${(pending?.amount || 0).toLocaleString('en-IN')} Securely`}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
