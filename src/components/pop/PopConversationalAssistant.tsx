'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  User,
  ArrowUp,
  RotateCcw,
  CheckCircle2,
  FileText,
  SkipForward,
  CornerUpLeft,
  PanelRightOpen,
  PanelRightClose,
  Pencil,
  Plus,
  Printer,
  Calendar,
  ShieldCheck,
  Loader2,
  Sprout,
  Lock,
  LogIn,
  UserPlus,
  Navigation,
} from 'lucide-react';

interface PopConversationalAssistantProps {
  formData: Record<string, any>;
  setFormData: React.Dispatch<React.SetStateAction<any>>;
  isLoggedIn: boolean;
  signedInUser?: {
    fullName?: string;
    name?: string;
    mobileNumber?: string;
    phone?: string;
    email?: string;
  } | null;
  newChatSignal?: number;
  onOpenReview: () => void;
  onConfirmSave: () => Promise<void> | void;
  isSubmitting?: boolean;
  submissionSuccess?: boolean;
  submissionId?: string;
  onPrint?: () => void;
  onResetAll?: () => void;
  showFullForm: boolean;
  onToggleFullForm: () => void;
  onOpenScheduleTab?: () => void;
}

interface CapturedChip {
  key: string;
  label: string;
  value: string;
}

interface ChatMsg {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  captured?: CapturedChip[];
  options?: string[];
  time: string;
}

interface QuestionMeta {
  key: string;
  label: string;
  section: string;
  mandatory: boolean;
  placeholder: string;
  options?: string[];
}

const SECTION_FIELDS: {
  section: string;
  fields: { key: string; label: string; mandatory?: boolean }[];
}[] = [
  {
    section: 'Farmer Details',
    fields: [
      { key: 'name', label: 'Farmer Name', mandatory: true },
      { key: 'mobileNumber', label: 'Mobile Number', mandatory: true },
      { key: 'emailId', label: 'Email ID' },
      { key: 'farmerId', label: 'Farmer ID' },
      { key: 'date', label: 'Registration Date' },
      { key: 'language', label: 'Preferred Language' },
      { key: 'address', label: 'Address' },
      { key: 'villagePanchayat', label: 'Village / Panchayat' },
      { key: 'pinCode', label: 'PIN Code' },
      { key: 'taluk', label: 'Taluk' },
      { key: 'district', label: 'District' },
      { key: 'state', label: 'State' },
      { key: 'surveyNumber', label: 'Survey Number' },
      { key: 'jobWorkLocation', label: 'Job Work Location' },
      { key: 'acres', label: 'Total Acres' },
      { key: 'soilType', label: 'Soil Type' },
      { key: 'irrigationType', label: 'Irrigation Type' },
      { key: 'waterSource', label: 'Water Source' },
    ],
  },
  {
    section: 'Crop Details',
    fields: [
      { key: 'cropType', label: 'Crop Type' },
      { key: 'crop', label: 'Primary Crop' },
      { key: 'variety', label: 'Variety / Hybrid' },
      { key: 'plantingDate', label: 'Planting / Sown Date' },
      { key: 'cropAge', label: 'Crop Age' },
      { key: 'cropAcreage', label: 'Crop Acreage' },
      { key: 'gpsLocation', label: 'GPS Location' },
      { key: 'plantCount', label: 'Plant Count' },
      { key: 'spacing', label: 'Plant Spacing' },
      { key: 'currentCropStage', label: 'Current Crop Stage' },
    ],
  },
  {
    section: 'Crop Requirements & Services',
    fields: [
      { key: 'cropCycleDays', label: 'Crop Cycle Days' },
      { key: 'mainRequirement', label: 'Main Requirement' },
      { key: 'problemType', label: 'Problem Type' },
      { key: 'serviceAvailability', label: 'Service Availability' },
      { key: 'solutionType', label: 'Solution Type' },
      { key: 'applicationMethod', label: 'Application Method' },
      { key: 'serviceType', label: 'Service Type' },
      { key: 'farmMaterial', label: 'Farm Materials Needed' },
      { key: 'equipment', label: 'Equipment / Services' },
      { key: 'harvestPlanning', label: 'Harvest Planning' },
      { key: 'packagingType', label: 'Packaging Type' },
    ],
  },
];

const INITIAL_QUESTION: QuestionMeta = {
  key: 'name',
  label: 'Farmer Name',
  section: 'Farmer Details',
  mandatory: true,
  placeholder: 'Type the farmer’s full name (e.g. Ramesh Patil)...',
};

const timeNow = () =>
  new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

/** Renders lightweight markdown (**bold** and newlines) cleanly like ChatGPT/Gemini */
function FormattedChatText({ text }: { text: string }) {
  const paragraphs = text.split('\n');
  return (
    <div className="space-y-1.5">
      {paragraphs.map((line, idx) => {
        if (!line.trim()) return <div key={idx} className="h-1" />;
        const segments = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={idx} className="leading-relaxed">
            {segments.map((seg, sIdx) => {
              if (seg.startsWith('**') && seg.endsWith('**')) {
                return (
                  <strong key={sIdx} className="font-bold text-slate-950">
                    {seg.slice(2, -2)}
                  </strong>
                );
              }
              return <React.Fragment key={sIdx}>{seg}</React.Fragment>;
            })}
          </p>
        );
      })}
    </div>
  );
}

