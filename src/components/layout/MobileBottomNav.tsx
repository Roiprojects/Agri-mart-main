'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, ShoppingBag, ClipboardList, Tractor, ShoppingCart } from 'lucide-react';
import { useAuth } from '@/lib/auth-client';
import { readUserCart } from '@/lib/cart-storage';

export default function MobileBottomNav() {
  const pathname = usePathname() || '/';
  const { user, isLoggedIn } = useAuth();
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    const updateCount = () => {
      if (!isLoggedIn || !user?.id) {
        setCartCount(0);
        return;
      }
      const items = readUserCart(user.id);
      setCartCount(items.reduce((sum, item) => sum + (item.quantity || 1), 0));
    };
    updateCount();
    window.addEventListener('cartUpdated', updateCount);
    window.addEventListener('storage', updateCount);
    window.addEventListener('agri-auth-changed', updateCount);
    return () => {
      window.removeEventListener('cartUpdated', updateCount);
      window.removeEventListener('storage', updateCount);
      window.removeEventListener('agri-auth-changed', updateCount);
    };
  }, [isLoggedIn, user?.id]);

  const items = [
    { label: 'Home', href: '/', icon: Home, exact: true },
    { label: 'Shop', href: '/shop', icon: ShoppingBag },
    { label: 'POP', href: '/package-of-practice', icon: ClipboardList },
    { label: 'Rentals', href: '/rentals', icon: Tractor },
    { label: 'Cart', href: '/cart', icon: ShoppingCart, badge: cartCount },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur-md border-t border-emerald-950/10 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
        {items.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-all active:scale-95 ${
                isActive ? 'text-emerald-700' : 'text-slate-500 hover:text-emerald-700'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 w-8 h-0.5 rounded-full bg-emerald-600" />
              )}
              <div className="relative">
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>
              <span className="leading-tight truncate max-w-[60px]">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
