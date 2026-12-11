'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Bot, User, Send, Sparkles, RotateCcw, CheckCircle2, FileText } from 'lucide-react';

interface PopConversationalAssistantProps {
  formData: Record<string, any>;
  setFormData: React.Dispatch<React.SetStateAction<any>>;
  onOpenReview: () => void;
  showFullForm: boolean;
  onToggleFullForm: () => void;
}

interface ChatMsg {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  options?: string[];
  time: string;
}

const TRACKED_FIELDS = [
  { key: 'name', label: 'Farmer Name' },
  { key: 'mobileNumber', label: 'Mobile' },
  { key: 'pinCode', label: 'PIN Code' },
  { key: 'villagePanchayat', label: 'Village' },
  { key: 'district', label: 'District' },
  { key: 'acres', label: 'Acres' },
  { key: 'soilType', label: 'Soil Type' },
  { key: 'irrigationType', label: 'Irrigation' },
  { key: 'crop', label: 'Crop' },
  { key: 'cropStage', label: 'Crop Stage' },
  { key: 'problemType', label: 'Problem' },
  { key: 'mainRequirement', label: 'Requirement' },
  { key: 'farmMaterial', label: 'Materials' },
  { key: 'equipment', label: 'Equipment' },
];

const timeNow = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

export function PopConversationalAssistant({
  formData,
  setFormData,
  onOpenReview,
  showFullForm,
  onToggleFullForm,
}: PopConversationalAssistantProps) {
  const [currentStepKey, setCurrentStepKey] = useState<string>('name');
  const [quickOptions, setQuickOptions] = useState<string[]>([]);
  const [isComplete, setIsComplete] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [inputVal, setInputVal] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'init-0',
      sender: 'bot',
      text: 'Namaskara! I am your Agri-Mart POP AI Assistant. Chat with me naturally — I will ask one question at a time, automatically extract and fill all Package of Practice fields in the background, and only move forward once each required detail is captured. First, what is the farmer’s full name?',
      time: timeNow(),
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const filledCount = TRACKED_FIELDS.filter((f) => Boolean(String(formData[f.key] || '').trim())).length;

  const sendMessage = async (raw: string) => {
    const val = raw.trim();
    if (!val || isSending) return;
    setInputVal('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, sender: 'user', text: val, time: timeNow() }]);
    setIsSending(true);

    try {
      const res = await fetch('/api/pop/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: val,
          currentStepKey,
          currentFormData: formData,
        }),
      });
      const data = await res.json();
      if (data?.extractedFields && Object.keys(data.extractedFields).length > 0) {
        const extracted = { ...data.extractedFields };
        // Auto-resolve PIN code to village/taluk/district if pinCode was extracted
        if (extracted.pinCode && (!formData.villagePanchayat || !formData.district)) {
          try {
            const pRes = await fetch(`/api/checkout/pincode-lookup?pincode=${extracted.pinCode}`);
            const pJson = await pRes.json();
            if (pJson?.success) {
              if (pJson.village && !extracted.villagePanchayat && !formData.villagePanchayat) {
                extracted.villagePanchayat = pJson.village;
              }
              if (pJson.taluk && !extracted.taluk && !formData.taluk) {
                extracted.taluk = pJson.taluk;
              }
              if (pJson.district && !extracted.district && !formData.district) {
                extracted.district = pJson.district;
              }
              if (pJson.state && !extracted.state && !formData.state) {
                extracted.state = pJson.state;
              }
            }
          } catch {}
        }
        setFormData((prev: any) => ({ ...prev, ...extracted }));
      }

      if (data?.nextRequiredKey) {
        setCurrentStepKey(data.nextRequiredKey);
      }
      setQuickOptions(Array.isArray(data?.quickOptions) ? data.quickOptions : []);
      setIsComplete(Boolean(data?.isComplete));

      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: data?.reply || 'Please continue.',
          options: Array.isArray(data?.quickOptions) ? data.quickOptions : [],
          time: timeNow(),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-err-${Date.now()}`,
          sender: 'bot',
          text: 'Network error while processing your message. Please try again.',
          time: timeNow(),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const resetConversation = () => {
    setCurrentStepKey('name');
    setQuickOptions([]);
    setIsComplete(false);
    setInputVal('');
    setMessages([
      {
        id: `init-${Date.now()}`,
        sender: 'bot',
        text: 'Conversation reset. Let’s start fresh — what is the farmer’s full name?',
        time: timeNow(),
      },
    ]);
  };

  return (
    <div className="bg-white rounded-3xl border-2 border-emerald-600/40 shadow-card overflow-hidden print:hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-400 text-emerald-950 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-black tracking-wide">
              Agri-Mart POP AI Assistant ({filledCount} / {TRACKED_FIELDS.length} Fields Auto-Filled)
            </h2>
            <p className="text-[11px] text-emerald-100/90">
              Conversational data collection — fields populate automatically in the background as you chat
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleFullForm}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{showFullForm ? 'Hide Populated Form' : 'View / Edit Populated Form'}</span>
          </button>
          <button
            type="button"
            onClick={resetConversation}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restart
          </button>
        </div>
      </div>

      {/* Live Auto-Filled Progress Pills */}
      <div className="px-4 py-2.5 bg-emerald-50/70 border-b border-emerald-100 flex flex-wrap gap-1.5">
        {TRACKED_FIELDS.map((f) => {
          const val = String(formData[f.key] || '').trim();
          const done = Boolean(val);
          return (
            <span
              key={f.key}
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 border ${
                done
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : f.key === currentStepKey
                  ? 'bg-amber-100 text-amber-950 border-amber-400'
                  : 'bg-white text-slate-500 border-slate-200'
              }`}
            >
              {done && <CheckCircle2 className="w-2.5 h-2.5" />}
              <span>{f.label}{done ? `: ${val.slice(0, 18)}` : ''}</span>
            </span>
          );
        })}
      </div>

      {/* Chat History */}
      <div className="p-4 sm:p-5 space-y-3.5 max-h-[420px] overflow-y-auto bg-slate-50/60">
        {messages.map((m) => (
          <div key={m.id} className={`flex items-start gap-2.5 ${m.sender === 'bot' ? 'justify-start' : 'justify-end'}`}>
            {m.sender === 'bot' && (
              <div className="w-8 h-8 rounded-full bg-emerald-700 text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
            )}
            <div
              className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed shadow-2xs ${
                m.sender === 'bot'
                  ? 'bg-white border border-slate-200 text-slate-800'
                  : 'bg-emerald-700 text-white font-semibold'
              }`}
            >
              <div>{m.text}</div>
              <div className={`text-[10px] mt-1 ${m.sender === 'bot' ? 'text-slate-400' : 'text-emerald-100'}`}>
                {m.time}
              </div>
            </div>
            {m.sender === 'user' && (
              <div className="w-8 h-8 rounded-full bg-amber-400 text-emerald-950 flex items-center justify-center shrink-0">
                <User className="w-4 h-4" />
              </div>
            )}
          </div>
        ))}

        {!isComplete && quickOptions.length > 0 && (
          <div className="pl-10 flex flex-wrap gap-1.5">
            {quickOptions.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => sendMessage(opt)}
                className="px-3 py-1.5 rounded-full bg-white border border-emerald-300 hover:bg-emerald-700 hover:text-white text-emerald-900 text-xs font-bold cursor-pointer transition"
              >
                {opt}
              </button>
            ))}
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Chat Input Bar */}
      <div className="p-3 sm:p-4 border-t border-slate-200 bg-white flex flex-wrap items-center gap-2">
        <input
          type="text"
          disabled={isComplete || isSending}
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              sendMessage(inputVal);
            }
          }}
          placeholder={
            isComplete
              ? 'All fields captured! Click Review & Submit Form to finalize.'
              : 'Reply naturally (e.g. "Ramesh, 9845190812, 5 acres black soil growing Maize")...'
          }
          className="flex-1 min-w-[220px] px-4 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm font-medium outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-50"
        />
        {!isComplete && (
          <button
            type="button"
            disabled={!inputVal.trim() || isSending}
            onClick={() => sendMessage(inputVal)}
            className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span>{isSending ? 'Thinking...' : 'Send'}</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={onOpenReview}
          className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Review &amp; Submit Form</span>
        </button>
      </div>
    </div>
  );
}
