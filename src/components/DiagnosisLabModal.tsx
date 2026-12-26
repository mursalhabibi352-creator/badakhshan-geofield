import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Camera,
  CheckCircle2,
  Cloud,
  Compass,
  Gem,
  HardDrive,
  HelpCircle,
  History,
  Layers,
  Loader2,
  MapPin,
  MessageSquarePlus,
  Mountain,
  Plus,
  Search,
  Send,
  Square,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  DiagnosisMessage,
  DiagnosisSession,
  DiagnosisStatus,
  DiagnosisSubject,
  GpsPoint,
  PoiCategory,
} from '../types/geo';
import { useLanguage } from '../i18n/LanguageContext';
import { compressImageToDataUrl } from '../utils/photoUtils';
import { generateSafeId } from '../utils/geoMath';

interface DiagnosisLabModalProps {
  open: boolean;
  sessions: DiagnosisSession[];
  effectiveOnline: boolean;
  ownerId: string;
  currentGps: GpsPoint | null;
  onClose: () => void;
  onUpsertSession: (session: DiagnosisSession) => Promise<void>;
  onDeleteSession: (sessionId: string) => Promise<void>;
  onOpenChapter: (chapterId: string) => void;
  onViewPhoto: (src: string, title: string) => void;
  onCreateFieldNote: (draft: {
    title: string;
    category: PoiCategory;
    rockType: string;
    notes: string;
    latitude: number | null;
    longitude: number | null;
    elevationM: number | null;
    district: string;
    photoDataUrl: string | null;
  }) => void;
}

const SUBJECT_META: Record<
  DiagnosisSubject,
  { en: string; fa: string; hintEn: string; hintFa: string }
> = {
  outcrop: {
    en: 'Outcrop',
    fa: 'رخنمون',
    hintEn: 'Bedding, foliation, faults, contacts & formations',
    hintFa: 'لایه‌بندی، برگوارگی، گسل، مرزها و سازندهای بدخشان',
  },
  rock: {
    en: 'Rock',
    fa: 'سنگ',
    hintEn: 'Hand specimen minerals, texture, HCl & IUGS ID',
    hintFa: 'کانی‌های نمونه دستی، بافت، آزمایش اسید و رده‌بندی IUGS',
  },
  vein: {
    en: 'Vein',
    fa: 'رگه',
    hintEn: 'Quartz/pegmatite veins, alteration, ore & gangue',
    hintFa: 'رگه‌های کوارتز/پگماتیت، دگرسانی دیواره و کانی‌سازی',
  },
};

const QUICK_STARTERS_FA: Record<DiagnosisSubject, string[]> = {
  outcrop: [
    'این رخنمون چه ساختاری دارد و متعلق به کدام واحد زمین‌شناسی است؟',
    'لایه‌ها شیب تند دارند؛ آیا نشانه‌ای از چین‌خوردگی یا گسل دیده می‌شود؟',
  ],
  rock: [
    'عکس این سنگ را بررسی کن و اگر برای تشخیص دقیق سوالی داری بپرس.',
    'سنگ رنگ روشن و بلورهای درشت دارد؛ چطور گرانیت را از گنیس تشخیص دهم؟',
  ],
  vein: [
    'این رگه روشن داخل سنگ تیره چیست و احتمال کانی‌سازی آن چقدر است؟',
    'آیا رگه کوارتز با آثار اکسید آهن می‌تواند نشانه طلا یا سولفید باشد؟',
  ],
};

const QUICK_STARTERS_EN: Record<DiagnosisSubject, string[]> = {
  outcrop: [
    'Identify this outcrop structure and likely Badakhshan unit.',
    'How do I distinguish bedding from metamorphic foliation here?',
  ],
  rock: [
    'Analyze this rock sample and ask follow-up questions if needed.',
    'It is pale and coarse-grained; how can I tell granite from gneiss?',
  ],
  vein: [
    'Identify this vein, alteration halo, and ore/gangue minerals.',
    'Could a rusty quartz vein in shear zone rocks host gold or sulfides?',
  ],
};

function statusLabel(status: DiagnosisStatus, isFa: boolean, onDark = false) {
  if (status === 'confirmed') {
    return {
      text: isFa ? 'تشخیص تایید شده' : 'Confirmed ID',
      cls: onDark
        ? 'border-[#2E7D5B]/50 bg-[#2E7D5B]/25 text-emerald-200'
        : 'border-[#2E7D5B]/30 bg-[#2E7D5B]/10 text-[#2E7D5B]',
    };
  }
  if (status === 'preliminary') {
    return {
      text: isFa ? 'تشخیص اولیه' : 'Preliminary',
      cls: onDark
        ? 'border-white/20 bg-white/10 text-[#CFE1DF]'
        : 'border-[#143A39]/25 bg-[#143A39]/8 text-[#133432]',
    };
  }
  return {
    text: isFa ? 'نیاز به اطلاعات بیشتر' : 'Needs Info',
    cls: onDark
      ? 'border-[#C89B3C]/45 bg-[#C89B3C]/20 text-[#F2D58F]'
      : 'border-[#C89B3C]/40 bg-[#C89B3C]/12 text-[#8A6619]',
  };
}

