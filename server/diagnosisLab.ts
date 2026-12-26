import { buildSpatialGeologyContext, type SpatialGeologyContext } from './rockIdentifier.ts';
import { GEOLOGICAL_UNITS } from '../src/data/badakhshanGeo.ts';
import type { Locale } from '../src/i18n/translations.ts';

export type DiagnosisSubject = 'outcrop' | 'rock' | 'vein';
export type DiagnosisStatus = 'needs_info' | 'preliminary' | 'confirmed';

export interface DiagnosisFollowUpQuestion {
  id: string;
  question: string;
  whyItMatters: string;
  quickAnswers: string[];
}

export interface DiagnosisVeinDetails {
  geometry: string;
  wallRockAlteration: string;
  oreMinerals: string;
  gangueMinerals: string;
}

export interface DiagnosisTurnResult {
  reply: string;
  status: DiagnosisStatus;
  primaryName: string;
  primaryNameEn: string;
  confidencePct: number;
  targetKind: DiagnosisSubject | 'non_geological';
  sessionTitle: string;
  keyObservations: string[];
  veinOrStructureDetails: DiagnosisVeinDetails | null;
  followUpQuestions: DiagnosisFollowUpQuestion[];
  recommendedChapters: { chapterId: string; title: string; relevance: string }[];
  suggestedNoteCategory: 'outcrop' | 'mineral' | 'fault' | 'sample' | 'hazard';
  spatialContext: SpatialGeologyContext;
}

export interface DiagnosisMessageInput {
  role: 'user' | 'assistant';
  text: string;
  hasImage?: boolean;
}

export const DIAGNOSIS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'Clear, scholarly, conversational response answering the user or explaining the visual/field diagnosis.',
    },
    status: {
      type: 'string',
      enum: ['needs_info', 'preliminary', 'confirmed'],
      description: 'needs_info if critical clarifying questions are required before confident ID; preliminary if provisional ID; confirmed if field evidence + photo strongly converge.',
    },
    primaryName: {
      type: 'string',
      description: 'Localized concise name of the identified outcrop, rock, or vein (e.g., رگه کوارتز-پیریت طلا‌دار or Biotite Gneiss). Empty if unclear.',
    },
    primaryNameEn: {
      type: 'string',
      description: 'Standard English/IUGS geological name.',
    },
    confidencePct: {
      type: 'integer',
      description: 'Honest confidence 0-100 based strictly on photo and answered clues.',
    },
    targetKind: {
      type: 'string',
      enum: ['outcrop', 'rock', 'vein', 'non_geological'],
    },
    sessionTitle: {
      type: 'string',
      description: 'Short 3-6 word title for archiving this discussion in memory.',
    },
    keyObservations: {
      type: 'array',
      items: { type: 'string' },
      description: 'Up to 6 concise observed or reported diagnostic features.',
    },
    hasVeinOrStructureDetails: {
      type: 'boolean',
      description: 'True when describing a vein, mineralized zone, dike, or outcrop structure.',
    },
    veinGeometry: { type: 'string' },
    wallRockAlteration: { type: 'string' },
    oreMinerals: { type: 'string' },
    gangueMinerals: { type: 'string' },
    followUpQuestions: {
      type: 'array',
      description: '0 to 3 targeted clarifying field questions when needed to narrow the diagnosis.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          question: { type: 'string' },
          whyItMatters: { type: 'string' },
          quickAnswers: {
            type: 'array',
            items: { type: 'string' },
            description: '2 to 4 short clickable answer options.',
          },
        },
        required: ['id', 'question', 'whyItMatters', 'quickAnswers'],
      },
    },
    recommendedChapters: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          chapterId: {
            type: 'string',
            enum: ['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7', 'ch8', 'ch9', 'ch10', 'glossary', 'references'],
          },
          title: { type: 'string' },
          relevance: { type: 'string' },
        },
        required: ['chapterId', 'title', 'relevance'],
      },
    },
    suggestedNoteCategory: {
      type: 'string',
      enum: ['outcrop', 'mineral', 'fault', 'sample', 'hazard'],
    },
  },
  required: [
    'reply',
    'status',
    'primaryName',
    'primaryNameEn',
    'confidencePct',
    'targetKind',
    'sessionTitle',
    'keyObservations',
    'hasVeinOrStructureDetails',
    'veinGeometry',
    'wallRockAlteration',
    'oreMinerals',
    'gangueMinerals',
    'followUpQuestions',
    'recommendedChapters',
    'suggestedNoteCategory',
  ],
};

