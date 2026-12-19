'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Send,
  Sparkles,
  CheckCircle2,
  Pencil,
  RotateCcw,
  SkipForward,
  ClipboardList,
  Sprout,
} from 'lucide-react';

export interface LifecycleQuestionSpec {
  key: string;
  label: string;
  section: string;
  question: string;
  placeholder?: string;
  options?: string[];
  type?: 'text' | 'date';
}

export const LIFECYCLE_CHAT_FLOW: LifecycleQuestionSpec[] = [
  // 1. Visit & Advisory History
  {
    key: 'visitDate',
    label: 'Visit Date',
    section: '1. Visit & Advisory',
    question: 'What is the **Field Visit Date**? (Type a date like YYYY-MM-DD or click Today)',
    placeholder: 'YYYY-MM-DD',
    options: ['Today'],
    type: 'date',
  },
  {
    key: 'advisorName',
    label: 'Advisor / Agronomist',
    section: '1. Visit & Advisory',
    question: 'Who is the **Agronomist / Advisor** conducting this visit?',
    placeholder: 'e.g. Dr. Ramesh Kumar',
  },
  {
    key: 'visitCropStage',
    label: 'Crop Stage at Visit',
    section: '1. Visit & Advisory',
    question: 'What is the **current Crop Stage** observed during the visit?',
    options: ['Seedling', 'Vegetative', 'Flowering', 'Fruiting / Pod Formation', 'Maturity / Harvesting'],
  },
  {
    key: 'visitCropAge',
    label: 'Crop Age at Visit',
    section: '1. Visit & Advisory',
    question: 'What is the **Crop Age** at the time of visit?',
    placeholder: 'e.g. 45 Days',
    options: ['15 Days', '30 Days', '45 Days', '60 Days', '90 Days'],
  },
  {
    key: 'visitCropHealth',
    label: 'Crop Health Status',
    section: '1. Visit & Advisory',
    question: 'How is the overall **Crop Health Status**?',
    options: ['Excellent', 'Good', 'Moderate Stress', 'Critical / Pest Attack'],
  },
  {
    key: 'visitRemarks',
    label: 'Field Observations',
    section: '1. Visit & Advisory',
    question: 'Enter **Field Observations & Remarks** from this visit:',
    placeholder: 'e.g. Uniform canopy growth, mild leaf spot on lower leaves...',
  },
  {
    key: 'nextVisitDate',
    label: 'Next Scheduled Visit',
    section: '1. Visit & Advisory',
    question: 'When is the **Next Scheduled Visit Date**?',
    placeholder: 'YYYY-MM-DD',
    options: ['In 7 Days', 'In 14 Days', 'In 30 Days'],
  },

  // 2. Farmer Experience & Practices
  {
    key: 'farmerYearsExp',
    label: 'Farming Experience',
    section: '2. Farmer Experience',
    question: 'How many **years of farming experience** does the farmer have with this crop?',
    placeholder: 'e.g. 8 Years',
    options: ['1-3 Years', '4-7 Years', '8-15 Years', '15+ Years'],
  },
  {
    key: 'currentPractices',
    label: 'Current Practices',
    section: '2. Farmer Experience',
    question: 'What **current cultivation / input practices** is the farmer following?',
    placeholder: 'e.g. Drip fertigation + organic mulching',
    options: ['Traditional', 'Drip + Chemical', 'Integrated (INM/IPM)', 'Organic'],
  },
  {
    key: 'cropChallenges',
    label: 'Key Challenges',
    section: '2. Farmer Experience',
    question: 'What **key crop challenges** is the farmer currently facing?',
    placeholder: 'e.g. Flower drop, sucking pests, irregular water',
    options: ['No Major Issues', 'Pest / Disease', 'Water Stress', 'Nutrient Deficiency'],
  },

  // 3. Pest & Disease Tracking
  {
    key: 'pestDiseaseObserved',
    label: 'Pest / Disease Observed',
    section: '3. Pest & Disease',
    question: 'Was any **Pest or Disease** observed in the field?',
    placeholder: 'e.g. Aphids, Powdery Mildew, None',
    options: ['None Observed', 'Aphids / Thrips', 'Whitefly / Mites', 'Powdery Mildew', 'Root Rot / Wilt', 'Fruit Borer'],
  },
  {
    key: 'pestSeverity',
    label: 'Severity Level',
    section: '3. Pest & Disease',
    question: 'What is the **Severity Level** of the pest/disease?',
    options: ['None', 'Low', 'Medium', 'High', 'Critical'],
  },
  {
    key: 'affectedAreaPercent',
    label: 'Affected Area (%)',
    section: '3. Pest & Disease',
    question: 'Roughly what **percentage of the crop area** is affected?',
    options: ['0%', '5-10%', '10-25%', '25-50%', '50%+'],
  },
  {
    key: 'symptomsDescription',
    label: 'Symptoms Description',
    section: '3. Pest & Disease',
    question: 'Describe the **visible symptoms** on leaves, stems, or fruits:',
    placeholder: 'e.g. Leaf curling on young shoots with yellow mosaic spots',
  },
  {
    key: 'solutionRecommended',
    label: 'Recommended Solution',
    section: '3. Pest & Disease',
    question: 'What **treatment / spray / corrective solution** do you recommend?',
    placeholder: 'e.g. Neem oil 3ml/L + Imidacloprid 0.5ml/L foliar spray',
  },
  {
    key: 'solutionAppliedDate',
    label: 'Solution Applied Date',
    section: '3. Pest & Disease',
    question: 'When was (or will) the **recommended solution be applied**?',
    placeholder: 'YYYY-MM-DD',
    options: ['Today', 'Tomorrow'],
  },

  // 4. Irrigation & Weather Alerts
  {
    key: 'irrigationMethod',
    label: 'Irrigation Method',
    section: '4. Irrigation & Weather',
    question: 'What **Irrigation Method** is being used for this crop?',
    options: ['Drip Irrigation', 'Sprinkler', 'Flood / Furrow', 'Rainfed'],
  },
  {
    key: 'irrigationFrequency',
    label: 'Irrigation Frequency',
    section: '4. Irrigation & Weather',
    question: 'What is the **Irrigation Frequency**?',
    options: ['Daily (Drip)', 'Every 2-3 Days', 'Weekly', 'Once in 10-15 Days'],
  },
  {
    key: 'nextIrrigationDue',
    label: 'Next Irrigation Due',
    section: '4. Irrigation & Weather',
    question: 'When is the **Next Irrigation Due**?',
    placeholder: 'YYYY-MM-DD or Tomorrow',
    options: ['Today', 'Tomorrow', 'In 3 Days'],
  },
  {
    key: 'weatherAlertNote',
    label: 'Weather Alert Note',
    section: '4. Irrigation & Weather',
    question: 'Any **Weather / Rainfall Alert** advisory for the farmer?',
    placeholder: 'e.g. Heavy rain expected in 48h — pause foliar spray',
    options: ['Clear Weather', 'Rain Expected — Delay Spray', 'Heatwave — Increase Irrigation'],
  },

  // 5. Soil Health & Nutrition
  {
    key: 'soilPh',
    label: 'Soil pH',
    section: '5. Soil & Nutrition',
    question: 'What is the **Soil pH** (if tested)?',
    placeholder: 'e.g. 6.5',
    options: ['5.5 - 6.0 (Acidic)', '6.5 - 7.2 (Neutral)', '7.5 - 8.2 (Alkaline)'],
  },
  {
    key: 'soilOrganicCarbon',
    label: 'Organic Carbon (%)',
    section: '5. Soil & Nutrition',
    question: 'What is the **Organic Carbon %** in the soil?',
    placeholder: 'e.g. 0.65%',
    options: ['Low (<0.5%)', 'Medium (0.5-0.75%)', 'High (>0.75%)'],
  },
  {
    key: 'soilNpk',
    label: 'Soil N-P-K Status',
    section: '5. Soil & Nutrition',
    question: 'What is the **Soil N-P-K Status**?',
    placeholder: 'e.g. Low N, Medium P, High K',
    options: ['Balanced NPK', 'Low Nitrogen', 'Low Phosphorus', 'Low Potassium'],
  },
  {
    key: 'soilMoisture',
    label: 'Soil Moisture',
    section: '5. Soil & Nutrition',
    question: 'How is the current **Soil Moisture**?',
    options: ['Dry', 'Optimal', 'Wet / Waterlogged'],
  },
  {
    key: 'fertilizerRecommendation',
    label: 'Fertilizer Recommendation',
    section: '5. Soil & Nutrition',
    question: 'Enter the **Fertilizer / Nutrition Recommendation** for this stage:',
    placeholder: 'e.g. 19:19:19 @ 5kg/acre via drip + Boron 1g/L',
  },

  // 6. Harvest & Market Linkage
  {
    key: 'expectedHarvestDate',
    label: 'Expected Harvest Date',
    section: '6. Harvest & Market',
    question: 'What is the **Expected Harvest Date**?',
    placeholder: 'YYYY-MM-DD',
  },
  {
    key: 'expectedYield',
    label: 'Expected Yield',
    section: '6. Harvest & Market',
    question: 'What is the **Expected Yield**?',
    placeholder: 'e.g. 12 Tons / Acre',
  },
  {
    key: 'harvestQualityGrade',
    label: 'Quality Grade',
    section: '6. Harvest & Market',
    question: 'What is the projected **Harvest Quality Grade**?',
    options: ['Grade A / Export', 'Grade B / Standard', 'Mixed / Local Mandi'],
  },
  {
    key: 'marketPriceTrend',
    label: 'Market Price Trend',
    section: '6. Harvest & Market',
    question: 'What is the current **Market Price Trend**?',
    placeholder: 'e.g. ₹45/kg Rising',
    options: ['Rising', 'Stable', 'Soft / Declining'],
  },
  {
    key: 'buyerLinked',
    label: 'Buyer / Market Linked',
    section: '6. Harvest & Market',
    question: 'Which **Buyer / Market / FPO** is linked for off-take?',
    placeholder: 'e.g. Agri-Mart Direct Procurement / APMC Mandi',
    options: ['Agri-Mart Direct Procurement', 'Local APMC Mandi', 'FPO Aggregation'],
  },

  // 7. Farmer Communication Log
  {
    key: 'commChannel',
    label: 'Communication Channel',
    section: '7. Communication Log',
    question: 'Which **Communication Channel** was used with the farmer?',
    options: ['Field Visit', 'Phone Call', 'WhatsApp', 'SMS Alert'],
  },
  {
    key: 'farmerQuery',
    label: 'Farmer Query',
    section: '7. Communication Log',
    question: 'Did the farmer raise any **specific query or feedback**?',
    placeholder: 'e.g. Asked about dosage for next fertigation cycle',
    options: ['No Pending Query', 'Asked About Spray Dosage', 'Asked About Harvest Price'],
  },
  {
    key: 'commSummary',
    label: 'Advisory Summary',
    section: '7. Communication Log',
    question: 'Summarize the **key advisory shared** with the farmer:',
    placeholder: 'e.g. Shared spray schedule and next irrigation date on WhatsApp',
  },
  {
    key: 'nextFollowUpDate',
    label: 'Next Follow-Up Date',
    section: '7. Communication Log',
    question: 'When is the **Next Follow-Up Date**?',
    placeholder: 'YYYY-MM-DD',
    options: ['In 3 Days', 'In 7 Days', 'In 14 Days'],
  },
];

