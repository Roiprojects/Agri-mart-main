'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Truck, MapPin, ShieldCheck, CheckCircle2, CreditCard, Smartphone, Banknote, Building2, AlertTriangle } from 'lucide-react';
import { useAuth } from '@/lib/auth-client';
import { AuthRequiredGate } from '@/components/auth/AuthRequiredGate';
import { validatePhoneNumber, validateEmailOptional, validatePinCode } from '@/lib/validation';
import { getProductOverrideById, saveProductOverride } from '@/lib/admin-product-overrides';

const INDIAN_BANKS = [
  'State Bank of India (SBI)',
  'Canara Bank',
  'Karnataka Bank',
  'Karnataka Vikas Grameena Bank (KVGB)',
  'HDFC Bank',
  'ICICI Bank',
  'Axis Bank',
  'Union Bank of India',
  'Bank of Baroda',
  'Punjab National Bank (PNB)',
];

const SAVED_ADDRESSES_KEY = 'agri_saved_addresses_v1';

interface AddressFields {
  fullName: string;
  mobile: string;
  email: string;
  addressLine: string;
  village: string;
  taluk: string;
  district: string;
  pincode: string;
}

const emptyAddress = (): AddressFields => ({
  fullName: '',
  mobile: '',
  email: '',
  addressLine: '',
  village: '',
  taluk: '',
  district: '',
  pincode: '',
});

