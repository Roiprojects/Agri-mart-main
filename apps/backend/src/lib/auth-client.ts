'use client';

import { useState, useEffect, useCallback } from 'react';

export interface AuthUser {
  id: string;
  name: string;
  fullName?: string;
  mobile?: string;
  phone?: string;
  mobileNumber?: string;
  email?: string | null;
  role?: 'ADMIN' | 'EMPLOYEE' | 'CUSTOMER' | string;
  emailVerified?: boolean;
  accountStatus?: string;
}

const AUTH_EVENT = 'agri-auth-changed';

let cachedAuthUser: AuthUser | null | undefined = undefined;
let inFlightAuthRequest: Promise<AuthUser | null> | null = null;

async function fetchAuthUserShared(force = false): Promise<AuthUser | null> {
  if (!force && inFlightAuthRequest) return inFlightAuthRequest;
  inFlightAuthRequest = (async () => {
    try {
      const res = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) {
        cachedAuthUser = null;
        return null;
      }
      const json = await res.json();
      if (json.success && json.authenticated && json.user) {
        cachedAuthUser = json.user as AuthUser;
        return cachedAuthUser;
      }
      cachedAuthUser = null;
      return null;
    } catch {
      cachedAuthUser = null;
      return null;
    } finally {
      inFlightAuthRequest = null;
    }
  })();
  return inFlightAuthRequest;
}

export function dispatchAuthChanged() {
  cachedAuthUser = undefined;
  inFlightAuthRequest = null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_EVENT));
  }
}

export function setClientAuthUser(user: AuthUser) {
  cachedAuthUser = user;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_EVENT));
  }
}

export async function clearClientAuthUser() {
  cachedAuthUser = null;
  inFlightAuthRequest = null;
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
  } catch {
    // ignore network errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_EVENT));
  }
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(() => (cachedAuthUser === undefined ? null : cachedAuthUser));
  const [isLoading, setIsLoading] = useState<boolean>(() => cachedAuthUser === undefined);

  const refreshAuth = useCallback(async () => {
    const resolved = await fetchAuthUserShared(true);
    setUser(resolved);
    setIsLoading(false);
    return resolved;
  }, []);

  useEffect(() => {
    let active = true;
    fetchAuthUserShared(cachedAuthUser === undefined).then((resolved) => {
      if (!active) return;
      setUser(resolved);
      setIsLoading(false);
    });
    const handler = () => {
      fetchAuthUserShared(true).then((resolved) => {
        if (!active) return;
        setUser(resolved);
        setIsLoading(false);
      });
    };
    window.addEventListener(AUTH_EVENT, handler);
    return () => {
      active = false;
      window.removeEventListener(AUTH_EVENT, handler);
    };
  }, []);

  const logout = useCallback(async () => {
    await clearClientAuthUser();
    setUser(null);
  }, []);

  return {
    user,
    isLoggedIn: Boolean(user),
    isLoading,
    refreshAuth,
    logout,
  };
}
