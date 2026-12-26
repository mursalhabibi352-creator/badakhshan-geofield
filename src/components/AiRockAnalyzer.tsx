import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  FlaskConical,
  Gem,
  Layers,
  Loader2,
  MapPin,
  Microscope,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Square,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import type { IugsRockClass, MineralComposition, PoiCategory } from '../types/geo';
import { compressImageToDataUrl } from '../utils/photoUtils';
import { useLanguage } from '../i18n/LanguageContext';

export type RockAnalysisMode = 'standard' | 'deep';

export interface RockAnalysisResult {
  isGeologicalSubject: boolean;
  specimenType: 'rock' | 'mineral' | 'outcrop' | 'vein_ore' | 'fossil_sediment' | 'non_geological';
  primaryRockName: string;
  primaryRockNameLocalized: string;
  iugsClass: IugsRockClass | '';
  recommendedCategory: 'outcrop' | 'mineral' | 'fault' | 'sample' | 'hazard';
  confidencePct: number;
  confidenceLabel: 'high' | 'moderate' | 'low';
  alternativeCandidates: {
    name: string;
    likelihoodPct: number;
    reason: string;
  }[];
  summary: string;
  colorAndAlteration: string;
  textureAndFabric: {
    primaryTexture: string;
    grainSize: string;
    fabricStructure: string;
    crystallinityOrSorting: string;
    description: string;
  };
  probableMinerals: {
    name: string;
    chemicalFormula: string;
    estimatedPct: number;
    role: 'essential' | 'accessory' | 'ore' | 'alteration' | 'secondary';
    diagnosticVisualCue: string;
  }[];
  estimatedModalComposition: MineralComposition;
  diagnosticProperties: {
    hardnessHint: string;
    lusterHint: string;
    fractureCleavageHint: string;
    acidTestHint: string;
    streakMagnetismHint: string;
  };
  economicPotential: {
    hasOreOrGemInterest: boolean;
    possibleCommodities: string[];
    depositStyleHint: string;
    badakhshanAnalog: string;
  };
  suggestedFormation: {
    unitCode: string;
    unitName: string;
    reasoning: string;
  };
  fieldVerificationSteps: string[];
  recommendedChapters: {
    chapterId: string;
    title: string;
    relevance: string;
  }[];
  safetyOrFieldNote: string;
  limitationsNote: string;
  spatialContext: {
    containingUnit: { code: string; name: string; age: string; lithology: string } | null;
    nearestDeposits: { name: string; commodity: string; hostRock: string; distanceKm: number }[];
    nearestUsgs: { name: string; category: string; commodities: string; hostRock: string; distanceKm: number }[];
    nearestFault: { name: string; faultType: string; distanceKm: number } | null;
    summaryText: string;
  };
  analysisMode: RockAnalysisMode;
  photosAnalyzed: number;
  analyzedAtMs: number;
}

export interface ApplyAnalysisPayload {
  rockType?: string;
  iugsClass?: IugsRockClass;
  iugsRockName?: string;
  category?: PoiCategory;
  minerals?: MineralComposition;
  notesToAppend?: string;
}

interface AiRockAnalyzerProps {
  photoDataUrl: string | null;
  effectiveOnline: boolean;
  latitude: number | null;
  longitude: number | null;
  elevationM: number | null;
  district: string;
  strikeDeg: number | null;
  dipDeg: number | null;
  existingRockType: string;
  onApply: (payload: ApplyAnalysisPayload) => void;
  onOpenChapter?: (chapterId: string) => void;
}

const ROLE_STYLES: Record<string, { fa: string; en: string; cls: string }> = {
  essential: { fa: 'اصلی', en: 'Essential', cls: 'bg-[#143A39]/10 text-[#133432] border-[#143A39]/25' },
  accessory: { fa: 'فرعی', en: 'Accessory', cls: 'bg-[#F3F5F4] text-[#617372] border-[#E5E9E8]' },
  ore: { fa: 'کانه‌ای', en: 'Ore', cls: 'bg-[#C89B3C]/15 text-[#8A6619] border-[#C89B3C]/35' },
  alteration: { fa: 'دگرسانی', en: 'Alteration', cls: 'bg-[#9E3F33]/10 text-[#9E3F33] border-[#9E3F33]/25' },
  secondary: { fa: 'ثانویه', en: 'Secondary', cls: 'bg-[#2E7D5B]/10 text-[#2E7D5B] border-[#2E7D5B]/25' },
};

const SPECIMEN_LABELS: Record<RockAnalysisResult['specimenType'], { fa: string; en: string }> = {
  rock: { fa: 'نمونه سنگ', en: 'Rock Specimen' },
  mineral: { fa: 'کانی', en: 'Mineral' },
  outcrop: { fa: 'رخنمون صحرایی', en: 'Outcrop' },
  vein_ore: { fa: 'رگه / کانه', en: 'Vein / Ore' },
  fossil_sediment: { fa: 'سنگ رسوبی / فسیل', en: 'Sedimentary / Fossil' },
  non_geological: { fa: 'غیرزمین‌شناسی', en: 'Non-geological' },
};