function loadSavedAddresses(): AddressFields[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SAVED_ADDRESSES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistSavedAddress(entry: AddressFields) {
  if (typeof window === 'undefined') return;
  if (!entry.fullName.trim() || !entry.mobile.trim() || !entry.addressLine.trim()) return;
  const list = loadSavedAddresses();
  const normName = entry.fullName.trim().toLowerCase();
  const normMob = entry.mobile.replace(/\D/g, '').slice(-10);
  const filtered = list.filter(
    (item) =>
      !(
        item.fullName.trim().toLowerCase() === normName &&
        item.mobile.replace(/\D/g, '').slice(-10) === normMob
      )
  );
  filtered.unshift({ ...entry, mobile: normMob });
  localStorage.setItem(SAVED_ADDRESSES_KEY, JSON.stringify(filtered.slice(0, 20)));
}

function findSavedAddress(fullName: string, mobile: string): AddressFields | null {
  const normName = fullName.trim().toLowerCase();
  const normMob = mobile.replace(/\D/g, '').slice(-10);
  if (!normName || normMob.length !== 10) return null;
  const list = loadSavedAddresses();
  return (
    list.find(
      (item) =>
        item.fullName.trim().toLowerCase() === normName &&
        item.mobile.replace(/\D/g, '').slice(-10) === normMob
    ) || null
  );
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user, isLoggedIn, isLoading: authLoading } = useAuth();
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [village, setVillage] = useState('');
  const [taluk, setTaluk] = useState('');
  const [district, setDistrict] = useState('');
  const [pincode, setPincode] = useState('');
  const [billingAutoFilled, setBillingAutoFilled] = useState(false);

  const [sameAsBilling, setSameAsBilling] = useState(false);
  const [shipName, setShipName] = useState('');
  const [shipMobile, setShipMobile] = useState('');
  const [shipEmail, setShipEmail] = useState('');
  const [shipAddress, setShipAddress] = useState('');
  const [shipVillage, setShipVillage] = useState('');
  const [shipTaluk, setShipTaluk] = useState('');
  const [shipDistrict, setShipDistrict] = useState('');
  const [shipPincode, setShipPincode] = useState('');
  const [shippingAutoFilled, setShippingAutoFilled] = useState(false);
  const [billingPinVillages, setBillingPinVillages] = useState<string[]>([]);
  const [shippingPinVillages, setShippingPinVillages] = useState<string[]>([]);
  const [lastBillingLookupKey, setLastBillingLookupKey] = useState('');
  const [lastShippingLookupKey, setLastShippingLookupKey] = useState('');
  const [routeEstimate, setRouteEstimate] = useState<{
    warehouseName: string;
    distanceKm: number;
    durationMinutes: number;
    mapUrl?: string;
    userLat?: number;
    userLng?: number;
  } | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CARD' | 'COD'>('UPI');
  const [upiId, setUpiId] = useState('farmer@upi');
  const [selectedBank, setSelectedBank] = useState(INDIAN_BANKS[0]);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Sandbox payment modal state
  const [showSandboxModal, setShowSandboxModal] = useState(false);
  const [sandboxOrderData, setSandboxOrderData] = useState<any>(null);

  // Cart items from session or localStorage
  const [checkoutItems, setCheckoutItems] = useState<any[]>([
    { productId: 'prod-001', variantId: 'var-001-1', quantity: 1, name: 'AgriPro 7HP Heavy-Duty Multi-Speed Power Weeder', price: 36500 },
    { productId: 'prod-003', variantId: 'var-003-1', quantity: 2, name: 'Bhoomi Sanjivani Organic Micro-Nutrient Bio-Fertilizer (5 Kg)', price: 850 },
  ]);

  useEffect(() => {
    if (isLoggedIn && user) {
      if (user.name && !name) setName(user.name);
      if (user.phone && !mobile) setMobile(user.phone);
    }
  }, [isLoggedIn, user]);

  // Auto-fill Billing Address ONLY if previously saved (in localStorage or backend order history) for matching name + 10-digit mobile
  useEffect(() => {
    const cleanName = name.trim();
    const cleanMob = mobile.replace(/\D/g, '').slice(-10);
    if (!cleanName || cleanMob.length !== 10) {
      setBillingAutoFilled(false);
      return;
    }
    const key = `${cleanName.toLowerCase()}|${cleanMob}`;
    if (key === lastBillingLookupKey) return;

    const localMatch = findSavedAddress(cleanName, cleanMob);
    if (localMatch) {
      setEmail(localMatch.email || '');
      setAddress(localMatch.addressLine || '');
      setVillage(localMatch.village || '');
      setTaluk(localMatch.taluk || '');
      setDistrict(localMatch.district || '');
      setPincode(localMatch.pincode || '');
      setBillingAutoFilled(true);
      setLastBillingLookupKey(key);
      return;
    }

    let cancelled = false;
    fetch(`/api/checkout/address-lookup?name=${encodeURIComponent(cleanName)}&mobile=${encodeURIComponent(cleanMob)}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setLastBillingLookupKey(key);
        if (data?.found && data.address) {
          setEmail(data.address.email || '');
          setAddress(data.address.addressLine || '');
          setVillage(data.address.village || '');
          setTaluk(data.address.taluk || '');
          setDistrict(data.address.district || '');
          setPincode(data.address.pincode || '');
          setBillingAutoFilled(true);
        } else {
          setBillingAutoFilled(false);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [name, mobile, lastBillingLookupKey]);

  // Auto-fill Shipping Address ONLY if previously saved (in localStorage or backend order history) for matching name + 10-digit mobile
  useEffect(() => {
    if (sameAsBilling) return;
    const cleanName = shipName.trim();
    const cleanMob = shipMobile.replace(/\D/g, '').slice(-10);
    if (!cleanName || cleanMob.length !== 10) {
      setShippingAutoFilled(false);
      return;
    }
    const key = `${cleanName.toLowerCase()}|${cleanMob}`;
    if (key === lastShippingLookupKey) return;

    const localMatch = findSavedAddress(cleanName, cleanMob);
    if (localMatch) {
      setShipEmail(localMatch.email || '');
      setShipAddress(localMatch.addressLine || '');
      setShipVillage(localMatch.village || '');
      setShipTaluk(localMatch.taluk || '');
      setShipDistrict(localMatch.district || '');
      setShipPincode(localMatch.pincode || '');
      setShippingAutoFilled(true);
      setLastShippingLookupKey(key);
      return;
    }

    let cancelled = false;
    fetch(`/api/checkout/address-lookup?name=${encodeURIComponent(cleanName)}&mobile=${encodeURIComponent(cleanMob)}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setLastShippingLookupKey(key);
        if (data?.found && data.address) {
          setShipEmail(data.address.email || '');
          setShipAddress(data.address.addressLine || '');
          setShipVillage(data.address.village || '');
          setShipTaluk(data.address.taluk || '');
          setShipDistrict(data.address.district || '');
          setShipPincode(data.address.pincode || '');
          setShippingAutoFilled(true);
        } else {
          setShippingAutoFilled(false);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [shipName, shipMobile, sameAsBilling, lastShippingLookupKey]);

  // PIN code lookup for Billing Address — populates ONLY village, taluk, and district (never flat/street/landmark)
  useEffect(() => {
    const cleanPin = pincode.replace(/\D/g, '');
    if (cleanPin.length !== 6) {
      setBillingPinVillages([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/checkout/pincode-lookup?pincode=${cleanPin}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled || !data?.success) return;
        if (data.village) setVillage((prev) => prev || data.village);
        if (data.taluk) setTaluk((prev) => prev || data.taluk);
        if (data.district) setDistrict((prev) => prev || data.district);
        if (Array.isArray(data.villages)) setBillingPinVillages(data.villages);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pincode]);

  // PIN code lookup for Shipping Address — populates ONLY village, taluk, and district (never flat/street/landmark)
  useEffect(() => {
    if (sameAsBilling) return;
    const cleanPin = shipPincode.replace(/\D/g, '');
    if (cleanPin.length !== 6) {
      setShippingPinVillages([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/checkout/pincode-lookup?pincode=${cleanPin}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled || !data?.success) return;
        if (data.village) setShipVillage((prev) => prev || data.village);
        if (data.taluk) setShipTaluk((prev) => prev || data.taluk);
        if (data.district) setShipDistrict((prev) => prev || data.district);
        if (Array.isArray(data.villages)) setShippingPinVillages(data.villages);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [shipPincode, sameAsBilling]);

  // Calculate map distance from Shipping Address -> Nearest Warehouse via Map API
  useEffect(() => {
    const activePin = (sameAsBilling ? pincode : shipPincode).replace(/\D/g, '');
    const activeDist = (sameAsBilling ? district : shipDistrict).trim();
    const activeTaluk = (sameAsBilling ? taluk : shipTaluk).trim();
    const activeVillage = (sameAsBilling ? village : shipVillage).trim();
    const activeLine = (sameAsBilling ? address : shipAddress).trim();
    if (activePin.length !== 6 && !activeDist) {
      setRouteEstimate(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      fetch('/api/distance/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          addressLine: activeLine,
          village: activeVillage,
          taluk: activeTaluk,
          district: activeDist,
          pincode: activePin,
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (cancelled || !data?.success || !data?.nearest) return;
          setRouteEstimate({
            warehouseName: data.nearest.warehouseName,
            distanceKm: data.nearest.distanceKm,
            durationMinutes: data.nearest.durationMinutes,
            mapUrl: data.nearest.mapUrl,
            userLat: data.userCoords?.lat,
            userLng: data.userCoords?.lng,
          });
        })
        .catch(() => {});
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [sameAsBilling, pincode, district, taluk, village, address, shipPincode, shipDistrict, shipTaluk, shipVillage, shipAddress]);

  // Sync Shipping Address when "Same as Billing Address" is checked
  useEffect(() => {
    if (sameAsBilling) {
      setShipName(name);
      setShipMobile(mobile);
      setShipEmail(email);
      setShipAddress(address);
      setShipVillage(village);
      setShipTaluk(taluk);
      setShipDistrict(district);
      setShipPincode(pincode);
      setShippingAutoFilled(false);
    }
  }, [sameAsBilling, name, mobile, email, address, village, taluk, district, pincode]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedSession = sessionStorage.getItem('agri_checkout_items');
      const userCart = user?.id ? localStorage.getItem(`agri_cart_items_${user.id}`) : null;
      const raw = storedSession || userCart;
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setCheckoutItems(parsed.map((p: any) => ({
              productId: p.id || p.productId,
              variantId: p.variantId,
              variantTitle: p.variantTitle,
              selectedAttributes: p.selectedAttributes,
              selectedAttributesSummary: p.selectedAttributesSummary,
              sku: p.sku,
              quantity: p.quantity || 1,
              name: p.name,
              price: p.price,
              originalPrice: p.originalPrice,
              discountAmount: p.discountAmount,
              discountName: p.discountName,
            })));
          }
        } catch (e) {}
      }
    }
  }, [user?.id]);

  const clearCartAfterOrder = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('agri_cart_items');
      if (user?.id) localStorage.removeItem(`agri_cart_items_${user.id}`);
      sessionStorage.removeItem('agri_checkout_items');
      window.dispatchEvent(new Event('cartUpdated'));
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const phoneValidation = validatePhoneNumber(mobile);
    if (!phoneValidation.valid) {
      setErrorMessage(phoneValidation.error || 'Please enter a valid 10-digit mobile number for Billing Address.');
      return;
    }

    const emailValidation = validateEmailOptional(email);
    if (!emailValidation.valid) {
      setErrorMessage(emailValidation.error || 'Please enter a valid email address for Billing Address.');
      return;
    }

    const pinValidation = validatePinCode(pincode);
    if (!pinValidation.valid) {
      setErrorMessage(pinValidation.error || 'Please enter a valid 6-digit PIN code for Billing Address.');
      return;
    }

    const targetShipName = sameAsBilling ? name : shipName;
    const targetShipMobile = sameAsBilling ? mobile : shipMobile;
    const targetShipEmail = sameAsBilling ? email : shipEmail;
    const targetShipAddress = sameAsBilling ? address : shipAddress;
    const targetShipVillage = sameAsBilling ? village : shipVillage;
    const targetShipTaluk = sameAsBilling ? taluk : shipTaluk;
    const targetShipDistrict = sameAsBilling ? district : shipDistrict;
    const targetShipPincode = sameAsBilling ? pincode : shipPincode;

    const shipPhoneValidation = validatePhoneNumber(targetShipMobile);
    if (!shipPhoneValidation.valid) {
      setErrorMessage(shipPhoneValidation.error || 'Please enter a valid 10-digit mobile number for Shipping Address.');
      return;
    }

    const shipEmailValidation = validateEmailOptional(targetShipEmail);
    if (!shipEmailValidation.valid) {
      setErrorMessage(shipEmailValidation.error || 'Please enter a valid email address for Shipping Address.');
      return;
    }

    const shipPinValidation = validatePinCode(targetShipPincode);
    if (!shipPinValidation.valid) {
      setErrorMessage(shipPinValidation.error || 'Please enter a valid 6-digit PIN code for Shipping Address.');
      return;
    }

    const cleanMobile = phoneValidation.cleaned!;
    const cleanPin = pinValidation.cleaned!;
    const cleanShipMobile = shipPhoneValidation.cleaned!;
    const cleanShipPin = shipPinValidation.cleaned!;

    const billingPayload = {
      fullName: name.trim(),
      mobile: cleanMobile,
      email: emailValidation.cleaned || undefined,
      addressLine: address.trim(),
      village: village.trim(),
      taluk: taluk.trim(),
      district: district.trim() || 'Karnataka',
      state: 'Karnataka',
      pincode: cleanPin,
    };

    const shippingPayload = {
      fullName: targetShipName.trim(),
      mobile: cleanShipMobile,
      email: shipEmailValidation.cleaned || undefined,
      addressLine: targetShipAddress.trim(),
      village: targetShipVillage.trim(),
      taluk: targetShipTaluk.trim(),
      district: targetShipDistrict.trim() || 'Karnataka',
      state: 'Karnataka',
      pincode: cleanShipPin,
      ...(routeEstimate?.userLat && routeEstimate?.userLng
        ? { gpsLatitude: routeEstimate.userLat, gpsLongitude: routeEstimate.userLng }
        : {}),
      ...(routeEstimate?.distanceKm ? { estimatedDistanceKm: routeEstimate.distanceKm } : {}),
    };

    // Persist filled addresses in localStorage so future orders can auto-fill on name + phone match
    persistSavedAddress({
      fullName: billingPayload.fullName,
      mobile: billingPayload.mobile,
      email: billingPayload.email || '',
      addressLine: billingPayload.addressLine,
      village: billingPayload.village,
      taluk: billingPayload.taluk,
      district: billingPayload.district,
      pincode: billingPayload.pincode,
    });
    if (!sameAsBilling) {
      persistSavedAddress({
        fullName: shippingPayload.fullName,
        mobile: shippingPayload.mobile,
        email: shippingPayload.email || '',
        addressLine: shippingPayload.addressLine,
        village: shippingPayload.village,
        taluk: shippingPayload.taluk,
        district: shippingPayload.district,
        pincode: shippingPayload.pincode,
      });
    }

    setIsSubmitting(true);

    try {
      const res = await fetch('/api/checkout/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.id || `usr-customer-${cleanMobile}`,
          items: checkoutItems,
          billingAddress: billingPayload,
          shippingAddress: shippingPayload,
          paymentMethod,
          notes,
        }),
      });

      const data = await res.json();
      if (!data.success) {
        setErrorMessage(data.message || 'Could not complete order');
        setIsSubmitting(false);
        return;
      }

      // Sync remaining stock quantity to client overrides so Admin Products, Low Stock, and Frontend update immediately
      if (typeof window !== 'undefined' && Array.isArray(data.updatedStocks)) {
        for (const st of data.updatedStocks) {
          if (!st?.productId) continue;
          const existingOv = getProductOverrideById(st.productId) || {};
          const currentOvStock =
            existingOv.stockQuantity !== undefined
              ? Math.max(0, Number(existingOv.stockQuantity) - (Number(st.orderedQty) || 0))
              : st.remainingStock;
          if (currentOvStock !== undefined) {
            saveProductOverride({
              ...existingOv,
              id: st.productId,
              stockQuantity: currentOvStock,
              stock: currentOvStock,
              availableQty: currentOvStock,
              maxOrderQty: currentOvStock,
            });
          }
        }
      }

      if (paymentMethod !== 'COD') {
        sessionStorage.setItem(
          'agri_pending_online_payment',
          JSON.stringify({
            type: 'order',
            title: `Order #${data.order?.orderNumber || ''}`,
            amount: data.order?.totalAmount || totalAmount,
            customerName: name.trim(),
            customerMobile: cleanMobile,
            returnUrl: '/checkout',
            orderData: data,
          })
        );
        router.push('/payment');
        return;
      }

      // Cash on Delivery confirmation modal
      setSandboxOrderData(data);
      setShowSandboxModal(true);
      setIsSubmitting(false);
    } catch (err: any) {
      setErrorMessage(err.message || 'Error placing order');
      setIsSubmitting(false);
    }
  };

  const handleSimulatePaymentSuccess = async () => {
    if (!sandboxOrderData) return;
    setIsSubmitting(true);

    if (paymentMethod === 'COD') {
      clearCartAfterOrder();
      router.push(
        `/order-success?id=${sandboxOrderData.order.orderNumber}&wh=${encodeURIComponent(sandboxOrderData.order.assignedWarehouseName)}`
      );
      return;
    }

    try {
      const verifyRes = await fetch('/api/checkout/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: sandboxOrderData.order.id,
          razorpayOrderId: sandboxOrderData.paymentDetails.razorpayOrderId,
          razorpayPaymentId: `pay_sand_${Date.now()}`,
          razorpaySignature: sandboxOrderData.paymentDetails.testSignature || 'sig_sandbox_verified_test',
        }),
      });

      const verifyData = await verifyRes.json();
      if (verifyData.success) {
        clearCartAfterOrder();
        router.push(
          `/order-success?id=${sandboxOrderData.order.orderNumber}&wh=${encodeURIComponent(sandboxOrderData.order.assignedWarehouseName)}`
        );
      } else {
        alert(verifyData.message || 'Verification failed');
        setIsSubmitting(false);
      }
    } catch (err: any) {
      alert('Payment processing error: ' + err.message);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 text-xs">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Secure Checkout &amp; Dark Warehouse Routing</h1>
        <p className="text-xs text-slate-500 mt-1">Delivery address validation, automatic dark warehouse inventory assignment, and payment.</p>
      </div>

      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {!authLoading && !isLoggedIn ? (
        <AuthRequiredGate
          title="Sign in required to place an order"
          description="Please sign in to your account or sign up to complete your order."
          redirectPath="/checkout"
        />
      ) : (
      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Address & Payment */}
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Billing Address Card */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-agri-green" />
                1. Billing Address Details
              </h3>
              {billingAutoFilled && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                  Auto-filled from previous order
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Farmer Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mobile Number (10 Digits, Non-Repeating) *</label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit mobile number"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Email Address (Optional — validated if entered)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Optional: e.g. farmer@example.com"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Farm Plot / Street / Landmark *</label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Sy. No 14, Main Road, Near Gram Panchayat"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Village / Town *</label>
                <input
                  type="text"
                  required
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="e.g. Byadgi"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
                {billingPinVillages.length > 1 && (
                  <select
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    className="mt-1.5 w-full p-2 border border-emerald-200 bg-emerald-50/50 rounded-xl text-[11px] font-semibold text-emerald-900 outline-none"
                  >
                    {billingPinVillages.map((v) => (
                      <option key={v} value={v}>
                        Select Village for PIN {pincode}: {v}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Taluk *</label>
                <input
                  type="text"
                  required
                  value={taluk}
                  onChange={(e) => setTaluk(e.target.value)}
                  placeholder="e.g. Byadgi"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">District (Karnataka) *</label>
                <input
                  type="text"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="e.g. Haveri"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">PIN Code (6 Digits) *</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-digit PIN code (e.g. 581106)"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
              </div>
            </div>
          </div>

          {/* 2. Shipping Address Card */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                  <Truck className="w-4 h-4 text-agri-green" />
                  2. Shipping / Delivery Address Details
                </h3>
                {shippingAutoFilled && !sameAsBilling && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                    Auto-filled from previous order
                  </span>
                )}
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-xs hover:bg-emerald-100 transition">
                <input
                  type="checkbox"
                  checked={sameAsBilling}
                  onChange={(e) => setSameAsBilling(e.target.checked)}
                  className="w-4 h-4 accent-agri-green rounded cursor-pointer"
                />
                <span>Same as Billing Address</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Recipient Full Name *</label>
                <input
                  type="text"
                  required
                  value={shipName}
                  onChange={(e) => {
                    if (sameAsBilling) setSameAsBilling(false);
                    setShipName(e.target.value);
                  }}
                  placeholder="Enter recipient full name"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mobile Number (10 Digits, Non-Repeating) *</label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={shipMobile}
                  onChange={(e) => {
                    if (sameAsBilling) setSameAsBilling(false);
                    setShipMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                  }}
                  placeholder="10-digit mobile number"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Email Address (Optional — validated if entered)</label>
                <input
                  type="email"
                  value={shipEmail}
                  onChange={(e) => {
                    if (sameAsBilling) setSameAsBilling(false);
                    setShipEmail(e.target.value);
                  }}
                  placeholder="Optional: e.g. farmer@example.com"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Farm Plot / Street / Landmark *</label>
                <input
                  type="text"
                  required
                  value={shipAddress}
                  onChange={(e) => {
                    if (sameAsBilling) setSameAsBilling(false);
                    setShipAddress(e.target.value);
                  }}
                  placeholder="e.g. Sy. No 14, Main Road, Near Gram Panchayat"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Village / Town *</label>
                <input
                  type="text"
                  required
                  value={shipVillage}
                  onChange={(e) => {
                    if (sameAsBilling) setSameAsBilling(false);
                    setShipVillage(e.target.value);
                  }}
                  placeholder="e.g. Byadgi"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
                {shippingPinVillages.length > 1 && !sameAsBilling && (
                  <select
                    value={shipVillage}
                    onChange={(e) => setShipVillage(e.target.value)}
                    className="mt-1.5 w-full p-2 border border-emerald-200 bg-emerald-50/50 rounded-xl text-[11px] font-semibold text-emerald-900 outline-none"
                  >
                    {shippingPinVillages.map((v) => (
                      <option key={v} value={v}>
                        Select Village for PIN {shipPincode}: {v}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Taluk *</label>
                <input
                  type="text"
                  required
                  value={shipTaluk}
                  onChange={(e) => {
                    if (sameAsBilling) setSameAsBilling(false);
                    setShipTaluk(e.target.value);
                  }}
                  placeholder="e.g. Byadgi"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">District (Karnataka) *</label>
                <input
                  type="text"
                  required
                  value={shipDistrict}
                  onChange={(e) => {
                    if (sameAsBilling) setSameAsBilling(false);
                    setShipDistrict(e.target.value);
                  }}
                  placeholder="e.g. Haveri"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">PIN Code (6 Digits) *</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={shipPincode}
                  onChange={(e) => {
                    if (sameAsBilling) setSameAsBilling(false);
                    setShipPincode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  }}
                  placeholder="6-digit PIN code (e.g. 581106)"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Delivery Notes (Optional)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Please call before delivery, tractor path via north canal"
                  className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-1 focus:ring-agri-green"
                />
              </div>
            </div>

            {routeEstimate && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    Nearest Dispatch Hub: <strong>{routeEstimate.warehouseName}</strong> • Map Distance:{' '}
                    <strong>{routeEstimate.distanceKm} km</strong> (~{routeEstimate.durationMinutes} mins)
                  </span>
                </div>
                {routeEstimate.mapUrl && (
                  <a
                    href={routeEstimate.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-emerald-800 underline hover:text-emerald-950"
                  >
                    View Map Route ↗
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Payment Method Card */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
              <CreditCard className="w-4 h-4 text-agri-green" />
              3. Payment Method (Online Payment &bull; Cash on Delivery)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                onClick={() => setPaymentMethod('UPI')}
                className={`p-4 rounded-2xl border cursor-pointer transition flex flex-col items-center justify-center text-center space-y-2 ${
                  paymentMethod !== 'COD' ? 'border-agri-green bg-emerald-50 text-agri-green-dark font-extrabold shadow-2xs ring-2 ring-emerald-500/20' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <CreditCard className="w-5 h-5 text-agri-green" />
                <span className="text-xs font-bold">Online Payment</span>
                <span className="text-[10px] text-slate-500 font-normal">Credit Card &amp; UPI Payments</span>
              </label>

              <label
                onClick={() => setPaymentMethod('COD')}
                className={`p-4 rounded-2xl border cursor-pointer transition flex flex-col items-center justify-center text-center space-y-2 ${
                  paymentMethod === 'COD' ? 'border-agri-green bg-emerald-50 text-agri-green-dark font-extrabold shadow-2xs ring-2 ring-emerald-500/20' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Banknote className="w-5 h-5 text-agri-green" />
                <span className="text-xs font-bold">Cash on Delivery</span>
                <span className="text-[10px] text-slate-500 font-normal">Pay cash upon farm delivery</span>
              </label>
            </div>

            {paymentMethod === 'COD' && (
              <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-2xl flex items-start gap-2.5 text-amber-950">
                <Banknote className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed">
                  <strong>Cash on Delivery (COD) Selected:</strong> Pay in cash or via field QR directly to the delivery agent when your agricultural order arrives at your farm gate.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Order Review & Submission */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="font-extrabold text-sm text-slate-900 border-b border-slate-100 pb-3">
              Fulfillment Summary
            </h3>

            {/* Itemized Cart Breakdown */}
            <div className="space-y-2 border-b border-slate-100 pb-3 max-h-52 overflow-y-auto">
              {checkoutItems.map((item, idx) => (
                <div key={idx} className="flex justify-between items-start gap-2 text-[11px]">
                  <div className="text-slate-700 font-semibold line-clamp-1 flex-1">
                    {item.name || `Item #${idx + 1}`} <span className="text-slate-400 font-normal">&times; {item.quantity}</span>
                  </div>
                  <div className="font-bold text-slate-900 shrink-0">
                    ₹{((item.price || 500) * (item.quantity || 1)).toLocaleString('en-IN')}
                  </div>
                </div>
              ))}
            </div>

            {(() => {
              const calcSubtotal = checkoutItems.reduce((sum, i) => sum + (i.price || 500) * (i.quantity || 1), 0);
              const calcTax = Math.round(calcSubtotal * 0.05);
              const calcFreight = calcSubtotal >= 10000 ? 0 : 250;
              const calcTotal = Math.max(0, calcSubtotal + calcTax + calcFreight);
              return (
                <div className="space-y-2 text-slate-600">
                  <div className="flex justify-between">
                    <span>Items in Cart:</span>
                    <span className="font-bold text-slate-900">{checkoutItems.reduce((s, i) => s + (i.quantity || 1), 0)} unit(s)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span className="font-bold text-slate-900">₹{calcSubtotal.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Agri GST (5%):</span>
                    <span className="font-semibold text-slate-900">₹{calcTax.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Routing Hub:</span>
                    <span className="font-bold text-slate-900">Nearest Regional Dark Hub</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Freight:</span>
                    <span className="font-bold text-emerald-700">{calcFreight === 0 ? 'FREE Express' : `₹${calcFreight}`}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Payment Mode:</span>
                    <span className="font-bold text-emerald-800">
                      {paymentMethod === 'UPI' ? 'UPI Payment' : paymentMethod === 'CARD' ? 'Credit Card' : 'Cash on Delivery'}
                    </span>
                  </div>
                  <div className="border-t border-slate-200 pt-2.5 flex justify-between items-center text-sm font-black text-slate-950">
                    <span>Estimated Total:</span>
                    <span className="text-base text-agri-green-dark">₹{calcTotal.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              );
            })()}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-agri-green hover:bg-agri-green-dark text-white font-extrabold py-3.5 rounded-2xl transition flex items-center justify-center gap-2 shadow-xs"
            >
              {isSubmitting ? 'Reserving Stock & Processing...' : 'Place Farm Order & Proceed to Payment'}
            </button>

            <div className="pt-2 text-[10px] text-slate-400 space-y-1">
              <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" /> 100% Guaranteed Stock Reservation
              </div>
              <p>Supports Online Payment (UPI, Credit Card) &amp; Cash on Delivery.</p>
            </div>
          </div>
        </div>
      </form>
      )}

      {/* Sandbox Payment Modal with Online Payment (UPI, Credit Card) & Cash on Delivery */}
      {showSandboxModal && sandboxOrderData && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl animate-scaleIn">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <span className="bg-emerald-100 text-emerald-900 font-black text-[10px] px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  Shop Order Payment Gateway
                </span>
                <h3 className="text-base font-black text-slate-900 mt-1">Complete Your Payment</h3>
              </div>
              <button
                onClick={() => setShowSandboxModal(false)}
                className="text-slate-400 hover:text-slate-600 text-base font-bold"
              >
                &times;
              </button>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl space-y-1 text-[11px]">
              <div className="font-bold flex items-center gap-1">
                <Banknote className="w-3.5 h-3.5 text-amber-700" />
                Cash on Delivery (Pay at Farm Gate)
              </div>
              <p>Pay ₹{sandboxOrderData.order.totalAmount.toLocaleString('en-IN')} in cash upon receiving your products.</p>
            </div>

            <div className="space-y-2 bg-slate-50 p-4 rounded-2xl text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500">Order Reference:</span>
                <span className="font-mono font-bold text-slate-900">{sandboxOrderData.order.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Selected Payment:</span>
                <span className="font-bold text-emerald-800">
                  {paymentMethod === 'UPI' ? `UPI Pay (${upiId || 'Instant QR'})` : paymentMethod === 'CARD' ? `Credit Card` : 'Cash on Delivery (COD)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Payable:</span>
                <span className="font-extrabold text-sm text-slate-900">
                  ₹{sandboxOrderData.order.totalAmount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <button
                onClick={handleSimulatePaymentSuccess}
                disabled={isSubmitting}
                className="w-full bg-agri-green hover:bg-agri-green-dark text-white font-extrabold py-3 rounded-xl transition shadow-xs flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                {isSubmitting
                  ? 'Processing Order...'
                  : paymentMethod === 'COD'
                  ? `Confirm Cash on Delivery Order (₹${sandboxOrderData.order.totalAmount.toLocaleString('en-IN')})`
                  : `Pay ₹${sandboxOrderData.order.totalAmount.toLocaleString('en-IN')} via ${paymentMethod === 'UPI' ? 'UPI Payment' : 'Credit Card'}`}
              </button>

              <button
                onClick={() => setShowSandboxModal(false)}
                className="w-full py-2 text-slate-500 hover:text-slate-800 font-semibold text-center"
              >
                Cancel / Modify Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
