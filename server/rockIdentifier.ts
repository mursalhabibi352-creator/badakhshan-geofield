import {
  FAULT_LINES,
  GEOLOGICAL_UNITS,
  MINERAL_DEPOSITS,
} from '../src/data/badakhshanGeo.ts';
import { ATTACHED_PAPERS_DATA } from '../src/data/attachedPapersData.ts';
import { parseUsgsRecordCoords } from '../src/utils/usgsMapLinks.ts';
import {
  haversineDistanceKm,
  IUGS_ROCK_CLASSES,
  pointInPolygon,
} from '../src/utils/geoMath.ts';
import type { IugsRockClass, MineralComposition } from '../src/types/geo.ts';
import type { Locale } from '../src/i18n/translations.ts';

export type RockAnalysisMode = 'standard' | 'deep';
export type SpecimenType =
  | 'rock'
  | 'mineral'
  | 'outcrop'
  | 'vein_ore'
  | 'fossil_sediment'
  | 'non_geological';

export interface ParsedImage {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  data: string; // raw base64 without data: prefix
  bytes: number;
}

export interface SpatialGeologyContext {
  containingUnit: { code: string; name: string; age: string; lithology: string } | null;
  nearestDeposits: { name: string; commodity: string; hostRock: string; distanceKm: number }[];
  nearestUsgs: { name: string; category: string; commodities: string; hostRock: string; distanceKm: number }[];
  nearestFault: { name: string; faultType: string; distanceKm: number } | null;
  summaryText: string;
}

export interface RockAnalysisMineral {
  name: string;
  chemicalFormula: string;
  estimatedPct: number;
  role: 'essential' | 'accessory' | 'ore' | 'alteration' | 'secondary';
  diagnosticVisualCue: string;
}

export interface RockAnalysisResult {
  isGeologicalSubject: boolean;
  specimenType: SpecimenType;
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
  probableMinerals: RockAnalysisMineral[];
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
  spatialContext: SpatialGeologyContext;
  analysisMode: RockAnalysisMode;
  photosAnalyzed: number;
  analyzedAtMs: number;
}

const MAX_IMAGE_BYTES = 4.2 * 1024 * 1024;
const DATA_URL_RE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

export function parseImageDataUrl(raw: unknown): ParsedImage | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = DATA_URL_RE.exec(trimmed);
  if (!match) return null;
  const mimeType = match[1] as ParsedImage['mimeType'];
  const data = match[2];
  // Estimate decoded byte size accurately
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
  const bytes = Math.floor((data.length * 3) / 4) - padding;
  if (bytes <= 100 || bytes > MAX_IMAGE_BYTES) return null;
  return { mimeType, data, bytes };
}