function SubjectIcon({ subject, className }: { subject: DiagnosisSubject; className?: string }) {
  if (subject === 'vein') return <Gem className={className} />;
  if (subject === 'rock') return <Layers className={className} />;
  return <Mountain className={className} />;
}

export function DiagnosisLabModal({
  open,
  sessions,
  effectiveOnline,
  ownerId,
  currentGps,
  onClose,
  onUpsertSession,
  onDeleteSession,
  onOpenChapter,
  onViewPhoto,
  onCreateFieldNote,
}: DiagnosisLabModalProps) {
  const { locale, isRtl } = useLanguage();
  const isFa = locale === 'fa';

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [draftSubject, setDraftSubject] = useState<DiagnosisSubject>('outcrop');
  const [filterSubject, setFilterSubject] = useState<'all' | DiagnosisSubject>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSidebarMobile, setShowSidebarMobile] = useState(false);

  const [inputText, setInputText] = useState('');
  const [useGps, setUseGps] = useState(Boolean(currentGps));
  const [districtInput, setDistrictInput] = useState('');
  const [pendingMacroPhoto, setPendingMacroPhoto] = useState<string | null>(null);
  const [pendingCloseupPhoto, setPendingCloseupPhoto] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [requestError, setRequestError] = useState<string | null>(null);

  const macroInputRef = useRef<HTMLInputElement | null>(null);
  const closeupInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const endOfChatRef = useRef<HTMLDivElement | null>(null);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) ?? null,
    [sessions, selectedSessionId]
  );

  const currentSubject: DiagnosisSubject = activeSession?.subject ?? draftSubject;

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (filterSubject !== 'all' && s.subject !== filterSubject) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.primaryName.toLowerCase().includes(q) ||
        s.primaryNameEn.toLowerCase().includes(q) ||
        s.district.toLowerCase().includes(q) ||
        s.messages.some((m) => m.text.toLowerCase().includes(q))
      );
    });
  }, [sessions, filterSubject, searchQuery]);

  // Select most recent session automatically on first open if none selected
  useEffect(() => {
    if (open && !selectedSessionId && sessions.length > 0) {
      setSelectedSessionId(sessions[0].id);
    }
  }, [open, selectedSessionId, sessions]);

  // Esc key closes modal
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Elapsed timer while AI responds
  useEffect(() => {
    if (!isAnalyzing) {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isAnalyzing]);

  // Auto-scroll when messages arrive
  useEffect(() => {
    if (open) {
      endOfChatRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [open, activeSession?.messages.length, isAnalyzing]);

  const handleStartNewSession = useCallback((subj?: DiagnosisSubject) => {
    abortRef.current?.abort();
    setIsAnalyzing(false);
    setSelectedSessionId(null);
    if (subj) setDraftSubject(subj);
    setInputText('');
    setPendingMacroPhoto(null);
    setPendingCloseupPhoto(null);
    setRequestError(null);
    setPhotoError(null);
    setShowSidebarMobile(false);
  }, []);

  const handlePickPhoto = async (
    file: File | undefined,
    slot: 'macro' | 'closeup'
  ) => {
    if (!file) return;
    setPhotoError(null);
    try {
      const compressed = await compressImageToDataUrl(file, 1280, 0.8);
      if (slot === 'macro') setPendingMacroPhoto(compressed.dataUrl);
      else setPendingCloseupPhoto(compressed.dataUrl);
    } catch {
      setPhotoError(
        isFa ? 'خواندن فایل تصویر ناموفق بود. لطفاً عکس JPEG یا PNG انتخاب کنید.' : 'Could not decode image file.'
      );
    }
  };

  const handleSendMessage = async (overrideText?: string) => {
    const rawText = (overrideText ?? inputText).trim();
    const attachedPhotos: string[] = [];
    if (pendingMacroPhoto) attachedPhotos.push(pendingMacroPhoto);
    if (pendingCloseupPhoto) attachedPhotos.push(pendingCloseupPhoto);

    if ((!rawText && attachedPhotos.length === 0) || isAnalyzing) return;
    if (!effectiveOnline) {
      setRequestError(
        isFa
          ? 'برای دریافت پاسخ جدید هوش مصنوعی باید آنلاین باشید. همه گفتگوهای قبلی شما در حافظه دستگاه قابل مشاهده هستند.'
          : 'You are offline. Reconnect for new AI diagnosis; all saved discussions remain accessible offline.'
      );
      return;
    }

    setRequestError(null);
    const now = Date.now();
    const sessionId = activeSession?.id ?? generateSafeId('diag');
    const userMsgId = generateSafeId('msg');
    const userDisplayText =
      rawText ||
      (isFa
        ? 'لطفاً این تصویر را بررسی کن، تشخیص اولیه را بگو و اگر برای اطمینان بیشتر سوالی لازم است بپرس.'
        : 'Please inspect this photo, share your initial diagnosis, and ask any needed follow-up questions.');

    const userMsg: DiagnosisMessage = {
      id: userMsgId,
      role: 'user',
      text: userDisplayText,
      photoIds: attachedPhotos.map((_, idx) => `${sessionId}:${userMsgId}:${idx}`),
      photoDataUrls: attachedPhotos.length > 0 ? attachedPhotos : undefined,
      createdAtMs: now,
    };

    const baseSession: DiagnosisSession = activeSession
      ? {
          ...activeSession,
          district: districtInput.trim() || activeSession.district,
          messages: [...activeSession.messages, userMsg],
          updatedAtMs: now,
          syncStatus: 'pending',
        }
      : {
          id: sessionId,
          ownerId,
          title:
            userDisplayText.length > 42
              ? `${userDisplayText.slice(0, 42)}…`
              : userDisplayText,
          subject: draftSubject,
          status: 'needs_info',
          primaryName: '',
          primaryNameEn: '',
          confidencePct: 0,
          latitude: useGps && currentGps ? currentGps.lat : null,
          longitude: useGps && currentGps ? currentGps.lon : null,
          elevationM: useGps && currentGps ? currentGps.elev : null,
          district: districtInput.trim(),
          messages: [userMsg],
          syncStatus: 'pending',
          createdAtMs: now,
          updatedAtMs: now,
        };

    // Save user turn immediately to offline memory so nothing is ever lost!
    setSelectedSessionId(baseSession.id);
    setInputText('');
    setPendingMacroPhoto(null);
    setPendingCloseupPhoto(null);
    try {
      await onUpsertSession(baseSession);
    } catch (storageErr) {
      setRequestError(
        storageErr instanceof Error
          ? storageErr.message
          : isFa
            ? 'ذخیره محلی با خطا مواجه شد؛ اما تحلیل ادامه می‌یابد.'
            : 'Local storage save failed, continuing analysis.'
      );
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsAnalyzing(true);

    try {
      const apiMessages = baseSession.messages.slice(-24).map((m) => ({
        role: m.role,
        text: m.text,
        hasImage: Boolean((m.photoIds && m.photoIds.length > 0) || (m.photoDataUrls && m.photoDataUrls.length > 0)),
      }));

      const res = await fetch('/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          locale,
          subject: baseSession.subject,
          messages: apiMessages,
          imageDataUrl: attachedPhotos[0] ?? undefined,
          closeupDataUrl: attachedPhotos[1] ?? undefined,
          latitude: baseSession.latitude,
          longitude: baseSession.longitude,
          elevationM: baseSession.elevationM,
          district: baseSession.district,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        result?: {
          reply: string;
          status: DiagnosisStatus;
          primaryName: string;
          primaryNameEn: string;
          confidencePct: number;
          sessionTitle: string;
          keyObservations: string[];
          veinOrStructureDetails: DiagnosisMessage['veinOrStructureDetails'];
          followUpQuestions: DiagnosisMessage['followUpQuestions'];
          recommendedChapters: DiagnosisMessage['recommendedChapters'];
          suggestedNoteCategory: DiagnosisMessage['suggestedNoteCategory'];
        };
      };

      if (!res.ok || !data.result) {
        throw new Error(
          data.error ||
            (isFa ? 'خطا در ارتباط با سرویس تشخیصی.' : 'Diagnostic service returned an error.')
        );
      }

      const r = data.result;
      const assistantMsg: DiagnosisMessage = {
        id: generateSafeId('msg'),
        role: 'assistant',
        text: r.reply,
        status: r.status,
        primaryName: r.primaryName,
        primaryNameEn: r.primaryNameEn,
        confidencePct: r.confidencePct,
        keyObservations: r.keyObservations,
        veinOrStructureDetails: r.veinOrStructureDetails,
        followUpQuestions: r.followUpQuestions,
        recommendedChapters: r.recommendedChapters,
        suggestedNoteCategory: r.suggestedNoteCategory,
        createdAtMs: Date.now(),
      };

      const updatedSession: DiagnosisSession = {
        ...baseSession,
        title:
          baseSession.messages.length <= 2 && r.sessionTitle
            ? r.sessionTitle
            : baseSession.title,
        status: r.status,
        primaryName: r.primaryName || baseSession.primaryName,
        primaryNameEn: r.primaryNameEn || baseSession.primaryNameEn,
        confidencePct: r.confidencePct,
        messages: [...baseSession.messages, assistantMsg],
        syncStatus: 'pending',
        updatedAtMs: Date.now(),
      };

      await onUpsertSession(updatedSession);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        return;
      }
      const msg =
        err instanceof Error
          ? err.message
          : isFa
            ? 'دریافت پاسخ ناموفق بود.'
            : 'Request failed.';
      setRequestError(msg);
      const errMsg: DiagnosisMessage = {
        id: generateSafeId('msg'),
        role: 'assistant',
        text: msg,
        error: true,
        createdAtMs: Date.now(),
      };
      try {
        await onUpsertSession({
          ...baseSession,
          messages: [...baseSession.messages, errMsg],
          updatedAtMs: Date.now(),
        });
      } catch {
        // Ignore secondary local storage failure during error handling
      }
    } finally {
      setIsAnalyzing(false);
      abortRef.current = null;
    }
  };

  const handleSaveAsFieldNote = () => {
    if (!activeSession) return;
    const lastAssistant = [...activeSession.messages]
      .reverse()
      .find((m) => m.role === 'assistant' && !m.error);
    const firstPhoto =
      activeSession.messages
        .flatMap((m) => m.photoDataUrls ?? [])
        .find((u) => Boolean(u)) ?? null;

    const obsLines = (lastAssistant?.keyObservations ?? []).map((o) => `• ${o}`).join('\n');
    const vein = lastAssistant?.veinOrStructureDetails;
    const veinBlock = vein
      ? `\n${isFa ? 'مشخصات رگه/ساختار:' : 'Vein/Structure:'} ${[
          vein.geometry,
          vein.wallRockAlteration,
          vein.oreMinerals,
          vein.gangueMinerals,
        ]
          .filter(Boolean)
          .join(' | ')}`
      : '';

    const category: PoiCategory =
      lastAssistant?.suggestedNoteCategory ??
      (activeSession.subject === 'vein'
        ? 'mineral'
        : activeSession.subject === 'outcrop'
          ? 'outcrop'
          : 'sample');

    onCreateFieldNote({
      title: activeSession.primaryName || activeSession.title,
      category,
      rockType: activeSession.primaryNameEn || activeSession.primaryName || '',
      notes: `${lastAssistant?.text ?? ''}${obsLines ? `\n\n${obsLines}` : ''}${veinBlock}`.trim().slice(0, 2000),
      latitude: activeSession.latitude,
      longitude: activeSession.longitude,
      elevationM: activeSession.elevationM,
      district: activeSession.district,
      photoDataUrl: firstPhoto,
    });
  };

  if (!open) return null;

  const starters = isFa ? QUICK_STARTERS_FA[currentSubject] : QUICK_STARTERS_EN[currentSubject];
  const badge = activeSession ? statusLabel(activeSession.status, isFa) : null;

  return (
    <div
      className="no-print fixed inset-0 z-[1150] flex items-center justify-center bg-[#0B1E1D]/70 p-2 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={
        isFa
          ? 'بخش تشخیص رخنمون، سنگ و رگه با حافظه گفتگو'
          : 'Interactive Outcrop, Rock & Vein Diagnosis Lab'
      }
      onClick={onClose}
    >
      <div
        className="flex h-[92dvh] w-full max-w-6xl overflow-hidden rounded-2xl border border-[#E5E9E8] bg-[#F6F7F6] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        {/* Memory Sidebar: Saved Discussions (Pine-Teal Rail) */}
        <aside
          className={`${
            showSidebarMobile
              ? 'fixed inset-y-4 start-4 z-30 flex w-72 shadow-2xl rounded-xl border border-white/15'
              : 'hidden md:flex md:w-72'
          } shrink-0 flex-col border-e border-white/10 bg-[#133432] text-white`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3.5 py-3">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#C89B3C]" />
              <span className="text-xs font-semibold text-white">
                {isFa ? 'حافظه گفتگوها' : 'Saved Discussions'}
              </span>
              <span className="font-mono text-[11px] text-[#8FB1AE] ltr-nums">
                ({sessions.length})
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleStartNewSession()}
                title={isFa ? 'گفتگوی جدید' : 'New session'}
                className="inline-flex h-7 items-center gap-1 rounded-md bg-[#C89B3C] px-2 text-[11px] font-semibold text-[#112D2B] hover:bg-[#B98D31] cursor-pointer transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isFa ? 'جدید' : 'New'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSidebarMobile(false)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#CFE1DF] hover:bg-[#1B4543] md:hidden cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="space-y-2 border-b border-white/10 p-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#7A9E9B]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isFa ? 'جستجو در بحث‌های قبلی…' : 'Search memory…'}
                className="w-full rounded-md border border-white/10 bg-[#19403E] py-1.5 ps-8 pe-2.5 text-xs text-white placeholder:text-[#7A9E9B] focus:border-[#C89B3C] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-4 gap-1">
              {(['all', 'outcrop', 'rock', 'vein'] as const).map((f) => {
                const active = filterSubject === f;
                const label =
                  f === 'all'
                    ? isFa
                      ? 'همه'
                      : 'All'
                    : isFa
                      ? SUBJECT_META[f].fa
                      : SUBJECT_META[f].en;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilterSubject(f)}
                    className={`rounded-md py-1 text-[10.5px] font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#C89B3C] text-[#112D2B] font-semibold'
                        : 'bg-[#19403E] text-[#CFE1DF] border border-white/10 hover:bg-[#1B4543]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto field-scroll divide-y divide-white/10">
            {filteredSessions.length === 0 ? (
              <div className="p-5 text-center text-[11px] text-[#8FB1AE]">
                {isFa
                  ? 'هنوز بحثی ذخیره نشده است. یک عکس یا سوال بفرستید تا خودکار در حافظه ثبت شود.'
                  : 'No saved discussions yet. Start analyzing an outcrop, rock, or vein.'}
              </div>
            ) : (
              filteredSessions.map((s) => {
                const isActive = s.id === selectedSessionId;
                const sb = statusLabel(s.status, isFa, true);
                return (
                  <div
                    key={s.id}
                    className={`group relative flex items-start gap-2 p-2.5 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#C89B3C]/15 border-s-2 border-[#C89B3C]'
                        : 'hover:bg-[#1B4543]'
                    }`}
                    onClick={() => {
                      setSelectedSessionId(s.id);
                      setDistrictInput(s.district);
                      setRequestError(null);
                      setShowSidebarMobile(false);
                    }}
                  >
                    <div
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                        s.subject === 'vein'
                          ? 'border-[#C89B3C]/40 bg-[#C89B3C]/15 text-[#F2D58F]'
                          : s.subject === 'rock'
                            ? 'border-white/20 bg-[#19403E] text-[#CFE1DF]'
                            : 'border-[#2E7D5B]/40 bg-[#2E7D5B]/20 text-emerald-300'
                      }`}
                    >
                      <SubjectIcon subject={s.subject} className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-white">
                        {s.title}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className={`rounded border px-1 py-0.25 font-medium ${sb.cls}`}>
                          {sb.text}
                        </span>
                        {s.confidencePct > 0 ? (
                          <span className="font-mono text-[#8FB1AE] ltr-nums">
                            {s.confidencePct}%
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-[#7A9E9B]">
                        <span className="inline-flex items-center gap-1">
                          {s.syncStatus === 'synced' ? (
                            <Cloud className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <HardDrive className="h-3 w-3 text-[#7A9E9B]" />
                          )}
                          <span>
                            {new Date(s.updatedAtMs).toLocaleDateString(
                              isFa ? 'fa-AF' : 'en-US',
                              { month: 'short', day: 'numeric' }
                            )}
                          </span>
                        </span>
                        <span className="font-mono ltr-nums">
                          {s.messages.length} {isFa ? 'پیام' : 'msgs'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void onDeleteSession(s.id);
                        if (selectedSessionId === s.id) setSelectedSessionId(null);
                      }}
                      title={isFa ? 'حذف از حافظه' : 'Delete discussion'}
                      aria-label={isFa ? 'حذف گفتگو' : 'Delete discussion'}
                      className="rounded p-1 text-[#7A9E9B] opacity-75 hover:bg-[#9E3F33]/30 hover:text-white hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Main Workspace */}
        <section className="flex min-w-0 flex-1 flex-col bg-[#F6F7F6]">
          {/* Header */}
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E5E9E8] bg-white px-3 sm:px-5 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowSidebarMobile(true)}
                className="inline-flex md:hidden h-8 w-8 items-center justify-center rounded-md border border-[#E5E9E8] bg-[#F6F7F6] text-[#142F2E] cursor-pointer"
                aria-label={isFa ? 'باز کردن حافظه گفتگوها' : 'Open saved discussions'}
              >
                <History className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-sm font-semibold text-[#142F2E]">
                    {activeSession
                      ? activeSession.title
                      : isFa
                        ? 'آزمایشگاه تشخیص رخنمون، سنگ و رگه'
                        : 'Outcrop, Rock & Vein Diagnosis Lab'}
                  </h2>
                  {badge ? (
                    <span className={`hidden sm:inline-flex rounded border px-1.5 py-0.5 text-[10px] font-medium ${badge.cls}`}>
                      {badge.text}
                    </span>
                  ) : null}
                </div>
                <p className="hidden truncate text-[11px] text-[#617372] sm:block">
                  {activeSession?.primaryName
                    ? `${activeSession.primaryName}${activeSession.primaryNameEn ? ` · ${activeSession.primaryNameEn}` : ''} (${activeSession.confidencePct}%)`
                    : isFa
                      ? 'پرسش و پاسخ هوشمند دوطرفه — هر بحث خودکار در حافظه دستگاه و ابر ثبت می‌شود'
                      : 'Two-way diagnostic Q&A — every discussion is automatically saved to memory'}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {activeSession && activeSession.messages.some((m) => m.role === 'assistant' && !m.error) ? (
                <button
                  type="button"
                  onClick={handleSaveAsFieldNote}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#2E7D5B]/35 bg-[#2E7D5B]/10 px-2.5 text-xs font-medium text-[#2E7D5B] hover:bg-[#2E7D5B]/15 cursor-pointer transition-colors"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {isFa ? 'ثبت روی نقشه' : 'Save to Map'}
                  </span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => handleStartNewSession()}
                className="inline-flex md:hidden h-8 items-center gap-1 rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-2 text-xs font-medium text-[#142F2E] cursor-pointer"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label={isFa ? 'بستن' : 'Close'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E5E9E8] text-[#617372] hover:bg-[#F3F5F4] hover:text-[#142F2E] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Subject Mode Bar + GPS Context */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#E5E9E8] bg-[#F3F5F4] px-3 sm:px-5 py-2">
            <div className="flex items-center gap-1">
              {(['outcrop', 'rock', 'vein'] as DiagnosisSubject[]).map((subj) => {
                const selected = currentSubject === subj;
                const locked = Boolean(activeSession);
                return (
                  <button
                    key={subj}
                    type="button"
                    disabled={locked}
                    onClick={() => setDraftSubject(subj)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-[#143A39] bg-[#143A39] text-white'
                        : 'border-[#E5E9E8] bg-white text-[#617372] hover:bg-[#F6F7F6] hover:text-[#142F2E]'
                    } ${locked && !selected ? 'opacity-45 cursor-not-allowed' : locked ? 'cursor-default' : 'cursor-pointer'}`}
                  >
                    <SubjectIcon subject={subj} className="h-3.5 w-3.5" />
                    <span>{isFa ? SUBJECT_META[subj].fa : SUBJECT_META[subj].en}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <input
                type="text"
                value={districtInput}
                onChange={(e) => setDistrictInput(e.target.value)}
                placeholder={isFa ? 'ولسوالی/منطقه (اختیاری)' : 'District (optional)'}
                className="hidden sm:block w-36 rounded-md border border-[#E5E9E8] bg-white px-2 py-1 text-[11px] text-[#142F2E] placeholder:text-[#809190] focus:border-[#143A39] focus:outline-none"
              />
              {currentGps ? (
                <button
                  type="button"
                  onClick={() => setUseGps((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium cursor-pointer transition-colors ${
                    useGps
                      ? 'border-[#C89B3C]/50 bg-[#C89B3C]/12 text-[#8A6619]'
                      : 'border-[#E5E9E8] bg-white text-[#617372]'
                  }`}
                >
                  <Compass className="h-3 w-3" />
                  <span>{isFa ? (useGps ? 'GPS متصل' : 'GPS خاموش') : useGps ? 'GPS On' : 'GPS Off'}</span>
                </button>
              ) : null}
            </div>
          </div>

          {/* Conversation Stream */}
          <div className="flex-1 overflow-y-auto field-scroll px-3 sm:px-6 py-4 space-y-4">
            {!activeSession || activeSession.messages.length === 0 ? (
              <div className="mx-auto max-w-2xl py-6 sm:py-10 text-center space-y-5">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#C89B3C]/35 bg-[#133432] text-[#C89B3C] shadow-sm">
                  <SubjectIcon subject={currentSubject} className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-semibold text-[#142F2E]">
                    {isFa
                      ? `تشخیص تعاملی ${SUBJECT_META[currentSubject].fa}`
                      : `Interactive ${SUBJECT_META[currentSubject].en} Diagnosis`}
                  </h3>
                  <p className="text-xs text-[#617372] leading-relaxed max-w-lg mx-auto">
                    {isFa
                      ? `${SUBJECT_META[currentSubject].hintFa}. عکس بگیرید یا توضیح بنویسید؛ اگر سیستم به سرنخ بیشتری (مثل آزمایش اسید، سختی، یا دگرسانی دیواره) نیاز داشت از شما سوال می‌پرسد و پس از پاسخ شما تشخیص نهایی را ثبت می‌کند.`
                      : `${SUBJECT_META[currentSubject].hintEn}. Upload a photo or describe what you see. If more evidence is needed (HCl test, hardness, wall-rock alteration), the system will ask targeted follow-up questions and refine the diagnosis.`}
                  </p>
                </div>

                <div className="grid gap-2 sm:grid-cols-2 text-start">
                  {starters.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handleSendMessage(prompt)}
                      className="rounded-xl border border-[#E5E9E8] bg-white px-3.5 py-2.5 text-xs text-[#142F2E] shadow-2xs hover:border-[#143A39]/40 hover:bg-[#F3F5F4] cursor-pointer transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeSession.messages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-se-sm bg-[#143A39] px-3.5 py-2.5 text-xs text-white shadow-sm space-y-2">
                        {msg.photoDataUrls && msg.photoDataUrls.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {msg.photoDataUrls.map((src, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() =>
                                  onViewPhoto(
                                    src,
                                    activeSession.title || (isFa ? 'تصویر نمونه' : 'Specimen photo')
                                  )
                                }
                                className="overflow-hidden rounded-lg border border-white/25 cursor-zoom-in"
                              >
                                <img
                                  src={src}
                                  alt={isFa ? 'تصویر ارسالی' : 'Uploaded specimen'}
                                  className="h-28 w-28 sm:h-36 sm:w-36 object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        ) : null}
                        <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                      </div>
                    </div>
                  );
                }

                // Assistant Diagnostic Turn
                if (msg.error) {
                  return (
                    <div
                      key={msg.id}
                      className="flex items-start gap-2 rounded-lg border border-[#9E3F33]/30 bg-[#9E3F33]/10 px-3.5 py-2.5 text-xs text-[#7D3127] max-w-2xl"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#9E3F33]" />
                      <span>{msg.text}</span>
                    </div>
                  );
                }

                const mb = msg.status ? statusLabel(msg.status, isFa) : null;

                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="w-full max-w-3xl rounded-2xl rounded-ss-sm border border-[#E5E9E8] bg-white p-3.5 sm:p-4 space-y-3 shadow-xs">
                      {/* Diagnosis Header Strip */}
                      {(msg.primaryName || mb) ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E9E8] pb-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {msg.status === 'confirmed' ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2E7D5B]" />
                            ) : msg.status === 'needs_info' ? (
                              <HelpCircle className="h-4 w-4 shrink-0 text-[#C89B3C]" />
                            ) : (
                              <SubjectIcon subject={activeSession.subject} className="h-4 w-4 shrink-0 text-[#143A39]" />
                            )}
                            <span className="text-xs font-semibold text-[#142F2E]">
                              {msg.primaryName || (isFa ? 'بررسی در حال انجام' : 'Diagnosis in progress')}
                              {msg.primaryNameEn ? (
                                <span className="ms-1.5 font-normal text-[#617372]">
                                  ({msg.primaryNameEn})
                                </span>
                              ) : null}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            {typeof msg.confidencePct === 'number' && msg.confidencePct > 0 ? (
                              <span className="font-mono text-[11px] font-medium text-[#142F2E] ltr-nums">
                                {msg.confidencePct}%
                              </span>
                            ) : null}
                            {mb ? (
                              <span className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${mb.cls}`}>
                                {mb.text}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      ) : null}

                      {/* Main Conversational Answer */}
                      <p className="whitespace-pre-wrap text-xs sm:text-[13px] text-[#142F2E] leading-relaxed">
                        {msg.text}
                      </p>

                      {/* Key Observations */}
                      {msg.keyObservations && msg.keyObservations.length > 0 ? (
                        <div className="rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] p-2.5">
                          <div className="text-[11px] font-semibold text-[#142F2E] mb-1.5">
                            {isFa ? 'مشاهدات کلیدی:' : 'Key Observations:'}
                          </div>
                          <ul className="space-y-1 text-[11.5px] text-[#617372] list-disc ps-4">
                            {msg.keyObservations.map((obs, idx) => (
                              <li key={idx}>{obs}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {/* Vein / Outcrop Structure Matrix */}
                      {msg.veinOrStructureDetails ? (
                        <div className="grid gap-2 sm:grid-cols-2 rounded-lg border border-[#C89B3C]/35 bg-[#C89B3C]/10 p-2.5 text-[11px]">
                          {msg.veinOrStructureDetails.geometry ? (
                            <div>
                              <span className="font-semibold text-[#8A6619] block">
                                {isFa ? 'هندسه و ساختار' : 'Geometry & Structure'}
                              </span>
                              <span className="text-[#142F2E]">{msg.veinOrStructureDetails.geometry}</span>
                            </div>
                          ) : null}
                          {msg.veinOrStructureDetails.wallRockAlteration ? (
                            <div>
                              <span className="font-semibold text-[#8A6619] block">
                                {isFa ? 'دگرسانی سنگ دیواره' : 'Wall-Rock Alteration'}
                              </span>
                              <span className="text-[#142F2E]">{msg.veinOrStructureDetails.wallRockAlteration}</span>
                            </div>
                          ) : null}
                          {msg.veinOrStructureDetails.oreMinerals ? (
                            <div>
                              <span className="font-semibold text-[#8A6619] block">
                                {isFa ? 'کانی‌های معدنی / شاخص' : 'Ore / Indicator Minerals'}
                              </span>
                              <span className="text-[#142F2E]">{msg.veinOrStructureDetails.oreMinerals}</span>
                            </div>
                          ) : null}
                          {msg.veinOrStructureDetails.gangueMinerals ? (
                            <div>
                              <span className="font-semibold text-[#8A6619] block">
                                {isFa ? 'کانی‌های باطله (گانگ)' : 'Gangue Minerals'}
                              </span>
                              <span className="text-[#142F2E]">{msg.veinOrStructureDetails.gangueMinerals}</span>
                            </div>
                          ) : null}
                        </div>
                      ) : null}

                      {/* Interactive Follow-Up Questions */}
                      {msg.followUpQuestions && msg.followUpQuestions.length > 0 ? (
                        <div className="space-y-2 rounded-lg border border-[#C89B3C]/40 bg-[#F6F7F6] p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#8A6619]">
                            <HelpCircle className="h-3.5 w-3.5 text-[#C89B3C]" />
                            <span>
                              {isFa
                                ? 'برای تشخیص دقیق‌تر لطفاً به این سوال‌ها پاسخ دهید:'
                                : 'Please answer these questions to narrow the diagnosis:'}
                            </span>
                          </div>
                          <div className="space-y-2.5">
                            {msg.followUpQuestions.map((q) => (
                              <div
                                key={q.id}
                                className="rounded-md border border-[#E5E9E8] bg-white p-2.5 space-y-1.5"
                              >
                                <div className="text-xs font-medium text-[#142F2E]">{q.question}</div>
                                {q.whyItMatters ? (
                                  <div className="text-[10.5px] text-[#617372]">{q.whyItMatters}</div>
                                ) : null}
                                {q.quickAnswers.length > 0 ? (
                                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                                    {q.quickAnswers.map((ans) => (
                                      <button
                                        key={ans}
                                        type="button"
                                        disabled={isAnalyzing}
                                        onClick={() =>
                                          void handleSendMessage(`${q.question}\n${isFa ? 'پاسخ:' : 'Answer:'} ${ans}`)
                                        }
                                        className="rounded-md border border-[#143A39]/25 bg-[#F6F7F6] px-2.5 py-1 text-[11px] font-medium text-[#143A39] hover:bg-[#143A39] hover:text-white disabled:opacity-50 cursor-pointer transition-colors"
                                      >
                                        {ans}
                                      </button>
                                    ))}
                                  </div>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {/* Recommended Textbook Chapters */}
                      {msg.recommendedChapters && msg.recommendedChapters.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <BookOpen className="h-3.5 w-3.5 text-[#143A39] shrink-0" />
                          {msg.recommendedChapters.map((ch) => (
                            <button
                              key={ch.chapterId}
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenChapter(ch.chapterId);
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-[#E5E9E8] bg-[#F3F5F4] px-2 py-0.5 text-[10.5px] font-medium text-[#133432] hover:bg-[#143A39]/10 cursor-pointer transition-colors"
                            >
                              <span>{ch.title}</span>
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}

            {isAnalyzing ? (
              <div className="flex items-center justify-between gap-3 max-w-md rounded-xl border border-[#143A39]/25 bg-white px-3.5 py-2.5 text-xs text-[#133432] shadow-xs">
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-[#143A39]" />
                  <span>
                    {isFa
                      ? `در حال تحلیل رخنمون/سنگ/رگه… (${elapsedSec} ثانیه)`
                      : `Analyzing specimen & preparing response… (${elapsedSec}s)`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="inline-flex items-center gap-1 rounded border border-[#E5E9E8] bg-[#F6F7F6] px-2 py-0.5 text-[11px] font-medium text-[#133432] hover:bg-[#E5E9E8] cursor-pointer"
                >
                  <Square className="h-2.5 w-2.5 fill-current" />
                  <span>{isFa ? 'توقف' : 'Stop'}</span>
                </button>
              </div>
            ) : null}

            <div ref={endOfChatRef} />
          </div>

          {/* Composer */}
          <footer className="shrink-0 border-t border-[#E5E9E8] bg-white px-3 sm:px-5 py-3 space-y-2">
            {!effectiveOnline ? (
              <div className="flex items-center gap-1.5 rounded-md border border-[#C89B3C]/35 bg-[#C89B3C]/12 px-2.5 py-1.5 text-[11px] text-[#7D5E18]">
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#A67C22]" />
                <span>
                  {isFa
                    ? 'حالت آفلاین: تمام گفتگوهای ثبت‌شده در حافظه قابل مطالعه هستند.'
                    : 'Offline: all saved discussions remain readable in memory.'}
                </span>
              </div>
            ) : null}

            {photoError || requestError ? (
              <div className="rounded-md border border-[#9E3F33]/30 bg-[#9E3F33]/10 px-2.5 py-1.5 text-[11px] text-[#7D3127]">
                {photoError || requestError}
              </div>
            ) : null}

            {(pendingMacroPhoto || pendingCloseupPhoto) ? (
              <div className="flex items-center gap-2">
                {pendingMacroPhoto ? (
                  <div className="relative">
                    <img
                      src={pendingMacroPhoto}
                      alt={isFa ? 'نمای کلی' : 'Macro preview'}
                      className="h-14 w-14 rounded-lg border border-[#E5E9E8] object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPendingMacroPhoto(null)}
                      className="absolute -top-1.5 -end-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#133432] text-white cursor-pointer"
                      aria-label="Remove macro photo"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : null}
                {pendingCloseupPhoto ? (
                  <div className="relative">
                    <img
                      src={pendingCloseupPhoto}
                      alt={isFa ? 'نمای نزدیک' : 'Close-up preview'}
                      className="h-14 w-14 rounded-lg border border-[#E5E9E8] object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPendingCloseupPhoto(null)}
                      className="absolute -top-1.5 -end-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#133432] text-white cursor-pointer"
                      aria-label="Remove close-up photo"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="flex items-end gap-2">
              <input
                ref={macroInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  void handlePickPhoto(e.target.files?.[0], 'macro');
                  e.target.value = '';
                }}
              />
              <input
                ref={closeupInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void handlePickPhoto(e.target.files?.[0], 'closeup');
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                onClick={() => macroInputRef.current?.click()}
                title={isFa ? 'عکس کلی / دوربین' : 'Add photo / camera'}
                className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 text-xs font-medium text-[#142F2E] hover:bg-[#F3F5F4] cursor-pointer"
              >
                <Camera className="h-4 w-4 text-[#143A39]" />
                <span className="hidden sm:inline">{isFa ? 'عکس' : 'Photo'}</span>
              </button>

              <button
                type="button"
                onClick={() => closeupInputRef.current?.click()}
                title={isFa ? 'عکس نمای نزدیک / شکست تازه' : 'Add close-up / fresh fracture'}
                className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 text-xs font-medium text-[#142F2E] hover:bg-[#F3F5F4] cursor-pointer"
              >
                <Plus className="h-4 w-4 text-[#617372]" />
                <span className="hidden lg:inline">{isFa ? 'نمای نزدیک' : 'Close-up'}</span>
              </button>

              <textarea
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                placeholder={
                  isFa
                    ? 'سوال بپرسید، ویژگی‌های رخنمون/سنگ/رگه را بنویسید یا به سوال سیستم پاسخ دهید…'
                    : 'Ask a question, describe the rock/outcrop/vein, or answer the follow-up…'
                }
                className="max-h-28 min-h-10 flex-1 resize-y rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] px-3 py-2 text-xs sm:text-[13px] text-[#142F2E] placeholder:text-[#809190] focus:border-[#143A39] focus:bg-white focus:outline-none"
              />

              <button
                type="button"
                disabled={isAnalyzing || (!inputText.trim() && !pendingMacroPhoto && !pendingCloseupPhoto)}
                onClick={() => void handleSendMessage()}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#143A39] px-3.5 text-xs font-medium text-white hover:bg-[#0F2D2C] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{isFa ? 'ارسال' : 'Send'}</span>
              </button>
            </div>
          </footer>
        </section>
      </div>
    </div>
  );
}