export function buildDiagnosisSystemInstruction(params: {
  locale: Locale;
  subject: DiagnosisSubject;
  spatial: SpatialGeologyContext;
  turnCount: number;
  hasImages: boolean;
  district: string;
  elevationM: number | null;
  strikeDeg: number | null;
  dipDeg: number | null;
}): string {
  const { locale, subject, spatial, turnCount, hasImages, district, elevationM, strikeDeg, dipDeg } = params;
  const isFa = locale === 'fa';
  const unitsList = GEOLOGICAL_UNITS.map((u) => `${u.code}: ${u.name} (${u.age}) — ${u.lithology}`).join('\n');

  const focusGuide: Record<DiagnosisSubject, string> = {
    outcrop: 'FOCUS: Field outcrop architecture — bedding vs foliation, joint/fracture sets, fault/shear indicators, contacts, weathering profile, unconformities, and mapped formation correlation.',
    rock: 'FOCUS: Hand-specimen rock & mineral identification — texture, grain size, essential/accessory minerals, QAPF/IUGS classification, hardness, HCl acid reaction, streak, cleavage, luster, and magnetism.',
    vein: 'FOCUS: Mineralized & barren veins, pegmatite dikes, and hydrothermal zones — geometry (concordant vs crosscutting, pinch-and-swell, stockwork, breccia, comb/banded/vuggy texture), gangue minerals (quartz, calcite, tourmaline, barite, albite), ore/indicator minerals (pyrite, chalcopyrite, galena, gold, lazurite, spodumene, wolframite, cassiterite), gossan/Fe-oxide boxwork, and wall-rock alteration (silicification, sericitization, chloritization, skarn, albitization).',
  };

  const fieldMeta: string[] = [];
  if (district) fieldMeta.push(`District/Locality: ${district}`);
  if (elevationM !== null && Number.isFinite(elevationM)) fieldMeta.push(`Elevation: ${Math.round(elevationM)} m`);
  if (strikeDeg !== null && dipDeg !== null) fieldMeta.push(`Strike/Dip (RHR): ${strikeDeg}°/${dipDeg}°`);
  fieldMeta.push(`Conversation turn #: ${turnCount}`);
  fieldMeta.push(`Photos attached on current turn: ${hasImages ? 'YES' : 'NO'}`);

  const textbookIndex = [
    'ch1: Geography & Districts',
    'ch2: Stratigraphy & 7 Badakhshan Units (AR-PRg, PRm, PZms, MZgr, MZc, Qal, Qgl)',
    'ch3: Tectonics, Faults & Shear Zones',
    'ch4: Mineral Deposits, Sar-e-Sang Lapis, Skarns & Gold',
    'ch5: Petrography, IUGS & QAPF Classification',
    'ch6: Structural Geology, Strike/Dip, RHR & Veins',
    'ch7: Field GPS & Data Schema',
    'ch8: Expedition Operations & Sampling',
    'ch9: Rare-Metal Pegmatites (Li, Ta, Nb, Be, Cs) & Zoning',
    'ch10: Gold AOI, Weka Dur & 34 USGS OFR 02-110 Sites',
    'glossary: Bilingual Glossary',
    'references: Academic Sources',
  ].join('\n');

  return [
    'You are an interactive senior field geologist & professor specializing in the Hindu Kush–Pamir orogen and Badakhshan Province, Afghanistan.',
    'Your role is a TWO-WAY DIAGNOSTIC DIALOGUE for identifying **outcrops, rocks, and veins**:',
    focusGuide[subject],
    isFa
      ? 'LANGUAGE: Write ALL text fields (`reply`, `primaryName`, `sessionTitle`, `keyObservations`, vein details, `followUpQuestions`, chapter titles/relevance) in crisp, natural, scholarly **Farsi (Persian)**. Keep `primaryNameEn` in standard English/IUGS terminology.'
      : 'LANGUAGE: Write ALL text fields in crisp, scholarly English.',
    'INTERACTIVE QUESTIONING & ANSWERING RULES:',
    '1. ALWAYS directly answer any question the user asked in their latest message (never ignore user questions!).',
    '2. If crucial diagnostic clues are missing or ambiguous (e.g., no HCl test, unclear hardness vs steel knife, missing fresh fracture color, unknown crosscutting vs concordant relationship, unseen wall-rock alteration, or low photo clarity), set `status: "needs_info"` and ask **2–3 short, high-impact `followUpQuestions`**. Each question MUST include 2–4 concise clickable `quickAnswers` options (plus a brief `whyItMatters`).',
    '3. Once the user answers previous questions (or if photo + text are already decisive), DO NOT keep re-asking answered questions! Synthesize all cumulative clues from the entire conversation, update `confidencePct` honestly, and move `status` toward `"preliminary"` or `"confirmed"`.',
    '4. If a photo is clearly NOT geological (person, room, screen, blank), set `targetKind: "non_geological"`, `confidencePct: 0`, `status: "needs_info"`, explain politely, and ask the user to upload a clear outcrop/rock/vein photo.',
    '5. When the subject is a vein, dike, shear zone, or mineralized outcrop, set `hasVeinOrStructureDetails: true` and fill `veinGeometry`, `wallRockAlteration`, `oreMinerals`, and `gangueMinerals` cleanly (no fabrication—mark unseen items as unknown / نیازمند بررسی میدانی).',
    '6. Ground regional matches strictly in the Badakhshan units and GPS spatial context below; never invent grades, assays, or coordinates.',
    '7. Provide 1–3 relevant textbook chapters from the index below.',
    '',
    '=== BADAKHSHAN GEOLOGICAL UNITS ===',
    unitsList,
    '',
    '=== SPATIAL GPS CONTEXT ===',
    spatial.summaryText,
    '',
    '=== FIELD METADATA ===',
    fieldMeta.join('\n'),
    '',
    '=== TEXTBOOK INDEX ===',
    textbookIndex,
  ].join('\n');
}

