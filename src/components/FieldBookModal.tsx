import { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, BookOpen, Download, Printer, Search, Timer, X } from 'lucide-react';
import type { ExpeditionTrack, PoiNote } from '../types/geo';
import {
  DISTRICT_ZONES,
  FAULT_LINES,
  GEOLOGICAL_UNITS,
  MINERAL_DEPOSITS,
  OFFLINE_SECTORS,
  PEAKS_AND_TOWNS,
  RIVERS,
  SIMULATION_ROUTES,
} from '../data/badakhshanGeo';
import { FIELD_BOOK_CONTENT } from '../data/fieldBookContent';
import {
  bearingToCardinal,
  computeDipDirectionDeg,
  downloadTextFile,
  formatDMS,
  formatDuration,
  formatStrikeDipRhr,
  IUGS_ROCK_CLASSES,
  IUGS_ROCK_NAMES_BY_CLASS,
  latLonToUTM,
} from '../utils/geoMath';
import { buildFieldBookMarkdown } from '../utils/bookExport';
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatMineralSummaryLocalized,
  GEO_DATA_FA,
  localizeSeedNote,
  translateRockName,
} from '../i18n/translations';
import { UNIVERSITY_BOOK_DATA, type ChapterId } from '../data/universityBookData';
import { ATTACHED_PAPERS_DATA, type BadakhshanOfrRecord } from '../data/attachedPapersData';
import { ApparentDipSvg, MetamorphicPTSvg, StrainShearSvg } from './UniversityDiagrams';
import { ChapterAcademicHeader, ChapterAssessment } from './ChapterAssessment';
import { CurriculumRoadmap, UniversityExtraChapters } from './UniversityChapters';
import { TimedExamView } from './TimedExamView';
import { makeUsgsRecordAnchorId } from '../utils/usgsMapLinks';

const QUIZ_STORAGE_KEY = 'badakhshan_book_quiz_v1';
const BOOKMARKS_STORAGE_KEY = 'badakhshan_book_bookmarks_v1';

export interface BookDeepLinkTarget {
  chapterId?: string;
  usgsCategory?: BadakhshanOfrRecord['category'];
  usgsRecordName?: string;
  nonce: number;
}

interface FieldBookModalProps {
  open: boolean;
  pois: PoiNote[];
  tracks: ExpeditionTrack[];
  initialTarget?: BookDeepLinkTarget | null;
  onShowUsgsOnMap?: (rec: BadakhshanOfrRecord) => void;
  onClose: () => void;
}

const FAULT_TYPE_BADGE: Record<string, string> = {
  Thrust: 'bg-red-50 text-red-800 border-red-200',
  'Strike-Slip': 'bg-amber-50 text-amber-800 border-amber-200',
  Normal: 'bg-sky-50 text-sky-800 border-sky-200',
  'Shear Zone': 'bg-violet-50 text-violet-800 border-violet-200',
};

const DEPOSIT_STATUS_BADGE: Record<string, string> = {
  Active: 'bg-[#2E7D5B]/12 text-[#2E7D5B] border-[#2E7D5B]/30',
  Historic: 'bg-[#C89B3C]/15 text-[#8A6619] border-[#C89B3C]/35',
  Prospect: 'bg-[#143A39]/10 text-[#133432] border-[#143A39]/25',
};

const SYNC_STATUS_BADGE: Record<string, string> = {
  synced: 'bg-[#2E7D5B]/12 text-[#2E7D5B] border-[#2E7D5B]/30',
  pending: 'bg-[#C89B3C]/15 text-[#8A6619] border-[#C89B3C]/35',
  local: 'bg-[#F3F5F4] text-[#617372] border-[#E5E9E8]',
  error: 'bg-[#9E3F33]/12 text-[#9E3F33] border-[#9E3F33]/30',
};

function StratigraphicColumnSvg({ isFa }: { isFa: boolean }) {
  // Ordered youngest (top) -> oldest (bottom)
  const ordered = [
    { id: 'pamir-glacial', code: 'Qgl', age: isFa ? 'پلیستوسن–هولوسن' : 'Pleist.–Holocene', color: '#7dd3fc', h: 28 },
    { id: 'kokcha-alluvium', code: 'Qal', age: isFa ? 'نئوژن–کواترنری' : 'Neogene–Quat.', color: '#eab308', h: 30 },
    { id: 'darvaz-carbonates', code: 'MZc', age: isFa ? 'پرمین–ژوراسیک' : 'Permian–Jurassic', color: '#d99b26', h: 34 },
    { id: 'hindukush-granitoids', code: 'MZgr', age: isFa ? 'تریاس–کرتاسه' : 'Triassic–Cret.', color: '#dc685a', h: 36 },
    { id: 'wakhan-metasediments', code: 'PZms', age: isFa ? 'پالئوزوئیک–مزوزوئیک' : 'Paleozoic–E. Mez.', color: '#6b9080', h: 36 },
    { id: 'saresang-marble', code: 'PRm', age: isFa ? 'پروتروزوئیک' : 'Proterozoic', color: '#2563eb', h: 34 },
    { id: 'badakhshan-gneiss', code: 'AR-PRg', age: isFa ? 'آرکئن–پالئوپروت.' : 'Archean–Paleoprot.', color: '#9b72b0', h: 42 },
  ];

  let y = 14;
  return (
    <svg
      viewBox="0 0 640 282"
      direction="ltr"
      style={{ direction: 'ltr' }}
      className="w-full max-w-2xl mx-auto"
      role="img"
      aria-label="Generalized Badakhshan stratigraphic column"
    >
      {ordered.map((u) => {
        const unit = GEOLOGICAL_UNITS.find((g) => g.id === u.id);
        const name = isFa
          ? GEO_DATA_FA.geologyUnits[u.id]?.name ?? unit?.name ?? u.id
          : unit?.name ?? u.id;
        const rowY = y;
        y += u.h;
        return (
          <g key={u.id}>
            <rect
              x="16"
              y={rowY}
              width="126"
              height={u.h}
              fill={u.color}
              fillOpacity="0.82"
              stroke="#0f172a"
              strokeWidth="1"
            />
            <text
              x="79"
              y={rowY + u.h / 2 + 4}
              textAnchor="middle"
              className="font-mono text-[11px] font-bold fill-white"
              style={{ paintOrder: 'stroke', stroke: '#0f172a', strokeWidth: 2.2 }}
            >
              {u.code}
            </text>
            <line x1="142" y1={rowY + u.h} x2="626" y2={rowY + u.h} stroke="#e2e8f0" strokeWidth="1" />
            <text x="156" y={rowY + u.h / 2 + 4} textAnchor="start" className="fill-slate-900 text-[11px] font-semibold">
              {name}
            </text>
            <text x="622" y={rowY + u.h / 2 + 4} textAnchor="end" className="fill-slate-500 text-[10px]">
              {u.age}
            </text>
          </g>
        );
      })}
      <rect x="16" y="14" width="126" height={y - 14} fill="none" stroke="#0f172a" strokeWidth="1.4" />
      <text x="79" y="272" textAnchor="middle" className="fill-slate-500 text-[9.5px]">
        {isFa ? 'قدیمی‌ترین (عمق) ↓ / جوان‌ترین (سطح) ↑' : '↑ Youngest (Top) · ↓ Oldest Basement'}
      </text>
    </svg>
  );
}

function TectonicSectionSvg({ isFa }: { isFa: boolean }) {
  return (
    <svg
      viewBox="0 0 640 205"
      direction="ltr"
      style={{ direction: 'ltr' }}
      className="w-full max-w-2xl mx-auto"
      role="img"
      aria-label="Conceptual SW-NE tectonic cross section across Badakhshan"
    >
      {/* Sky */}
      <rect x="0" y="0" width="640" height="205" fill="#f8fafc" />
      {/* Topographic profile polygon */}
      <polygon
        points="20,108 115,62 215,82 290,56 380,68 485,48 565,58 620,76 620,180 20,180"
        fill="#9b72b0"
        fillOpacity="0.28"
        stroke="#0f172a"
        strokeWidth="1.5"
      />
      {/* MZgr granite intrusion */}
      <path d="M58,180 Q110,92 178,180 Z" fill="#dc685a" fillOpacity="0.65" stroke="#7f1d1d" strokeWidth="1" />
      {/* PRm marble slice */}
      <polygon points="188,180 220,78 258,72 232,180" fill="#2563eb" fillOpacity="0.58" stroke="#1e3a8a" strokeWidth="1" />
      {/* PZms Wakhan slates */}
      <polygon points="348,180 398,66 530,52 505,180" fill="#6b9080" fillOpacity="0.58" stroke="#0f172a" strokeWidth="1" />
      {/* Qgl ice cap */}
      <polygon points="462,53 485,48 525,53 496,60" fill="#7dd3fc" stroke="#0284c7" strokeWidth="0.9" />
      {/* MZc northern carbonate wedge */}
      <polygon points="505,180 530,52 620,76 620,180" fill="#d99b26" fillOpacity="0.55" stroke="#78350f" strokeWidth="1" />

      {/* Fault lines */}
      <line x1="252" y1="62" x2="220" y2="184" stroke="#b91c1c" strokeWidth="2.4" strokeDasharray="6 3" />
      <line x1="358" y1="60" x2="316" y2="184" stroke="#b91c1c" strokeWidth="2.4" strokeDasharray="6 3" />
      <line x1="538" y1="48" x2="496" y2="184" stroke="#7c3aed" strokeWidth="2.2" strokeDasharray="4 3" />

      {/* Labels */}
      <text x="26" y="18" className="fill-slate-700 font-mono text-[10px] font-semibold">
        {isFa ? 'SW (هندوکش / کران و منجان)' : 'SW (Hindu Kush / Munjan)'}
      </text>
      <text x="614" y="18" textAnchor="end" className="fill-slate-700 font-mono text-[10px] font-semibold">
        {isFa ? 'NE (واخان / پامیر)' : 'NE (Wakhan / Pamir)'}
      </text>

      <text x="118" y="148" textAnchor="middle" className="fill-slate-900 font-mono text-[10px] font-semibold">
        MZgr
      </text>
      <text
        x="213"
        y="138"
        textAnchor="middle"
        className="fill-white font-mono text-[10px] font-bold"
        style={{ paintOrder: 'stroke', stroke: '#1e3a8a', strokeWidth: 2 }}
      >
        PRm
      </text>
      <text x="292" y="148" textAnchor="middle" className="fill-slate-900 font-mono text-[10px] font-semibold">
        AR-PRg
      </text>
      <text
        x="435"
        y="128"
        textAnchor="middle"
        className="fill-white font-mono text-[10px] font-bold"
        style={{ paintOrder: 'stroke', stroke: '#0f172a', strokeWidth: 2 }}
      >
        PZms
      </text>
      <text x="572" y="128" textAnchor="middle" className="fill-slate-900 font-mono text-[10px] font-semibold">
        MZc
      </text>

      <text x="248" y="42" textAnchor="middle" className="fill-red-700 text-[9.5px] font-semibold">
        {isFa ? 'گسل مرکزی بدخشان' : 'Central Badakhshan F.'}
      </text>
      <text x="366" y="42" textAnchor="middle" className="fill-red-700 text-[9.5px] font-semibold">
        {isFa ? 'راندگی زیباک' : 'Zebak Thrust'}
      </text>
      <text x="536" y="34" textAnchor="middle" className="fill-violet-700 text-[9.5px] font-semibold">
        {isFa ? 'درز پامیر علیا' : 'Upper Pamir Suture'}
      </text>

      <text x="320" y="198" textAnchor="middle" className="fill-slate-500 text-[9.5px]">
        {isFa
          ? 'هم‌گرایی هند–اوراسیا ← فشارش و برش چپ‌گرد (نمایش مفهومی بدون مقیاس)'
          : 'India–Eurasia Convergence → Transpression & Crustal Thrusting (Conceptual, Not to Scale)'}
      </text>
    </svg>
  );
}