const CHAPTER_SHORT: Record<string, { fa: string; en: string }> = {
  ch1: { fa: 'فصل ۱', en: 'Ch. 1' },
  ch2: { fa: 'فصل ۲', en: 'Ch. 2' },
  ch3: { fa: 'فصل ۳', en: 'Ch. 3' },
  ch4: { fa: 'فصل ۴', en: 'Ch. 4' },
  ch5: { fa: 'فصل ۵', en: 'Ch. 5' },
  ch6: { fa: 'فصل ۶', en: 'Ch. 6' },
  ch7: { fa: 'فصل ۷', en: 'Ch. 7' },
  ch8: { fa: 'فصل ۸', en: 'Ch. 8' },
  ch9: { fa: 'فصل ۹', en: 'Ch. 9' },
  ch10: { fa: 'فصل ۱۰', en: 'Ch. 10' },
  glossary: { fa: 'واژه‌نامه', en: 'Glossary' },
  references: { fa: 'منابع', en: 'References' },
};

const QUICK_HINTS_FA = [
  'واکنش به اسید HCl دارد',
  'درخشش فلزی / سولفیدی',
  'سختی بالاتر از شیشه',
  'بلورهای درشت پگماتیتی',
  'فولیاسیون یا تورق دارد',
];

const QUICK_HINTS_EN = [
  'Fizzes with HCl acid',
  'Metallic / sulfide luster',
  'Scratches glass (H > 5.5)',
  'Coarse pegmatitic crystals',
  'Foliated / banded fabric',
];

