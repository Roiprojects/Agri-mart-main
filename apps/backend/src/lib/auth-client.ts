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

export function dispatchAuthChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_EVENT));
  }
}

export function setClientAuthUser(_user: AuthUser) {
  // Session is maintained via HTTP-only cookie; trigger UI refresh only.
  dispatchAuthChanged();
}

export async function clearClientAuthUser() {
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // ignore network errors
  }
  dispatchAuthChanged();
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) {
        setUser(null);
        return null;
      }
      const json = await res.json();
      if (json.success && json.authenticated && json.user) {
        setUser(json.user);
        return json.user as AuthUser;
      }
      setUser(null);
      return null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
    const handler = () => {
      refreshAuth();
    };
    window.addEventListener(AUTH_EVENT, handler);
    return () => window.removeEventListener(AUTH_EVENT, handler);
  }, [refreshAuth]);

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