export function PopConversationalAssistant({
  formData,
  setFormData,
  isLoggedIn,
  signedInUser = null,
  newChatSignal = 0,
  onOpenReview,
  onConfirmSave,
  isSubmitting = false,
  submissionSuccess = false,
  submissionId = '',
  onPrint,
  onResetAll,
  showFullForm,
  onToggleFullForm,
  onOpenScheduleTab,
}: PopConversationalAssistantProps) {
  const [currentStepKey, setCurrentStepKey] = useState<string>('name');
  const [currentQuestion, setCurrentQuestion] = useState<QuestionMeta | null>(INITIAL_QUESTION);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [skippedKeys, setSkippedKeys] = useState<string[]>([]);
  const [addCropMode, setAddCropMode] = useState(false);
  const [addCropStepIndex, setAddCropStepIndex] = useState(0);
  const [addCropDraft, setAddCropDraft] = useState<Record<string, string>>({});
  const [quickOptions, setQuickOptions] = useState<string[]>([]);
  const [isComplete, setIsComplete] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isCapturingGps, setIsCapturingGps] = useState(false);
  const [inputVal, setInputVal] = useState('');
  const [showSummaryPanel, setShowSummaryPanel] = useState(true);
  const [awaitingSignInConfirm, setAwaitingSignInConfirm] = useState(false);
  const [editingSignInInline, setEditingSignInInline] = useState(false);
  const [inlineName, setInlineName] = useState('');
  const [inlineMobile, setInlineMobile] = useState('');
  const [inlineEmail, setInlineEmail] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'init-0',
      sender: 'bot',
      text: 'Namaskara! I’m your **Agri-Mart Package of Practice Assistant**. I’ll ask you simple questions one by one and collect all your farm and crop details automatically.\n\nOnly **Farmer Name** and **Mobile Number** are mandatory — you can skip any other question anytime.\n\n**What is your name?**',
      time: 'Now',
    },
  ]);

  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const hasHydratedPrefillRef = useRef(false);
  const hasPromptedSignInRef = useRef(false);
  const restoredChatKeyRef = useRef<string>('');
  const lastNewChatSignalRef = useRef(newChatSignal);

  const signedInName = String(signedInUser?.fullName || signedInUser?.name || '').trim();
  const signedInMobile = String(signedInUser?.mobileNumber || signedInUser?.phone || '').replace(/\D/g, '').slice(-10);
  const signedInEmail = String(signedInUser?.email || '').trim();
  const chatDraftKey = `agrimart_pop_chat_draft_v1_${signedInName || signedInMobile ? (signedInMobile || signedInName) : 'guest'}`;

  // Smooth scroll inside the chat container (doesn't jump the whole page unexpectedly)
  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, isSending, isComplete, submissionSuccess]);

  // Refocus input cleanly after assistant replies
  useEffect(() => {
    if (!isSending && !isComplete) {
      inputRef.current?.focus();
    }
  }, [isSending, isComplete]);

  // If a logged-in farmer already has a saved record loaded into formData on mount, greet them naturally once
  useEffect(() => {
    if (hasHydratedPrefillRef.current) return;
    if (formData?.id && formData?.name && formData?.mobileNumber) {
      hasHydratedPrefillRef.current = true;
      setMessages([
        {
          id: `prefill-${Date.now()}`,
          sender: 'bot',
          text: `Welcome back, **${formData.name}**! I’ve loaded your saved Package of Practice profile (**${formData.crop || 'Farm Profile'}**). You can click any field in **Collected Details** to update it in chat, add another crop, or start a fresh chat.`,
          time: timeNow(),
        },
      ]);
      setCurrentStepKey('done');
      setCurrentQuestion(null);
      setIsComplete(true);
    }
  }, [formData?.id, formData?.name, formData?.mobileNumber, formData?.crop]);

  // Restore half-filled chat session from localStorage across page navigation & refreshes
  useEffect(() => {
    if (typeof window === 'undefined' || restoredChatKeyRef.current === chatDraftKey) return;
    restoredChatKeyRef.current = chatDraftKey;
    try {
      const raw = localStorage.getItem(chatDraftKey);
      if (raw) {
        const saved = JSON.parse(raw);
        if (Array.isArray(saved?.messages) && saved.messages.length > 0) {
          hasPromptedSignInRef.current = true;
          setMessages(saved.messages);
          if (saved.currentStepKey) setCurrentStepKey(saved.currentStepKey);
          if (saved.currentQuestion !== undefined) setCurrentQuestion(saved.currentQuestion);
          if (Array.isArray(saved.skippedKeys)) setSkippedKeys(saved.skippedKeys);
          if (typeof saved.addCropMode === 'boolean') setAddCropMode(saved.addCropMode);
          if (typeof saved.addCropStepIndex === 'number') setAddCropStepIndex(saved.addCropStepIndex);
          if (saved.addCropDraft) setAddCropDraft(saved.addCropDraft);
          if (Array.isArray(saved.quickOptions)) setQuickOptions(saved.quickOptions);
          if (typeof saved.isComplete === 'boolean') setIsComplete(saved.isComplete);
          if (typeof saved.awaitingSignInConfirm === 'boolean') setAwaitingSignInConfirm(saved.awaitingSignInConfirm);
          if (saved.formDataSnapshot && typeof saved.formDataSnapshot === 'object') {
            setFormData((prev: any) => {
              const merged = { ...prev };
              for (const [k, v] of Object.entries(saved.formDataSnapshot)) {
                if (v !== undefined && v !== null && String(v).trim() !== '' && !String(merged[k] || '').trim()) {
                  merged[k] = v;
                }
              }
              return merged;
            });
          }
          return;
        }
      }
    } catch {
      // Ignore malformed draft
    }
  }, [chatDraftKey]);

  // Persist chat session to localStorage whenever messages or step changes
  useEffect(() => {
    if (typeof window === 'undefined' || restoredChatKeyRef.current !== chatDraftKey) return;
    if (messages.length <= 1 && awaitingSignInConfirm) return;
    if (messages.length <= 1 && currentStepKey === 'name' && !String(formData?.name || '').trim()) return;
    try {
      localStorage.setItem(
        chatDraftKey,
        JSON.stringify({
          messages,
          currentStepKey,
          currentQuestion,
          skippedKeys,
          addCropMode,
          addCropStepIndex,
          addCropDraft,
          quickOptions,
          isComplete,
          awaitingSignInConfirm,
          formDataSnapshot: formData,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }, [
    chatDraftKey,
    messages,
    currentStepKey,
    currentQuestion,
    skippedKeys,
    addCropMode,
    addCropStepIndex,
    addCropDraft,
    quickOptions,
    isComplete,
    awaitingSignInConfirm,
    formData,
  ]);

  // Prompt signed-in users whether to reuse their sign-in Name & Mobile Number on fresh chat
  useEffect(() => {
    if (hasPromptedSignInRef.current || hasHydratedPrefillRef.current) return;
    if (!isLoggedIn || !signedInName || !signedInMobile) return;
    if (formData?.id || (String(formData?.name || '').trim() && String(formData?.mobileNumber || '').trim())) return;

    hasPromptedSignInRef.current = true;
    setAwaitingSignInConfirm(true);
    setEditingSignInInline(false);
    setInlineName(signedInName);
    setInlineMobile(signedInMobile);
    setInlineEmail(signedInEmail);
    setQuickOptions(['Confirm / Yes — Use Same Details', 'No — Enter Different']);
    const emailLine = signedInEmail ? `\n• **Email ID:** ${signedInEmail}` : '';
    setMessages([
      {
        id: `signin-confirm-${Date.now()}`,
        sender: 'bot',
        text: `Namaskara! I’m your **Agri-Mart Package of Practice Assistant**.\n\n**What is your name?**\nShould I proceed with the profile details you mentioned while creating your account, or would you like to change them?\n• **Name:** ${signedInName}\n• **Mobile Number:** ${signedInMobile}${emailLine}`,
        options: ['Confirm / Yes — Use Same Details', 'No — Enter Different'],
        time: timeNow(),
      },
    ]);
  }, [isLoggedIn, signedInName, signedInMobile, signedInEmail, formData?.id, formData?.name, formData?.mobileNumber]);

  const allTrackedKeys = SECTION_FIELDS.flatMap((s) => s.fields);

  // If the user filled the current field manually in Form Format, automatically advance to the next unanswered question
  useEffect(() => {
    if (isSending || addCropMode || editingKey || currentStepKey === 'done') return;
    if (String(formData[currentStepKey] || '').trim()) {
      const skippedSet = new Set(skippedKeys);
      const nextUnfilled = allTrackedKeys.find(
        (f) => !String(formData[f.key] || '').trim() && (f.mandatory || !skippedSet.has(f.key))
      );
      if (nextUnfilled && nextUnfilled.key !== currentStepKey) {
        setCurrentStepKey(nextUnfilled.key);
      } else if (!nextUnfilled) {
        setCurrentStepKey('done');
        setIsComplete(true);
      }
    }
  }, [formData, currentStepKey, skippedKeys, isSending, addCropMode, editingKey]);
  const extraCropFieldsCount = SECTION_FIELDS[1].fields.length + SECTION_FIELDS[2].fields.length;
  const savedExtraCrops = Array.isArray(formData.additionalCrops) ? formData.additionalCrops : [];
  const extraAnsweredCount =
    savedExtraCrops.reduce(
      (sum: number, c: any) =>
        sum +
        [...SECTION_FIELDS[1].fields, ...SECTION_FIELDS[2].fields].filter((f) =>
          Boolean(String(c?.[f.key] ?? (f.key === 'currentCropStage' ? c?.cropStage : '') ?? '').trim())
        ).length,
      0
    ) +
    (addCropMode
      ? [...SECTION_FIELDS[1].fields, ...SECTION_FIELDS[2].fields].filter((f) =>
          Boolean(String(addCropDraft?.[f.key] || '').trim())
        ).length
      : 0);
  const primaryAnsweredCount = allTrackedKeys.filter((f) =>
    Boolean(String(formData[f.key] || '').trim())
  ).length;
  const answeredCount = primaryAnsweredCount + extraAnsweredCount;
  const totalCount =
    allTrackedKeys.length +
    savedExtraCrops.length * extraCropFieldsCount +
    (addCropMode ? extraCropFieldsCount : 0);
  const progressPercent = isComplete
    ? 100
    : Math.min(99, Math.round(((answeredCount + skippedKeys.length) / totalCount) * 100));

  const canSaveNow =
    Boolean(String(formData.name || '').trim()) &&
    /^[6-9]\d{9}$/.test(String(formData.mobileNumber || '').replace(/\D/g, '').slice(-10));

  const callChatApi = async (payload: {
    action?: string;
    message?: string;
    targetKey?: string;
    userBubbleText?: string;
    overrideFormData?: Record<string, any>;
    overrideStepKey?: string;
  }) => {
    if (isSending) return;
    if (!isLoggedIn) {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-auth-${Date.now()}`,
          sender: 'bot',
          text: 'Please **Log In** or **Sign Up** first before starting your Package of Practice conversation.',
          time: timeNow(),
        },
      ]);
      return;
    }
    const displayText = payload.userBubbleText ?? payload.message?.trim() ?? '';

    if (displayText) {
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, sender: 'user', text: displayText, time: timeNow() },
      ]);
    }

    setInputVal('');
    setIsSending(true);

    try {
      const res = await fetch('/api/pop/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: payload.action || 'CHAT',
          message: payload.message || '',
          targetKey: payload.targetKey,
          currentStepKey: payload.overrideStepKey || currentStepKey,
          editingKey,
          skippedKeys,
          addCropMode,
          addCropStepIndex,
          addCropDraft,
          currentFormData: payload.overrideFormData || formData,
        }),
      });
      const data = await res.json();

      if (data?.extractedFields && Object.keys(data.extractedFields).length > 0) {
        setFormData((prev: any) => ({ ...prev, ...data.extractedFields }));
      }

      if (data?.newAdditionalCrop) {
        setFormData((prev: any) => ({
          ...prev,
          additionalCrops: [...(prev.additionalCrops || []), data.newAdditionalCrop],
        }));
      }

      if (Array.isArray(data?.skippedKeys)) {
        setSkippedKeys(data.skippedKeys);
      }
      if (data?.nextRequiredKey) {
        setCurrentStepKey(data.nextRequiredKey);
      }
      setCurrentQuestion(data?.currentQuestion || null);
      setEditingKey(data?.editingKey || null);
      setAddCropMode(Boolean(data?.addCropMode));
      setAddCropStepIndex(Number(data?.addCropStepIndex || 0));
      setAddCropDraft(data?.addCropDraft || {});
      setQuickOptions(Array.isArray(data?.quickOptions) ? data.quickOptions : []);
      setIsComplete(Boolean(data?.isComplete));

      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: data?.reply || 'Please continue.',
          captured: Array.isArray(data?.capturedSummary) ? data.capturedSummary : [],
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
          text: 'I hit a brief connection hiccup. Could you send that again?',
          time: timeNow(),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSend = (raw?: string) => {
    const text = (raw ?? inputVal).trim();
    if (!text || isSending) return;

    if (awaitingSignInConfirm) {
      const lower = text.toLowerCase();
      const isAccept =
        lower.startsWith('confirm') ||
        lower.startsWith('ok') ||
        lower.startsWith('yes') ||
        lower === 'y' ||
        lower.includes('use same');
      const isDecline =
        lower.startsWith('no') ||
        lower.startsWith('cancel') ||
        lower === 'n' ||
        lower.includes('different');

      if (isAccept && signedInName && signedInMobile) {
        setAwaitingSignInConfirm(false);
        setQuickOptions([]);
        setInputVal('');
        const nextFormData = {
          ...formData,
          name: signedInName,
          mobileNumber: signedInMobile,
          ...(signedInEmail ? { emailId: signedInEmail } : {}),
        };
        setFormData(nextFormData);
        callChatApi({
          action: 'CHAT',
          message: signedInEmail || signedInMobile,
          userBubbleText: `Confirm — Use ${signedInName} (${signedInMobile}${signedInEmail ? `, ${signedInEmail}` : ''})`,
          overrideFormData: nextFormData,
          overrideStepKey: signedInEmail ? 'emailId' : 'mobileNumber',
        });
        return;
      }

      if (isDecline) {
        setAwaitingSignInConfirm(false);
        setEditingSignInInline(true);
        setInlineName(signedInName);
        setInlineMobile(signedInMobile);
        setInlineEmail(signedInEmail);
        setQuickOptions([]);
        setInputVal('');
        return;
      }

      // If user typed their name directly instead of clicking Confirm/No, accept it as their name
      setAwaitingSignInConfirm(false);
      setQuickOptions([]);
    }

    callChatApi({ action: 'CHAT', message: text, userBubbleText: text });
  };

  const handleSkip = () => {
    if (isSending || currentQuestion?.mandatory) return;
    callChatApi({ action: 'SKIP', message: 'skip', userBubbleText: 'Skip this question' });
  };

  const handleBack = () => {
    if (isSending) return;
    callChatApi({ action: 'BACK', message: 'back', userBubbleText: 'Go back to previous question' });
  };

  const handleCaptureGpsInChat = () => {
    if (!isLoggedIn || isSending || isCapturingGps) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-gps-err-${Date.now()}`,
          sender: 'bot',
          text: 'GPS is not available on this browser. Please click **Skip** to enter your address manually.',
          time: timeNow(),
        },
      ]);
      return;
    }
    setIsCapturingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const acc = Math.round(pos.coords.accuracy || 0);
        const coordsStr = `${lat}, ${lng}`;
        setFormData((prev: any) => ({
          ...prev,
          gpsLocation: coordsStr,
          gpsLatitude: lat,
          gpsLongitude: lng,
          gpsAccuracy: acc,
        }));
        setIsCapturingGps(false);
        callChatApi({
          action: 'CHAT',
          message: coordsStr,
          userBubbleText: `📍 Current GPS: ${coordsStr} (±${acc}m)`,
        });
      },
      () => {
        setIsCapturingGps(false);
        setMessages((prev) => [
          ...prev,
          {
            id: `b-gps-deny-${Date.now()}`,
            sender: 'bot',
            text: 'Could not access your GPS location. Click **Skip** below to enter your farm address manually instead.',
            time: timeNow(),
          },
        ]);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleEditField = (key: string, label: string) => {
    if (isSending) return;
    callChatApi({
      action: 'EDIT_FIELD',
      targetKey: key,
      userBubbleText: `Update ${label}`,
    });
  };

  const handleStartAddCrop = () => {
    if (isSending) return;
    callChatApi({
      action: 'START_ADD_CROP',
      userBubbleText: 'Add another crop',
    });
  };

  const handleNewChat = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(chatDraftKey);
    }
    hasHydratedPrefillRef.current = true;
    setCurrentStepKey('name');
    setCurrentQuestion(INITIAL_QUESTION);
    setEditingKey(null);
    setSkippedKeys([]);
    setAddCropMode(false);
    setAddCropStepIndex(0);
    setAddCropDraft({});
    setQuickOptions([]);
    setIsComplete(false);
    setInputVal('');
    if (onResetAll) {
      onResetAll();
    }
    if (isLoggedIn && signedInName && signedInMobile) {
      setAwaitingSignInConfirm(true);
      setEditingSignInInline(false);
      setInlineName(signedInName);
      setInlineMobile(signedInMobile);
      setInlineEmail(signedInEmail);
      setQuickOptions(['Confirm / Yes — Use Same Details', 'No — Enter Different']);
      const emailLine = signedInEmail ? `\n• **Email ID:** ${signedInEmail}` : '';
      setMessages([
        {
          id: `init-${Date.now()}`,
          sender: 'bot',
          text: `Started a fresh Package of Practice chat!\n\n**What is your name?**\nShould I proceed with the profile details you mentioned while creating your account, or would you like to change them?\n• **Name:** ${signedInName}\n• **Mobile Number:** ${signedInMobile}${emailLine}`,
          options: ['Confirm / Yes — Use Same Details', 'No — Enter Different'],
          time: timeNow(),
        },
      ]);
    } else {
      setAwaitingSignInConfirm(false);
      setQuickOptions([]);
      setMessages([
        {
          id: `init-${Date.now()}`,
          sender: 'bot',
          text: 'Started a fresh Package of Practice chat! Only **Farmer Name** and **Mobile Number** are mandatory — you can skip any other question.\n\n**What is your name?**',
          time: timeNow(),
        },
      ]);
    }
  };

  useEffect(() => {
    if (newChatSignal > 0 && newChatSignal !== lastNewChatSignalRef.current) {
      lastNewChatSignalRef.current = newChatSignal;
      handleNewChat();
    }
  }, [newChatSignal]);

  const isOptionalStep =
    !isComplete &&
    (addCropMode || (currentQuestion !== null && !currentQuestion.mandatory));

  const latestBotIndex = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].sender === 'bot') return i;
    }
    return -1;
  })();

  return (
    <div className="w-full bg-white rounded-3xl border border-slate-200/90 shadow-lg overflow-hidden print:hidden">
      {/* Minimal ChatGPT / Gemini Top Bar */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                Package of Practice AI Chat
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {isComplete ? 'Ready to Save' : currentQuestion?.section || 'In Progress'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              {answeredCount} of {totalCount} answers collected
              {formData.crop ? ` · ${formData.crop} POP synced` : ''}
            </p>
          </div>
        </div>
      </div>

      {/* Slim Continuous Progress Bar */}
      <div className="w-full h-1 bg-slate-100">
        <div
          className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
          style={{ width: `${Math.max(4, progressPercent)}%` }}
        />
      </div>

      {/* Main Two-Column Chat Workspace */}
      <div className="flex flex-col lg:flex-row min-h-[580px] h-[72vh] max-h-[780px]">
        {/* Left / Main: ChatGPT / Gemini Style Conversation Column */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#fafbf9] h-full">
          {/* Scrollable Message Stream */}
          <div
            ref={chatScrollRef}
            className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 space-y-6"
          >
            <div className="max-w-3xl mx-auto space-y-6">
              {messages.map((m, idx) => {
                const isLatestBot = idx === latestBotIndex;
                return (
                  <div
                    key={m.id}
                    className={`flex gap-3 sm:gap-4 ${
                      m.sender === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {m.sender === 'bot' && (
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                        <Sparkles className="w-4 h-4" />
                      </div>
                    )}

                    <div
                      className={
                        m.sender === 'user'
                          ? 'max-w-[82%] sm:max-w-[75%] bg-emerald-800 text-white rounded-3xl rounded-tr-md px-4 sm:px-5 py-3 text-sm shadow-xs'
                          : 'flex-1 min-w-0 max-w-[90%] text-sm sm:text-[15px] text-slate-800 space-y-2.5'
                      }
                    >
                      {m.sender === 'bot' ? (
                        <>
                          {/* Subtle inline confirmation pills for fields stored on this turn */}
                          {m.captured && m.captured.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mb-1">
                              {m.captured.map((c) => (
                                <span
                                  key={`${c.key}-${c.value}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/80"
                                >
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  <span>{c.label}:</span>
                                  <strong className="font-bold">{c.value}</strong>
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="bg-white border border-slate-200/80 rounded-2xl rounded-tl-md px-4 sm:px-5 py-3.5 shadow-2xs">
                            <FormattedChatText text={m.text} />
                          </div>

                          {/* Tappable Quick-Reply Chips & GPS Capture Button (only shown under the latest bot message when logged in) */}
                          {isLoggedIn && isLatestBot && !isComplete && !isSending && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {currentStepKey === 'gpsLocation' && (
                                <button
                                  type="button"
                                  disabled={isCapturingGps}
                                  onClick={handleCaptureGpsInChat}
                                  className="px-4 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-50"
                                >
                                  <Navigation className="w-3.5 h-3.5" />
                                  <span>{isCapturingGps ? 'Detecting GPS...' : 'Capture Current Location (GPS)'}</span>
                                </button>
                              )}
                              {(m.options && m.options.length > 0 ? m.options : quickOptions).map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => handleSend(opt)}
                                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition shadow-2xs cursor-pointer border ${
                                    opt.startsWith('Confirm')
                                      ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700 font-bold'
                                      : opt.startsWith('No')
                                      ? 'bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 border-rose-300 font-bold'
                                      : 'bg-white hover:bg-emerald-700 hover:text-white hover:border-emerald-700 text-slate-800 border-slate-300'
                                  }`}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          )}

                          {isLoggedIn && isLatestBot && editingSignInInline && (
                            <div className="mt-2 bg-white border border-emerald-200 rounded-2xl p-3.5 space-y-2.5 shadow-xs max-w-md">
                              <div className="text-xs font-extrabold text-emerald-900">
                                Edit Name, Mobile Number &amp; Email ID
                              </div>
                              <input
                                type="text"
                                value={inlineName}
                                onChange={(e) => setInlineName(e.target.value)}
                                placeholder="Full Name *"
                                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-600"
                              />
                              <input
                                type="tel"
                                maxLength={10}
                                value={inlineMobile}
                                onChange={(e) => setInlineMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                placeholder="10-digit Mobile Number *"
                                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-600"
                              />
                              <input
                                type="email"
                                value={inlineEmail}
                                onChange={(e) => setInlineEmail(e.target.value)}
                                placeholder="Email ID (Optional)"
                                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-600"
                              />
                              <div className="flex items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  disabled={!inlineName.trim() || !/^[6-9]\d{9}$/.test(inlineMobile)}
                                  onClick={() => {
                                    const cleanName = inlineName.trim();
                                    const cleanMobile = inlineMobile.trim();
                                    const cleanEmail = inlineEmail.trim();
                                    setEditingSignInInline(false);
                                    setAwaitingSignInConfirm(false);
                                    const nextFormData = {
                                      ...formData,
                                      name: cleanName,
                                      mobileNumber: cleanMobile,
                                      ...(cleanEmail ? { emailId: cleanEmail } : { emailId: '' }),
                                    };
                                    setFormData(nextFormData);
                                    callChatApi({
                                      action: 'CHAT',
                                      message: cleanEmail || cleanMobile,
                                      userBubbleText: `Updated Details: ${cleanName} (${cleanMobile}${cleanEmail ? `, ${cleanEmail}` : ''})`,
                                      overrideFormData: nextFormData,
                                      overrideStepKey: cleanEmail ? 'emailId' : 'mobileNumber',
                                    });
                                  }}
                                  className="px-4 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white text-xs font-bold cursor-pointer transition"
                                >
                                  Save &amp; Continue
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSignInInline(false);
                                    setAwaitingSignInConfirm(true);
                                    setQuickOptions(['Confirm / Yes — Use Same Details', 'No — Enter Different']);
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="text-[10px] text-slate-400 pl-1">{m.time}</div>
                        </>
                      ) : (
                        <>
                          <div className="leading-relaxed whitespace-pre-wrap">{m.text}</div>
                          <div className="text-[10px] text-emerald-200/90 mt-1 text-right">
                            {m.time}
                          </div>
                        </>
                      )}
                    </div>

                    {m.sender === 'user' && (
                      <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Typing Indicator while AI thinks */}
              {isSending && (
                <div className="flex gap-3 sm:gap-4 justify-start">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 animate-pulse" />
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-2xl rounded-tl-md px-4 py-3 inline-flex items-center gap-1.5 shadow-2xs">
                    <span className="w-2 h-2 rounded-full bg-emerald-600 animate-bounce [animation-delay:0ms]" />
                    <span className="w-2 h-2 rounded-full bg-emerald-600 animate-bounce [animation-delay:150ms]" />
                    <span className="w-2 h-2 rounded-full bg-emerald-600 animate-bounce [animation-delay:300ms]" />
                  </div>
                </div>
              )}

              {/* Login Required Gate Card when user is not logged in */}
              {!isLoggedIn && (
                <div className="ml-0 sm:ml-12 bg-amber-50/90 rounded-2xl border-2 border-amber-300 p-5 space-y-3 shadow-xs">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-400 text-emerald-950 flex items-center justify-center shrink-0">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-sm font-black text-slate-900">
                        Log In Required to Start POP Chat
                      </h3>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        Please <strong>Log In</strong> or <strong>Sign Up</strong> with your farmer account before sending messages so your Package of Practice answers are securely linked to your profile.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <Link
                      href="/login?redirect=/package-of-practice"
                      className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Log In to Chat</span>
                    </Link>
                    <Link
                      href="/login?mode=signup&redirect=/package-of-practice"
                      className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Sign Up</span>
                    </Link>
                  </div>
                </div>
              )}

              {/* In-Chat Review & Save Summary Card when Conversation Completes */}
              {isLoggedIn && isComplete && !submissionSuccess && (
                <div className="ml-0 sm:ml-12 bg-white rounded-2xl border-2 border-emerald-200 shadow-sm p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-emerald-700" />
                      <div>
                        <h3 className="text-sm font-black text-slate-900">
                          Collected Package of Practice Summary
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Click any field to change it in chat, or save directly to Agri-Mart.
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                      {answeredCount} Answers Captured
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {allTrackedKeys.map((f) => {
                      const val = String(formData[f.key] || '').trim();
                      return (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() => handleEditField(f.key, f.label)}
                          className="text-left p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-200/80 hover:border-emerald-300 transition flex items-center justify-between gap-2 group cursor-pointer"
                        >
                          <div className="min-w-0">
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              {f.label}
                            </span>
                            <span
                              className={`block truncate font-bold mt-0.5 ${
                                val ? 'text-slate-900' : 'text-slate-400 italic font-normal'
                              }`}
                            >
                              {val || 'Skipped'}
                            </span>
                          </div>
                          <Pencil className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-700 shrink-0" />
                        </button>
                      );
                    })}
                  </div>

                  {/* Additional Crops List (if any) */}
                  {Array.isArray(formData.additionalCrops) && formData.additionalCrops.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                        <Sprout className="w-3.5 h-3.5" />
                        <span>Additional Crops ({formData.additionalCrops.length})</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {formData.additionalCrops.map((c: any, idx: number) => (
                          <span
                            key={c.id || idx}
                            className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-950"
                          >
                            {c.crop}
                            {c.variety ? ` · ${c.variety}` : ''}
                            {c.cropAcreage ? ` · ${c.cropAcreage}` : ''}
                            {c.currentCropStage ? ` (${c.currentCropStage})` : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      disabled={!canSaveNow || isSubmitting}
                      onClick={() => onConfirmSave()}
                      className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-xs transition cursor-pointer disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      <span>{isSubmitting ? 'Saving POP...' : 'Confirm & Save POP'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleStartAddCrop}
                      className="px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Another Crop</span>
                    </button>

                    {onOpenScheduleTab && (
                      <button
                        type="button"
                        onClick={onOpenScheduleTab}
                        className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Calendar className="w-3.5 h-3.5 text-emerald-700" />
                        <span>View {formData.crop || 'Crop'} Schedule</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* In-Chat Saved Confirmation Card */}
              {submissionSuccess && (
                <div className="ml-0 sm:ml-12 bg-emerald-50 rounded-2xl border-2 border-emerald-400 p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-emerald-950">
                        Package of Practice Saved Successfully!
                      </h3>
                      <p className="text-xs text-emerald-800">
                        Tracking Reference:{' '}
                        <strong className="font-mono font-black">{submissionId}</strong>
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {onPrint && (
                      <button
                        type="button"
                        onClick={onPrint}
                        className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print POP Slip</span>
                      </button>
                    )}
                    {onOpenScheduleTab && (
                      <button
                        type="button"
                        onClick={onOpenScheduleTab}
                        className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>View Full POP Schedule</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleNewChat}
                      className="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Start New Registration</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ChatGPT / Gemini Floating Pill Composer */}
          <div className="px-4 sm:px-8 pb-4 pt-2 bg-gradient-to-t from-[#fafbf9] via-[#fafbf9] to-transparent">
            <div className="max-w-3xl mx-auto space-y-2">
              <div className="bg-white rounded-3xl border border-slate-300/90 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-500/20 shadow-sm px-3 sm:px-4 py-2 flex items-center gap-2 transition">
                {isLoggedIn && currentStepKey !== 'name' && !isComplete && !addCropMode && (
                  <button
                    type="button"
                    onClick={handleBack}
                    disabled={isSending}
                    title="Go back to previous question"
                    className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center shrink-0 transition cursor-pointer disabled:opacity-40"
                  >
                    <CornerUpLeft className="w-4 h-4" />
                  </button>
                )}

                <input
                  ref={inputRef}
                  type="text"
                  disabled={!isLoggedIn || isSending}
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder={
                    !isLoggedIn
                      ? 'Please Log In or Sign Up first to chat with the POP Assistant...'
                      : isComplete
                      ? 'Ask to change any detail (e.g. "change crop to Tomato") or type "add another crop"...'
                      : currentQuestion?.placeholder || 'Type your answer...'
                  }
                  className="flex-1 min-w-0 bg-transparent py-1.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none disabled:cursor-not-allowed"
                />

                {isLoggedIn && isOptionalStep && (
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={handleSkip}
                    className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition cursor-pointer disabled:opacity-40"
                  >
                    <span>Skip</span>
                    <SkipForward className="w-3 h-3" />
                  </button>
                )}

                {isLoggedIn ? (
                  <button
                    type="button"
                    disabled={!inputVal.trim() || isSending}
                    onClick={() => handleSend()}
                    aria-label="Send message"
                    className="w-9 h-9 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center shrink-0 transition cursor-pointer disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                  </button>
                ) : (
                  <Link
                    href="/login?redirect=/package-of-practice"
                    className="px-3.5 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Log In</span>
                  </Link>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-2 text-[11px] text-slate-400">
                <span>
                  {currentQuestion?.mandatory
                    ? `* ${currentQuestion.label} is mandatory`
                    : isComplete
                    ? 'Tip: Type "change crop to Chilli" or click any item on the right to edit.'
                    : 'Press Enter to send · Optional questions can be skipped'}
                </span>
                {canSaveNow && !isComplete && (
                  <button
                    type="button"
                    onClick={onOpenReview}
                    className="text-emerald-700 hover:text-emerald-900 font-bold underline underline-offset-2 cursor-pointer"
                  >
                    Review &amp; Save Early →
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Collapsible Live Collected Answers Ledger (like ChatGPT Canvas / Gemini Side Panel) */}
        {showSummaryPanel && (
          <aside className="w-full lg:w-80 xl:w-88 border-t lg:border-t-0 lg:border-l border-slate-200 bg-white flex flex-col max-h-[340px] lg:max-h-none">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div>
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800">
                  Collected Answers
                </h2>
                <p className="text-[11px] text-slate-500">
                  Auto-saved live · Click any row to edit
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 shrink-0">
                {answeredCount}/{totalCount}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
              {(() => {
                const isEditable = isLoggedIn;
                return (
                  <>
              {SECTION_FIELDS.map((group) => (
                <div key={group.section} className="space-y-1.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-1">
                    {group.section}
                  </div>
                  <div className="space-y-1">
                    {group.fields.map((f) => {
                      const val = String(formData[f.key] || '').trim();
                      const isActive =
                        !isComplete && (editingKey === f.key || currentStepKey === f.key);
                      const isSkipped = !val && skippedKeys.includes(f.key);
                      return (
                        <button
                          key={f.key}
                          type="button"
                          disabled={!isEditable || isSending}
                          onClick={() => isEditable && handleEditField(f.key, f.label)}
                          className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition flex items-center justify-between gap-2 ${
                            isActive
                              ? 'bg-amber-50 border-amber-300 ring-1 ring-amber-200'
                              : val
                              ? 'bg-emerald-50/50 border-emerald-200/80 hover:border-emerald-400'
                              : 'bg-slate-50/60 border-slate-200/60 hover:border-slate-300'
                          } ${isEditable ? 'cursor-pointer' : 'cursor-default'}`}
                        >
                          <div className="min-w-0">
                            <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                              <span>{f.label}</span>
                              {f.mandatory && <span className="text-rose-500">*</span>}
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
                              {isEditable && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white border border-emerald-200 text-[10px] font-bold text-emerald-800">
                                  <Pencil className="w-2.5 h-2.5" />
                                  Edit
                                </span>
                              )}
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

              {Array.isArray(formData.additionalCrops) &&
                formData.additionalCrops.map((c: any, idx: number) => {
                  const cropNum = idx + 2;
                  const cropFields = [
                    ...SECTION_FIELDS[1].fields,
                    ...SECTION_FIELDS[2].fields,
                  ];
                  return (
                    <div key={c.id || idx} className="space-y-1.5 pt-2 border-t border-emerald-200/70">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 px-1 flex items-center justify-between">
                        <span>Crop #{cropNum}: {c.crop || 'Added Crop'}</span>
                        <span className="text-[9px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-full">
                          Saved
                        </span>
                      </div>
                      <div className="space-y-1">
                        {cropFields.map((f) => {
                          const rawVal = c[f.key] ?? (f.key === 'currentCropStage' ? c.cropStage : '');
                          const val = String(rawVal || '').trim();
                          return (
                            <div
                              key={`${c.id || idx}-${f.key}`}
                              className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                                val
                                  ? 'bg-emerald-50/50 border-emerald-200/80'
                                  : 'bg-slate-50/60 border-slate-200/60'
                              }`}
                            >
                              <div className="min-w-0">
                                <span className="block text-[10px] font-semibold text-slate-500">
                                  {f.label}
                                </span>
                                <span
                                  className={`block truncate mt-0.5 ${
                                    val ? 'font-bold text-slate-900' : 'italic text-slate-400'
                                  }`}
                                >
                                  {val || 'Skipped'}
                                </span>
                              </div>
                              {val && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

              {addCropMode && (
                <div className="space-y-1.5 pt-2 border-t border-amber-200">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 px-1 flex items-center justify-between">
                    <span>
                      Crop #{(Array.isArray(formData.additionalCrops) ? formData.additionalCrops.length : 0) + 2}: In Progress
                    </span>
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  </div>
                  <div className="space-y-1">
                    {[...SECTION_FIELDS[1].fields, ...SECTION_FIELDS[2].fields].map((f, fIdx) => {
                      const val = String(addCropDraft[f.key] || '').trim();
                      const isActive = currentQuestion?.key === f.key || (!currentQuestion && fIdx === addCropStepIndex);
                      return (
                        <div
                          key={`draft-${f.key}`}
                          className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                            isActive
                              ? 'bg-amber-50 border-amber-300 ring-1 ring-amber-200'
                              : val
                              ? 'bg-emerald-50/50 border-emerald-200/80'
                              : 'bg-slate-50/60 border-slate-200/60'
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
                                  : 'text-slate-400'
                              }`}
                            >
                              {val || (isActive ? 'Asking now...' : 'Waiting...')}
                            </span>
                          </div>
                          {val ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              {isEditable && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white border border-emerald-200 text-[10px] font-bold text-emerald-800">
                                  <Pencil className="w-2.5 h-2.5" />
                                  Edit
                                </span>
                              )}
                            </div>
                          ) : isActive ? (
                            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
                  </>
                );
              })()}
            </div>

            {/* Sidebar Footer Action */}
            <div className="p-3 border-t border-slate-200 bg-slate-50/70 space-y-2">
              <button
                type="button"
                disabled={!canSaveNow || isSubmitting}
                onClick={onOpenReview}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:bg-slate-200 disabled:text-slate-500"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {canSaveNow
                    ? 'Review & Save POP'
                    : 'Answer Name & Mobile to Save'}
                </span>
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
