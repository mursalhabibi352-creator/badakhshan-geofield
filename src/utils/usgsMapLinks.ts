import type { BadakhshanOfrRecord } from '../data/attachedPapersData';

export interface ParsedUsgsCoord {
  lat: number;
  lon: number;
  isRange: boolean;
}

/**
 * Parses a decimal-degree coordinate string or number from ATTACHED_PAPERS_DATA and returns the midpoint decimal coordinate.
 */
export function parseSingleDeg(raw: string | number): { value: number; isRange: boolean } | null {
  const str = String(raw);
  const cleaned = str.replace(/[°NSEW\s]/gi, '').replace(/−/g, '-');
  const rangeParts = cleaned.split(/[–—-]/).map((s) => s.trim()).filter(Boolean);
  if (rangeParts.length === 0) return null;

  const isWestOrSouth = /[WS]/i.test(str);
  const sign = isWestOrSouth ? -1 : 1;

  if (rangeParts.length >= 2) {
    const a = Number(rangeParts[0]);
    const b = Number(rangeParts[1]);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      return { value: sign * ((a + b) / 2), isRange: true };
    }
  }

  const single = Number(rangeParts[0]);
  if (!Number.isFinite(single)) return null;
  return { value: sign * single, isRange: false };
}

export function parseUsgsRecordCoords(record: Pick<BadakhshanOfrRecord, 'lat' | 'lon'>): ParsedUsgsCoord | null {
  const latParsed = parseSingleDeg(record.lat);
  const lonParsed = parseSingleDeg(record.lon);
  if (!latParsed || !lonParsed) return null;
  return {
    lat: latParsed.value,
    lon: lonParsed.value,
    isRange: latParsed.isRange || lonParsed.isRange,
  };
}

export const USGS_CATEGORY_COLORS: Record<string, string> = {
  pegmatite: '#7c3aed',
  gold: '#d97706',
  iron_skarn: '#b91c1c',
  copper_poly: '#0f766e',
  gems: '#2563eb',
  industrial: '#475569',
  peat: '#65a30d',
  terrace: '#0891b2',
  Gemstones: '#2563eb',
  'Lode Gold': '#d97706',
  'Placer Gold': '#b45309',
  'Base Metals': '#0f766e',
  Pegmatites: '#7c3aed',
};

export const USGS_CATEGORY_SHORT_CODES: Record<string, string> = {
  pegmatite: 'Li',
  gold: 'Au',
  iron_skarn: 'Fe',
  copper_poly: 'Cu',
  gems: 'G',
  industrial: 'In',
  peat: 'Pt',
  terrace: 'Tr',
  Gemstones: 'G',
  'Lode Gold': 'Au',
  'Placer Gold': 'Au',
  'Base Metals': 'Cu',
  Pegmatites: 'Li',
};

export function makeUsgsRecordAnchorId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `usgs-rec-${slug || 'site'}`;
}
