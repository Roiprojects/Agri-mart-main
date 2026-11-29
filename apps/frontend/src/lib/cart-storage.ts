'use client';

const LEGACY_CART_KEY = 'agri_cart_items';

export function getUserCartKey(userId?: string | null): string | null {
  if (!userId) return null;
  return `agri_cart_items_${userId}`;
}

export function clearLegacyAnonCart(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(LEGACY_CART_KEY);
  } catch {
    // ignore storage errors
  }
}

export function readUserCart<T = any>(userId?: string | null): T[] {
  if (typeof window === 'undefined') return [];
  clearLegacyAnonCart();
  const key = getUserCartKey(userId);
  if (!key) return [];
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeUserCart(userId: string | null | undefined, items: any[]): boolean {
  if (typeof window === 'undefined') return false;
  clearLegacyAnonCart();
  const key = getUserCartKey(userId);
  if (!key) return false;
  try {
    localStorage.setItem(key, JSON.stringify(items));
    window.dispatchEvent(new Event('cartUpdated'));
    return true;
  } catch {
    return false;
  }
}

export function clearUserCart(userId?: string | null): void {
  if (typeof window === 'undefined') return;
  clearLegacyAnonCart();
  const key = getUserCartKey(userId);
  try {
    if (key) localStorage.removeItem(key);
    window.dispatchEvent(new Event('cartUpdated'));
  } catch {
    // ignore storage errors
  }
}

export function readUserWishlist(userId?: string | null): string[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    localStorage.removeItem('agri_wishlist');
    const stored = localStorage.getItem(`agri_wishlist_${userId}`);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeUserWishlist(userId: string | null | undefined, ids: string[]): boolean {
  if (typeof window === 'undefined' || !userId) return false;
  try {
    localStorage.removeItem('agri_wishlist');
    localStorage.setItem(`agri_wishlist_${userId}`, JSON.stringify(ids));
    return true;
  } catch {
    return false;
  }
}
