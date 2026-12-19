'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  User,
  ArrowUp,
  Activity,
  Sprout,
  Bug,
  Droplets,
  FlaskConical,
  Wheat,
  MessageSquare,
  CalendarCheck,
  PanelRightOpen,
  PanelRightClose,
  ExternalLink,
  CheckCircle2,
} from 'lucide-react';

interface LifecycleConversationalAssistantProps {
  formData: Record<string, any>;
  cropLifecycleMap: Record<string, any>;
  selectedCropId: string;
  onSelectCropId: (id: string) => void;
  newChatSignal?: number;
  onOpenLifecycleView: () => void;
}

interface ChatMsg {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  options?: string[];
  time: string;
}

const QUICK_TOPICS = [
  'Visit & Advisory',
  'Pest & Disease Alerts',
  'Irrigation & Weather',
  'Soil Health',
  'Harvest & Market',
  'Full Lifecycle Summary',
];

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function LifecycleConversationalAssistant({
  formData,
  cropLifecycleMap,
  selectedCropId,
  onSelectCropId,
  newChatSignal = 0,
  onOpenLifecycleView,
}: LifecycleConversationalAssistantProps) {
  const allCrops = [
    {
      id: 'primary',
      label: `Crop 1: ${formData.crop || 'Primary Crop'}`,
      crop: formData.crop || 'Not selected',
      variety: formData.variety || '—',
      plantingDate: formData.plantingDate || '—',
      acreage: formData.cropAcreage || formData.acres || '—',
    },
    ...(Array.isArray(formData.additionalCrops)
      ? formData.additionalCrops.map((c: any, idx: number) => ({
          id: c.id || `crop-${idx + 2}`,
          label: `Crop ${idx + 2}: ${c.crop || `Crop ${idx + 2}`}`,
          crop: c.crop || 'Not selected',
          variety: c.variety || '—',
          plantingDate: c.plantingDate || '—',
          acreage: c.cropAcreage || '—',
        }))
      : []),
  ];

  const activeCrop = allCrops.find((c) => c.id === selectedCropId) || allCrops[0];
  const lc = (cropLifecycleMap && cropLifecycleMap[activeCrop.id]) || {};

  const buildWelcomeMessage = (isInitial = false): ChatMsg => {
    const farmerName = formData.name ? ` for ${formData.name}` : '';
    return {
      id: isInitial ? 'lc-welcome-initial' : `lc-welcome-${Date.now()}`,
      sender: 'bot',
      text: `Hello! I'm your Farmer Life Cycle AI Assistant${farmerName}. Ask me about ${activeCrop.crop} (${activeCrop.label}) — including Visit & Advisory, Pest & Disease Tracking, Irrigation & Weather Alerts, Soil Health, or Harvest & Market.`,
      options: QUICK_TOPICS,
      time: isInitial ? 'Now' : nowTime(),
    };
  };

  const [messages, setMessages] = useState<ChatMsg[]>(() => [buildWelcomeMessage(true)]);
  const [inputValue, setInputValue] = useState('');
  const [showSummaryPanel, setShowSummaryPanel] = useState(true);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const lastSignalRef = useRef<number>(newChatSignal);

  useEffect(() => {
    if (newChatSignal !== lastSignalRef.current) {
      lastSignalRef.current = newChatSignal;
      setMessages([buildWelcomeMessage()]);
      setInputValue('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newChatSignal]);

  useEffect(() => {
    if (messages.length <= 1) return;
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [messages]);

  const buildReplyForQuery = (query: string): { text: string; options?: string[] } => {
    const q = query.toLowerCase();
    const farmerLabel = formData.name ? `${formData.name} (${formData.mobileNumber || 'No mobile'})` : 'Farmer (not filled yet)';
    const cropLabel = `${activeCrop.crop} (Variety: ${activeCrop.variety}, Acreage: ${activeCrop.acreage})`;

    if (q.includes('visit') || q.includes('advisory')) {
      const visits = Array.isArray(lc.visits) ? lc.visits : [];
      const latest = visits[0];
      return {
        text: latest
          ? `Visit & Advisory for ${cropLabel}: Latest visit on ${latest.visitDate || 'scheduled'} by ${latest.agronomistName || 'Agronomist'} — "${latest.observations || latest.advisory || 'Routine crop checkup'}".`
          : `Visit & Advisory for ${cropLabel}: ${visits.length} visits logged so far. Agronomist field visits and advisories are synced from the Backend Agronomy Portal and shown in the Farmer Life Cycle view.`,
        options: ['Pest & Disease Alerts', 'Irrigation & Weather', 'Open Farmer Life Cycle'],
      };
    }

    if (q.includes('pest') || q.includes('disease')) {
      const pests = Array.isArray(lc.pestAlerts) ? lc.pestAlerts : [];
      return {
        text: pests.length
          ? `Pest & Disease Tracking for ${cropLabel}: ${pests.length} recorded alert(s). Latest: ${pests[0]?.pestName || pests[0]?.issue || 'Monitoring active'}.`
          : `Pest & Disease Tracking for ${cropLabel}: No active pest or disease outbreaks reported. Preventive scouting is recommended every 7–10 days.`,
        options: ['Soil Health', 'Irrigation & Weather', 'Full Lifecycle Summary'],
      };
    }

    if (q.includes('irrigat') || q.includes('weather') || q.includes('water')) {
      return {
        text: `Irrigation & Weather Alerts for ${cropLabel}: Irrigation setup is "${formData.irrigationType || (Array.isArray(formData.irrigation) ? formData.irrigation.join(', ') : 'Standard')}" in ${formData.district || formData.taluk || 'your farm location'}. Check the Farmer Life Cycle view for scheduled moisture & weather advisories.`,
        options: ['Soil Health', 'Harvest & Market', 'Full Lifecycle Summary'],
      };
    }

    if (q.includes('soil')) {
      return {
        text: `Soil Health for ${cropLabel}: Soil type recorded as "${formData.soilType || 'Not specified'}". Soil pH, NPK balance, and organic carbon recommendations are tracked in Section 5 of Farmer Life Cycle.`,
        options: ['Visit & Advisory', 'Harvest & Market', 'Full Lifecycle Summary'],
      };
    }

    if (q.includes('harvest') || q.includes('market') || q.includes('yield')) {
      return {
        text: `Harvest & Market for ${cropLabel}: Planting Date is ${activeCrop.plantingDate}, Crop Cycle is ${formData.cropCycleDays || 120} days, and Expected Harvest Date is ${formData.harvestingDate || 'calculated from planting date'}. Market linkage & buyer dispatch status appear in Section 6.`,
        options: ['Visit & Advisory', 'Pest & Disease Alerts', 'Full Lifecycle Summary'],
      };
    }

    if (q.includes('summary') || q.includes('status') || q.includes('all')) {
      return {
        text: `Farmer Life Cycle Summary — Farmer: ${farmerLabel} | Crop: ${cropLabel} | Location: ${[formData.villagePanchayat, formData.taluk, formData.district].filter(Boolean).join(', ') || 'Pending'} | Status: ${formData.status || 'Active Draft'}. Click "Open Farmer Life Cycle" to inspect all 7 lifecycle sections.`,
        options: ['Visit & Advisory', 'Pest & Disease Alerts', 'Harvest & Market'],
      };
    }

    return {
      text: `Got it! For ${farmerLabel} — ${cropLabel}, you can ask about Visit & Advisory, Pest & Disease Alerts, Irrigation & Weather, Soil Health, or Harvest & Market, or open the full Farmer Life Cycle view anytime.`,
      options: QUICK_TOPICS,
    };
  };

  const handleSend = (textOverride?: string) => {
    const trimmed = (textOverride ?? inputValue).trim();
    if (!trimmed) return;

    if (trimmed.toLowerCase() === 'open farmer life cycle') {
      onOpenLifecycleView();
      return;
    }

    const userMsg: ChatMsg = {
      id: `lc-u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      time: nowTime(),
    };
    const reply = buildReplyForQuery(trimmed);
    const botMsg: ChatMsg = {
      id: `lc-b-${Date.now() + 1}`,
      sender: 'bot',
      text: reply.text,
      options: reply.options,
      time: nowTime(),
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    if (!textOverride) setInputValue('');
  };

  return (
    <div className="bg-white rounded-3xl border border-amber-200/90 shadow-card overflow-hidden">
      {/* Top Bar */}
      <div className="bg-gradient-to-r from-amber-950 via-emerald-950 to-teal-950 text-white px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-sm shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-black tracking-tight text-white">
                Farmer Life Cycle Chat AI
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
                Synced
              </span>
            </div>
            <p className="text-xs text-emerald-100/80">
              Ask about crop advisories, pest alerts, irrigation, soil health &amp; harvest
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSummaryPanel((prev) => !prev)}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            {showSummaryPanel ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{showSummaryPanel ? 'Hide Summary' : 'Show Summary'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenLifecycleView}
            className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Farmer Life Cycle</span>
          </button>
        </div>
      </div>

      {/* Crop Switcher Strip */}
      {allCrops.length > 0 && (
        <div className="px-4 sm:px-6 py-2.5 bg-amber-50/70 border-b border-amber-200/70 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 shrink-0">
            Active Crop:
          </span>
          {allCrops.map((crop) => (
            <button
              key={crop.id}
              type="button"
              onClick={() => onSelectCropId(crop.id)}
              className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 transition cursor-pointer border ${
                activeCrop.id === crop.id
                  ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-xs'
                  : 'bg-white text-slate-700 border-amber-200 hover:bg-amber-100'
              }`}
            >
              {crop.label}
            </button>
          ))}
        </div>
      )}

      {/* Main Split: Chat + Synced Lifecycle Summary */}
      <div className={`grid grid-cols-1 ${showSummaryPanel ? 'lg:grid-cols-12' : ''}`}>
        {/* Chat Column */}
        <div className={`${showSummaryPanel ? 'lg:col-span-8 lg:border-r border-slate-100' : ''} flex flex-col h-[520px] sm:h-[560px]`}>
          <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-gradient-to-b from-amber-50/20 to-white">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.sender === 'bot' && (
                  <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5 border border-amber-200">
                    <Sparkles className="w-4 h-4" />
                  </div>
                )}

                <div className={`max-w-[85%] space-y-2 ${msg.sender === 'user' ? 'items-end flex flex-col' : ''}`}>
                  <div
                    className={`rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs ${
                      msg.sender === 'user'
                        ? 'bg-emerald-700 text-white rounded-tr-sm'
                        : 'bg-white text-slate-800 border border-slate-200 rounded-tl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>

                  {msg.options && msg.options.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {msg.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleSend(opt)}
                          className="px-3 py-1.5 rounded-full text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 transition cursor-pointer"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}

                  <span className="text-[10px] text-slate-400 px-1">{msg.time}</span>
                </div>

                {msg.sender === 'user' && (
                  <div className="w-8 h-8 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 sm:p-4 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={`Ask about ${activeCrop.crop} lifecycle, pests, irrigation, soil...`}
              className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:bg-white transition"
            />
            <button
              type="submit"
              disabled={!inputValue.trim()}
              className="w-10 h-10 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 flex items-center justify-center transition cursor-pointer shrink-0 shadow-xs"
              aria-label="Send message"
            >
              <ArrowUp className="w-4 h-4 stroke-[2.5]" />
            </button>
          </form>
        </div>

        {/* Synced Lifecycle Summary Column */}
        {showSummaryPanel && (
          <aside className="lg:col-span-4 bg-slate-50/70 p-4 sm:p-5 space-y-4 border-t lg:border-t-0 border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
                Live Lifecycle Snapshot
              </h3>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                <CheckCircle2 className="w-3 h-3" /> Synced
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 font-medium">Farmer</span>
                <span className="font-bold text-slate-900 text-right">{formData.name || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 font-medium">Mobile</span>
                <span className="font-bold text-slate-900">{formData.mobileNumber || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 font-medium">Crop</span>
                <span className="font-bold text-emerald-800">{activeCrop.crop}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 font-medium">Variety</span>
                <span className="font-bold text-slate-900">{activeCrop.variety}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 font-medium">Acreage</span>
                <span className="font-bold text-slate-900">{activeCrop.acreage}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                7 Lifecycle Modules
              </p>
              {[
                { icon: CalendarCheck, label: '1. Visit & Advisory', topic: 'Visit & Advisory' },
                { icon: Sparkles, label: '2. Farmer Experience', topic: 'Full Lifecycle Summary' },
                { icon: Bug, label: '3. Pest & Disease', topic: 'Pest & Disease Alerts' },
                { icon: Droplets, label: '4. Irrigation & Weather', topic: 'Irrigation & Weather' },
                { icon: FlaskConical, label: '5. Soil Health', topic: 'Soil Health' },
                { icon: Wheat, label: '6. Harvest & Market', topic: 'Harvest & Market' },
                { icon: MessageSquare, label: '7. Farmer Communication', topic: 'Full Lifecycle Summary' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleSend(item.topic)}
                    className="w-full px-3 py-2 rounded-xl bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-xs font-bold text-slate-700 flex items-center gap-2 transition cursor-pointer text-left"
                  >
                    <Icon className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onOpenLifecycleView}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Sprout className="w-4 h-4 text-amber-400" />
              <span>View Full Farmer Life Cycle</span>
            </button>
          </aside>
        )}
      </div>
    </div>
  );
}