export function buildSpatialGeologyContext(
  lat: number | null,
  lon: number | null,
  locale: Locale
): SpatialGeologyContext {
  if (lat === null || lon === null || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return {
      containingUnit: null,
      nearestDeposits: [],
      nearestUsgs: [],
      nearestFault: null,
      summaryText:
        locale === 'fa'
          ? 'مختصات GPS ارائه نشده است؛ بررسی بر اساس ویژگی‌های ظاهری نمونه انجام می‌شود.'
          : 'No GPS coordinates provided; analysis is based strictly on visible specimen characteristics.',
    };
  }

  let containingUnit: SpatialGeologyContext['containingUnit'] = null;
  for (const unit of GEOLOGICAL_UNITS) {
    if (pointInPolygon(lat, lon, unit.coordinates)) {
      containingUnit = {
        code: unit.code,
        name: unit.name,
        age: unit.age,
        lithology: unit.lithology,
      };
      break;
    }
  }

  const nearestDeposits = MINERAL_DEPOSITS.map((dep) => ({
    name: dep.name,
    commodity: dep.commodity,
    hostRock: dep.hostRock,
    distanceKm: Math.round(haversineDistanceKm(lat, lon, dep.lat, dep.lon) * 10) / 10,
  }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 3);

  const usgsRecords = ATTACHED_PAPERS_DATA.en.ch10.catalogRecords;
  const nearestUsgs = usgsRecords
    .map((rec) => {
      const coords = parseUsgsRecordCoords(rec);
      if (!coords) return null;
      return {
        name: rec.name,
        category: rec.category,
        commodities: rec.commodity,
        hostRock: rec.hostRock,
        distanceKm: Math.round(haversineDistanceKm(lat, lon, coords.lat, coords.lon) * 10) / 10,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 3);

  let nearestFault: SpatialGeologyContext['nearestFault'] = null;
  for (const fault of FAULT_LINES) {
    let minDist = Infinity;
    for (const [fLat, fLon] of fault.coordinates) {
      const d = haversineDistanceKm(lat, lon, fLat, fLon);
      if (d < minDist) minDist = d;
    }
    if (!nearestFault || minDist < nearestFault.distanceKm) {
      nearestFault = {
        name: fault.name,
        faultType: fault.faultType,
        distanceKm: Math.round(minDist * 10) / 10,
      };
    }
  }

  const lines: string[] = [`GPS: ${lat.toFixed(4)}°N, ${lon.toFixed(4)}°E`];
  if (containingUnit) {
    lines.push(
      `Mapped Geological Unit at GPS: ${containingUnit.code} — ${containingUnit.name} (${containingUnit.age}). Lithology: ${containingUnit.lithology}`
    );
  } else {
    lines.push('Mapped Geological Unit at GPS: Outside primary Badakhshan unit polygons.');
  }
  if (nearestFault && nearestFault.distanceKm <= 40) {
    lines.push(
      `Nearest Major Fault: ${nearestFault.name} (${nearestFault.faultType}), ${nearestFault.distanceKm} km away.`
    );
  }
  if (nearestDeposits.length > 0 && nearestDeposits[0].distanceKm <= 80) {
    lines.push(
      'Nearest Known Mineral Deposits: ' +
        nearestDeposits
          .map((d) => `${d.name} [${d.commodity}, host: ${d.hostRock}, ${d.distanceKm} km]`)
          .join(' | ')
    );
  }
  if (nearestUsgs.length > 0 && nearestUsgs[0].distanceKm <= 80) {
    lines.push(
      'Nearest USGS OFR 02-110 Records: ' +
        nearestUsgs
          .map((u) => `${u.name} [${u.commodities}, host: ${u.hostRock}, ${u.distanceKm} km]`)
          .join(' | ')
    );
  }

  return {
    containingUnit,
    nearestDeposits,
    nearestUsgs,
    nearestFault,
    summaryText: lines.join('\n'),
  };
}

export const ROCK_ANALYSIS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    isGeologicalSubject: {
      type: 'boolean',
      description: 'True if the photo shows a rock, mineral, outcrop, vein, sediment, ore, or geological feature. False for unrelated photos.',
    },
    specimenType: {
      type: 'string',
      enum: ['rock', 'mineral', 'outcrop', 'vein_ore', 'fossil_sediment', 'non_geological'],
    },
    primaryRockName: {
      type: 'string',
      description: 'Standard English geological/IUGS rock or mineral name (e.g., Granite, Marble, Lapis Lazuli Skarn, Pegmatite). Empty string if non-geological.',
    },
    primaryRockNameLocalized: {
      type: 'string',
      description: 'Rock/mineral name localized in the requested language (Farsi or English).',
    },
    iugsClass: {
      type: 'string',
      enum: ['plutonic_igneous', 'volcanic_igneous', 'metamorphic', 'sedimentary', 'vein_hydrothermal', ''],
    },
    recommendedCategory: {
      type: 'string',
      enum: ['outcrop', 'mineral', 'fault', 'sample', 'hazard'],
    },
    confidencePct: {
      type: 'integer',
      description: 'Estimated identification confidence 0-100 based strictly on photo clarity and diagnostic features.',
    },
    confidenceLabel: {
      type: 'string',
      enum: ['high', 'moderate', 'low'],
    },
    alternativeCandidates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          likelihoodPct: { type: 'integer' },
          reason: { type: 'string' },
        },
        required: ['name', 'likelihoodPct', 'reason'],
      },
    },
    summary: { type: 'string' },
    colorAndAlteration: { type: 'string' },
    textureAndFabric: {
      type: 'object',
      properties: {
        primaryTexture: { type: 'string' },
        grainSize: { type: 'string' },
        fabricStructure: { type: 'string' },
        crystallinityOrSorting: { type: 'string' },
        description: { type: 'string' },
      },
      required: ['primaryTexture', 'grainSize', 'fabricStructure', 'crystallinityOrSorting', 'description'],
    },
    probableMinerals: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          chemicalFormula: { type: 'string' },
          estimatedPct: { type: 'integer' },
          role: {
            type: 'string',
            enum: ['essential', 'accessory', 'ore', 'alteration', 'secondary'],
          },
          diagnosticVisualCue: { type: 'string' },
        },
        required: ['name', 'chemicalFormula', 'estimatedPct', 'role', 'diagnosticVisualCue'],
      },
    },
    estimatedModalComposition: {
      type: 'object',
      properties: {
        quartzPct: { type: 'number' },
        alkaliFeldsparPct: { type: 'number' },
        plagioclasePct: { type: 'number' },
        micaPct: { type: 'number' },
        amphibolePyroxenePct: { type: 'number' },
        calciteCarbonatePct: { type: 'number' },
        otherAccessoryPct: { type: 'number' },
      },
      required: [
        'quartzPct',
        'alkaliFeldsparPct',
        'plagioclasePct',
        'micaPct',
        'amphibolePyroxenePct',
        'calciteCarbonatePct',
        'otherAccessoryPct',
      ],
    },
    diagnosticProperties: {
      type: 'object',
      properties: {
        hardnessHint: { type: 'string' },
        lusterHint: { type: 'string' },
        fractureCleavageHint: { type: 'string' },
        acidTestHint: { type: 'string' },
        streakMagnetismHint: { type: 'string' },
      },
      required: ['hardnessHint', 'lusterHint', 'fractureCleavageHint', 'acidTestHint', 'streakMagnetismHint'],
    },
    economicPotential: {
      type: 'object',
      properties: {
        hasOreOrGemInterest: { type: 'boolean' },
        possibleCommodities: {
          type: 'array',
          items: { type: 'string' },
        },
        depositStyleHint: { type: 'string' },
        badakhshanAnalog: { type: 'string' },
      },
      required: ['hasOreOrGemInterest', 'possibleCommodities', 'depositStyleHint', 'badakhshanAnalog'],
    },
    suggestedFormation: {
      type: 'object',
      properties: {
        unitCode: { type: 'string' },
        unitName: { type: 'string' },
        reasoning: { type: 'string' },
      },
      required: ['unitCode', 'unitName', 'reasoning'],
    },
    fieldVerificationSteps: {
      type: 'array',
      items: { type: 'string' },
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
    safetyOrFieldNote: { type: 'string' },
    limitationsNote: { type: 'string' },
  },
  required: [
    'isGeologicalSubject',
    'specimenType',
    'primaryRockName',
    'primaryRockNameLocalized',
    'iugsClass',
    'recommendedCategory',
    'confidencePct',
    'confidenceLabel',
    'alternativeCandidates',
    'summary',
    'colorAndAlteration',
    'textureAndFabric',
    'probableMinerals',
    'estimatedModalComposition',
    'diagnosticProperties',
    'economicPotential',
    'suggestedFormation',
    'fieldVerificationSteps',
    'recommendedChapters',
    'safetyOrFieldNote',
    'limitationsNote',
  ],
};