function QapfReferenceSvg({ isFa }: { isFa: boolean }) {
  const qX = 160;
  const qY = 20;
  const aX = 36;
  const aY = 236;
  const pX = 284;
  const pY = 236;

  const pt = (q: number, a: number, p: number) => {
    const s = q + a + p;
    return [(q * qX + a * aX + p * pX) / s, (q * qY + a * aY + p * pY) / s] as const;
  };
  const hLine = (qVal: number) => {
    const [x1, y1] = pt(qVal, 100 - qVal, 0);
    const [x2, y2] = pt(qVal, 0, 100 - qVal);
    return { x1, y1, x2, y2 };
  };
  const rLine = (pFrac: number) => {
    const [x1, y1] = pt(60, 40 * (1 - pFrac), 40 * pFrac);
    const [x2, y2] = pt(0, 100 * (1 - pFrac), 100 * pFrac);
    return { x1, y1, x2, y2 };
  };

  const labels = {
    quartzolite: isFa ? 'کوارتزولیت' : 'Quartzolite',
    granite: isFa ? 'گرانیت' : 'Granite',
    granodiorite: isFa ? 'گرانودیوریت' : 'Granodiorite',
    tonalite: isFa ? 'تونالیت' : 'Tonalite',
    syenite: isFa ? 'سینیت' : 'Syenite',
    monzonite: isFa ? 'مونزونیت' : 'Monzonite',
    gabbro: isFa ? 'دیوریت / گابرو' : 'Diorite / Gabbro',
  };

  const q90 = hLine(90);
  const q60 = hLine(60);
  const q20 = hLine(20);
  const q05 = hLine(5);
  const r10 = rLine(0.1);
  const r35 = rLine(0.35);
  const r65 = rLine(0.65);
  const r90 = rLine(0.9);

  const [grX, grY] = pt(37, 35, 28);
  const [gdX, gdY] = pt(35, 16, 49);
  const [tnX, tnY] = pt(32, 4, 64);
  const [syX, syY] = pt(10, 72, 18);
  const [mzX, mzY] = pt(11, 44, 45);
  const [gbX, gbY] = pt(8, 6, 86);
  const [qzX, qzY] = pt(75, 12, 13);

  return (
    <svg
      viewBox="0 0 320 264"
      direction="ltr"
      style={{ direction: 'ltr' }}
      className="w-full max-w-xs mx-auto"
      role="img"
      aria-label="QAPF ternary reference diagram"
    >
      <polygon
        points={`${qX},${qY} ${aX},${aY} ${pX},${pY}`}
        fill="#f8fafc"
        stroke="#0f172a"
        strokeWidth="1.5"
      />
      {[q90, q60, q20, q05].map((l, idx) => (
        <line
          key={`q-${idx}`}
          x1={l.x1}
          y1={l.y1}
          x2={l.x2}
          y2={l.y2}
          stroke="#64748b"
          strokeWidth="0.9"
          strokeDasharray={idx === 3 ? '3 2' : undefined}
        />
      ))}
      {[r10, r35, r65, r90].map((l, idx) => (
        <line key={`r-${idx}`} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke="#64748b" strokeWidth="0.9" />
      ))}

      <text x={qX} y={13} textAnchor="middle" className="fill-slate-900 font-mono text-[12px] font-semibold">
        Q (100%)
      </text>
      <text x={aX - 10} y={aY + 16} textAnchor="start" className="fill-slate-900 font-mono text-[12px] font-semibold">
        A
      </text>
      <text x={pX + 10} y={pY + 16} textAnchor="end" className="fill-slate-900 font-mono text-[12px] font-semibold">
        P
      </text>
      <text x={q60.x1 - 7} y={q60.y1 + 3} textAnchor="end" className="fill-slate-500 font-mono text-[9px]">
        60%
      </text>
      <text x={q20.x1 - 7} y={q20.y1 + 3} textAnchor="end" className="fill-slate-500 font-mono text-[9px]">
        20%
      </text>
      <text x={q05.x1 - 7} y={q05.y1 + 3} textAnchor="end" className="fill-slate-500 font-mono text-[9px]">
        5%
      </text>
      <text x={qzX} y={qzY} textAnchor="middle" className="fill-slate-600 text-[8px] font-medium">
        {labels.quartzolite}
      </text>
      <text x={grX} y={grY} textAnchor="middle" className="fill-[#133432] text-[9.5px] font-semibold">
        {labels.granite}
      </text>
      <text x={gdX} y={gdY - 6} textAnchor="middle" className="fill-slate-800 text-[7px] font-medium">
        {labels.granodiorite}
      </text>
      <text x={tnX + 4} y={tnY + 12} textAnchor="middle" className="fill-slate-700 text-[6.5px]">
        {labels.tonalite}
      </text>
      <text x={syX} y={syY + 4} textAnchor="middle" className="fill-slate-700 text-[7.5px]">
        {labels.syenite}
      </text>
      <text x={mzX} y={mzY + 3} textAnchor="middle" className="fill-slate-700 text-[7px]">
        {labels.monzonite}
      </text>
      <text x={gbX - 10} y={gbY + 10} textAnchor="middle" className="fill-slate-700 text-[6.5px]">
        {labels.gabbro}
      </text>
    </svg>
  );
}

function RhrDiagramSvg({
  strikeLabel,
  dipLabel,
  dirLabel,
  northLabel,
}: {
  strikeLabel: string;
  dipLabel: string;
  dirLabel: string;
  northLabel: string;
}) {
  return (
    <svg
      viewBox="0 0 360 215"
      direction="ltr"
      style={{ direction: 'ltr' }}
      className="w-full max-w-xs mx-auto"
      role="img"
      aria-label="Right-Hand-Rule strike and dip schematic diagram"
    >
      <circle cx="150" cy="108" r="74" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" strokeDasharray="3 3" />
      <line x1="150" y1="26" x2="150" y2="190" stroke="#e2e8f0" strokeWidth="1" />
      <line x1="68" y1="108" x2="232" y2="108" stroke="#e2e8f0" strokeWidth="1" />
      <polygon points="150,20 145,30 155,30" fill="#0f172a" />
      <text x="150" y="14" textAnchor="middle" className="fill-slate-900 font-semibold text-[11px]">
        {northLabel}
      </text>
      <g transform="rotate(45 150 108)">
        <rect x="150" y="52" width="42" height="112" fill="#CFE1DF" fillOpacity="0.55" />
        <line x1="150" y1="38" x2="150" y2="176" stroke="#133432" strokeWidth="2.6" />
        <polygon points="150,34 144,45 156,45" fill="#133432" />
        <line x1="150" y1="108" x2="184" y2="108" stroke="#143A39" strokeWidth="3" />
        <polygon points="190,108 179,102 179,114" fill="#143A39" />
        <circle cx="150" cy="108" r="4" fill="#ffffff" stroke="#133432" strokeWidth="1.8" />
      </g>
      <text x="234" y="48" textAnchor="start" className="fill-[#142F2E] text-[10.5px] font-semibold">
        {strikeLabel}
      </text>
      <text x="234" y="62" textAnchor="start" className="fill-[#617372] font-mono text-[10px]">
        045°
      </text>
      <text x="234" y="142" textAnchor="start" className="fill-[#143A39] text-[10.5px] font-semibold">
        {dipLabel} 35°
      </text>
      <text x="234" y="156" textAnchor="start" className="fill-[#133432] text-[9.5px]">
        {dirLabel}
      </text>
      <text x="234" y="169" textAnchor="start" className="fill-[#133432] font-mono text-[9.5px]">
        135° SE
      </text>
      <text x="150" y="205" textAnchor="middle" className="fill-slate-700 font-mono text-[10.5px] font-semibold">
        045° / 35°
      </text>
    </svg>
  );
}

