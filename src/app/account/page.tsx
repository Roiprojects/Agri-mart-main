import React from 'react';
import { ApiClient } from '@/lib/api-client';
import { getSessionUserFromRequest, toPublicUser } from '@/lib/auth-server';
import { AuthRequiredGate } from '@/components/auth/AuthRequiredGate';
import { dataStore } from '@/lib/store';
import AccountProfileClient from './AccountProfileClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function AccountPage() {
  const sessionUser = await getSessionUserFromRequest();
  if (!sessionUser) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <AuthRequiredGate
          title="Login required to view your account"
          description="Please log in or sign in to view your personal profile, orders, rentals, and service bookings."
          redirectPath="/account"
        />
      </div>
    );
  }

  let orders: any[] = [];
  let rentals: any[] = [];
  let services: any[] = [];

  try {
    const [ordRes, rentRes, servRes] = await Promise.allSettled([
      ApiClient.getCustomerOrders(sessionUser.id),
      ApiClient.getCustomerRentals(sessionUser.id),
      ApiClient.getCustomerServices(sessionUser.id),
    ]);

    const dbOrders =
      ordRes.status === 'fulfilled' && ordRes.value?.success && ordRes.value?.data
        ? ordRes.value.data
        : [];
    const memOrders = dataStore.orders.filter((o: any) => o.userId === sessionUser.id);
    const seen = new Set(dbOrders.map((o: any) => o.id));
    orders = [...memOrders.filter((o: any) => !seen.has(o.id)), ...dbOrders];
    if (rentRes.status === 'fulfilled' && rentRes.value?.success && rentRes.value?.data) {
      rentals = rentRes.value.data;
    }
    if (servRes.status === 'fulfilled' && servRes.value?.success && servRes.value?.data) {
      services = servRes.value.data;
    }
  } catch {
    // Graceful fallback
  }

  const pub = toPublicUser(sessionUser);

  return (
    <AccountProfileClient
      initialUser={{
        id: pub.id,
        fullName: pub.fullName,
        firstName: pub.firstName,
        lastName: pub.lastName,
        gender: pub.gender,
        email: pub.email,
        mobileNumber: pub.mobileNumber,
      }}
      counts={{
        orders: orders.length + rentals.length + services.length,
        rentals: rentals.length,
        services: services.length,
      }}
    />
  );
}