function clampNum(v: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function cleanStr(v: unknown, maxLen = 600): string {
  return typeof v === 'string' ? v.trim().slice(0, maxLen) : '';
}

const VALID_STATUS = new Set<DiagnosisStatus>(['needs_info', 'preliminary', 'confirmed']);
const VALID_KINDS = new Set<DiagnosisTurnResult['targetKind']>(['outcrop', 'rock', 'vein', 'non_geological']);
const VALID_CATS = new Set<DiagnosisTurnResult['suggestedNoteCategory']>(['outcrop', 'mineral', 'fault', 'sample', 'hazard']);
const VALID_CHAPTERS = new Set([
  'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7', 'ch8', 'ch9', 'ch10', 'glossary', 'references',
]);

export function sanitizeDiagnosisResult(
  raw: Record<string, unknown>,
  meta: {
    subject: DiagnosisSubject;
    spatial: SpatialGeologyContext;
    locale: Locale;
  }
): DiagnosisTurnResult {
  const kindRaw = cleanStr(raw.targetKind, 30) as DiagnosisTurnResult['targetKind'];
  const targetKind = VALID_KINDS.has(kindRaw) ? kindRaw : meta.subject;
  const isNonGeo = targetKind === 'non_geological';

  const statusRaw = cleanStr(raw.status, 30) as DiagnosisStatus;
  const status: DiagnosisStatus = isNonGeo
    ? 'needs_info'
    : VALID_STATUS.has(statusRaw)
      ? statusRaw
      : 'needs_info';

  const confidencePct = isNonGeo ? 0 : Math.round(clampNum(raw.confidencePct, 0, 100, 35));
  const catRaw = cleanStr(raw.suggestedNoteCategory, 20) as DiagnosisTurnResult['suggestedNoteCategory'];
  const suggestedNoteCategory = VALID_CATS.has(catRaw)
    ? catRaw
    : meta.subject === 'vein'
      ? 'mineral'
      : meta.subject === 'outcrop'
        ? 'outcrop'
        : 'sample';

  const hasVeinDetails = Boolean(raw.hasVeinOrStructureDetails) && !isNonGeo;
  const veinOrStructureDetails: DiagnosisVeinDetails | null = hasVeinDetails
    ? {
        geometry: cleanStr(raw.veinGeometry, 240),
        wallRockAlteration: cleanStr(raw.wallRockAlteration, 240),
        oreMinerals: cleanStr(raw.oreMinerals, 240),
        gangueMinerals: cleanStr(raw.gangueMinerals, 240),
      }
    : null;

  const rawObs = Array.isArray(raw.keyObservations) ? raw.keyObservations : [];
  const keyObservations = rawObs.map((s) => cleanStr(s, 220)).filter(Boolean).slice(0, 6);

  const rawQs = Array.isArray(raw.followUpQuestions) ? raw.followUpQuestions : [];
  const followUpQuestions: DiagnosisFollowUpQuestion[] = rawQs
    .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === 'object'))
    .slice(0, 3)
    .map((q, idx) => ({
      id: cleanStr(q.id, 40) || `q_${idx + 1}`,
      question: cleanStr(q.question, 260),
      whyItMatters: cleanStr(q.whyItMatters, 220),
      quickAnswers: Array.isArray(q.quickAnswers)
        ? q.quickAnswers.map((a) => cleanStr(a, 80)).filter(Boolean).slice(0, 4)
        : [],
    }))
    .filter((q) => q.question.length > 0);

  const rawChs = Array.isArray(raw.recommendedChapters) ? raw.recommendedChapters : [];
  const recommendedChapters = rawChs
    .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
    .map((c) => ({
      chapterId: cleanStr(c.chapterId, 20),
      title: cleanStr(c.title, 120),
      relevance: cleanStr(c.relevance, 220),
    }))
    .filter((c) => VALID_CHAPTERS.has(c.chapterId))
    .slice(0, 3);

  const fallbackTitle =
    meta.locale === 'fa'
      ? meta.subject === 'vein'
        ? 'بررسی رگه جدید'
        : meta.subject === 'outcrop'
          ? 'بررسی رخنمون جدید'
          : 'بررسی سنگ جدید'
      : `New ${meta.subject} session`;

  return {
    reply: cleanStr(raw.reply, 2600),
    status,
    primaryName: cleanStr(raw.primaryName, 120),
    primaryNameEn: cleanStr(raw.primaryNameEn, 120),
    confidencePct,
    targetKind,
    sessionTitle: cleanStr(raw.sessionTitle, 100) || fallbackTitle,
    keyObservations,
    veinOrStructureDetails,
    followUpQuestions,
    recommendedChapters,
    suggestedNoteCategory,
    spatialContext: meta.spatial,
  };
}

