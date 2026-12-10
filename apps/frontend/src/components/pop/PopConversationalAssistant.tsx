'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Bot, User, Send, Sparkles, ChevronDown, ChevronUp, RotateCcw, CheckCircle2 } from 'lucide-react';

interface PopConversationalAssistantProps {
  formData: Record<string, any>;
  setFormData: React.Dispatch<React.SetStateAction<any>>;
  onOpenReview: () => void;
  onJumpToStep?: (step: 1 | 2) => void;
}

interface ScriptStep {
  key: string;
  question: string;
  stepGroup: 1 | 2;
  options?: string[];
  placeholder?: string;
}

const CONVERSATION_SCRIPT: ScriptStep[] = [
  { key: 'name', question: 'Welcome to Agri-Mart Package of Practice! First, what is the farmer’s full name?', stepGroup: 1, placeholder: 'Enter full name' },
  { key: 'mobileNumber', question: 'What is the farmer’s 10-digit mobile number?', stepGroup: 1, placeholder: '10-digit mobile number' },
  { key: 'pinCode', question: 'What is your 6-digit farm PIN code?', stepGroup: 1, options: ['581106', '580026', '571401'], placeholder: '6-digit PIN code' },
  { key: 'villagePanchayat', question: 'Which Village / Panchayat is the farm in?', stepGroup: 1, placeholder: 'Enter village / panchayat' },
  { key: 'taluk', question: 'Which Taluk?', stepGroup: 1, placeholder: 'Enter taluk' },
  { key: 'district', question: 'Which District?', stepGroup: 1, placeholder: 'Enter district' },
  { key: 'acres', question: 'How many acres of land do you have?', stepGroup: 1, options: ['2', '5', '10'], placeholder: 'Enter acres' },
  { key: 'soilType', question: 'What is your Soil Type?', stepGroup: 1, options: ['Red Sandy Loam', 'Black Cotton Soil', 'Loamy Soil', 'Clay Soil', 'Alluvial Soil'] },
  { key: 'irrigationType', question: 'What is your Irrigation Type?', stepGroup: 1, options: ['Drip Irrigation', 'Sprinkler Irrigation', 'Borewell / Tubewell', 'Canal / Surface', 'Rainfed'] },
  { key: 'waterSource', question: 'What is your Water Source?', stepGroup: 1, options: ['Borewell', 'Canal', 'Open Well', 'Rainfed', 'River / Tank'] },
  { key: 'cropType', question: 'Now let’s detail your crop. Which Crop Type / Category are you growing?', stepGroup: 2, options: ['Cereals & Millets', 'Vegetables', 'Spices & Condiments', 'Pulses', 'Oilseeds', 'Commercial Crops'] },
  { key: 'crop', question: 'Which specific Crop are you growing?', stepGroup: 2, options: ['Maize', 'Paddy', 'Tomato', 'Turmeric', 'Chilli', 'Cotton', 'Sugarcane'] },
  { key: 'variety', question: 'Which Crop Variety? (or type Standard)', stepGroup: 2, options: ['Hybrid', 'Local / Desi', 'Standard'] },
  { key: 'plantingDate', question: 'What is the Planting / Sowing Date? (YYYY-MM-DD)', stepGroup: 2, options: [new Date().toISOString().split('T')[0]] },
  { key: 'cropAcreage', question: 'How many acres for this crop?', stepGroup: 2, options: ['1 Acre', '2.5 Acres', '5 Acres'] },
  { key: 'cropStage', question: 'What is the current Crop Stage?', stepGroup: 2, options: ['Land preparation', 'Germination', 'Vegetative growth', 'Flowering', 'Fruit setting', 'Harvesting'] },
  { key: 'cropCycleDays', question: 'What is the expected Crop Cycle (Days)?', stepGroup: 2, options: ['90', '110', '120', '150'] },
  { key: 'problemType', question: 'What Problem Type is faced in this crop?', stepGroup: 2, options: ['Fall Armyworm (FAW)', 'Leaf Blight / Fungal', 'Nutrient Deficiency', 'Weed Competition', 'None'] },
  { key: 'mainRequirement', question: 'What is your Main Requirement for this crop?', stepGroup: 2, options: ['Balanced NPK Nutrition', 'Pest & Disease Control', 'Weed Management', 'Mechanization / Harvesting'] },
  { key: 'serviceAvailability', question: 'What Service Availability do you need?', stepGroup: 2, options: ['Immediate (Within 48 hrs)', 'This Week', 'Scheduled Monthly'] },
  { key: 'solutionType', question: 'Preferred Solution Type?', stepGroup: 2, options: ['Integrated Pest Management (IPM)', 'Organic / Bio-Inputs', 'Chemical + Foliar Spray', 'Mechanical Service'] },
  { key: 'applicationMethod', question: 'Preferred Application Method?', stepGroup: 2, options: ['Foliar Spray', 'Drip Fertigation', 'Basal Soil Application', 'Drone Spraying'] },
  { key: 'serviceType', question: 'Which Service Type is needed?', stepGroup: 2, options: ['Boom Spraying', 'Drone Spraying', 'Rotavator / Ploughing', 'Combine Harvesting', 'None'] },
  { key: 'farmMaterial', question: 'Which Farm Materials are needed?', stepGroup: 2, options: ['Certified Seeds', 'DAP / Urea / MOP', 'Bio-Fertilizers', 'Pheromone Traps & Sprays'] },
  { key: 'equipment', question: 'Which Equipment is needed?', stepGroup: 2, options: ['Battery Boom Sprayer', 'Power Weeder', 'Tractor Rotavator', 'Combine Harvester', 'None'] },
  { key: 'harvestPlanning', question: 'What is your Harvest Planning?', stepGroup: 2, options: ['Manual Harvesting', 'Combine Harvester', 'Graded Sorting & Drying'] },
  { key: 'packagingType', question: 'What Packaging Type is needed?', stepGroup: 2, options: ['50 kg Gunny / PP Bags', 'Plastic Crates', '25 kg Leno Bags'] },
];