interface ChatMsg {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  options?: string[];
  time: string;
}

interface BackendLifecycleChatProps {
  cropName: string;
  cropLabel: string;
  lifecycleData: Record<string, any>;
  onUpdateField: (key: string, value: string) => void;
  onSwitchToManual: () => void;
}

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function resolveQuickDateValue(val: string): string {
  const lower = val.trim().toLowerCase();
  const d = new Date();
  if (lower === 'today') return d.toISOString().split('T')[0];
  if (lower === 'tomorrow') {
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  }
  const inDaysMatch = lower.match(/^in\s+(\d+)\s+days?$/);
  if (inDaysMatch) {
    d.setDate(d.getDate() + parseInt(inDaysMatch[1], 10));
    return d.toISOString().split('T')[0];
  }
  return val;
}

export function BackendLifecycleChat({
  cropName,
  cropLabel,
  lifecycleData,
  onUpdateField,
  onSwitchToManual,
}: BackendLifecycleChatProps) {
  const getFirstUnansweredIndex = (data: Record<string, any>, skipped: string[]) => {
    const idx = LIFECYCLE_CHAT_FLOW.findIndex(
      (q) => !String(data[q.key] || '').trim() && !skipped.includes(q.key)
    );
    return idx === -1 ? LIFECYCLE_CHAT_FLOW.length : idx;
  };

  const [skippedKeys, setSkippedKeys] = useState<string[]>([]);
  const [stepIndex, setStepIndex] = useState<number>(() =>
    getFirstUnansweredIndex(lifecycleData, [])
  );
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [inputVal, setInputVal] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>(() => {
    const firstIdx = getFirstUnansweredIndex(lifecycleData, []);
    const firstQ = LIFECYCLE_CHAT_FLOW[firstIdx];
    return [
      {
        id: `lc-init-${Date.now()}`,
        sender: 'bot',
        text: firstQ
          ? `Let’s build the **Farmer’s Lifecycle** for **${cropName || cropLabel}**.\nAll answers entered here are saved to the backend and shown **read-only** on the customer’s frontend.\n\n**${firstQ.section}** — ${firstQ.question}`
          : `All **${LIFECYCLE_CHAT_FLOW.length}** lifecycle fields for **${cropName || cropLabel}** are already filled! Click any row on the right to edit it, or switch to the Manual Form to review.`,
        options: firstQ?.options,
        time: nowTime(),
      },
    ];
  });

  const chatScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messages.length <= 1) return;
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [messages]);

  const activeSpec = editingKey
    ? LIFECYCLE_CHAT_FLOW.find((q) => q.key === editingKey) || null
    : LIFECYCLE_CHAT_FLOW[stepIndex] || null;

  const isComplete = !editingKey && stepIndex >= LIFECYCLE_CHAT_FLOW.length;

  const answeredCount = useMemo(
    () =>
      LIFECYCLE_CHAT_FLOW.filter((q) => String(lifecycleData[q.key] || '').trim().length > 0).length,
    [lifecycleData]
  );

  const groupedSections = useMemo(() => {
    const map = new Map<string, LifecycleQuestionSpec[]>();
    for (const q of LIFECYCLE_CHAT_FLOW) {
      if (!map.has(q.section)) map.set(q.section, []);
      map.get(q.section)!.push(q);
    }
    return Array.from(map.entries());
  }, []);

  const advanceToNext = (
    updatedData: Record<string, any>,
    nextSkipped: string[],
    justUpdatedLabel: string,
    justUpdatedVal: string,
    wasEdit: boolean
  ) => {
    const nextIdx = getFirstUnansweredIndex(updatedData, nextSkipped);
    setStepIndex(nextIdx);
    setEditingKey(null);
    const nextQ = LIFECYCLE_CHAT_FLOW[nextIdx];
    const ack = wasEdit
      ? `Updated **${justUpdatedLabel}** → **${justUpdatedVal}**.`
      : `Saved **${justUpdatedLabel}**: **${justUpdatedVal}**.`;

    setMessages((prev) => [
      ...prev,
      {
        id: `bot-${Date.now()}-${Math.random()}`,
        sender: 'bot',
        text: nextQ
          ? `${ack}\n\n**${nextQ.section}** — ${nextQ.question}`
          : `${ack}\n\nAll **Farmer’s Lifecycle** questions are complete! Click **Save Farmer Lifecycle & Form** below to publish to the customer view.`,
        options: nextQ?.options,
        time: nowTime(),
      },
    ]);
  };

  const handleSubmitAnswer = (rawText?: string) => {
    const text = (rawText ?? inputVal).trim();
    if (!text) return;

    const userMsg: ChatMsg = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text,
      time: nowTime(),
    };
    setMessages((prev) => [...prev, userMsg]);
    if (rawText === undefined) setInputVal('');

    // Support skip command
    if (text.toLowerCase() === 'skip' && activeSpec && !editingKey) {
      const nextSkipped = Array.from(new Set([...skippedKeys, activeSpec.key]));
      setSkippedKeys(nextSkipped);
      const nextIdx = getFirstUnansweredIndex(lifecycleData, nextSkipped);
      setStepIndex(nextIdx);
      const nextQ = LIFECYCLE_CHAT_FLOW[nextIdx];
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}-skip`,
          sender: 'bot',
          text: nextQ
            ? `Skipped **${activeSpec.label}**.\n\n**${nextQ.section}** — ${nextQ.question}`
            : `Skipped **${activeSpec.label}**. All remaining lifecycle questions are complete!`,
          options: nextQ?.options,
          time: nowTime(),
        },
      ]);
      return;
    }

    if (!activeSpec) return;

    const resolvedVal =
      activeSpec.type === 'date' || activeSpec.key.toLowerCase().includes('date') || activeSpec.key === 'nextIrrigationDue'
        ? resolveQuickDateValue(text)
        : text;

    onUpdateField(activeSpec.key, resolvedVal);
    const updatedData = { ...lifecycleData, [activeSpec.key]: resolvedVal };
    const nextSkipped = skippedKeys.filter((k) => k !== activeSpec.key);
    setSkippedKeys(nextSkipped);
    advanceToNext(updatedData, nextSkipped, activeSpec.label, resolvedVal, Boolean(editingKey));
  };

  const handleSkipCurrent = () => {
    if (!activeSpec || editingKey) return;
    handleSubmitAnswer('Skip');
  };

  const handleEditRow = (q: LifecycleQuestionSpec) => {
    setEditingKey(q.key);
    setMessages((prev) => [
      ...prev,
      {
        id: `usr-edit-${Date.now()}`,
        sender: 'user',
        text: `Edit ${q.label}`,
        time: nowTime(),
      },
      {
        id: `bot-edit-${Date.now()}`,
        sender: 'bot',
        text: `Updating **${q.label}**${lifecycleData[q.key] ? ` (current: **${lifecycleData[q.key]}**)` : ''}.\n${q.question}`,
        options: q.options,
        time: nowTime(),
      },
    ]);
  };

  const handleRestartChat = () => {
    setSkippedKeys([]);
    setEditingKey(null);
    setStepIndex(0);
    const firstQ = LIFECYCLE_CHAT_FLOW[0];
    setMessages([
      {
        id: `lc-restart-${Date.now()}`,
        sender: 'bot',
        text: `Restarted **Farmer’s Lifecycle** walkthrough for **${cropName || cropLabel}**.\n\n**${firstQ.section}** — ${firstQ.question}`,
        options: firstQ.options,
        time: nowTime(),
      },
    ]);
  };

  return (
    <div className="rounded-2xl border-2 border-emerald-600/30 bg-white overflow-hidden shadow-sm">
      {/* Top Bar */}
      <div className="bg-gradient-to-r from-emerald-950 via-teal-900 to-emerald-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-400 text-emerald-950 flex items-center justify-center shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-black uppercase tracking-wider flex items-center gap-2">
              <span>Farmer’s Lifecycle AI Builder (Backend Only)</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-800/80 text-amber-300 text-[10px]">
                {cropLabel}
              </span>
            </div>
            <p className="text-[11px] text-emerald-100">
              Guided lifecycle entry — auto-syncs to customer’s View-Only Frontend
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRestartChat}
            className="px-3 py-1.5 rounded-lg bg-emerald-800/70 hover:bg-emerald-800 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer border border-emerald-600/40"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Restart Q&amp;A</span>
          </button>
          <button
            type="button"
            onClick={onSwitchToManual}
            className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-emerald-950 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Open Manual Lifecycle Form</span>
          </button>
        </div>
      </div>

      {/* Main Split: Chat (Left) + Collected Answers Ledger (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Chat Column */}
        <div className="lg:col-span-8 flex flex-col h-[540px] border-b lg:border-b-0 lg:border-r border-slate-200 bg-[#fafbf9]">
          <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-xs whitespace-pre-line ${
                    msg.sender === 'user'
                      ? 'bg-emerald-700 text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                  }`}
                >
                  {msg.text.split(/(\*\*.*?\*\*)/g).map((part, idx) =>
                    part.startsWith('**') && part.endsWith('**') ? (
                      <strong key={idx} className="font-extrabold">
                        {part.slice(2, -2)}
                      </strong>
                    ) : (
                      <React.Fragment key={idx}>{part}</React.Fragment>
                    )
                  )}
                </div>

                {msg.sender === 'bot' && msg.options && msg.options.length > 0 && msg.id === messages[messages.length - 1]?.id && (
                  <div className="flex flex-wrap gap-1.5 mt-2 max-w-[90%]">
                    {msg.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSubmitAnswer(opt)}
                        className="px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-600 text-emerald-900 hover:text-white border border-emerald-300 text-xs font-bold transition cursor-pointer"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
                <span className="text-[10px] text-slate-400 mt-1 px-1">{msg.time}</span>
              </div>
            ))}
          </div>

          {/* Composer */}
          <div className="p-3 bg-white border-t border-slate-200">
            <div className="flex items-center gap-2">
              {activeSpec && !editingKey && (
                <button
                  type="button"
                  onClick={handleSkipCurrent}
                  className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  title="Skip this question"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>Skip</span>
                </button>
              )}
              <input
                type="text"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSubmitAnswer();
                  }
                }}
                disabled={isComplete && !editingKey}
                placeholder={
                  activeSpec
                    ? activeSpec.placeholder || `Enter ${activeSpec.label}...`
                    : 'All lifecycle questions completed — click any row on the right to edit'
                }
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-emerald-600 focus:outline-none text-xs sm:text-sm text-slate-900 bg-white disabled:bg-slate-50"
              />
              <button
                type="button"
                disabled={!inputVal.trim() || (isComplete && !editingKey)}
                onClick={() => handleSubmitAnswer()}
                className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </div>
          </div>
        </div>

        {/* Collected Answers Sidebar */}
        <aside className="lg:col-span-4 bg-white flex flex-col h-[540px]">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Sprout className="w-3.5 h-3.5 text-emerald-700" />
                <span>Collected Lifecycle Answers</span>
              </h3>
              <p className="text-[11px] text-slate-500">Click any row to edit</p>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
              {answeredCount}/{LIFECYCLE_CHAT_FLOW.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-4">
            {groupedSections.map(([section, fields]) => (
              <div key={section} className="space-y-1.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-1">
                  {section}
                </div>
                <div className="space-y-1">
                  {fields.map((f) => {
                    const val = String(lifecycleData[f.key] || '').trim();
                    const isActive = activeSpec?.key === f.key;
                    const isSkipped = !val && skippedKeys.includes(f.key);
                    return (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => handleEditRow(f)}
                        className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition flex items-center justify-between gap-2 cursor-pointer ${
                          isActive
                            ? 'bg-amber-50 border-amber-300 ring-1 ring-amber-200'
                            : val
                            ? 'bg-emerald-50/60 border-emerald-200 hover:border-emerald-400'
                            : 'bg-slate-50/60 border-slate-200/70 hover:border-slate-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block text-[10px] font-semibold text-slate-500">
                            {f.label}
                          </span>
                          <span
                            className={`block truncate mt-0.5 ${
                              val
                                ? 'font-bold text-slate-900'
                                : isActive
                                ? 'font-semibold text-amber-800'
                                : isSkipped
                                ? 'italic text-slate-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {val || (isActive ? 'Asking now...' : isSkipped ? 'Skipped' : 'Waiting...')}
                          </span>
                        </div>
                        {val ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white border border-emerald-200 text-[10px] font-bold text-emerald-800">
                              <Pencil className="w-2.5 h-2.5" />
                              Edit
                            </span>
                          </div>
                        ) : isActive ? (
                          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