export function FieldBookModal({
  open,
  pois,
  tracks,
  initialTarget,
  onShowUsgsOnMap,
  onClose,
}: FieldBookModalProps) {
  const { locale, t } = useLanguage();
  const isFa = locale === 'fa';
  const b = t.book;
  const c = FIELD_BOOK_CONTENT[locale];
  const uni = UNIVERSITY_BOOK_DATA[locale];
  const papers = ATTACHED_PAPERS_DATA[locale];
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const [examMode, setExamMode] = useState(false);
  const [bookSearch, setBookSearch] = useState('');
  const [showPinnedOnly, setShowPinnedOnly] = useState(false);
  const [externalCatFilter, setExternalCatFilter] = useState<'all' | BadakhshanOfrRecord['category'] | undefined>(undefined);
  const [highlightedRecordName, setHighlightedRecordName] = useState<string | null>(null);

  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const toggleBookmark = (tocId: string) => {
    setBookmarks((prev) => {
      const next = prev.includes(tocId) ? prev.filter((id) => id !== tocId) : [...prev, tocId];
      try {
        localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(QUIZ_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const handleSelectAnswer = (questionId: string, optionIndex: number) => {
    setQuizAnswers((prev) => {
      const next = { ...prev, [questionId]: optionIndex };
      try {
        localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const handleResetChapter = (chapterId: ChapterId) => {
    const ids = new Set(uni.chapters[chapterId].mcqs.map((q) => q.id));
    setQuizAnswers((prev) => {
      const next: Record<string, number> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!ids.has(k)) next[k] = v;
      }
      try {
        localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !initialTarget) return;
    setExamMode(false);
    if (initialTarget.usgsCategory) {
      setExternalCatFilter(initialTarget.usgsCategory);
    }
    if (initialTarget.usgsRecordName) {
      setHighlightedRecordName(initialTarget.usgsRecordName);
    }
    const timer = window.setTimeout(() => {
      const targetId = initialTarget.usgsRecordName
        ? makeUsgsRecordAnchorId(initialTarget.usgsRecordName)
        : initialTarget.chapterId ?? 'book-ch-10';
      const el = document.getElementById(targetId) ?? document.getElementById('book-ch-10');
      el?.scrollIntoView({
        behavior: 'smooth',
        block: initialTarget.usgsRecordName ? 'center' : 'start',
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [open, initialTarget]);

  const searchResults = useMemo(() => {
    const norm = (s: string) =>
      s
        .toLowerCase()
        .replace(/sar[- ]?[ei][- ]?sang/g, 'sarysang')
        .replace(/sary[- ]?sang/g, 'sarysang')
        .replace(/[-\s]+/g, ' ')
        .trim();
    const q = norm(bookSearch);
    if (!q) return [];
    const results: {
      id: string;
      badge: string;
      title: string;
      snippet: string;
      usgsCategory?: BadakhshanOfrRecord['category'];
      usgsName?: string;
    }[] = [];

    const chList: { id: string; num: string; title: string; subtitle: string; key: ChapterId }[] = [
      { id: 'book-ch-1', num: '01', title: b.chapters.ch1.title, subtitle: c.ch1.deepParagraphs[0] ?? '', key: 'ch1' },
      { id: 'book-ch-2', num: '02', title: b.chapters.ch2.title, subtitle: c.ch2.deepParagraphs[0] ?? '', key: 'ch2' },
      { id: 'book-ch-3', num: '03', title: b.chapters.ch3.title, subtitle: c.ch3.deepParagraphs[0] ?? '', key: 'ch3' },
      { id: 'book-ch-4', num: '04', title: b.chapters.ch4.title, subtitle: c.ch4.deepParagraphs[0] ?? '', key: 'ch4' },
      { id: 'book-ch-5', num: '05', title: b.chapters.ch5.title, subtitle: c.ch5.deepParagraphs[0] ?? '', key: 'ch5' },
      { id: 'book-ch-6', num: '06', title: b.chapters.ch6.title, subtitle: c.ch6.deepParagraphs[0] ?? '', key: 'ch6' },
      { id: 'book-ch-7', num: '07', title: b.chapters.ch7.title, subtitle: c.ch7.deepParagraphs[0] ?? '', key: 'ch7' },
      { id: 'book-ch-8', num: '08', title: b.chapters.ch8.title, subtitle: c.ch8.deepParagraphs[0] ?? '', key: 'ch8' },
      { id: 'book-ch-9', num: '09', title: papers.ch9.title, subtitle: papers.ch9.subtitle, key: 'ch9' },
      { id: 'book-ch-10', num: '10', title: papers.ch10.title, subtitle: papers.ch10.subtitle, key: 'ch10' },
    ];

    for (const ch of chList) {
      const extras = uni.chapters[ch.key];
      const theoryText = `${extras.objectives.join(' ')} ${extras.keyTerms.join(' ')} ${extras.theoryBox.title}`;
      if (norm(`${ch.title} ${ch.subtitle} ${theoryText}`).includes(q)) {
        results.push({
          id: ch.id,
          badge: isFa ? `فصل ${ch.num}` : `Ch. ${ch.num}`,
          title: ch.title,
          snippet: ch.subtitle.slice(0, 90),
        });
      }
    }

    for (const g of uni.glossary) {
      if (norm(`${g.termEn} ${g.termFa} ${g.definition}`).includes(q)) {
        results.push({
          id: 'book-glossary',
          badge: isFa ? 'واژه‌نامه' : 'Glossary',
          title: isFa ? `${g.termFa} (${g.termEn})` : `${g.termEn} — ${g.termFa}`,
          snippet: g.definition.slice(0, 90),
        });
      }
    }

    for (const rec of papers.ch10.catalogRecords) {
      const hay = norm(`${rec.name} ${rec.commodity} ${rec.minerals} ${rec.hostRock} ${rec.notes}`);
      if (hay.includes(q)) {
        results.push({
          id: makeUsgsRecordAnchorId(rec.name),
          badge: 'USGS',
          title: `${rec.name} (${rec.commodity})`,
          snippet: `${rec.hostAge} · ${rec.minerals}`.slice(0, 90),
          usgsCategory: rec.category,
          usgsName: rec.name,
        });
      }
    }

    return results.slice(0, 14);
  }, [bookSearch, b.chapters, c, papers, uni, isFa]);

  if (!open) return null;

  const allChapterIds: ChapterId[] = ['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7', 'ch8', 'ch9', 'ch10'];
  const totalMcqs = allChapterIds.reduce((sum, id) => sum + uni.chapters[id].mcqs.length, 0);
  const totalCorrect = allChapterIds.reduce(
    (sum, id) => sum + uni.chapters[id].mcqs.filter((q) => quizAnswers[q.id] === q.correctIndex).length,
    0,
  );

  const tocItems = [
    { num: '01', id: 'book-ch-1', title: b.chapters.ch1.title },
    { num: '02', id: 'book-ch-2', title: b.chapters.ch2.title },
    { num: '03', id: 'book-ch-3', title: b.chapters.ch3.title },
    { num: '04', id: 'book-ch-4', title: b.chapters.ch4.title },
    { num: '05', id: 'book-ch-5', title: b.chapters.ch5.title },
    { num: '06', id: 'book-ch-6', title: b.chapters.ch6.title },
    { num: '07', id: 'book-ch-7', title: b.chapters.ch7.title },
    { num: '08', id: 'book-ch-8', title: b.chapters.ch8.title },
    { num: '09', id: 'book-ch-9', title: papers.ch9.title },
    { num: '10', id: 'book-ch-10', title: papers.ch10.title },
    { num: isFa ? 'الف' : 'A', id: 'book-glossary', title: uni.labels.glossaryTitle },
    { num: isFa ? 'ب' : 'B', id: 'book-references', title: uni.labels.referencesTitle },
    { num: isFa ? 'پ' : 'K', id: 'book-answer-key', title: uni.labels.answerKeyTitle },
  ];

  const scrollToChapter = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDownloadMd = () => {
    const md = buildFieldBookMarkdown({ locale, pois, tracks });
    const filename = isFa
      ? 'badakhshan-geological-book-fa.md'
      : 'badakhshan-geological-book-en.md';
    downloadTextFile(filename, md, 'text/markdown;charset=utf-8');
  };

  const peaks = PEAKS_AND_TOWNS.filter((p) => p.type === 'peak');
  const passes = PEAKS_AND_TOWNS.filter((p) => p.type === 'pass');
  const towns = PEAKS_AND_TOWNS.filter((p) => p.type === 'town');

  return (
    <div
      id="field-book-print-root"
      role="dialog"
      aria-modal="true"
      aria-label={b.modalTitle}
      className="fixed inset-0 z-[1200] flex flex-col bg-[#0B1E1D]/70 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="book-dialog-shell relative mx-auto my-0 sm:my-4 flex h-full sm:h-[calc(100dvh-2rem)] w-full max-w-5xl flex-col overflow-hidden sm:rounded-2xl border border-[#E5E9E8] bg-[#F6F7F6] shadow-2xl">
        {/* Sticky Book Toolbar */}
        <div className="no-print flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#133432] text-white px-3 sm:px-4 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="h-4 w-4 text-[#C89B3C] shrink-0" />
            <span className="truncate text-sm font-semibold text-white">{b.modalTitle}</span>
          </div>

          {!examMode ? (
            <div className="relative flex-1 max-w-xs min-w-[150px] order-3 sm:order-2 w-full sm:w-auto">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#7A9E9B]" />
              <input
                type="search"
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
                data-testid="book-search-input"
                placeholder={isFa ? 'جستجو در فصول، واژه‌ها و ۳۴ کاتالوگ...' : 'Search chapters, glossary, 34 USGS sites...'}
                aria-label={isFa ? 'جستجو در کتاب' : 'Search textbook'}
                className="w-full rounded-md border border-white/15 bg-[#19403E] py-1 ps-8 pe-2.5 text-xs text-white placeholder:text-[#7A9E9B] focus:border-[#C89B3C] focus:outline-none"
              />
              {bookSearch.trim() ? (
                <div className="absolute top-full mt-1 inset-x-0 z-50 max-h-72 overflow-y-auto rounded-lg border border-[#E5E9E8] bg-white shadow-xl divide-y divide-[#E5E9E8] text-[#142F2E]">
                  {searchResults.length === 0 ? (
                    <div className="p-3 text-center text-xs text-[#809190]">
                      {isFa ? 'نتیجه‌ای یافت نشد.' : 'No matching textbook entries found.'}
                    </div>
                  ) : (
                    searchResults.map((res, idx) => (
                      <button
                        key={`${res.id}-${idx}`}
                        type="button"
                        onClick={() => {
                          if (res.usgsCategory) setExternalCatFilter(res.usgsCategory);
                          if (res.usgsName) setHighlightedRecordName(res.usgsName);
                          setBookSearch('');
                          window.setTimeout(() => {
                            const el = document.getElementById(res.id) ?? document.getElementById('book-ch-10');
                            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }, 80);
                        }}
                        className="flex w-full flex-col gap-0.5 px-3 py-2 text-start hover:bg-[#F3F5F4] cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-[#F3F5F4] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#143A39] shrink-0">
                            {res.badge}
                          </span>
                          <span className="truncate text-xs font-semibold text-[#142F2E]">{res.title}</span>
                        </div>
                        <span className="truncate text-[10.5px] text-[#809190]">{res.snippet}</span>
                      </button>
                    ))
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 order-2 sm:order-3">
            <button
              type="button"
              onClick={() => setExamMode((v) => !v)}
              data-testid="toggle-timed-exam"
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                examMode
                  ? 'border-[#C89B3C] bg-[#C89B3C] text-[#112D2B] hover:bg-[#B98D31]'
                  : 'border-white/15 bg-[#19403E] text-[#CFE1DF] hover:bg-[#1B4543]'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {examMode
                  ? isFa
                    ? 'بازگشت به کتاب'
                    : 'Back to Book'
                  : isFa
                    ? 'آزمون زمان‌دار'
                    : 'Timed Exam'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#19403E] px-2.5 py-1.5 text-xs font-medium text-[#CFE1DF] hover:bg-[#1B4543] cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{b.printPdf}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMd}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#C89B3C] px-2.5 py-1.5 text-xs font-semibold text-[#112D2B] hover:bg-[#B98D31] cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{b.downloadMd}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={b.closeAria}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-[#19403E] text-[#CFE1DF] hover:bg-[#1B4543] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Editorial Monograph Body (or Timed Final Exam) */}
        {examMode ? (
          <div className="min-h-0 flex-1 overflow-y-auto field-scroll bg-[#F6F7F6]">
            <TimedExamView uni={uni} isFa={isFa} onExit={() => setExamMode(false)} />
          </div>
        ) : (
        <div
          ref={scrollContainerRef}
          className="book-scroll-body field-scroll min-h-0 flex-1 overflow-y-auto bg-[#F6F7F6]"
        >
          <article className="mx-auto max-w-4xl px-5 py-7 sm:px-10 sm:py-10 space-y-14 text-[#142F2E]">
            {/* COVER HEADER */}
            <header className="border-b-2 border-[#133432] pb-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#143A39]">
                <span className="tracking-wide">{b.editionLabel}</span>
                <span dir="ltr" className="ltr-nums font-mono text-[#809190]">
                  {new Date().toISOString().slice(0, 10)}
                </span>
              </div>
              <div className="space-y-2">
                <h1 className="text-2xl sm:text-3xl font-bold leading-snug text-[#142F2E]">
                  {b.bookTitle}
                </h1>
                <p className="text-sm sm:text-base leading-relaxed text-[#617372]">
                  {b.bookSubtitle}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
                {[
                  { label: b.statsUnits, val: GEOLOGICAL_UNITS.length },
                  { label: b.statsFaults, val: FAULT_LINES.length },
                  { label: b.statsDeposits, val: MINERAL_DEPOSITS.length },
                  { label: b.statsNotes, val: pois.length },
                  { label: b.statsTracks, val: tracks.length },
                ].map((stat, idx) => (
                  <div
                    key={stat.label}
                    className={`rounded-md border border-[#E5E9E8] bg-white px-3 py-2.5 text-start shadow-[0_1px_2px_rgba(19,52,50,0.03)] ${
                      idx === 4 ? 'col-span-2 sm:col-span-1' : ''
                    }`}
                  >
                    <div className="text-lg font-semibold text-[#142F2E] tabular-nums">
                      <span dir="ltr" className="ltr-nums inline-block font-mono">
                        {stat.val}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#617372]">{stat.label}</div>
                  </div>
                ))}
              </div>
            </header>

            {/* PREFACE */}
            <section className="book-card space-y-3 rounded-lg border border-[#E5E9E8] bg-white p-5 sm:p-6">
              <h2 className="text-base font-bold text-[#142F2E] border-b border-[#E5E9E8] pb-2">
                {c.prefaceTitle}
              </h2>
              <div className="space-y-3 text-sm leading-7 text-[#617372]">
                {c.prefaceParagraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </section>

            {/* 4-YEAR UNIVERSITY CURRICULUM ROADMAP */}
            <CurriculumRoadmap
              uni={uni}
              onJump={scrollToChapter}
              totalCorrect={totalCorrect}
              totalMcqs={totalMcqs}
            />

            {/* TABLE OF CONTENTS WITH BOOKMARKS */}
            <nav aria-label={b.tocTitle} className="book-card rounded-lg border border-[#E5E9E8] bg-white p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E9E8] pb-2">
                <h2 className="text-sm font-bold text-[#142F2E]">{b.tocTitle}</h2>
                <button
                  type="button"
                  onClick={() => setShowPinnedOnly((v) => !v)}
                  className={`print:hidden inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium cursor-pointer transition-colors ${
                    showPinnedOnly
                      ? 'border-[#C89B3C] bg-[#C89B3C]/12 text-[#8A6619]'
                      : 'border-[#E5E9E8] bg-[#F3F5F4] text-[#617372] hover:bg-[#E5E9E8]'
                  }`}
                >
                  <Bookmark className={`h-3 w-3 ${showPinnedOnly ? 'fill-[#C89B3C] text-[#C89B3C]' : ''}`} />
                  <span>
                    {isFa ? `نشان‌شده‌ها (${bookmarks.length})` : `Pinned (${bookmarks.length})`}
                  </span>
                </button>
              </div>
              {showPinnedOnly && bookmarks.length === 0 ? (
                <p className="text-xs text-[#809190] py-2">
                  {isFa
                    ? 'هنوز فصلی را نشانه‌گذاری نکرده‌اید. روی آیکون نشانک کنار هر فصل کلیک کنید.'
                    : 'No chapters pinned yet. Click the bookmark icon beside any chapter to pin it for quick study.'}
                </p>
              ) : (
                <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-sm">
                  {tocItems
                    .filter((item) => !showPinnedOnly || bookmarks.includes(item.id))
                    .map((item) => {
                      const pinned = bookmarks.includes(item.id);
                      return (
                        <li key={item.id} className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => scrollToChapter(item.id)}
                            className="flex flex-1 min-w-0 items-baseline gap-2 py-1 text-start text-[#142F2E] hover:text-[#143A39] transition-colors cursor-pointer"
                          >
                            <span dir="ltr" className="ltr-nums font-mono text-xs font-semibold text-[#143A39] shrink-0">
                              {item.num}
                            </span>
                            <span className="leading-snug truncate">{item.title}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleBookmark(item.id)}
                            aria-label={pinned ? 'Remove bookmark' : 'Bookmark chapter'}
                            title={pinned ? (isFa ? 'حذف نشانک' : 'Remove bookmark') : (isFa ? 'نشانه‌گذاری فصل' : 'Pin chapter')}
                            className="print:hidden shrink-0 rounded p-1 text-[#809190] hover:text-[#C89B3C] cursor-pointer"
                          >
                            <Bookmark className={`h-3.5 w-3.5 ${pinned ? 'fill-[#C89B3C] text-[#C89B3C]' : ''}`} />
                          </button>
                        </li>
                      );
                    })}
                </ol>
              )}
            </nav>

            {/* CHAPTER 1: GEOGRAPHY & SECTORS */}
            <section id="book-ch-1" className="book-chapter space-y-6 scroll-mt-4">
              <div className="border-b-2 border-[#133432] pb-2">
                <div className="text-xs font-semibold text-[#143A39]">{b.chapterLabel(1)}</div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#142F2E] mt-0.5">{b.chapters.ch1.title}</h2>
              </div>
              <ChapterAcademicHeader extras={uni.chapters.ch1} labels={uni.labels} isFa={isFa} />
              <div className="space-y-3 text-sm leading-7 text-slate-700">
                <p>{b.chapters.ch1.intro}</p>
                {c.ch1.deepParagraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-md border border-slate-200 px-3 py-2.5 bg-slate-50">
                  <div className="text-slate-500">{b.chapters.ch1.coordsLabel}</div>
                  <div dir="ltr" className="ltr-nums inline-block font-mono font-semibold text-slate-900 mt-0.5">
                    35.5°–38.5°N, 70.0°–74.9°E
                  </div>
                </div>
                <div className="rounded-md border border-slate-200 px-3 py-2.5 bg-slate-50">
                  <div className="text-slate-500">{b.chapters.ch1.utmLabel}</div>
                  <div dir="ltr" className="ltr-nums inline-block font-mono font-semibold text-slate-900 mt-0.5">
                    42N / 43N (WGS84)
                  </div>
                </div>
                <div className="rounded-md border border-slate-200 px-3 py-2.5 bg-slate-50">
                  <div className="text-slate-500">{b.chapters.ch1.declinationLabel}</div>
                  <div dir="ltr" className="ltr-nums inline-block font-mono font-semibold text-slate-900 mt-0.5">
                    +4°E (IGRF)
                  </div>
                </div>
              </div>

              {/* Projections Table */}
              <div className="book-card space-y-2">
                <h3 className="text-sm font-bold text-slate-900">{c.ch1.projectionHeading}</h3>
                <p className="text-xs leading-6 text-slate-600">{c.ch1.projectionIntro}</p>
                <div className="overflow-x-auto rounded-md border border-slate-200">
                  <table className="w-full text-xs text-start border-collapse">
                    <tbody className="divide-y divide-slate-100">
                      {c.ch1.projectionRows.map((row) => (
                        <tr key={row.system} className="align-top">
                          <td className="px-3 py-2.5 font-semibold text-slate-900 whitespace-nowrap bg-slate-50/70">
                            {row.system}
                          </td>
                          <td className="px-3 py-2.5 text-slate-700 leading-6">{row.detail}</td>
                          <td className="px-3 py-2.5 text-slate-500 leading-6">{row.usage}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Sectors Summary Table */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-900">{b.chapters.ch1.sectorsHeading}</h3>
                <div className="overflow-x-auto rounded-md border border-slate-200">
                  <table className="w-full text-xs text-start border-collapse">
                    <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2 font-semibold text-start">{b.chapters.ch1.colSector}</th>
                        <th className="px-3 py-2 font-semibold text-start">{b.chapters.ch1.colCenter}</th>
                        <th className="px-3 py-2 font-semibold text-start">{b.chapters.ch1.colElev}</th>
                        <th className="px-3 py-2 font-semibold text-start">{b.chapters.ch1.colFocus}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {DISTRICT_ZONES.map((z) => {
                        const loc = isFa ? GEO_DATA_FA.districtZones[z.id] : undefined;
                        return (
                          <tr key={z.id} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2 font-medium text-slate-900">{loc?.name ?? z.name}</td>
                            <td className="px-3 py-2 font-mono text-slate-600">
                              <span dir="ltr" className="ltr-nums inline-block">
                                {`${z.center[0].toFixed(2)}°N, ${z.center[1].toFixed(2)}°E`}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                              <span dir="ltr" className="ltr-nums font-mono inline-block">
                                {z.elevationM.toLocaleString()}
                              </span>{' '}
                              {t.tracksPanel.m}
                            </td>
                            <td className="px-3 py-2 text-slate-600">{loc?.focus ?? z.focus}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Detailed Sector Profiles */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900">{c.ch1.sectorsDetailHeading}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {DISTRICT_ZONES.map((z) => {
                    const loc = isFa ? GEO_DATA_FA.districtZones[z.id] : undefined;
                    const d = c.ch1.sectors[z.id];
                    if (!d) return null;
                    return (
                      <div key={z.id} className="book-card rounded-md border border-slate-200 bg-white p-4 space-y-1.5 text-xs leading-6">
                        <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-1.5">
                          <h4 className="text-sm font-semibold text-[#142F2E]">{loc?.name ?? z.name}</h4>
                          <span className="text-[11px] font-medium text-[#143A39] whitespace-nowrap">{d.season}</span>
                        </div>
                        <p><span className="font-semibold text-slate-800">{c.ch1.lblTerrain}:</span> {d.terrain}</p>
                        <p><span className="font-semibold text-slate-800">{c.ch1.lblGeology}:</span> {d.geologyNotes}</p>
                        <p><span className="font-semibold text-slate-800">{c.ch1.lblTargets}:</span> {d.targets}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Detailed River Systems */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900">{c.ch1.riversDetailHeading}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {RIVERS.map((r) => {
                    const rName = isFa ? GEO_DATA_FA.rivers[r.id] ?? r.name : r.name;
                    const d = c.ch1.rivers[r.id];
                    if (!d) return null;
                    return (
                      <div key={r.id} className="book-card rounded-md border border-slate-200 bg-white p-4 space-y-1.5 text-xs leading-6">
                        <h4 className="text-sm font-semibold text-sky-800 border-b border-slate-100 pb-1">{rName}</h4>
                        <p><span className="font-semibold text-slate-800">{c.ch1.lblHydrology}:</span> {d.hydrology}</p>
                        <p><span className="font-semibold text-slate-800">{c.ch1.lblControl}:</span> {d.control}</p>
                        <p><span className="font-semibold text-slate-800">{c.ch1.lblFieldNotes}:</span> {d.fieldNotes}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Detailed Landmarks (Peaks, Passes, Towns) */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-slate-900">{c.ch1.landmarksDetailHeading}</h3>
                {[
                  { heading: b.chapters.ch1.peaksHeading, items: peaks },
                  { heading: b.chapters.ch1.passesHeading, items: passes },
                  { heading: b.chapters.ch1.townsHeading, items: towns },
                ].map((grp) => (
                  <div key={grp.heading} className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-700">{grp.heading}</h4>
                    <div className="overflow-x-auto rounded-md border border-slate-200">
                      <table className="w-full text-xs text-start border-collapse">
                        <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                          <tr>
                            <th className="px-3 py-1.5 font-semibold text-start w-40">{b.chapters.ch1.colSector}</th>
                            <th className="px-3 py-1.5 font-semibold text-start w-24">{b.chapters.ch1.colElev}</th>
                            <th className="px-3 py-1.5 font-semibold text-start">{c.ch1.lblSignificance}</th>
                            <th className="px-3 py-1.5 font-semibold text-start">{c.ch1.lblAccessGeo}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {grp.items.map((p) => {
                            const name = isFa ? GEO_DATA_FA.peaksAndTowns[p.id] ?? p.name : p.name;
                            const d = c.ch1.landmarks[p.id];
                            return (
                              <tr key={p.id} className="align-top">
                                <td className="px-3 py-2 font-semibold text-slate-900">{name}</td>
                                <td className="px-3 py-2 whitespace-nowrap text-slate-700">
                                  <span dir="ltr" className="ltr-nums font-mono inline-block">
                                    {p.elevM.toLocaleString()}
                                  </span>{' '}
                                  {t.tracksPanel.m}
                                </td>
                                <td className="px-3 py-2 text-slate-600 leading-5">{d?.significance}</td>
                                <td className="px-3 py-2 text-slate-600 leading-5">{d?.accessGeo}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
              <ChapterAssessment
                chapterId="ch1"
                extras={uni.chapters.ch1}
                labels={uni.labels}
                answers={quizAnswers}
                onSelectAnswer={handleSelectAnswer}
                onResetChapter={handleResetChapter}
                isFa={isFa}
              />
            </section>

            {/* CHAPTER 2: LITHOSTRATIGRAPHY */}
            <section id="book-ch-2" className="book-chapter space-y-6 scroll-mt-4">
              <div className="border-b-2 border-[#133432] pb-2">
                <div className="text-xs font-semibold text-[#143A39]">{b.chapterLabel(2)}</div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#142F2E] mt-0.5">{b.chapters.ch2.title}</h2>
              </div>
              <ChapterAcademicHeader extras={uni.chapters.ch2} labels={uni.labels} isFa={isFa} />
              <div className="space-y-3 text-sm leading-7 text-slate-700">
                <p>{b.chapters.ch2.intro}</p>
                {c.ch2.deepParagraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>

              <figure className="book-card rounded-md border border-slate-200 bg-white p-4 space-y-2">
                <h3 className="text-xs font-bold text-slate-900 text-center">{c.ch2.columnHeading}</h3>
                <StratigraphicColumnSvg isFa={isFa} />
                <figcaption className="text-[11px] text-slate-500 text-center">{c.ch2.columnCaption}</figcaption>
              </figure>

              <div className="space-y-4">
                {GEOLOGICAL_UNITS.map((u) => {
                  const loc = isFa ? GEO_DATA_FA.geologyUnits[u.id] : undefined;
                  const m = c.ch2.units[u.id];
                  return (
                    <div
                      key={u.id}
                      className="book-card rounded-md border border-slate-200 bg-white p-4 flex gap-3.5"
                    >
                      <span
                        className="w-2.5 shrink-0 rounded-sm border border-black/15"
                        style={{ backgroundColor: u.color }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1 space-y-2 text-xs leading-6">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-1.5">
                          <h3 className="text-sm font-bold text-slate-900">{loc?.name ?? u.name}</h3>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-slate-500">{loc?.age ?? u.age}</span>
                            <span
                              dir="ltr"
                              className="ltr-nums font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200"
                            >
                              {u.code}
                            </span>
                          </div>
                        </div>
                        <p className="text-slate-700 font-medium">
                          {b.chapters.ch2.colLithology}: <span className="font-normal">{loc?.lithology ?? u.lithology}</span>
                        </p>
                        <p className="text-slate-600">{loc?.description ?? u.description}</p>
                        {m ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5 pt-1 border-t border-slate-100">
                            <p><span className="font-semibold text-slate-800">{c.ch2.lblTectonic}:</span> {m.tectonicSetting}</p>
                            <p><span className="font-semibold text-slate-800">{c.ch2.lblAssemblage}:</span> {m.assemblage}</p>
                            <p><span className="font-semibold text-slate-800">{c.ch2.lblRecognition}:</span> {m.fieldRecognition}</p>
                            <p><span className="font-semibold text-slate-800">{c.ch2.lblContacts}:</span> {m.contacts}</p>
                            <p><span className="font-semibold text-slate-800">{c.ch2.lblEconomic}:</span> {m.economicSignificance}</p>
                            <p><span className="font-semibold text-slate-800">{c.ch2.lblLocalities}:</span> {m.keyLocalities}</p>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
              <figure className="rounded-lg border border-slate-200 bg-white p-3 break-inside-avoid">
                <MetamorphicPTSvg isFa={isFa} />
              </figure>
              <ChapterAssessment
                chapterId="ch2"
                extras={uni.chapters.ch2}
                labels={uni.labels}
                answers={quizAnswers}
                onSelectAnswer={handleSelectAnswer}
                onResetChapter={handleResetChapter}
                isFa={isFa}
              />
            </section>

            {/* CHAPTER 3: FAULTS & TECTONICS */}
            <section id="book-ch-3" className="book-chapter space-y-6 scroll-mt-4">
              <div className="border-b-2 border-[#133432] pb-2">
                <div className="text-xs font-semibold text-[#143A39]">{b.chapterLabel(3)}</div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#142F2E] mt-0.5">{b.chapters.ch3.title}</h2>
              </div>
              <ChapterAcademicHeader extras={uni.chapters.ch3} labels={uni.labels} isFa={isFa} />
              <div className="space-y-3 text-sm leading-7 text-slate-700">
                <p>{b.chapters.ch3.intro}</p>
                {c.ch3.deepParagraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>

              <figure className="book-card rounded-md border border-slate-200 bg-white p-4 space-y-2">
                <h3 className="text-xs font-bold text-slate-900 text-center">{c.ch3.sectionHeading}</h3>
                <TectonicSectionSvg isFa={isFa} />
                <figcaption className="text-[11px] text-slate-500 text-center">{c.ch3.sectionCaption}</figcaption>
              </figure>

              <div className="space-y-4">
                {FAULT_LINES.map((f) => {
                  const loc = isFa ? GEO_DATA_FA.faultLines[f.id] : undefined;
                  const fType = t.map.faultTypes[f.faultType] ?? f.faultType;
                  const badgeCls =
                    FAULT_TYPE_BADGE[f.faultType] ?? 'bg-slate-100 text-slate-700 border-slate-200';
                  const m = c.ch3.faults[f.id];
                  return (
                    <div key={f.id} className="book-card rounded-md border border-slate-200 bg-white p-4 space-y-2 text-xs leading-6">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
                        <h3 className="text-sm font-bold text-slate-900">{loc?.name ?? f.name}</h3>
                        <span className={`text-[11px] font-medium px-2 py-0.5 rounded border ${badgeCls}`}>
                          {fType}
                        </span>
                      </div>
                      <p className="text-slate-700">{loc?.description ?? f.description}</p>
                      {m ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5 pt-1 border-t border-slate-100">
                          <p><span className="font-semibold text-slate-800">{c.ch3.lblGeometry}:</span> {m.geometry}</p>
                          <p><span className="font-semibold text-slate-800">{c.ch3.lblFabrics}:</span> {m.fabrics}</p>
                          <p><span className="font-semibold text-slate-800">{c.ch3.lblGeomorph}:</span> {m.geomorphology}</p>
                          <p><span className="font-semibold text-slate-800">{c.ch3.lblMetallogeny}:</span> {m.metallogeny}</p>
                          <p className="md:col-span-2 text-[#8A6619] bg-[#C89B3C]/10 border border-[#C89B3C]/35 rounded px-2.5 py-1.5">
                            <span className="font-semibold">{c.ch3.lblHazards}:</span> {m.hazards}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              <figure className="rounded-lg border border-slate-200 bg-white p-3 break-inside-avoid">
                <StrainShearSvg isFa={isFa} />
              </figure>
              <ChapterAssessment
                chapterId="ch3"
                extras={uni.chapters.ch3}
                labels={uni.labels}
                answers={quizAnswers}
                onSelectAnswer={handleSelectAnswer}
                onResetChapter={handleResetChapter}
                isFa={isFa}
              />
            </section>

            {/* CHAPTER 4: MINERAL DEPOSITS */}
            <section id="book-ch-4" className="book-chapter space-y-6 scroll-mt-4">
              <div className="border-b-2 border-[#133432] pb-2">
                <div className="text-xs font-semibold text-[#143A39]">{b.chapterLabel(4)}</div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#142F2E] mt-0.5">{b.chapters.ch4.title}</h2>
              </div>
              <ChapterAcademicHeader extras={uni.chapters.ch4} labels={uni.labels} isFa={isFa} />
              <div className="space-y-3 text-sm leading-7 text-slate-700">
                <p>{b.chapters.ch4.intro}</p>
                {c.ch4.deepParagraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>

              <div className="overflow-x-auto rounded-md border border-slate-200">
                <table className="w-full text-xs text-start border-collapse">
                  <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 font-semibold text-start">{b.chapters.ch4.colName}</th>
                      <th className="px-3 py-2 font-semibold text-start">{b.chapters.ch4.colCommodity}</th>
                      <th className="px-3 py-2 font-semibold text-start">{b.chapters.ch4.colStatus}</th>
                      <th className="px-3 py-2 font-semibold text-start">{b.chapters.ch4.colCoords}</th>
                      <th className="px-3 py-2 font-semibold text-start">{b.chapters.ch4.colHost}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {MINERAL_DEPOSITS.map((d) => {
                      const loc = isFa ? GEO_DATA_FA.mineralDeposits[d.id] : undefined;
                      const statusLabel = t.map.depositStatuses[d.status] ?? d.status;
                      const statusCls =
                        DEPOSIT_STATUS_BADGE[d.status] ?? 'bg-slate-100 text-slate-700 border-slate-200';
                      return (
                        <tr key={d.id} className="align-top hover:bg-slate-50/70">
                          <td className="px-3 py-2.5 font-semibold text-slate-900">{loc?.name ?? d.name}</td>
                          <td className="px-3 py-2.5 font-medium text-slate-700 whitespace-nowrap">
                            {loc?.commodity ?? d.commodity}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded border ${statusCls}`}>
                              {statusLabel}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-[11px] text-slate-600 whitespace-nowrap">
                            <div dir="ltr" className="ltr-nums font-mono inline-block">
                              {`${d.lat.toFixed(4)}°N, ${d.lon.toFixed(4)}°E`}
                            </div>
                            <div className="text-slate-500">
                              <span dir="ltr" className="ltr-nums font-mono inline-block">
                                {d.elevationM.toLocaleString()}
                              </span>{' '}
                              {t.tracksPanel.m}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">{loc?.hostRock ?? d.hostRock}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900">{c.ch4.profilesHeading}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {MINERAL_DEPOSITS.map((d) => {
                    const loc = isFa ? GEO_DATA_FA.mineralDeposits[d.id] : undefined;
                    const statusLabel = t.map.depositStatuses[d.status] ?? d.status;
                    const statusCls =
                      DEPOSIT_STATUS_BADGE[d.status] ?? 'bg-slate-100 text-slate-700 border-slate-200';
                    const m = c.ch4.deposits[d.id];
                    if (!m) return null;
                    return (
                      <div key={d.id} className="book-card rounded-md border border-slate-200 bg-white p-4 space-y-1.5 text-xs leading-6">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
                          <h4 className="text-sm font-bold text-slate-900">{loc?.name ?? d.name}</h4>
                          <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded border ${statusCls}`}>
                            {statusLabel}
                          </span>
                        </div>
                        <p><span className="font-semibold text-slate-800">{c.ch4.lblOre}:</span> {m.oreAndGangue}</p>
                        <p><span className="font-semibold text-slate-800">{c.ch4.lblGenesis}:</span> {m.genesis}</p>
                        <p><span className="font-semibold text-slate-800">{c.ch4.lblControl}:</span> {m.structuralControl}</p>
                        <p><span className="font-semibold text-slate-800">{c.ch4.lblPathfinders}:</span> {m.pathfinders}</p>
                        <p className="text-slate-600 pt-1 border-t border-slate-100">
                          <span className="font-semibold text-slate-800">{c.ch4.lblAccess}:</span> {m.accessAndStatus}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
              <ChapterAssessment
                chapterId="ch4"
                extras={uni.chapters.ch4}
                labels={uni.labels}
                answers={quizAnswers}
                onSelectAnswer={handleSelectAnswer}
                onResetChapter={handleResetChapter}
                isFa={isFa}
              />
            </section>

            {/* CHAPTER 5: IUGS & MODAL MINERALOGY */}
            <section id="book-ch-5" className="book-chapter space-y-6 scroll-mt-4">
              <div className="border-b-2 border-[#133432] pb-2">
                <div className="text-xs font-semibold text-[#143A39]">{b.chapterLabel(5)}</div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#142F2E] mt-0.5">{b.chapters.ch5.title}</h2>
              </div>
              <ChapterAcademicHeader extras={uni.chapters.ch5} labels={uni.labels} isFa={isFa} />
              <div className="space-y-3 text-sm leading-7 text-[#617372]">
                <p>{b.chapters.ch5.intro}</p>
                {c.ch5.deepParagraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
                <div className="lg:col-span-2 space-y-3">
                  <h3 className="text-sm font-bold text-[#142F2E]">{c.ch5.classGuideHeading}</h3>
                  {IUGS_ROCK_CLASSES.map((cls) => {
                    const guide = c.ch5.classes[cls];
                    const names = IUGS_ROCK_NAMES_BY_CLASS[cls]
                      .map((n) => translateRockName(n, locale))
                      .join(isFa ? '، ' : ', ');
                    return (
                      <div key={cls} className="book-card rounded-md border border-[#E5E9E8] bg-white p-3.5 space-y-1.5 text-xs leading-6">
                        <div className="text-xs font-bold text-[#133432]">{t.iugsClasses[cls]}</div>
                        <p className="text-[#617372]">{guide.overview}</p>
                        <p><span className="font-semibold text-[#142F2E]">{c.ch5.lblRecognition}:</span> {guide.fieldRecognition}</p>
                        <p><span className="font-semibold text-[#142F2E]">{c.ch5.lblExamples}:</span> {guide.badakhshanExamples}</p>
                        <p className="text-[11px] text-[#809190] pt-1 border-t border-[#E5E9E8]">{names}</p>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-4">
                  <figure className="book-card rounded-md border border-[#E5E9E8] bg-white p-4 space-y-2">
                    <h3 className="text-xs font-bold text-[#142F2E] text-center">
                      {b.chapters.ch5.qapfHeading}
                    </h3>
                    <QapfReferenceSvg isFa={isFa} />
                    <figcaption className="text-[11px] leading-5 text-[#809190] text-center space-y-1">
                      <div>
                        {isFa
                          ? 'مثلث رده‌بندی سنگ‌های آذرین بر اساس مقادیر نرمال‌شده:'
                          : 'Normalized ternary classification triangle for igneous rocks:'}
                      </div>
                      <div dir="ltr" className="ltr-nums inline-block font-mono text-[11px] font-semibold text-[#142F2E]">
                        Q + A + P = 100%
                      </div>
                    </figcaption>
                  </figure>

                  <div className="book-card rounded-md border border-[#143A39]/25 bg-white p-4 space-y-2 text-xs leading-6">
                    <h3 className="font-bold text-[#133432]">{c.ch5.workedHeading}</h3>
                    <div className="space-y-1.5 text-[#617372]">
                      {c.ch5.workedSteps.map((st, i) => (
                        <p key={i}>{st}</p>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Mineral Identification Table */}
              <div className="book-card space-y-2">
                <h3 className="text-sm font-bold text-slate-900">{c.ch5.mineralIdHeading}</h3>
                <div className="overflow-x-auto rounded-md border border-slate-200">
                  <table className="w-full text-xs text-start border-collapse">
                    <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2 font-semibold text-start">{c.ch5.colMineral}</th>
                        <th className="px-3 py-2 font-semibold text-start">{c.ch5.colHardness}</th>
                        <th className="px-3 py-2 font-semibold text-start">{c.ch5.colCleavage}</th>
                        <th className="px-3 py-2 font-semibold text-start">{c.ch5.colLuster}</th>
                        <th className="px-3 py-2 font-semibold text-start">{c.ch5.colTest}</th>
                        <th className="px-3 py-2 font-semibold text-start">{c.ch5.colRange}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(Object.keys(t.mineralLabels) as (keyof typeof t.mineralLabels)[]).map((key) => {
                        const mi = c.ch5.minerals[key];
                        return (
                          <tr key={key} className="align-top hover:bg-slate-50/70">
                            <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">
                              {t.mineralLabels[key]}
                            </td>
                            <td className="px-3 py-2 text-slate-700 whitespace-nowrap">{mi.hardness}</td>
                            <td className="px-3 py-2 text-slate-600">{mi.cleavage}</td>
                            <td className="px-3 py-2 text-slate-600">{mi.luster}</td>
                            <td className="px-3 py-2 text-slate-700 leading-5">{mi.fieldTest}</td>
                            <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                              <span dir="ltr" className="ltr-nums inline-block">{mi.typicalRange}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
              <ChapterAssessment
                chapterId="ch5"
                extras={uni.chapters.ch5}
                labels={uni.labels}
                answers={quizAnswers}
                onSelectAnswer={handleSelectAnswer}
                onResetChapter={handleResetChapter}
                isFa={isFa}
              />
            </section>

            {/* CHAPTER 6: STRUCTURAL GEOLOGY (RHR) */}
            <section id="book-ch-6" className="book-chapter space-y-6 scroll-mt-4">
              <div className="border-b-2 border-[#133432] pb-2">
                <div className="text-xs font-semibold text-[#143A39]">{b.chapterLabel(6)}</div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#142F2E] mt-0.5">{b.chapters.ch6.title}</h2>
              </div>
              <ChapterAcademicHeader extras={uni.chapters.ch6} labels={uni.labels} isFa={isFa} />
              <div className="space-y-3 text-sm leading-7 text-[#617372]">
                <p>{b.chapters.ch6.intro}</p>
                {c.ch6.deepParagraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
                <div className="lg:col-span-2 space-y-4">
                  <div className="book-card rounded-md border border-[#E5E9E8] bg-white p-4 space-y-2">
                    <h3 className="text-sm font-bold text-[#142F2E]">{b.chapters.ch6.rhrHeading}</h3>
                    <ul className="list-disc list-inside space-y-1.5 text-xs leading-6 text-[#617372]">
                      {b.chapters.ch6.rhrPoints.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="book-card rounded-md border border-[#E5E9E8] bg-white p-4 space-y-2">
                    <h3 className="text-sm font-bold text-[#142F2E]">{b.chapters.ch6.protocolHeading}</h3>
                    <ol className="list-decimal list-inside space-y-1.5 text-xs leading-6 text-[#617372]">
                      {b.chapters.ch6.protocolSteps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  </div>
                </div>

                <div className="space-y-4">
                  <figure className="book-card rounded-md border border-[#E5E9E8] bg-white p-4 space-y-2">
                    <RhrDiagramSvg
                      strikeLabel={b.chapters.ch6.diagramStrike}
                      dipLabel={b.chapters.ch6.diagramDip}
                      dirLabel={b.chapters.ch6.diagramDir}
                      northLabel={t.clinometer.dialCardinalN}
                    />
                    <figcaption className="text-[11px] leading-5 text-[#809190] text-center">
                      {b.chapters.ch6.diagramCaption}
                    </figcaption>
                  </figure>
                  <div className="book-card rounded-md border border-[#143A39]/25 bg-white p-4 space-y-1.5 text-xs leading-6">
                    <h3 className="font-bold text-[#133432]">{c.ch6.workedDeclHeading}</h3>
                    {c.ch6.workedDeclSteps.map((s, i) => (
                      <p key={i} className="text-[#617372]">{s}</p>
                    ))}
                  </div>
                </div>
              </div>

              {/* Structures Reference Table */}
              <div className="book-card space-y-2">
                <h3 className="text-sm font-bold text-[#142F2E]">{c.ch6.structuresHeading}</h3>
                <div className="overflow-x-auto rounded-md border border-[#E5E9E8] bg-white">
                  <table className="w-full text-xs text-start border-collapse">
                    <tbody className="divide-y divide-[#E5E9E8]">
                      {c.ch6.structuresRows.map((row) => (
                        <tr key={row.feature} className="align-top">
                          <td className="px-3 py-2 font-semibold text-[#142F2E] whitespace-nowrap bg-[#F3F5F4]">
                            {row.feature}
                          </td>
                          <td className="px-3 py-2 text-[#617372]">{row.symbol}</td>
                          <td className="px-3 py-2 text-[#617372]">{row.measure}</td>
                          <td className="px-3 py-2 text-[#617372] leading-5">{row.significance}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="book-card rounded-md border border-[#E5E9E8] bg-white p-4 space-y-2 text-xs">
                  <h3 className="text-sm font-bold text-[#142F2E]">{c.ch6.dipClassHeading}</h3>
                  <div className="divide-y divide-[#E5E9E8]">
                    {c.ch6.dipClasses.map((d) => (
                      <div key={d.range} className="py-1.5 flex items-baseline gap-3">
                        <span dir="ltr" className="ltr-nums font-mono font-semibold text-[#143A39] w-16 shrink-0">
                          {d.range}
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[#142F2E]">{d.term}:</span>{' '}
                          <span className="text-[#617372]">{d.example}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="book-card rounded-md border border-[#C89B3C]/40 bg-[#C89B3C]/10 p-4 space-y-2 text-xs leading-6">
                  <h3 className="text-sm font-bold text-[#8A6619]">{c.ch6.pitfallsHeading}</h3>
                  <ul className="list-disc list-inside space-y-1.5 text-[#142F2E]">
                    {c.ch6.pitfalls.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <figure className="rounded-lg border border-slate-200 bg-white p-3 break-inside-avoid">
                <ApparentDipSvg isFa={isFa} />
              </figure>
              <ChapterAssessment
                chapterId="ch6"
                extras={uni.chapters.ch6}
                labels={uni.labels}
                answers={quizAnswers}
                onSelectAnswer={handleSelectAnswer}
                onResetChapter={handleResetChapter}
                isFa={isFa}
              />
            </section>

            {/* CHAPTER 7: OFFLINE OPERATIONS */}
            <section id="book-ch-7" className="book-chapter space-y-6 scroll-mt-4">
              <div className="border-b-2 border-[#133432] pb-2">
                <div className="text-xs font-semibold text-[#143A39]">{b.chapterLabel(7)}</div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#142F2E] mt-0.5">{b.chapters.ch7.title}</h2>
              </div>
              <ChapterAcademicHeader extras={uni.chapters.ch7} labels={uni.labels} isFa={isFa} />
              <div className="space-y-3 text-sm leading-7 text-[#617372]">
                <p>{b.chapters.ch7.intro}</p>
                {c.ch7.deepParagraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#142F2E]">{c.ch7.packsDetailHeading}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {OFFLINE_SECTORS.map((s) => {
                    const loc = isFa ? GEO_DATA_FA.offlineSectors[s.id] : undefined;
                    const layer =
                      s.recommendedLayer === 'satellite' ? t.offlinePanel.satellite : t.offlinePanel.topo;
                    const d = c.ch7.packs[s.id];
                    return (
                      <div key={s.id} className="book-card rounded-md border border-[#E5E9E8] bg-white p-4 space-y-1.5 text-xs leading-6">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5E9E8] pb-1.5">
                          <h4 className="text-sm font-bold text-[#142F2E]">{loc?.name ?? s.name}</h4>
                          <span dir="ltr" className="ltr-nums font-mono text-[11px] text-[#143A39] font-semibold">
                            {`Z${s.minZoom}–Z${s.maxZoom}`} · {layer}
                          </span>
                        </div>
                        {d ? (
                          <>
                            <p><span className="font-semibold text-[#142F2E]">{c.ch7.lblPurpose}:</span> {d.purpose}</p>
                            <p><span className="font-semibold text-[#142F2E]">{c.ch7.lblCoverage}:</span> {d.coverage}</p>
                            <p className="text-[#617372]"><span className="font-semibold text-[#142F2E]">{c.ch7.lblTip}:</span> {d.tip}</p>
                          </>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#142F2E]">{c.ch7.routesDetailHeading}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {SIMULATION_ROUTES.map((r) => {
                    const loc = isFa ? GEO_DATA_FA.simulationRoutes[r.id] : undefined;
                    const d = c.ch7.routes[r.id];
                    if (!d) return null;
                    return (
                      <div key={r.id} className="book-card rounded-md border border-[#E5E9E8] bg-white p-4 space-y-1.5 text-xs leading-6">
                        <h4 className="text-sm font-bold text-[#142F2E] border-b border-[#E5E9E8] pb-1">
                          {loc?.name ?? r.name}{' '}
                          <span className="font-normal text-[#809190]">({loc?.district ?? r.district})</span>
                        </h4>
                        <p><span className="font-semibold text-[#142F2E]">{c.ch7.lblSummary}:</span> {d.summary}</p>
                        <p><span className="font-semibold text-[#142F2E]">{c.ch7.lblHighlights}:</span> {d.geologyHighlights}</p>
                        <p><span className="font-semibold text-[#142F2E]">{c.ch7.lblLogistics}:</span> {d.logistics}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-[#142F2E]">{c.ch7.syncArchHeading}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {c.ch7.syncArchSteps.map((st, idx) => (
                    <div key={st.title} className="book-card rounded-md border border-[#E5E9E8] bg-white p-3.5 text-xs leading-6 space-y-1">
                      <div className="font-bold text-[#142F2E] flex items-baseline gap-2">
                        <span dir="ltr" className="ltr-nums font-mono text-[#143A39]">{idx + 1}.</span>
                        <span>{st.title}</span>
                      </div>
                      <p className="text-[#617372]">{st.body}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900">{c.ch7.safetyHeading}</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {c.ch7.safetyGroups.map((grp) => (
                    <div key={grp.heading} className="book-card rounded-md border border-slate-200 bg-white p-4 space-y-2 text-xs leading-6">
                      <h4 className="font-bold text-slate-900 border-b border-slate-100 pb-1">{grp.heading}</h4>
                      <ul className="space-y-1.5 text-slate-700">
                        {grp.items.map((item, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="mt-1 inline-block h-3 w-3 shrink-0 rounded-sm border border-slate-400" aria-hidden="true" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
              <ChapterAssessment
                chapterId="ch7"
                extras={uni.chapters.ch7}
                labels={uni.labels}
                answers={quizAnswers}
                onSelectAnswer={handleSelectAnswer}
                onResetChapter={handleResetChapter}
                isFa={isFa}
              />
            </section>

            {/* CHAPTER 8: DYNAMIC FIELD LOG APPENDIX */}
            <section id="book-ch-8" className="book-chapter space-y-6 scroll-mt-4">
              <div className="border-b-2 border-[#133432] pb-2">
                <div className="text-xs font-semibold text-[#143A39]">{b.chapterLabel(8)}</div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#142F2E] mt-0.5">{b.chapters.ch8.title}</h2>
              </div>
              <ChapterAcademicHeader extras={uni.chapters.ch8} labels={uni.labels} isFa={isFa} />
              <div className="space-y-3 text-sm leading-7 text-[#617372]">
                <p>{b.chapters.ch8.intro}</p>
                {c.ch8.deepParagraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>

              {/* POI Field Notes */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#142F2E]">
                  {b.chapters.ch8.notesHeading}{' '}
                  <span className="font-mono ltr-nums font-normal text-[#809190]">({pois.length})</span>
                </h3>
                {pois.length === 0 ? (
                  <p className="text-xs text-[#809190] italic">{b.chapters.ch8.noNotes}</p>
                ) : (
                  <div className="space-y-3">
                    {pois.map((note, idx) => {
                      const loc = localizeSeedNote(note, locale);
                      const rock = note.iugsRockName
                        ? translateRockName(note.iugsRockName, locale)
                        : loc.rockType;
                      const mins = formatMineralSummaryLocalized(note.mineralComposition, locale);
                      const syncCls =
                        SYNC_STATUS_BADGE[note.syncStatus] ??
                        'bg-[#F3F5F4] text-[#617372] border-[#E5E9E8]';
                      const rhrText =
                        note.strikeDeg !== null && note.dipDeg !== null
                          ? formatStrikeDipRhr(note.strikeDeg, note.dipDeg)
                          : null;
                      const dipDir =
                        note.strikeDeg !== null ? computeDipDirectionDeg(note.strikeDeg) : null;
                      const dipCard =
                        dipDir !== null ? t.cardinals[bearingToCardinal(dipDir)] ?? bearingToCardinal(dipDir) : null;
                      const utm = latLonToUTM(note.latitude, note.longitude);
                      const dms = `${formatDMS(note.latitude, 'lat')} ${formatDMS(note.longitude, 'lon')}`;

                      return (
                        <div
                          key={note.id}
                          className="book-card rounded-md border border-[#E5E9E8] bg-white p-4 space-y-2"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="text-sm font-bold text-[#142F2E] flex items-baseline gap-2">
                                <span dir="ltr" className="ltr-nums inline-block font-mono text-xs text-[#809190] shrink-0">
                                  #{idx + 1}
                                </span>
                                <span>{loc.title}</span>
                              </h4>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#617372] mt-1">
                                <span className="font-medium text-[#143A39]">
                                  {t.categories[note.category]}
                                </span>
                                {loc.district ? <span>{loc.district}</span> : null}
                                <span dir="ltr" className="ltr-nums font-mono text-slate-500 inline-block">
                                  {`${note.latitude.toFixed(4)}°N, ${note.longitude.toFixed(4)}°E`}
                                </span>
                                <span className="text-slate-500 whitespace-nowrap">
                                  <span dir="ltr" className="ltr-nums font-mono inline-block">
                                    {Math.round(note.elevationM)}
                                  </span>{' '}
                                  {t.tracksPanel.m}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[10.5px] text-slate-500 mt-1">
                                <span>
                                  {c.ch8.lblDms}:{' '}
                                  <span dir="ltr" className="ltr-nums inline-block font-mono">{dms}</span>
                                </span>
                                <span>
                                  {c.ch8.lblUtm}:{' '}
                                  <span dir="ltr" className="ltr-nums inline-block font-mono">
                                    {`${utm.zone}${utm.hemisphere} ${Math.round(utm.easting)}E ${Math.round(utm.northing)}N`}
                                  </span>
                                </span>
                              </div>
                            </div>
                            <span
                              className={`text-[11px] font-medium px-2 py-0.5 rounded border whitespace-nowrap ${syncCls}`}
                            >
                              {t.syncStates[note.syncStatus]}
                            </span>
                          </div>

                          {(rock || rhrText || mins) ? (
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs border-t border-slate-100 pt-2">
                              {rock ? (
                                <span>
                                  <span className="font-semibold text-slate-700">
                                    {note.iugsRockName ? t.map.popupIugs : t.map.popupRock}:
                                  </span>{' '}
                                  <span className="text-slate-800">{rock}</span>
                                  {note.iugsClass ? (
                                    <span className="text-slate-500 ms-1">
                                      ({t.iugsClasses[note.iugsClass]})
                                    </span>
                                  ) : null}
                                </span>
                              ) : null}
                              {rhrText ? (
                                <span>
                                  <span className="font-semibold text-slate-700">
                                    {t.map.popupStrike} / {t.map.popupDip}:
                                  </span>{' '}
                                  <span dir="ltr" className="ltr-nums inline-block font-mono tabular-nums text-slate-900">
                                    {rhrText}
                                  </span>
                                  {dipDir !== null && dipCard ? (
                                    <span className="text-slate-500 ms-1.5 text-[11px]">
                                      ({c.ch8.lblDipDir}:{' '}
                                      <span dir="ltr" className="ltr-nums inline-block font-mono">{`${dipDir}°`}</span>{' '}
                                      {dipCard})
                                    </span>
                                  ) : null}
                                </span>
                              ) : null}
                              {mins ? <span className="text-slate-600">{mins}</span> : null}
                            </div>
                          ) : null}

                          {loc.notes ? (
                            <p className="text-xs leading-6 text-slate-600">{loc.notes}</p>
                          ) : null}

                          {note.photoDataUrl ? (
                            <img
                              src={note.photoDataUrl}
                              alt={loc.title}
                              className="mt-2 h-36 w-auto rounded border border-slate-200 object-cover"
                            />
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Saved GPS Tracks */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900">
                  {b.chapters.ch8.tracksHeading}{' '}
                  <span className="font-mono ltr-nums font-normal text-slate-500">({tracks.length})</span>
                </h3>
                {tracks.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">{b.chapters.ch8.noTracks}</p>
                ) : (
                  <div className="overflow-x-auto rounded-md border border-slate-200">
                    <table className="w-full text-xs text-start border-collapse">
                      <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2 font-semibold text-start">{b.chapters.ch8.colTrack}</th>
                          <th className="px-3 py-2 font-semibold text-start">{b.chapters.ch8.colDist}</th>
                          <th className="px-3 py-2 font-semibold text-start">{b.chapters.ch8.colGainLoss}</th>
                          <th className="px-3 py-2 font-semibold text-start">{b.chapters.ch8.colPoints}</th>
                          <th className="px-3 py-2 font-semibold text-start">{b.chapters.ch8.colDuration}</th>
                          <th className="px-3 py-2 font-semibold text-start">{b.chapters.ch8.colSync}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {tracks.map((tr) => (
                          <tr key={tr.id}>
                            <td className="px-3 py-2 font-medium text-slate-900">{tr.name}</td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <span dir="ltr" className="ltr-nums font-mono inline-block">
                                {tr.distanceKm.toFixed(2)}
                              </span>{' '}
                              {t.tracksPanel.km}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <span dir="ltr" className="ltr-nums font-mono inline-block">
                                {`+${tr.elevationGainM} / -${tr.elevationLossM}`}
                              </span>{' '}
                              {t.tracksPanel.m}
                            </td>
                            <td className="px-3 py-2 font-mono ltr-nums">{tr.points.length}</td>
                            <td className="px-3 py-2 font-mono ltr-nums whitespace-nowrap">
                              {formatDuration(tr.durationSec)}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              {t.syncStates[tr.syncStatus]}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Printable Blank Field Station Worksheet */}
              <div className="book-card space-y-2.5 pt-2">
                <h3 className="text-sm font-bold text-slate-900">{c.ch8.worksheetHeading}</h3>
                <p className="text-xs leading-6 text-slate-600">{c.ch8.worksheetIntro}</p>
                <div className="overflow-x-auto rounded-md border border-slate-300">
                  <table className="w-full text-[11px] text-start border-collapse">
                    <thead className="bg-slate-100 text-slate-800 border-b border-slate-300">
                      <tr>
                        {c.ch8.worksheetCols.map((col) => (
                          <th key={col} className="px-2 py-2 font-semibold text-start border-e last:border-e-0 border-slate-300">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-300">
                      {Array.from({ length: 6 }).map((_, rIdx) => (
                        <tr key={rIdx} className="h-12">
                          {c.ch8.worksheetCols.map((col) => (
                            <td key={col} className="px-2 py-1 border-e last:border-e-0 border-slate-300" />
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <ChapterAssessment
                chapterId="ch8"
                extras={uni.chapters.ch8}
                labels={uni.labels}
                answers={quizAnswers}
                onSelectAnswer={handleSelectAnswer}
                onResetChapter={handleResetChapter}
                isFa={isFa}
              />
            </section>

            <UniversityExtraChapters
              locale={locale}
              uni={uni}
              answers={quizAnswers}
              onSelectAnswer={handleSelectAnswer}
              onResetChapter={handleResetChapter}
              onShowUsgsOnMap={onShowUsgsOnMap}
              externalCategoryFilter={externalCatFilter}
              highlightedRecordName={highlightedRecordName}
            />
          </article>
        </div>
        )}
      </div>
    </div>
  );
}