export function buildDiagnosisTranscript(
  messages: DiagnosisMessageInput[],
  locale: Locale
): string {
  const userLabel = locale === 'fa' ? 'زمین‌شناس/کاربر' : 'User';
  const aiLabel = locale === 'fa' ? 'سیستم تشخیصی' : 'Diagnostic System';
  const history = messages.slice(0, -1).slice(-16);
  const latest = messages[messages.length - 1];
  const lines: string[] = [];
  if (history.length > 0) {
    lines.push(locale === 'fa' ? '=== تاریخچه کامل این گفتگو ===' : '=== CONVERSATION MEMORY ===');
    for (const m of history) {
      const imgTag = m.hasImage ? (locale === 'fa' ? ' [تصویر پیوست شده]' : ' [photo attached]') : '';
      lines.push(`${m.role === 'user' ? userLabel : aiLabel}${imgTag}: ${m.text}`);
    }
    lines.push('');
  }
  lines.push(locale === 'fa' ? '=== پیام جدید کاربر ===' : '=== LATEST USER MESSAGE ===');
  lines.push(latest.text || (locale === 'fa' ? 'لطفاً این تصویر را بررسی کن و اگر سوالی لازم است بپرس.' : 'Please analyze this photo and ask any needed clarifying questions.'));
  return lines.join('\n');
}

export { buildSpatialGeologyContext };
