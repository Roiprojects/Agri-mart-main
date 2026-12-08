'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  MapPin,
  Package,
  ShoppingBag,
  ArrowLeftRight,
  FileText,
} from 'lucide-react';
import { useWmsContext } from './WmsContext';

interface NavModule {
  id: string;
  label: string;
  href: string;
  matchPrefixes: string[];
  icon: React.ComponentType<{ className?: string }>;
  countKey?: 'ordersDispatch' | 'incoming';
}

const NAV_MODULES: NavModule[] = [
  {
    id: 'orders',
    label: '1. Orders & Dispatch',
    href: '/warehouse/orders',
    matchPrefixes: ['/warehouse/orders', '/warehouse/deliveries'],
    icon: ShoppingBag,
    countKey: 'ordersDispatch',
  },
  {
    id: 'stock',
    label: '2. Stock & Rentals',
    href: '/warehouse/stock',
    matchPrefixes: ['/warehouse/stock'],
    icon: Package,
  },
  {
    id: 'transfers',
    label: '3. STR & Transfers',
    href: '/warehouse/transfers',
    matchPrefixes: ['/warehouse/transfers', '/warehouse/incoming'],
    icon: ArrowLeftRight,
    countKey: 'incoming',
  },
  {
    id: 'reports',
    label: '4. Stock Ledger',
    href: '/warehouse/reports',
    matchPrefixes: ['/warehouse/reports', '/warehouse/exceptions', '/warehouse/outbound', '/warehouse/invoices'],
    icon: FileText,
  },
  {
    id: 'locations',
    label: '5. Warehouses & Drivers',
    href: '/warehouse/locations',
    matchPrefixes: ['/warehouse/locations'],
    icon: MapPin,
  },
];

export function WmsNavBar() {
  const pathname = usePathname();
  const { counts, loading } = useWmsContext();

  return (
    <nav
      aria-label="Warehouse Management Modules"
      className="bg-white border border-slate-200/80 rounded-xl shadow-xs px-2 py-1.5 overflow-x-auto no-scrollbar print:hidden"
    >
      <div className="flex items-center gap-1 min-w-max">
        {NAV_MODULES.map((mod) => {
          const Icon = mod.icon;
          const isActive = mod.matchPrefixes.some(
            (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
          );
          const count = mod.countKey && !loading ? counts[mod.countKey] : 0;

          return (
            <Link
              key={mod.id}
              href={mod.href}
              aria-current={isActive ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
              <span>{mod.label}</span>
              {mod.countKey && count > 0 && (
                <span
                  className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-semibold tabular-nums ${
                    isActive
                      ? 'bg-emerald-500/20 text-emerald-200'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  {count}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
