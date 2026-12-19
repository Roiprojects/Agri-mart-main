'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-client';
import { AuthRequiredGate } from '@/components/auth/AuthRequiredGate';
import { validatePhoneNumber } from '@/lib/validation';
import { ArrowLeft, MapPin, Plus, Trash2, CheckCircle2, Home, LocateFixed, Loader2, Pencil, RefreshCw } from 'lucide-react';

const EMPTY_ADDRESS = {
  fullName: '',
  mobile: '',
  alternateMobile: '',
  addressLine: '',
  landmark: '',
  taluk: '',
  village: '',
  district: '',
  state: 'Karnataka',
  pincode: '',
  latitude: null as number | null,
  longitude: null as number | null,
  isDefaultShipping: true,
};

export default function CustomerAddressesPage() {
  const { user, isLoggedIn, isLoading: authLoading } = useAuth();
  const [addresses, setAddresses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [newAddress, setNewAddress] = useState({ ...EMPTY_ADDRESS });
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [pinLookupLoading, setPinLookupLoading] = useState(false);
  const [pinAutoNote, setPinAutoNote] = useState<string | null>(null);
  const [pinManuallyEdited, setPinManuallyEdited] = useState(false);
  const [addressTextEdited, setAddressTextEdited] = useState(false);

  const handleUseLiveLocation = () => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setGpsStatus({ type: 'error', message: 'Geolocation is not supported by your browser.' });
      return;
    }
    setGpsLoading(true);
    setGpsStatus(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setNewAddress((prev) => ({ ...prev, latitude: lat, longitude: lng }));

        try {
          let populated = false;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=en`,
            { headers: { Accept: 'application/json', 'Accept-Language': 'en' } }
          );
          if (res.ok) {
            const data = await res.json();
            const addr = data?.address || {};
            const areaParts = [
              addr.amenity || addr.building || addr.residential,
              addr.neighbourhood || addr.quarter || addr.suburb || addr.locality || addr.hamlet,
              addr.road || addr.street || addr.pedestrian,
            ].filter(Boolean);
            const uniqueAreaParts = Array.from(new Set(areaParts));
            const village = addr.village || addr.town || addr.city_district || addr.city || '';
            const taluk = addr.county || addr.state_district || village || '';
            const district = addr.state_district || addr.city || addr.county || '';
            const state = addr.state || 'Karnataka';
            const pincode = String(addr.postcode || '').replace(/\D/g, '').slice(0, 6);
            const fallbackDisplay = String(data?.display_name || '')
              .split(',')
              .map((s: string) => s.trim())
              .filter(Boolean)
              .slice(0, 3)
              .join(', ');
            const resolvedAddressLine = uniqueAreaParts.join(', ') || fallbackDisplay;
            const resolvedLandmark = addr.amenity || addr.building || addr.neighbourhood || addr.suburb || '';

            setNewAddress((prev) => ({
              ...prev,
              latitude: lat,
              longitude: lng,
              addressLine: resolvedAddressLine || prev.addressLine,
              landmark: resolvedLandmark || prev.landmark,
              village: village || prev.village,
              taluk: taluk || prev.taluk,
              district: district || prev.district,
              state: state || prev.state,
              pincode: pincode || prev.pincode,
            }));
            populated = Boolean(resolvedAddressLine || village || district || pincode);
          }

          if (!populated) {
            const bdcRes = await fetch(
              `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
            );
            if (bdcRes.ok) {
              const bdc = await bdcRes.json();
              const locality = bdc?.locality || '';
              const city = bdc?.city || '';
              const state = bdc?.principalSubdivision || 'Karnataka';
              const pincode = String(bdc?.postcode || '').replace(/\D/g, '').slice(0, 6);
              const bdcLine = [locality, city].filter(Boolean).join(', ');
              setNewAddress((prev) => ({
                ...prev,
                latitude: lat,
                longitude: lng,
                addressLine: bdcLine || prev.addressLine,
                village: locality || city || prev.village,
                taluk: city || locality || prev.taluk,
                district: city || prev.district,
                state: state || prev.state,
                pincode: pincode || prev.pincode,
              }));
            }
          }

          setGpsStatus({
            type: 'success',
            message: `Live GPS location captured (${lat}, ${lng}). Address fields updated!`,
          });
          setPinManuallyEdited(false);
          setAddressTextEdited(false);
          setPinAutoNote('Auto-detected from GPS (editable)');
        } catch {
          setGpsStatus({
            type: 'success',
            message: `Live GPS coordinates captured (${lat}, ${lng}). Please verify address fields below.`,
          });
        } finally {
          setGpsLoading(false);
        }
      },
      (err) => {
        setGpsLoading(false);
        setGpsStatus({
          type: 'error',
          message: err?.message || 'Unable to access live GPS location. Please allow location permission.',
        });
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  useEffect(() => {
    if (user) {
      setNewAddress((prev) => ({
        ...prev,
        fullName: prev.fullName || user.fullName || user.name || '',
        mobile: prev.mobile || user.mobileNumber || user.mobile || '',
      }));
    }
  }, [user]);

  const fetchAddresses = () => {
    fetch('/api/customer/addresses', { credentials: 'include', cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.data)) {
          setAddresses(data.data);
        } else {
          setAddresses([]);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    if (authLoading) return;
    if (!isLoggedIn) {
      setAddresses([]);
      setLoading(false);
      return;
    }
    fetchAddresses();
  }, [authLoading, isLoggedIn]);

  useEffect(() => {
    if (!isAdding || !addressTextEdited || pinManuallyEdited) return;
    const queryParts = [newAddress.addressLine.trim(), newAddress.village.trim(), newAddress.district.trim()]
      .filter((v) => v.length >= 3);
    if (queryParts.length === 0) return;

    const timer = setTimeout(async () => {
      setPinLookupLoading(true);
      setPinAutoNote('Detecting PIN code from address...');
      try {
        const line = newAddress.addressLine.trim();
        const village = newAddress.village.trim();
        const state = newAddress.state.trim() || 'Karnataka';
        const q = line.length >= 3
          ? [line, newAddress.district.trim() || 'Bengaluru', state].filter(Boolean).join(', ')
          : [village, newAddress.district.trim(), state].filter(Boolean).join(', ');
        const res = await fetch(`/api/distance/geocode?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
        if (res.ok) {
          const geo = await res.json();
          if (geo?.success) {
            setNewAddress((prev) => ({
              ...prev,
              pincode: geo.postcode || prev.pincode,
              latitude: typeof geo.lat === 'number' ? geo.lat : prev.latitude,
              longitude: typeof geo.lng === 'number' ? geo.lng : prev.longitude,
              taluk: geo.taluk || prev.taluk,
              district: geo.district || prev.district,
              state: geo.state || prev.state,
            }));
            if (geo.postcode) {
              setPinAutoNote(`PIN ${geo.postcode} auto-updated for entered address (editable)`);
            } else {
              setPinAutoNote('Could not detect PIN automatically — please enter or edit PIN');
            }
          }
        }
      } catch {
        setPinAutoNote('Could not detect PIN automatically — please enter or edit PIN');
      } finally {
        setPinLookupLoading(false);
      }
    }, 650);

    return () => clearTimeout(timer);
  }, [isAdding, addressTextEdited, pinManuallyEdited, newAddress.addressLine, newAddress.village, newAddress.district, newAddress.state]);

  const handleRedetectPin = async () => {
    const q = [newAddress.addressLine.trim(), newAddress.village.trim(), newAddress.taluk.trim(), newAddress.district.trim(), newAddress.state.trim() || 'Karnataka']
      .filter(Boolean)
      .join(', ');
    if (!q) return;
    setPinManuallyEdited(false);
    setPinLookupLoading(true);
    try {
      const res = await fetch(`/api/distance/geocode?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
      if (res.ok) {
        const geo = await res.json();
        if (geo?.success) {
          setNewAddress((prev) => ({
            ...prev,
            pincode: geo.postcode || prev.pincode,
            latitude: typeof geo.lat === 'number' ? geo.lat : prev.latitude,
            longitude: typeof geo.lng === 'number' ? geo.lng : prev.longitude,
            taluk: geo.taluk || prev.taluk,
            district: geo.district || prev.district,
          }));
          setPinAutoNote(geo.postcode ? `PIN ${geo.postcode} auto-updated (editable)` : 'Coordinates updated; verify PIN below');
        }
      }
    } finally {
      setPinLookupLoading(false);
    }
  };

  const handleStartEdit = (addr: any) => {
    setEditingAddressId(addr.id);
    setNewAddress({
      fullName: addr.fullName || '',
      mobile: addr.mobile || '',
      alternateMobile: addr.alternateMobile || '',
      addressLine: addr.addressLine || '',
      landmark: addr.landmark || '',
      taluk: addr.taluk || '',
      village: addr.village || '',
      district: addr.district || '',
      state: addr.state || 'Karnataka',
      pincode: addr.pincode || '',
      latitude: addr.gpsLatitude ?? addr.latitude ?? null,
      longitude: addr.gpsLongitude ?? addr.longitude ?? null,
      isDefaultShipping: Boolean(addr.isDefaultShipping),
    });
    setGpsStatus(null);
    setPinAutoNote(null);
    setPinManuallyEdited(false);
    setAddressTextEdited(false);
    setIsAdding(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const phoneCheck = validatePhoneNumber(newAddress.mobile);
    if (!phoneCheck.valid) {
      alert(phoneCheck.error || 'Please enter a valid 10-digit mobile number.');
      return;
    }
    try {
      const res = await fetch('/api/customer/addresses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          ...newAddress,
          ...(editingAddressId ? { id: editingAddressId } : {}),
          mobile: phoneCheck.cleaned || newAddress.mobile,
          gpsLatitude: newAddress.latitude ?? undefined,
          gpsLongitude: newAddress.longitude ?? undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setIsAdding(false);
        setEditingAddressId(null);
        setNewAddress({ ...EMPTY_ADDRESS });
        setPinAutoNote(null);
        fetchAddresses();
      } else {
        alert(data.message || 'Failed to save address.');
      }
    } catch (err: any) {
      alert('Error saving address: ' + err.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this address?')) return;
    try {
      const res = await fetch(`/api/customer/addresses?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        fetchAddresses();
      }
    } catch (err: any) {
      alert('Error deleting address: ' + err.message);
    }
  };

  if (!authLoading && !isLoggedIn) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <AuthRequiredGate
          title="Login required to view your addresses"
          description="Your saved delivery addresses are private to your account. Please log in or sign in to continue."
          redirectPath="/account/addresses"
        />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 text-xs">
      <Link href="/account" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline">
        <ArrowLeft className="w-4 h-4" /> Back to Account
      </Link>

      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Saved Farm &amp; Delivery Addresses</h1>
          <p className="text-xs text-slate-500 mt-0.5">Manage delivery destinations for power tillers, equipment, and bio-inputs.</p>
        </div>
        <button
          onClick={() => {
            if (isAdding) {
              setIsAdding(false);
              setEditingAddressId(null);
              setNewAddress({ ...EMPTY_ADDRESS });
              setPinAutoNote(null);
            } else {
              setEditingAddressId(null);
              setNewAddress({
                ...EMPTY_ADDRESS,
                fullName: user?.fullName || user?.name || '',
                mobile: user?.mobileNumber || user?.mobile || '',
              });
              setPinAutoNote(null);
              setPinManuallyEdited(false);
              setAddressTextEdited(false);
              setIsAdding(true);
            }
          }}
          className="bg-agri-green hover:bg-agri-green-dark text-white font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 transition shadow-xs"
        >
          <Plus className="w-4 h-4" /> {isAdding ? 'Cancel' : 'Add New Farm Address'}
        </button>
      </div>

      {isAdding && (
        <form onSubmit={handleSave} className="bg-white rounded-3xl border border-agri-green/40 p-6 shadow-sm space-y-4 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-agri-green" /> {editingAddressId ? 'Edit Farm / Delivery Address' : 'Add Karnataka Farm / Delivery Address'}
            </h3>
            <button
              type="button"
              onClick={handleUseLiveLocation}
              disabled={gpsLoading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-agri-green border border-emerald-300 font-bold text-xs transition cursor-pointer disabled:opacity-60"
            >
              {gpsLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Detecting GPS Location...
                </>
              ) : (
                <>
                  <LocateFixed className="w-4 h-4" /> Use My Live GPS Location
                </>
              )}
            </button>
          </div>

          {gpsStatus && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold border flex items-center gap-2 ${
                gpsStatus.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              <LocateFixed className="w-4 h-4 shrink-0" />
              <span>{gpsStatus.message}</span>
            </div>
          )}

          {newAddress.latitude !== null && newAddress.longitude !== null && (
            <div className="rounded-2xl overflow-hidden border border-emerald-200 bg-slate-50 space-y-2">
              <div className="px-3.5 py-2 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between text-[11px] font-bold text-emerald-900">
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-agri-green" />
                  Live GPS Pin: {newAddress.latitude}, {newAddress.longitude}
                </span>
                <a
                  href={`https://www.openstreetmap.org/?mlat=${newAddress.latitude}&mlon=${newAddress.longitude}#map=16/${newAddress.latitude}/${newAddress.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-agri-green hover:underline"
                >
                  Open Full Map &rarr;
                </a>
              </div>
              <iframe
                title="Live GPS Location Map"
                className="w-full h-48 border-0"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${newAddress.longitude - 0.008},${newAddress.latitude - 0.006},${newAddress.longitude + 0.008},${newAddress.latitude + 0.006}&layer=mapnik&marker=${newAddress.latitude},${newAddress.longitude}`}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={newAddress.fullName}
                onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })}
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mobile Number *</label>
              <input
                type="text"
                required
                value={newAddress.mobile}
                onChange={(e) => setNewAddress({ ...newAddress, mobile: e.target.value })}
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Address / Farm Plot / Sy. No *</label>
              <input
                type="text"
                required
                placeholder="Farm Plot #14, Sy. No 124, Maddur Road"
                value={newAddress.addressLine}
                onChange={(e) => {
                  setAddressTextEdited(true);
                  setPinManuallyEdited(false);
                  setNewAddress({ ...newAddress, addressLine: e.target.value });
                }}
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Village / Town *</label>
              <input
                type="text"
                required
                placeholder="e.g. Kothathi"
                value={newAddress.village}
                onChange={(e) => {
                  setAddressTextEdited(true);
                  setPinManuallyEdited(false);
                  setNewAddress({ ...newAddress, village: e.target.value });
                }}
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Taluk *</label>
              <input
                type="text"
                required
                placeholder="e.g. Mandya"
                value={newAddress.taluk}
                onChange={(e) => setNewAddress({ ...newAddress, taluk: e.target.value })}
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">District *</label>
              <input
                type="text"
                required
                placeholder="e.g. Mandya"
                value={newAddress.district}
                onChange={(e) => setNewAddress({ ...newAddress, district: e.target.value })}
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block font-semibold text-slate-700">PIN Code (For Dark Warehouse Routing) *</label>
                <button
                  type="button"
                  onClick={handleRedetectPin}
                  disabled={pinLookupLoading}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-agri-green hover:underline cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${pinLookupLoading ? 'animate-spin' : ''}`} />
                  {pinLookupLoading ? 'Updating...' : 'Auto-detect PIN'}
                </button>
              </div>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="e.g. 571401"
                value={newAddress.pincode}
                onChange={(e) => {
                  setPinManuallyEdited(true);
                  setPinAutoNote('Manually edited');
                  setNewAddress({ ...newAddress, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) });
                }}
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
              {pinAutoNote && (
                <p className="text-[11px] text-emerald-700 font-medium mt-1">{pinAutoNote}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="defaultShipping"
              checked={newAddress.isDefaultShipping}
              onChange={(e) => setNewAddress({ ...newAddress, isDefaultShipping: e.target.checked })}
              className="w-4 h-4 text-agri-green rounded"
            />
            <label htmlFor="defaultShipping" className="text-slate-700 font-semibold cursor-pointer">
              Set as primary shipping address for checkout
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setIsAdding(false);
                setEditingAddressId(null);
                setNewAddress({ ...EMPTY_ADDRESS });
                setPinAutoNote(null);
              }}
              className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl font-bold hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-agri-green hover:bg-agri-green-dark text-white rounded-xl font-bold shadow-xs"
            >
              {editingAddressId ? 'Update Address' : 'Save Address'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-16 text-center text-slate-500">Loading addresses...</div>
      ) : addresses.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-500">
          No addresses saved. Click "Add New Farm Address" to set up your delivery destination.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className={`bg-white rounded-3xl border p-6 shadow-sm space-y-3 relative ${
                addr.isDefaultShipping ? 'border-agri-green ring-2 ring-agri-green/10' : 'border-slate-200'
              }`}
            >
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-1.5 font-extrabold text-slate-900 text-sm">
                  <Home className="w-4 h-4 text-agri-green" /> {addr.fullName}
                </div>
                {addr.isDefaultShipping && (
                  <span className="bg-emerald-100 text-emerald-800 font-bold px-2.5 py-0.5 rounded-full text-[10px]">
                    Default Shipping
                  </span>
                )}
              </div>

              <div className="text-slate-600 space-y-0.5 leading-relaxed">
                <p>{addr.addressLine}</p>
                <p>
                  {addr.village && `${addr.village}, `}
                  {addr.taluk && `${addr.taluk} Taluk, `}
                  {addr.district} - {addr.pincode}
                </p>
                <p className="font-semibold text-slate-800">Phone: +91-{addr.mobile}</p>
                {(addr.gpsLatitude ?? addr.latitude) != null && (addr.gpsLongitude ?? addr.longitude) != null && (
                  <p className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 mt-1">
                    <LocateFixed className="w-3 h-3" /> GPS Verified ({Number(addr.gpsLatitude ?? addr.latitude).toFixed(4)}, {Number(addr.gpsLongitude ?? addr.longitude).toFixed(4)})
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleStartEdit(addr)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-agri-green hover:bg-emerald-50 px-2.5 py-1.5 rounded-lg transition cursor-pointer"
                  title="Edit address"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(addr.id)}
                  className="text-slate-400 hover:text-rose-600 transition p-1.5 rounded-lg cursor-pointer"
                  title="Delete address"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