interface ChatMsg {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  options?: string[];
  time: string;
}

const timeNow = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

export function PopConversationalAssistant({
  formData,
  setFormData,
  onOpenReview,
  onJumpToStep,
}: PopConversationalAssistantProps) {
  const [expanded, setExpanded] = useState(true);
  const [stepIdx, setStepIdx] = useState(0);
  const [inputVal, setInputVal] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'init-0',
      sender: 'bot',
      text: CONVERSATION_SCRIPT[0].question,
      options: CONVERSATION_SCRIPT[0].options,
      time: timeNow(),
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const currentScript = CONVERSATION_SCRIPT[stepIdx];
  const isFinished = stepIdx >= CONVERSATION_SCRIPT.length;

  const submitAnswer = (raw: string) => {
    const val = raw.trim();
    if (!val || isFinished) return;
    setInputVal('');

    const q = CONVERSATION_SCRIPT[stepIdx];
    setFormData((prev: any) => ({ ...prev, [q.key]: val }));

    const nextIdx = stepIdx + 1;
    const nextQ = CONVERSATION_SCRIPT[nextIdx];
    if (nextQ && onJumpToStep) {
      onJumpToStep(nextQ.stepGroup);
    }

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: `${q.key === 'name' ? '' : ''}${val}`, time: timeNow() },
      nextQ
        ? {
            id: `b-${Date.now() + 1}`,
            sender: 'bot',
            text: nextQ.question,
            options: nextQ.options,
            time: timeNow(),
          }
        : {
            id: `b-${Date.now() + 1}`,
            sender: 'bot',
            text: 'All scripted questions are answered and synced into the form below! Click "Review & Submit Form" to verify all details before submitting.',
            time: timeNow(),
          },
    ]);
    setStepIdx(nextIdx);
  };

  const resetChat = () => {
    setStepIdx(0);
    setInputVal('');
    setMessages([
      {
        id: `init-${Date.now()}`,
        sender: 'bot',
        text: CONVERSATION_SCRIPT[0].question,
        options: CONVERSATION_SCRIPT[0].options,
        time: timeNow(),
      },
    ]);
  };

  return (
    <div className="bg-white rounded-3xl border-2 border-emerald-600/40 shadow-card overflow-hidden print:hidden">
      <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 px-5 py-3.5 text-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-400 text-emerald-950 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs sm:text-sm font-black tracking-wide">
              Conversational POP Script Mode ({Math.min(stepIdx, CONVERSATION_SCRIPT.length)} / {CONVERSATION_SCRIPT.length} Answered)
            </div>
            <div className="text-[11px] text-emerald-100/90">
              Every answer updates the full form below in real time — review before submitting
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetChat}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Restart Script
          </button>
          <button
            type="button"
            onClick={() => setExpanded((p) => !p)}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{expanded ? 'Hide Chat' : 'Show Chat'}</span>
          </button>
        </div>
      </div>

      {expanded && (
        <div className="flex flex-col">
          {/* Visible Conversation History */}
          <div className="p-4 space-y-3 max-h-72 overflow-y-auto bg-slate-50/70">
            {messages.map((m) => (
              <div key={m.id} className={`flex items-start gap-2 ${m.sender === 'bot' ? 'justify-start' : 'justify-end'}`}>
                {m.sender === 'bot' && (
                  <div className="w-7 h-7 rounded-full bg-emerald-700 text-white flex items-center justify-center shrink-0">
                    <Bot className="w-3.5 h-3.5" />
                  </div>
                )}
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                    m.sender === 'bot'
                      ? 'bg-white border border-slate-200 text-slate-800'
                      : 'bg-emerald-700 text-white font-semibold'
                  }`}
                >
                  <div>{m.text}</div>
                  <div className={`text-[10px] mt-0.5 ${m.sender === 'bot' ? 'text-slate-400' : 'text-emerald-100'}`}>
                    {m.time}
                  </div>
                </div>
                {m.sender === 'user' && (
                  <div className="w-7 h-7 rounded-full bg-amber-400 text-emerald-950 flex items-center justify-center shrink-0">
                    <User className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
            ))}

            {!isFinished && currentScript?.options && (
              <div className="pl-9 flex flex-wrap gap-1.5">
                {currentScript.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => submitAnswer(opt)}
                    className="px-3 py-1 rounded-full bg-white border border-emerald-300 hover:bg-emerald-700 hover:text-white text-emerald-900 text-[11px] font-bold cursor-pointer transition"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Input Bar + Review Before Submit */}
          <div className="p-3 border-t border-slate-200 bg-white flex flex-wrap items-center gap-2">
            <input
              type="text"
              disabled={isFinished}
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submitAnswer(inputVal);
                }
              }}
              placeholder={
                isFinished
                  ? 'All questions answered! Click Review & Submit Form to verify.'
                  : currentScript?.placeholder || 'Type your answer or tap a quick option above...'
              }
              className="flex-1 min-w-[200px] px-3.5 py-2 border border-slate-300 rounded-xl text-xs font-semibold outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-50"
            />
            {!isFinished && (
              <button
                type="button"
                disabled={!inputVal.trim()}
                onClick={() => submitAnswer(inputVal)}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <span>Reply</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenReview}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Review &amp; Submit Form</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