function buildNotesReport(res: RockAnalysisResult, isFa: boolean): string {
  const title = isFa
    ? `[تحلیل هوشمند سنگ — ${res.primaryRockNameLocalized || res.primaryRockName} (${res.primaryRockName}) · اطمینان ${res.confidencePct}٪]`
    : `[AI Rock ID — ${res.primaryRockName} · ${res.confidencePct}% confidence]`;
  const minLine = res.probableMinerals
    .slice(0, 5)
    .map((m) => `${m.name}${m.chemicalFormula ? ` (${m.chemicalFormula})` : ''} ~${m.estimatedPct}%`)
    .join(', ');
  const texLine = `${res.textureAndFabric.primaryTexture} | ${res.textureAndFabric.grainSize} | ${res.textureAndFabric.fabricStructure}`;
  const formLine = res.suggestedFormation.unitCode
    ? isFa
      ? `واحد احتمالی بدخشان: ${res.suggestedFormation.unitCode} (${res.suggestedFormation.unitName})`
      : `Likely unit: ${res.suggestedFormation.unitCode} (${res.suggestedFormation.unitName})`
    : '';
  return [
    title,
    res.summary,
    isFa ? `بافت و ساختار: ${texLine}` : `Texture & fabric: ${texLine}`,
    minLine ? (isFa ? `کانی‌های احتمالی: ${minLine}` : `Probable minerals: ${minLine}`) : '',
    formLine,
    res.economicPotential.hasOreOrGemInterest && res.economicPotential.possibleCommodities.length > 0
      ? isFa
        ? `پتانسیل اقتصادی/جواهر: ${res.economicPotential.possibleCommodities.join('، ')}`
        : `Economic/gem potential: ${res.economicPotential.possibleCommodities.join(', ')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function AiRockAnalyzer({
  photoDataUrl,
  effectiveOnline,
  latitude,
  longitude,
  elevationM,
  district,
  strikeDeg,
  dipDeg,
  existingRockType,
  onApply,
  onOpenChapter,
}: AiRockAnalyzerProps) {
  const { locale, t } = useLanguage();
  const isFa = locale === 'fa';

  const [closeupDataUrl, setCloseupDataUrl] = useState<string | null>(null);
  const [closeupCompressing, setCloseupCompressing] = useState(false);
  const [mode, setMode] = useState<RockAnalysisMode>('standard');
  const [userHint, setUserHint] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RockAnalysisResult | null>(null);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [appliedTag, setAppliedTag] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!analyzing) {
      setElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [analyzing]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  // Clear stale result when primary photo is replaced/removed
  useEffect(() => {
    abortRef.current?.abort();
    setResult(null);
    setError(null);
    setCheckedSteps({});
    setAppliedTag(null);
  }, [photoDataUrl]);

  if (!photoDataUrl) return null;

  const handleCloseupChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setError(
        isFa
          ? 'حجم عکس نمای نزدیک نباید بیشتر از ۱۵ مگابایت باشد.'
          : 'Close-up image must be under 15 MB.'
      );
      return;
    }
    setCloseupCompressing(true);
    setError(null);
    try {
      const compressed = await compressImageToDataUrl(file, 1024, 0.8);
      setCloseupDataUrl(compressed.dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : isFa ? 'خطا در فشرده‌سازی عکس دوم.' : 'Failed to compress close-up photo.');
    } finally {
      setCloseupCompressing(false);
    }
  };

  const handleAnalyze = async () => {
    if (!photoDataUrl || analyzing) return;
    if (!effectiveOnline) {
      setError(
        isFa
          ? 'در حال حاضر آفلاین هستید. برای تشخیص هوشمند عکس نیاز به اتصال اینترنت است؛ اما می‌توانید عکس را به‌صورت آفلاین همراه یادداشت ذخیره کنید.'
          : 'You are currently offline. Internet is required for AI photo analysis, though the photo will still save offline with your note.'
      );
      return;
    }
    setAnalyzing(true);
    setError(null);
    setCheckedSteps({});
    setAppliedTag(null);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch('/api/identify-rock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: photoDataUrl,
          closeupDataUrl: closeupDataUrl || undefined,
          locale,
          mode,
          latitude,
          longitude,
          elevationM,
          district,
          strikeDeg,
          dipDeg,
          existingRockType,
          userHint: userHint.trim(),
        }),
        signal: controller.signal,
      });

      const data = (await res.json()) as { analysis?: RockAnalysisResult; error?: string };
      if (!res.ok || !data.analysis) {
        setError(
          data?.error ||
            (isFa
              ? `خطای سرور (${res.status}) هنگام تحلیل تصویر.`
              : `Server error (${res.status}) during photo analysis.`)
        );
        return;
      }
      setResult(data.analysis);
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : isFa
            ? 'ارتباط با سرور تحلیل هوشمند برقرار نشد.'
            : 'Could not reach the AI vision service.'
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setAnalyzing(false);
    }
  };

  const handleCancelAnalyze = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setAnalyzing(false);
  };

  const flashApplied = (label: string) => {
    setAppliedTag(label);
    window.setTimeout(() => setAppliedTag((prev) => (prev === label ? null : prev)), 2400);
  };

  const handleApplyAll = () => {
    if (!result || !result.isGeologicalSubject) return;
    const mc = result.estimatedModalComposition;
    const sum =
      (mc.quartzPct ?? 0) +
      (mc.alkaliFeldsparPct ?? 0) +
      (mc.plagioclasePct ?? 0) +
      (mc.micaPct ?? 0) +
      (mc.amphibolePyroxenePct ?? 0) +
      (mc.calciteCarbonatePct ?? 0) +
      (mc.otherAccessoryPct ?? 0);
    onApply({
      rockType: result.primaryRockName || result.primaryRockNameLocalized,
      iugsClass: result.iugsClass || undefined,
      iugsRockName: result.primaryRockName || undefined,
      category: result.recommendedCategory,
      minerals: sum > 0 ? mc : undefined,
      notesToAppend: buildNotesReport(result, isFa),
    });
    flashApplied(isFa ? 'همه اطلاعات اعمال شد' : 'All fields applied');
  };

  const handleApplyRockOnly = () => {
    if (!result || !result.isGeologicalSubject) return;
    onApply({
      rockType: result.primaryRockName || result.primaryRockNameLocalized,
      iugsClass: result.iugsClass || undefined,
      iugsRockName: result.primaryRockName || undefined,
      category: result.recommendedCategory,
    });
    flashApplied(isFa ? 'نام و رده IUGS اعمال شد' : 'Rock & IUGS applied');
  };

  const handleApplyMineralsOnly = () => {
    if (!result || !result.isGeologicalSubject) return;
    onApply({
      iugsClass: result.iugsClass || undefined,
      minerals: result.estimatedModalComposition,
    });
    flashApplied(isFa ? 'درصد کانی‌ها (QAPF) اعمال شد' : 'Modal % applied');
  };

  const handleAppendNotes = () => {
    if (!result || !result.isGeologicalSubject) return;
    onApply({
      notesToAppend: buildNotesReport(result, isFa),
    });
    flashApplied(isFa ? 'گزارش به یادداشت اضافه شد' : 'Report appended to notes');
  };

  const handleCopyReport = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(buildNotesReport(result, isFa));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const quickHints = isFa ? QUICK_HINTS_FA : QUICK_HINTS_EN;

  const modalEntries = result
    ? ([
        ['quartzPct', result.estimatedModalComposition.quartzPct],
        ['alkaliFeldsparPct', result.estimatedModalComposition.alkaliFeldsparPct],
        ['plagioclasePct', result.estimatedModalComposition.plagioclasePct],
        ['micaPct', result.estimatedModalComposition.micaPct],
        ['amphibolePyroxenePct', result.estimatedModalComposition.amphibolePyroxenePct],
        ['calciteCarbonatePct', result.estimatedModalComposition.calciteCarbonatePct],
        ['otherAccessoryPct', result.estimatedModalComposition.otherAccessoryPct],
      ] as [keyof MineralComposition, number | null][]).filter(([, val]) => val !== null && val > 0)
    : [];

  const modalTotal = modalEntries.reduce((acc, [, v]) => acc + (v ?? 0), 0);

  return (
    <div
      className="mt-3 rounded-xl border border-[#E5E9E8] bg-[#F6F7F6] p-3 space-y-3"
      data-testid="ai-rock-analyzer"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#133432] text-[#C89B3C] shadow-xs">
            <Microscope className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#142F2E]">
              <span>{isFa ? 'تشخیص هوشمند سنگ و رخنمون (نسخه پیشرفته)' : 'AI Rock & Outcrop Analyzer (Pro)'}</span>
              <Sparkles className="h-3.5 w-3.5 text-[#C89B3C]" />
            </div>
            <p className="text-[11px] text-[#617372]">
              {isFa
                ? 'تحلیل بافت، کانی‌ها، درصد QAPF، تطبیق با نقشه بدخشان و لینک فصل‌های کتاب'
                : 'Texture, minerals, QAPF modal %, Badakhshan unit match & textbook links'}
            </p>
          </div>
        </div>
        {latitude !== null && longitude !== null ? (
          <span className="inline-flex items-center gap-1 rounded border border-[#E5E9E8] bg-white px-2 py-0.5 font-mono text-[10px] text-[#133432] ltr-nums">
            <MapPin className="h-2.5 w-2.5 text-[#C89B3C]" />
            <span>
              {latitude.toFixed(3)}°N, {longitude.toFixed(3)}°E
              {elevationM ? ` · ${Math.round(elevationM)}m` : ''}
            </span>
          </span>
        ) : null}
      </div>

      {/* Controls: Optional 2nd close-up photo + Analysis mode + Field observation hint */}
      <div className="space-y-2.5 rounded-lg border border-[#E5E9E8] bg-white p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#142F2E]">
            {isFa ? 'عمق تحلیل:' : 'Analysis Depth:'}
          </span>
          <div className="inline-flex overflow-hidden rounded-md border border-[#E5E9E8] bg-[#F6F7F6] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setMode('standard')}
              className={`cursor-pointer rounded px-2.5 py-1 font-medium transition-colors ${
                mode === 'standard'
                  ? 'bg-white text-[#133432] shadow-2xs'
                  : 'text-[#617372] hover:text-[#142F2E]'
              }`}
            >
              {isFa ? 'سریع (میدانی)' : 'Standard (Fast)'}
            </button>
            <button
              type="button"
              onClick={() => setMode('deep')}
              className={`cursor-pointer rounded px-2.5 py-1 font-medium transition-colors ${
                mode === 'deep'
                  ? 'bg-[#143A39] text-white shadow-2xs'
                  : 'text-[#617372] hover:text-[#142F2E]'
              }`}
            >
              {isFa ? 'عمیق (پتروگرافی حرفه‌ای)' : 'Deep Expert'}
            </button>
          </div>
        </div>

        {/* Optional 2nd Close-up / Fresh Fracture Photo */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-slate-700">
              {isFa ? 'عکس دوم — نمای نزدیک / شکست تازه (اختیاری)' : '2nd Photo — Close-up / Fresh Fracture (optional)'}
            </div>
            <div className="text-[10.5px] text-slate-500">
              {isFa
                ? 'اضافه‌کردن عکس نزدیک از بلورها دقت تشخیص را به‌شکل چشمگیری بالا می‌برد.'
                : 'Adding a hand-lens or fresh-fracture close-up significantly boosts accuracy.'}
            </div>
          </div>
          {closeupDataUrl ? (
            <div className="flex items-center gap-1.5">
              <img
                src={closeupDataUrl}
                alt={isFa ? 'نمای نزدیک سنگ' : 'Rock close-up'}
                className="h-9 w-12 rounded border border-[#E5E9E8] object-cover"
              />
              <button
                type="button"
                onClick={() => setCloseupDataUrl(null)}
                aria-label={isFa ? 'حذف عکس نزدیک' : 'Remove close-up'}
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-slate-200 text-slate-500 hover:bg-red-50 hover:text-red-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10.5px] font-medium text-slate-700 hover:bg-slate-100">
                <Camera className="h-3 w-3" />
                <span>{isFa ? 'دوربین' : 'Cam'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleCloseupChange}
                  className="hidden"
                />
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10.5px] font-medium text-slate-700 hover:bg-slate-100">
                <Upload className="h-3 w-3" />
                <span>{isFa ? 'افزودن' : 'Add'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCloseupChange}
                  className="hidden"
                />
              </label>
            </div>
          )}
        </div>
        {closeupCompressing ? (
          <p className="text-[10.5px] text-[#143A39]">
            {isFa ? 'در حال فشرده‌سازی عکس نزدیک...' : 'Compressing close-up photo...'}
          </p>
        ) : null}

        {/* Field observation hint */}
        <div className="border-t border-[#E5E9E8] pt-2 space-y-1.5">
          <label htmlFor="ai-rock-hint" className="block text-[11px] font-semibold text-[#142F2E]">
            {isFa ? 'سرنخ میدانی اختیاری (دقت را بیشتر می‌کند):' : 'Optional field observation hint:'}
          </label>
          <input
            id="ai-rock-hint"
            type="text"
            maxLength={400}
            value={userHint}
            onChange={(e) => setUserHint(e.target.value)}
            placeholder={
              isFa
                ? 'مثلاً: با اسید HCl جوشید، رگه آبی‌رنگ با پیریت طلایی...'
                : 'e.g., fizzes with HCl, scratches steel, blue crystals with pyrite...'
            }
            className="w-full rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 py-1.5 text-[11.5px] text-[#142F2E] placeholder:text-[#809190] focus:border-[#143A39] focus:bg-white focus:outline-none"
          />
          <div className="flex flex-wrap gap-1">
            {quickHints.map((hint) => (
              <button
                key={hint}
                type="button"
                onClick={() =>
                  setUserHint((prev) =>
                    prev.includes(hint) ? prev : prev.trim() ? `${prev.trim()}؛ ${hint}` : hint
                  )
                }
                className="cursor-pointer rounded border border-[#E5E9E8] bg-[#F6F7F6] px-1.5 py-0.5 text-[10px] text-[#617372] hover:border-[#143A39]/40 hover:bg-[#143A39]/8 hover:text-[#133432]"
              >
                + {hint}
              </button>
            ))}
          </div>
        </div>

        {/* Offline warning */}
        {!effectiveOnline ? (
          <div className="flex items-center gap-1.5 rounded-md border border-[#C89B3C]/35 bg-[#C89B3C]/12 px-2.5 py-1.5 text-[11px] text-[#7D5E18]">
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#A67C22]" />
            <span>
              {isFa
                ? 'آفلاین هستید — برای تحلیل تصویر توسط هوش مصنوعی اینترنت لازم است.'
                : 'Offline — internet connection required for AI photo analysis.'}
            </span>
          </div>
        ) : null}

        {/* Primary Analyze / Cancel CTA */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={analyzing || closeupCompressing || !effectiveOnline}
            data-testid="ai-analyze-rock-btn"
            className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-md bg-[#143A39] px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0F2D2C] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#C89B3C]" />
                <span>
                  {isFa
                    ? mode === 'deep'
                      ? 'در حال تحلیل عمیق پتروگرافی و تطبیق با نقشه...'
                      : 'در حال بررسی بافت و کانی‌های سنگ...'
                    : mode === 'deep'
                      ? 'Running deep petrological analysis...'
                      : 'Analyzing rock texture & minerals...'}
                </span>
                <span className="font-mono text-[11px] opacity-90 ltr-nums">({elapsedSec}s)</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-[#C89B3C]" />
                <span>
                  {result
                    ? isFa
                      ? 'تحلیل مجدد عکس'
                      : 'Re-analyze Photo'
                    : closeupDataUrl
                      ? isFa
                        ? 'تحلیل هوشمند هر ۲ عکس سنگ'
                        : 'Analyze Both Photos with AI'
                      : isFa
                        ? 'تشخیص هوشمند سنگ و کانی با هوش مصنوعی'
                        : 'Identify Rock & Minerals with AI'}
                </span>
              </>
            )}
          </button>
          {analyzing ? (
            <button
              type="button"
              onClick={handleCancelAnalyze}
              aria-label={isFa ? 'لغو تحلیل' : 'Cancel analysis'}
              className="shrink-0 cursor-pointer rounded-md border border-[#E5E9E8] bg-white px-2.5 py-2 text-xs font-semibold text-[#142F2E] hover:bg-[#F3F5F4]"
            >
              {isFa ? 'لغو' : 'Cancel'}
            </button>
          ) : null}
        </div>
      </div>

      {/* Error banner */}
      {error ? (
        <div className="flex items-start justify-between gap-2 rounded-md border border-[#9E3F33]/30 bg-[#9E3F33]/10 px-3 py-2 text-[11.5px] text-[#7D3127]">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#9E3F33]" />
            <span>{error}</span>
          </div>
          {effectiveOnline ? (
            <button
              type="button"
              onClick={handleAnalyze}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-[#9E3F33]/35 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#9E3F33] hover:bg-[#9E3F33]/10"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{isFa ? 'تلاش دوباره' : 'Retry'}</span>
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Rich Structured Result */}
      {result ? (
        <div
          className="space-y-3 rounded-lg border border-slate-200 bg-white p-3 shadow-xs"
          data-testid="ai-rock-result"
        >
          {!result.isGeologicalSubject ? (
            <div className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="space-y-1">
                <div className="font-bold">
                  {isFa
                    ? 'این تصویر یک نمونه زمین‌شناسی به نظر نمی‌رسد'
                    : 'This photo does not appear to show a geological specimen'}
                </div>
                <p className="leading-relaxed text-amber-900">{result.summary}</p>
                {result.limitationsNote ? (
                  <p className="text-[11px] text-amber-800">{result.limitationsNote}</p>
                ) : null}
              </div>
            </div>
          ) : (
            <>
              {/* Result Header & Confidence */}
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E5E9E8] pb-2.5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded border border-[#143A39]/25 bg-[#143A39]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#133432]">
                      {SPECIMEN_LABELS[result.specimenType][isFa ? 'fa' : 'en']}
                    </span>
                    {result.iugsClass ? (
                      <span className="rounded border border-[#E5E9E8] bg-[#F3F5F4] px-1.5 py-0.5 text-[10px] font-medium text-[#142F2E]">
                        {t.iugsClasses[result.iugsClass]}
                      </span>
                    ) : null}
                    <span className="rounded border border-[#E5E9E8] bg-[#F6F7F6] px-1.5 py-0.5 text-[10px] text-[#617372] ltr-nums">
                      {result.photosAnalyzed} {isFa ? 'عکس' : result.photosAnalyzed === 1 ? 'photo' : 'photos'} ·{' '}
                      {result.analysisMode === 'deep'
                        ? isFa
                          ? 'عمیق'
                          : 'Deep'
                        : isFa
                          ? 'استاندارد'
                          : 'Standard'}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-[#142F2E] leading-snug">
                    {isFa
                      ? result.primaryRockNameLocalized || result.primaryRockName
                      : result.primaryRockName}
                  </h4>
                  {isFa &&
                  result.primaryRockName &&
                  result.primaryRockName !== result.primaryRockNameLocalized ? (
                    <div className="font-mono text-[11px] text-[#617372] ltr-nums">
                      {result.primaryRockName}
                    </div>
                  ) : null}
                </div>

                {/* Confidence Gauge */}
                <div className="min-w-[116px] rounded-md border border-[#E5E9E8] bg-[#F6F7F6] p-2 text-center">
                  <div className="text-[10px] font-medium text-[#617372]">
                    {isFa ? 'درجه اطمینان' : 'Confidence'}
                  </div>
                  <div
                    className={`mt-0.5 font-mono text-base font-bold tabular-nums ltr-nums ${
                      result.confidencePct >= 75
                        ? 'text-[#2E7D5B]'
                        : result.confidencePct >= 45
                          ? 'text-[#A67C22]'
                          : 'text-[#9E3F33]'
                    }`}
                  >
                    {result.confidencePct}%
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E9E8]">
                    <div
                      className={`h-full ${
                        result.confidencePct >= 75
                          ? 'bg-[#2E7D5B]'
                          : result.confidencePct >= 45
                            ? 'bg-[#C89B3C]'
                            : 'bg-[#9E3F33]'
                      }`}
                      style={{ width: `${result.confidencePct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* One-Click Smart Apply Actions */}
              <div className="rounded-md border border-[#2E7D5B]/30 bg-[#2E7D5B]/8 p-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#142F2E]">
                    {isFa ? 'اعمال خودکار به فرم یادداشت:' : 'One-Click Apply to Note:'}
                  </span>
                  {appliedTag ? (
                    <span className="inline-flex items-center gap-1 rounded bg-[#2E7D5B] px-2 py-0.5 text-[10px] font-semibold text-white">
                      <Check className="h-3 w-3" />
                      <span>{appliedTag}</span>
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={handleApplyAll}
                    data-testid="ai-apply-all-btn"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-[#2E7D5B] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#236347]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{isFa ? 'اعمال همه به یادداشت' : 'Apply All'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyRockOnly}
                    className="cursor-pointer rounded-md border border-[#2E7D5B]/35 bg-white px-2 py-1.5 text-[11px] font-medium text-[#2E7D5B] hover:bg-[#2E7D5B]/10"
                  >
                    {isFa ? 'نام و رده IUGS' : 'Rock & IUGS'}
                  </button>
                  {modalTotal > 0 ? (
                    <button
                      type="button"
                      onClick={handleApplyMineralsOnly}
                      className="cursor-pointer rounded-md border border-[#2E7D5B]/35 bg-white px-2 py-1.5 text-[11px] font-medium text-[#2E7D5B] hover:bg-[#2E7D5B]/10"
                    >
                      {isFa ? `درصد کانی‌ها (${modalTotal}٪)` : `Modal % / QAPF (${modalTotal}%)`}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={handleAppendNotes}
                    className="cursor-pointer rounded-md border border-[#2E7D5B]/35 bg-white px-2 py-1.5 text-[11px] font-medium text-[#2E7D5B] hover:bg-[#2E7D5B]/10"
                  >
                    {isFa ? 'افزودن متن گزارش' : 'Append Summary'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyReport}
                    className="ms-auto inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E5E9E8] bg-white px-2 py-1.5 text-[10.5px] font-medium text-[#617372] hover:bg-[#F3F5F4]"
                  >
                    {copied ? <Check className="h-3 w-3 text-[#2E7D5B]" /> : <Copy className="h-3 w-3" />}
                    <span>{copied ? (isFa ? 'کپی شد' : 'Copied') : isFa ? 'کپی' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* Petrological Summary & Alteration */}
              <div className="space-y-1.5">
                <p className="text-[12px] leading-relaxed text-slate-800">{result.summary}</p>
                {result.colorAndAlteration ? (
                  <p className="rounded bg-slate-50 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-600">
                    <strong className="text-slate-800">
                      {isFa ? 'رنگ و دگرسانی: ' : 'Color & Alteration: '}
                    </strong>
                    {result.colorAndAlteration}
                  </p>
                ) : null}
              </div>

              {/* Alternative Candidates (Differential Diagnosis) */}
              {result.alternativeCandidates.length > 0 ? (
                <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
                  <div className="text-[11px] font-bold text-slate-800">
                    {isFa ? 'گزینه‌های نزدیک / تشخیص افتراقی:' : 'Alternative Candidates (Differential ID):'}
                  </div>
                  <div className="space-y-1.5">
                    {result.alternativeCandidates.map((alt, i) => (
                      <div key={i} className="rounded-md border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11.5px]">
                          <span className="font-semibold text-slate-900">{alt.name}</span>
                          <span className="font-mono text-[10.5px] font-semibold text-slate-600 ltr-nums">
                            {alt.likelihoodPct}%
                          </span>
                        </div>
                        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full bg-slate-500"
                            style={{ width: `${Math.max(4, alt.likelihoodPct)}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[10.5px] text-slate-600 leading-snug">{alt.reason}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Texture & Fabric */}
              <div className="space-y-1.5 border-t border-[#E5E9E8] pt-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#142F2E]">
                  <Layers className="h-3.5 w-3.5 text-[#143A39]" />
                  <span>{isFa ? 'بافت، دانه‌بندی و فابریک:' : 'Texture, Grain Size & Fabric:'}</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <div className="rounded border border-slate-200/80 bg-slate-50 px-2 py-1.5">
                    <div className="text-[10px] text-slate-500">{isFa ? 'بافت اصلی' : 'Primary Texture'}</div>
                    <div className="font-semibold text-slate-900">{result.textureAndFabric.primaryTexture || '—'}</div>
                  </div>
                  <div className="rounded border border-slate-200/80 bg-slate-50 px-2 py-1.5">
                    <div className="text-[10px] text-slate-500">{isFa ? 'اندازه دانه' : 'Grain Size'}</div>
                    <div className="font-semibold text-slate-900">{result.textureAndFabric.grainSize || '—'}</div>
                  </div>
                  <div className="rounded border border-slate-200/80 bg-slate-50 px-2 py-1.5">
                    <div className="text-[10px] text-slate-500">{isFa ? 'ساختار / فابریک' : 'Structure / Fabric'}</div>
                    <div className="font-semibold text-slate-900">{result.textureAndFabric.fabricStructure || '—'}</div>
                  </div>
                  <div className="rounded border border-slate-200/80 bg-slate-50 px-2 py-1.5">
                    <div className="text-[10px] text-slate-500">{isFa ? 'بلورینگی / جورشدگی' : 'Crystallinity / Sorting'}</div>
                    <div className="font-semibold text-slate-900">{result.textureAndFabric.crystallinityOrSorting || '—'}</div>
                  </div>
                </div>
                {result.textureAndFabric.description ? (
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    {result.textureAndFabric.description}
                  </p>
                ) : null}
              </div>

              {/* Probable Minerals Table */}
              {result.probableMinerals.length > 0 ? (
                <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-800">
                      {isFa ? 'کانی‌های احتمالی شناسایی‌شده:' : 'Probable Minerals Identified:'}
                    </span>
                    {modalTotal > 0 ? (
                      <span className="font-mono text-[10px] text-slate-500 ltr-nums">
                        {isFa ? `مجموع مودال: ${modalTotal}٪` : `Modal sum: ${modalTotal}%`}
                      </span>
                    ) : null}
                  </div>
                  <div className="overflow-x-auto rounded-md border border-slate-200">
                    <table className="w-full text-[11px]">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-2 py-1.5 text-start font-semibold">{isFa ? 'کانی / فرمول' : 'Mineral / Formula'}</th>
                          <th className="px-2 py-1.5 text-start font-semibold">{isFa ? 'نقش' : 'Role'}</th>
                          <th className="px-2 py-1.5 text-end font-semibold">%</th>
                          <th className="px-2 py-1.5 text-start font-semibold">{isFa ? 'نشانه بصری' : 'Visual Cue'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {result.probableMinerals.map((m, idx) => {
                          const role = ROLE_STYLES[m.role] ?? ROLE_STYLES.accessory;
                          return (
                            <tr key={idx} className="align-top">
                              <td className="px-2 py-1.5">
                                <div className="font-semibold text-slate-900">{m.name}</div>
                                {m.chemicalFormula ? (
                                  <div className="font-mono text-[10px] text-slate-500 ltr-nums">{m.chemicalFormula}</div>
                                ) : null}
                              </td>
                              <td className="px-2 py-1.5 whitespace-nowrap">
                                <span className={`inline-block rounded border px-1.5 py-0.5 text-[9.5px] font-semibold ${role.cls}`}>
                                  {role[isFa ? 'fa' : 'en']}
                                </span>
                              </td>
                              <td className="px-2 py-1.5 text-end font-mono tabular-nums text-slate-800 ltr-nums">
                                ~{m.estimatedPct}%
                              </td>
                              <td className="px-2 py-1.5 text-[10.5px] text-slate-600 leading-snug">
                                {m.diagnosticVisualCue}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}

              {/* Suggested Badakhshan Formation + Economic/Gem Potential */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-[#E5E9E8] pt-2.5">
                {result.suggestedFormation.unitCode ? (
                  <div className="rounded-md border border-[#143A39]/25 bg-[#F6F7F6] p-2.5 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#133432]">
                      <Compass className="h-3.5 w-3.5 text-[#143A39]" />
                      <span>{isFa ? 'واحد زمین‌شناسی احتمالی بدخشان' : 'Badakhshan Unit Match'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-[#133432] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#C89B3C] ltr-nums">
                        {result.suggestedFormation.unitCode}
                      </span>
                      <span className="text-[11px] font-semibold text-[#142F2E]">
                        {result.suggestedFormation.unitName}
                      </span>
                    </div>
                    <p className="text-[10.5px] leading-snug text-[#617372]">
                      {result.suggestedFormation.reasoning}
                    </p>
                  </div>
                ) : null}

                <div
                  className={`rounded-md border p-2.5 space-y-1 ${
                    result.economicPotential.hasOreOrGemInterest
                      ? 'border-[#C89B3C]/40 bg-[#C89B3C]/10'
                      : 'border-[#E5E9E8] bg-[#F6F7F6]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#142F2E]">
                    <Gem
                      className={`h-3.5 w-3.5 ${
                        result.economicPotential.hasOreOrGemInterest ? 'text-[#A67C22]' : 'text-[#617372]'
                      }`}
                    />
                    <span>{isFa ? 'پتانسیل اقتصادی / جواهر' : 'Economic & Gem Potential'}</span>
                  </div>
                  {result.economicPotential.possibleCommodities.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {result.economicPotential.possibleCommodities.map((c) => (
                        <span
                          key={c}
                          className="rounded border border-[#C89B3C]/45 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#8A6619]"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  <p className="text-[10.5px] leading-snug text-[#142F2E]">
                    {result.economicPotential.depositStyleHint ||
                      (isFa ? 'نشانه شاخص اقتصادی در این تصویر دیده نمی‌شود.' : 'No strong ore or gem indicators visible.')}
                  </p>
                  {result.economicPotential.badakhshanAnalog ? (
                    <p className="text-[10px] text-[#617372]">
                      <strong>{isFa ? 'نمونه مشابه: ' : 'Analog: '}</strong>
                      {result.economicPotential.badakhshanAnalog}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Diagnostic Lab/Field Hints */}
              <div className="space-y-1.5 border-t border-[#E5E9E8] pt-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#142F2E]">
                  <FlaskConical className="h-3.5 w-3.5 text-[#143A39]" />
                  <span>{isFa ? 'خواص تشخیصی پیشنهادی برای آزمایش میدانی:' : 'Diagnostic Properties to Test:'}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10.5px] text-[#142F2E]">
                  <div className="rounded bg-[#F6F7F6] px-2 py-1"><strong>{isFa ? 'سختی (موهس): ' : 'Hardness: '}</strong>{result.diagnosticProperties.hardnessHint}</div>
                  <div className="rounded bg-[#F6F7F6] px-2 py-1"><strong>{isFa ? 'جلا: ' : 'Luster: '}</strong>{result.diagnosticProperties.lusterHint}</div>
                  <div className="rounded bg-[#F6F7F6] px-2 py-1"><strong>{isFa ? 'رخ / شکستگی: ' : 'Cleavage / Fracture: '}</strong>{result.diagnosticProperties.fractureCleavageHint}</div>
                  <div className="rounded bg-[#F6F7F6] px-2 py-1"><strong>{isFa ? 'تست اسید HCl: ' : 'HCl Acid Test: '}</strong>{result.diagnosticProperties.acidTestHint}</div>
                  <div className="rounded bg-[#F6F7F6] px-2 py-1 sm:col-span-2"><strong>{isFa ? 'خاکه و مغناطیس: ' : 'Streak & Magnetism: '}</strong>{result.diagnosticProperties.streakMagnetismHint}</div>
                </div>
              </div>

              {/* Interactive Field Verification Checklist */}
              {result.fieldVerificationSteps.length > 0 ? (
                <div className="space-y-1.5 border-t border-[#E5E9E8] pt-2.5">
                  <div className="text-[11px] font-bold text-[#142F2E]">
                    {isFa ? 'چک‌لیست تأیید میدانی (تیک بزنید):' : 'Field Verification Checklist:'}
                  </div>
                  <div className="space-y-1">
                    {result.fieldVerificationSteps.map((step, idx) => {
                      const checked = Boolean(checkedSteps[idx]);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setCheckedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                          className={`flex w-full cursor-pointer items-start gap-2 rounded-md border px-2.5 py-1.5 text-start text-[11px] transition-colors ${
                            checked
                              ? 'border-[#2E7D5B]/35 bg-[#2E7D5B]/8 text-[#2E7D5B] line-through'
                              : 'border-[#E5E9E8] bg-white text-[#142F2E] hover:bg-[#F6F7F6]'
                          }`}
                        >
                          {checked ? (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2E7D5B]" />
                          ) : (
                            <Square className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#809190]" />
                          )}
                          <span className="leading-snug">{step}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Nearby USGS & Deposit Context */}
              {result.spatialContext.nearestUsgs.length > 0 ||
              result.spatialContext.nearestDeposits.length > 0 ? (
                <div className="rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 py-2 text-[10.5px] text-[#617372] space-y-1">
                  <div className="font-semibold text-[#142F2E]">
                    {isFa ? 'نزدیک‌ترین کانسارها و سوابق USGS به این نقطه:' : 'Nearest Mapped Deposits & USGS Sites:'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {result.spatialContext.nearestDeposits.slice(0, 2).map((d) => (
                      <span
                        key={d.name}
                        className="rounded border border-[#E5E9E8] bg-white px-1.5 py-0.5 text-[10px] text-[#142F2E] ltr-nums"
                      >
                        {d.name} ({d.commodity}) · {d.distanceKm} km
                      </span>
                    ))}
                    {result.spatialContext.nearestUsgs.slice(0, 2).map((u) => (
                      <span
                        key={u.name}
                        className="rounded border border-[#C89B3C]/35 bg-[#C89B3C]/10 px-1.5 py-0.5 text-[10px] text-[#8A6619] ltr-nums"
                      >
                        USGS: {u.name} · {u.distanceKm} km
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Recommended Textbook Chapters */}
              {result.recommendedChapters.length > 0 ? (
                <div className="space-y-1.5 border-t border-[#E5E9E8] pt-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#142F2E]">
                    <BookOpen className="h-3.5 w-3.5 text-[#143A39]" />
                    <span>{isFa ? 'فصل‌های مرتبط کتاب برای مطالعه عمیق‌تر:' : 'Related Textbook Chapters:'}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {result.recommendedChapters.map((ch) => (
                      <button
                        key={ch.chapterId}
                        type="button"
                        onClick={() => onOpenChapter?.(ch.chapterId)}
                        className="flex cursor-pointer items-start justify-between gap-2 rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 py-2 text-start transition-colors hover:border-[#143A39]/35 hover:bg-[#F3F5F4]"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-[#133432]">
                            {CHAPTER_SHORT[ch.chapterId]?.[isFa ? 'fa' : 'en'] ?? ch.chapterId} — {ch.title}
                          </div>
                          <div className="mt-0.5 text-[10px] text-[#617372] leading-snug">
                            {ch.relevance}
                          </div>
                        </div>
                        <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#143A39]" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Safety & Honesty Disclaimer */}
              <div className="space-y-1 border-t border-slate-100 pt-2 text-[10.5px] text-slate-500">
                {result.safetyOrFieldNote ? (
                  <div className="flex items-start gap-1.5 text-amber-800">
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <span>{result.safetyOrFieldNote}</span>
                  </div>
                ) : null}
                {result.limitationsNote ? (
                  <p className="leading-snug">{result.limitationsNote}</p>
                ) : null}
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
