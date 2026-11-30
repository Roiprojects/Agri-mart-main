import React from 'react';
import Link from 'next/link';
import { SITE_CONFIG } from '@/lib/config';
import { Phone, Mail, MapPin, Shield, Sprout, ChevronRight } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-slate-950 text-slate-300 text-sm relative overflow-hidden">
      {/* Top Emerald-to-Gold Brand Accent Line */}
      <div className="h-1 w-full bg-gradient-to-r from-agri-green via-emerald-400 to-amber-400" />

      {/* 4 Pillars Highlight */}
      <div className="bg-emerald-950/60 border-b border-emerald-900/50 py-7 px-4">
        <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="flex items-center gap-3.5 bg-white/5 border border-white/10 rounded-2xl p-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-amber-300 font-extrabold text-xs shrink-0">
              100%
            </div>
            <div>
              <div className="font-bold text-white text-sm">Certified Agri Inputs</div>
              <div className="text-xs text-emerald-200/80">Genuine seeds, bio-fertilizers &amp; weeders</div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 bg-white/5 border border-white/10 rounded-2xl p-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-amber-300 shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-white text-sm">1-Year AMC &amp; Warranty</div>
              <div className="text-xs text-emerald-200/80">Free service across 1,500+ dealer network</div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 bg-white/5 border border-white/10 rounded-2xl p-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-amber-300 font-extrabold text-xs shrink-0">
              GPS
            </div>
            <div>
              <div className="font-bold text-white text-sm">Dark Warehouse Dispatch</div>
              <div className="text-xs text-emerald-200/80">Automated order routing within 40–60 km</div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 bg-white/5 border border-white/10 rounded-2xl p-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-amber-300 shrink-0">
              <Phone className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-white text-sm">Kisan Agronomist Line</div>
              <div className="text-xs text-emerald-200/80">Toll-Free: {SITE_CONFIG.tollFree}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
        {/* Brand & Contact */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-agri-green flex items-center justify-center text-white shadow-sm">
              <Sprout className="w-5 h-5" />
            </span>
            <div className="text-white text-xl font-black tracking-tight">
              <span className="text-amber-400">AGRI MART</span> MEGA
            </div>
          </div>

          <p className="text-xs text-slate-300/90 leading-relaxed max-w-md">
            {SITE_CONFIG.name} — {SITE_CONFIG.tagline}. An end-to-end digital agriculture platform by{' '}
            <strong className="text-white">{SITE_CONFIG.parentCompany}</strong>. Connecting farmers to products, equipment rentals, on-field services, and AI agronomy guidance.
          </p>

          <div className="space-y-2 pt-1 text-xs text-slate-300">
            <div className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
                <MapPin className="w-3.5 h-3.5" />
              </span>
              <span>
                <strong className="text-white">Headquarters:</strong> {SITE_CONFIG.headquarters}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-emerald-400 shrink-0">
                <Phone className="w-3.5 h-3.5" />
              </span>
              <span>
                <strong className="text-white">Support:</strong> {SITE_CONFIG.supportPhone}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-emerald-400 shrink-0">
                <Mail className="w-3.5 h-3.5" />
              </span>
              <span>
                <strong className="text-white">Email:</strong> {SITE_CONFIG.supportEmail}
              </span>
            </div>
          </div>
        </div>

        {/* E-Commerce Catalog */}
        <div className="lg:col-span-2 space-y-3.5">
          <h4 className="text-white font-bold text-xs uppercase tracking-wider pb-2 border-b border-emerald-500/30">
            E-Commerce Catalog
          </h4>
          <ul className="space-y-2.5 text-xs text-slate-300">
            <li>
              <Link href="/shop" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Power Weeders &amp; Tillers
              </Link>
            </li>
            <li>
              <Link href="/shop" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Knapsack &amp; Boom Sprayers
              </Link>
            </li>
            <li>
              <Link href="/shop" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Organic Bio-Fertilizers
              </Link>
            </li>
            <li>
              <Link href="/shop" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Neem Guard Bio-Pesticides
              </Link>
            </li>
            <li>
              <Link href="/shop" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Certified Hybrid Seeds
              </Link>
            </li>
            <li>
              <Link href="/crop-guidance" className="text-amber-400 hover:underline font-semibold inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-amber-400" /> 7-Stage Crop Guidance (POP)
              </Link>
            </li>
          </ul>
        </div>

        {/* Rentals & Services */}
        <div className="lg:col-span-2 space-y-3.5">
          <h4 className="text-white font-bold text-xs uppercase tracking-wider pb-2 border-b border-emerald-500/30">
            Rentals &amp; Services
          </h4>
          <ul className="space-y-2.5 text-xs text-slate-300">
            <li>
              <Link href="/rentals" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Rent Power Weeders
              </Link>
            </li>
            <li>
              <Link href="/rentals" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Rent Paddy Reapers
              </Link>
            </li>
            <li>
              <Link href="/services/tractor-ploughing-services" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Tractor Ploughing Services
              </Link>
            </li>
            <li>
              <Link href="/services/drone-precision-spraying-services" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Drone Precision Spraying
              </Link>
            </li>
            <li>
              <Link href="/services/soil-testing-laboratory-analysis" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Soil Testing Laboratory
              </Link>
            </li>
            <li>
              <Link href="/ai-advisory" className="text-amber-400 hover:underline font-semibold inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-amber-400" /> Gemini AI Crop Advisory
              </Link>
            </li>
          </ul>
        </div>

        {/* Farmer Care & Support */}
        <div className="lg:col-span-3 space-y-3.5">
          <h4 className="text-white font-bold text-xs uppercase tracking-wider pb-2 border-b border-emerald-500/30">
            Farmer Care &amp; Support
          </h4>
          <ul className="space-y-2.5 text-xs text-slate-300">
            <li>
              <Link href="/login" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Farmer &amp; Partner Login
              </Link>
            </li>
            <li>
              <Link href="/account" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Customer Dashboard
              </Link>
            </li>
            <li>
              <Link href="/account/wishlist" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Saved Equipment (Wishlist)
              </Link>
            </li>
            <li>
              <Link href="/dealers" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Authorized Dealer Workshops
              </Link>
            </li>
            <li>
              <Link href="/blog" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Agronomy Blog &amp; POP
              </Link>
            </li>
            <li>
              <Link href="/faq" className="hover:text-emerald-400 transition inline-flex items-center gap-1">
                <ChevronRight className="w-3 h-3 text-emerald-500" /> Frequently Asked Questions
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Legal & Domain Bar */}
      <div className="bg-black/40 py-4 px-4 border-t border-slate-800/80 text-xs text-slate-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-3">
          <div>
            &copy; 2026 {SITE_CONFIG.name} ({SITE_CONFIG.parentCompany}). Configured domain:{' '}
            <span className="text-amber-400 font-semibold">{SITE_CONFIG.domain}</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-slate-300">
            <Link href="/privacy-policy" className="hover:text-emerald-400 transition">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-emerald-400 transition">Terms &amp; Conditions</Link>
            <Link href="/shipping-policy" className="hover:text-emerald-400 transition">Shipping Policy</Link>
            <Link href="/faq" className="hover:text-emerald-400 transition">FAQ</Link>
            <Link href="/about" className="hover:text-emerald-400 transition">About</Link>
            <Link href="/contact" className="hover:text-emerald-400 transition">Contact</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