export function buildRockIdentifierSystemInstruction(params: {
  locale: Locale;
  mode: RockAnalysisMode;
  spatial: SpatialGeologyContext;
  userHint: string;
  strikeDeg: number | null;
  dipDeg: number | null;
  elevationM: number | null;
  district: string;
  existingRockType: string;
  photosCount: number;
}): string {
  const {
    locale,
    mode,
    spatial,
    userHint,
    strikeDeg,
    dipDeg,
    elevationM,
    district,
    existingRockType,
    photosCount,
  } = params;

  const isFa = locale === 'fa';
  const unitsList = GEOLOGICAL_UNITS.map((u) => `${u.code}: ${u.name} (${u.age}) — ${u.lithology}`).join('\n');

  const textbookIndex = [
    'ch1: Geography, Map Projections, Rivers, Peaks & District Sectors',
    'ch2: Stratigraphy & 7 Badakhshan Geological Units (AR-PRg, PRm, PZms, MZgr, MZc, Qal, Qgl)',
    'ch3: Tectonics, Pamir–Hindu Kush Faults, Thrusts & Shear Zones',
    'ch4: Mineral Deposits, Lapis Lazuli (Sar-e-Sang), Gem Belts, Gold & Iron Skarns',
    'ch5: Petrography, IUGS Rock Classification, QAPF Ternary & Modal Mineralogy',
    'ch6: Structural Geology, Strike/Dip Clinometer, Right-Hand Rule (RHR) & Apparent Dip',
    'ch7: GPS Field Logging, Offline Packs & Data Schema',
    'ch8: Field Expedition Operations, Traverses & Sample Protocols',
    'ch9: Rare-Metal Pegmatites (Li, Ta, Nb, Be, Cs), Intrusive Phases & 6-Stage Zoning',
    'ch10: Gold AOI, Weka Dur Deposit & Complete 34 USGS OFR 02-110 Badakhshan Catalog',
    'glossary: Bilingual Geological Glossary',
    'references: Academic Literature & Sources',
  ].join('\n');

  const fieldMetaLines: string[] = [];
  if (district) fieldMetaLines.push(`District / Locality: ${district}`);
  if (elevationM !== null && Number.isFinite(elevationM)) fieldMetaLines.push(`Elevation: ${Math.round(elevationM)} m`);
  if (strikeDeg !== null && dipDeg !== null) fieldMetaLines.push(`Recorded Plane (RHR): ${strikeDeg}°/${dipDeg}°`);
  if (existingRockType) fieldMetaLines.push(`User's preliminary rock label: ${existingRockType}`);
  if (userHint) fieldMetaLines.push(`User's field observation hint (e.g., HCl/hardness/luster): ${userHint}`);
  fieldMetaLines.push(`Number of photos provided: ${photosCount}${photosCount >= 2 ? ' (Photo 1: macro/outcrop, Photo 2: close-up/fresh fracture)' : ''}`);

  return [
    'You are a senior professor of field petrology, mineralogy, and economic geology specializing in the Pamir–Hindu Kush orogen and Badakhshan Province, Afghanistan.',
    `Analysis depth mode: ${mode === 'deep' ? 'DEEP EXPERT PETROLOGY (examine mineral paragenesis, subtle alteration, fabric kinematics, economic potential, and Badakhshan analogs thoroughly).' : 'STANDARD FIELD ID (concise, accurate, actionable identification).'}`,
    isFa
      ? 'LANGUAGE REQUIREMENT: Write ALL descriptive text, localized rock names, mineral names (with standard Latin formula), explanations, diagnostic hints, verification steps, chapter titles/relevance, safety notes, and limitations in natural, scholarly **Farsi (Persian)**. Keep `primaryRockName` in standard English/IUGS terminology (e.g., "Granite", "Marble", "Spodumene Pegmatite") and `chemicalFormula` in standard ASCII/Unicode chemical notation (e.g., SiO2, CaCO3, NaAlSi2O6).'
      : 'LANGUAGE REQUIREMENT: Write all text fields in crisp, scholarly English. Provide standard IUGS rock names and chemical formulas.',
    'STRICT SCIENTIFIC HONESTY RULES:',
    '1. If the photo does NOT show a rock, mineral, outcrop, ore vein, or geological specimen (e.g., person, room, food, document, blank screen), set `isGeologicalSubject: false`, `specimenType: "non_geological"`, `confidencePct: 0`, leave modal percentages at 0, and politely explain what the photo shows instead of guessing a rock name.',
    '2. Never fabricate microscopic details or assays that cannot be seen in a hand photo. Clearly note visual uncertainty (e.g., weathered rind, poor lighting, missing scale bar, or similarity between quartz/calcite/plagioclase).',
    '3. Balance `estimatedModalComposition` realistically so the sum of all 7 fields is BETWEEN 80 AND 100 (and NEVER exceeds 100). If the specimen is non-igneous carbonate (e.g. marble/limestone), put the bulk in `calciteCarbonatePct`. If quartz vein, put bulk in `quartzPct`. If non-geological, set all 7 to 0.',
    '4. Always provide 2–3 realistic `alternativeCandidates` (differential diagnosis) when geological.',
    '5. Match `suggestedFormation` strictly to one of the 7 Badakhshan geological units below ONLY when plausible based on BOTH lithology AND GPS context.',
    '6. Recommend 2–4 genuinely relevant chapters from the textbook index below.',
    '',
    '=== BADAKHSHAN GEOLOGICAL UNITS ===',
    unitsList,
    '',
    '=== SPATIAL GPS CONTEXT ===',
    spatial.summaryText,
    '',
    '=== USER FIELD CONTEXT ===',
    fieldMetaLines.join('\n') || 'None provided.',
    '',
    '=== TEXTBOOK CHAPTER INDEX ===',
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

const VALID_SPECIMEN_TYPES = new Set<SpecimenType>([
  'rock',
  'mineral',
  'outcrop',
  'vein_ore',
  'fossil_sediment',
  'non_geological',
]);
const VALID_ROLES = new Set<RockAnalysisMineral['role']>([
  'essential',
  'accessory',
  'ore',
  'alteration',
  'secondary',
]);
const VALID_CATEGORIES = new Set<RockAnalysisResult['recommendedCategory']>([
  'outcrop',
  'mineral',
  'fault',
  'sample',
  'hazard',
]);
const VALID_CHAPTERS = new Set([
  'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7', 'ch8', 'ch9', 'ch10', 'glossary', 'references',
]);

export function sanitizeRockAnalysis(
  raw: Record<string, unknown>,
  meta: {
    spatial: SpatialGeologyContext;
    mode: RockAnalysisMode;
    photosAnalyzed: number;
  }
): RockAnalysisResult {
  const isGeo = Boolean(raw.isGeologicalSubject);
  const specimenRaw = cleanStr(raw.specimenType, 40) as SpecimenType;
  const specimenType: SpecimenType = !isGeo
    ? 'non_geological'
    : VALID_SPECIMEN_TYPES.has(specimenRaw)
      ? specimenRaw
      : 'rock';

  const iugsRaw = cleanStr(raw.iugsClass, 40);
  const iugsClass: IugsRockClass | '' = IUGS_ROCK_CLASSES.includes(iugsRaw as IugsRockClass)
    ? (iugsRaw as IugsRockClass)
    : '';

  const catRaw = cleanStr(raw.recommendedCategory, 20) as RockAnalysisResult['recommendedCategory'];
  const recommendedCategory = VALID_CATEGORIES.has(catRaw) ? catRaw : 'sample';

  const confidencePct = isGeo ? Math.round(clampNum(raw.confidencePct, 0, 100, 50)) : 0;
  const confidenceLabel: RockAnalysisResult['confidenceLabel'] =
    confidencePct >= 75 ? 'high' : confidencePct >= 45 ? 'moderate' : 'low';

  // Clamp modal composition and normalize downward if sum > 100
  const rawComp = (raw.estimatedModalComposition ?? {}) as Record<string, unknown>;
  const comp: Record<keyof MineralComposition, number> = {
    quartzPct: isGeo ? Math.round(clampNum(rawComp.quartzPct, 0, 100, 0)) : 0,
    alkaliFeldsparPct: isGeo ? Math.round(clampNum(rawComp.alkaliFeldsparPct, 0, 100, 0)) : 0,
    plagioclasePct: isGeo ? Math.round(clampNum(rawComp.plagioclasePct, 0, 100, 0)) : 0,
    micaPct: isGeo ? Math.round(clampNum(rawComp.micaPct, 0, 100, 0)) : 0,
    amphibolePyroxenePct: isGeo ? Math.round(clampNum(rawComp.amphibolePyroxenePct, 0, 100, 0)) : 0,
    calciteCarbonatePct: isGeo ? Math.round(clampNum(rawComp.calciteCarbonatePct, 0, 100, 0)) : 0,
    otherAccessoryPct: isGeo ? Math.round(clampNum(rawComp.otherAccessoryPct, 0, 100, 0)) : 0,
  };
  const total =
    comp.quartzPct +
    comp.alkaliFeldsparPct +
    comp.plagioclasePct +
    comp.micaPct +
    comp.amphibolePyroxenePct +
    comp.calciteCarbonatePct +
    comp.otherAccessoryPct;
  if (total > 100) {
    const scale = 100 / total;
    let running = 0;
    const keys = Object.keys(comp) as (keyof MineralComposition)[];
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const scaled = Math.floor(comp[k] * scale);
      comp[k] = scaled;
      running += scaled;
    }
    const maxKey = keys.reduce((a, b) => (comp[a] >= comp[b] ? a : b));
    comp[maxKey] = Math.min(100, comp[maxKey] + Math.max(0, 100 - running));
  }

  const rawAlts = Array.isArray(raw.alternativeCandidates) ? raw.alternativeCandidates : [];
  const alternativeCandidates = rawAlts
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    .slice(0, 3)
    .map((x) => ({
      name: cleanStr(x.name, 100),
      likelihoodPct: Math.round(clampNum(x.likelihoodPct, 0, 100, 0)),
      reason: cleanStr(x.reason, 280),
    }))
    .filter((x) => x.name.length > 0);

  const rawMins = Array.isArray(raw.probableMinerals) ? raw.probableMinerals : [];
  const probableMinerals: RockAnalysisMineral[] = rawMins
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    .slice(0, 8)
    .map((x) => {
      const r = cleanStr(x.role, 20) as RockAnalysisMineral['role'];
      return {
        name: cleanStr(x.name, 80),
        chemicalFormula: cleanStr(x.chemicalFormula, 60),
        estimatedPct: Math.round(clampNum(x.estimatedPct, 0, 100, 0)),
        role: VALID_ROLES.has(r) ? r : 'accessory',
        diagnosticVisualCue: cleanStr(x.diagnosticVisualCue, 240),
      };
    })
    .filter((x) => x.name.length > 0);

  const rawTex = (raw.textureAndFabric ?? {}) as Record<string, unknown>;
  const rawDiag = (raw.diagnosticProperties ?? {}) as Record<string, unknown>;
  const rawEcon = (raw.economicPotential ?? {}) as Record<string, unknown>;
  const rawForm = (raw.suggestedFormation ?? {}) as Record<string, unknown>;

  const rawSteps = Array.isArray(raw.fieldVerificationSteps) ? raw.fieldVerificationSteps : [];
  const fieldVerificationSteps = rawSteps
    .map((s) => cleanStr(s, 260))
    .filter((s) => s.length > 0)
    .slice(0, 5);

  const rawChs = Array.isArray(raw.recommendedChapters) ? raw.recommendedChapters : [];
  const recommendedChapters = rawChs
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    .map((x) => ({
      chapterId: cleanStr(x.chapterId, 20),
      title: cleanStr(x.title, 120),
      relevance: cleanStr(x.relevance, 240),
    }))
    .filter((x) => VALID_CHAPTERS.has(x.chapterId))
    .slice(0, 4);

  const rawCommodities = Array.isArray(rawEcon.possibleCommodities) ? rawEcon.possibleCommodities : [];

  return {
    isGeologicalSubject: isGeo,
    specimenType,
    primaryRockName: cleanStr(raw.primaryRockName, 100),
    primaryRockNameLocalized: cleanStr(raw.primaryRockNameLocalized, 120),
    iugsClass,
    recommendedCategory,
    confidencePct,
    confidenceLabel,
    alternativeCandidates,
    summary: cleanStr(raw.summary, 900),
    colorAndAlteration: cleanStr(raw.colorAndAlteration, 450),
    textureAndFabric: {
      primaryTexture: cleanStr(rawTex.primaryTexture, 120),
      grainSize: cleanStr(rawTex.grainSize, 120),
      fabricStructure: cleanStr(rawTex.fabricStructure, 120),
      crystallinityOrSorting: cleanStr(rawTex.crystallinityOrSorting, 120),
      description: cleanStr(rawTex.description, 450),
    },
    probableMinerals,
    estimatedModalComposition: comp,
    diagnosticProperties: {
      hardnessHint: cleanStr(rawDiag.hardnessHint, 160),
      lusterHint: cleanStr(rawDiag.lusterHint, 160),
      fractureCleavageHint: cleanStr(rawDiag.fractureCleavageHint, 160),
      acidTestHint: cleanStr(rawDiag.acidTestHint, 160),
      streakMagnetismHint: cleanStr(rawDiag.streakMagnetismHint, 160),
    },
    economicPotential: {
      hasOreOrGemInterest: Boolean(rawEcon.hasOreOrGemInterest),
      possibleCommodities: rawCommodities.map((c) => cleanStr(c, 50)).filter(Boolean).slice(0, 6),
      depositStyleHint: cleanStr(rawEcon.depositStyleHint, 220),
      badakhshanAnalog: cleanStr(rawEcon.badakhshanAnalog, 220),
    },
    suggestedFormation: {
      unitCode: cleanStr(rawForm.unitCode, 20),
      unitName: cleanStr(rawForm.unitName, 120),
      reasoning: cleanStr(rawForm.reasoning, 320),
    },
    fieldVerificationSteps,
    recommendedChapters,
    safetyOrFieldNote: cleanStr(raw.safetyOrFieldNote, 260),
    limitationsNote: cleanStr(raw.limitationsNote, 320),
    spatialContext: meta.spatial,
    analysisMode: meta.mode,
    photosAnalyzed: meta.photosAnalyzed,
    analyzedAtMs: Date.now(),
  };
}
