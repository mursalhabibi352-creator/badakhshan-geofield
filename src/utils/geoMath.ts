import type {
  ExpeditionTrack,
  GpsPoint,
  IugsRockClass,
  MineralComposition,
  PoiCategory,
  PoiNote,
} from '../types/geo';

export const NOTE_LIMITS = {
  idMaxLength: 128,
  titleMinLength: 2,
  titleMaxLength: 120,
  rockTypeMaxLength: 80,
  iugsRockNameMaxLength: 80,
  notesMaxLength: 2000,
  districtMaxLength: 80,
  trackNameMaxLength: 120,
  idPattern: /^[a-zA-Z0-9_-]+$/,
} as const;

export const IUGS_ROCK_CLASSES: IugsRockClass[] = [
  'plutonic_igneous',
  'volcanic_igneous',
  'metamorphic',
  'sedimentary',
  'vein_hydrothermal',
];

export const IUGS_ROCK_CLASS_LABELS: Record<IugsRockClass, string> = {
  plutonic_igneous: 'Plutonic Igneous (QAPF)',
  volcanic_igneous: 'Volcanic Igneous (QAPF)',
  metamorphic: 'Metamorphic',
  sedimentary: 'Sedimentary',
  vein_hydrothermal: 'Vein / Hydrothermal / Pegmatite',
};

export const IUGS_ROCK_NAMES_BY_CLASS: Record<IugsRockClass, string[]> = {
  plutonic_igneous: [
    'Alkali feldspar granite',
    'Granite',
    'Granodiorite',
    'Tonalite',
    'Quartz alkali feldspar syenite',
    'Quartz syenite',
    'Quartz monzonite',
    'Quartz monzodiorite',
    'Quartz diorite / gabbro',
    'Alkali feldspar syenite',
    'Syenite',
    'Monzonite',
    'Monzodiorite / Monzogabbro',
    'Diorite / Gabbro / Anorthosite',
    'Quartzolite',
    'Quartz-rich granitoid',
  ],
  volcanic_igneous: [
    'Alkali feldspar rhyolite',
    'Rhyolite',
    'Dacite',
    'Quartz trachyte',
    'Quartz latite',
    'Andesite',
    'Basalt',
    'Trachyte',
    'Latite',
  ],
  metamorphic: [
    'Forsterite marble',
    'Dolomitic marble',
    'Calc-silicate skarn',
    'Biotite-garnet gneiss',
    'Migmatite',
    'Amphibolite',
    'Phlogopite schist',
    'Mica schist',
    'Quartzite',
    'Graphitic slate',
    'Phyllite',
    'Cataclasite / Mylonite',
  ],
  sedimentary: [
    'Limestone',
    'Dolostone',
    'Quartz arenite',
    'Arkose',
    'Lithic sandstone',
    'Siltstone',
    'Shale / Mudstone',
    'Conglomerate',
    'Alluvial gravel',
  ],
  vein_hydrothermal: [
    'Granitic pegmatite',
    'Spodumene-Li pegmatite',
    'Quartz vein',
    'Quartz-carbonate vein',
    'Lazurite-pyrite skarn vein',
    'Fault gouge / breccia',
  ],
};

export function hasAnyMineralValue(comp?: MineralComposition | null): boolean {
  if (!comp) return false;
  return (
    comp.quartzPct !== null ||
    comp.alkaliFeldsparPct !== null ||
    comp.plagioclasePct !== null ||
    comp.micaPct !== null ||
    comp.amphibolePyroxenePct !== null ||
    comp.calciteCarbonatePct !== null ||
    comp.otherAccessoryPct !== null
  );
}

export function computeMineralTotalPct(comp?: MineralComposition | null): number {
  if (!comp) return 0;
  const total =
    (comp.quartzPct ?? 0) +
    (comp.alkaliFeldsparPct ?? 0) +
    (comp.plagioclasePct ?? 0) +
    (comp.micaPct ?? 0) +
    (comp.amphibolePyroxenePct ?? 0) +
    (comp.calciteCarbonatePct ?? 0) +
    (comp.otherAccessoryPct ?? 0);
  return Math.round(total * 10) / 10;
}

export function normalizeQapf(
  comp?: MineralComposition | null
): { q: number; a: number; p: number; qapSum: number } | null {
  if (!comp) return null;
  const qRaw = Math.max(0, comp.quartzPct ?? 0);
  const aRaw = Math.max(0, comp.alkaliFeldsparPct ?? 0);
  const pRaw = Math.max(0, comp.plagioclasePct ?? 0);
  const qapSum = qRaw + aRaw + pRaw;
  if (qapSum <= 0) return null;
  return {
    q: Math.round((qRaw / qapSum) * 1000) / 10,
    a: Math.round((aRaw / qapSum) * 1000) / 10,
    p: Math.round((pRaw / qapSum) * 1000) / 10,
    qapSum: Math.round(qapSum * 10) / 10,
  };
}

/** Standard Streckeisen / IUGS QAP modal rock name classifier for plutonic & volcanic igneous rocks. */
export function suggestIugsRockName(
  qap: { q: number; a: number; p: number },
  rockClass: IugsRockClass = 'plutonic_igneous'
): string | null {
  if (rockClass !== 'plutonic_igneous' && rockClass !== 'volcanic_igneous') return null;
  const { q, a, p } = qap;
  const feldSum = a + p;
  const pRatio = feldSum > 0 ? (p / feldSum) * 100 : 0; // P / (A + P) %

  const isVolc = rockClass === 'volcanic_igneous';

  if (q >= 90) return isVolc ? 'Quartz-rich rhyolite' : 'Quartzolite';
  if (q >= 60) return isVolc ? 'Quartz-rich rhyolite' : 'Quartz-rich granitoid';

  if (q >= 20) {
    if (pRatio < 10) return isVolc ? 'Alkali feldspar rhyolite' : 'Alkali feldspar granite';
    if (pRatio <= 65) return isVolc ? 'Rhyolite' : 'Granite';
    if (pRatio <= 90) return isVolc ? 'Dacite' : 'Granodiorite';
    return isVolc ? 'Dacite' : 'Tonalite';
  }

  if (q >= 5) {
    if (pRatio < 10) return isVolc ? 'Quartz alkali feldspar trachyte' : 'Quartz alkali feldspar syenite';
    if (pRatio <= 35) return isVolc ? 'Quartz trachyte' : 'Quartz syenite';
    if (pRatio <= 65) return isVolc ? 'Quartz latite' : 'Quartz monzonite';
    if (pRatio <= 90) return isVolc ? 'Quartz andesite' : 'Quartz monzodiorite';
    return isVolc ? 'Quartz andesite' : 'Quartz diorite / gabbro';
  }

  if (pRatio < 10) return isVolc ? 'Alkali feldspar trachyte' : 'Alkali feldspar syenite';
  if (pRatio <= 35) return isVolc ? 'Trachyte' : 'Syenite';
  if (pRatio <= 65) return isVolc ? 'Latite' : 'Monzonite';
  if (pRatio <= 90) return isVolc ? 'Latite-andesite' : 'Monzodiorite / Monzogabbro';
  return isVolc ? 'Andesite / Basalt' : 'Diorite / Gabbro / Anorthosite';
}

export function formatMineralCompositionSummary(comp?: MineralComposition | null): string {
  if (!comp) return '';
  const parts: string[] = [];
  if (comp.quartzPct !== null && comp.quartzPct > 0) parts.push(`Qtz ${comp.quartzPct}%`);
  if (comp.alkaliFeldsparPct !== null && comp.alkaliFeldsparPct > 0) parts.push(`Kfs ${comp.alkaliFeldsparPct}%`);
  if (comp.plagioclasePct !== null && comp.plagioclasePct > 0) parts.push(`Pl ${comp.plagioclasePct}%`);
  if (comp.micaPct !== null && comp.micaPct > 0) parts.push(`Mica ${comp.micaPct}%`);
  if (comp.amphibolePyroxenePct !== null && comp.amphibolePyroxenePct > 0) parts.push(`Amp/Px ${comp.amphibolePyroxenePct}%`);
  if (comp.calciteCarbonatePct !== null && comp.calciteCarbonatePct > 0) parts.push(`Cal ${comp.calciteCarbonatePct}%`);
  if (comp.otherAccessoryPct !== null && comp.otherAccessoryPct > 0) parts.push(`Acc ${comp.otherAccessoryPct}%`);
  return parts.join(' · ');
}

export const POI_CATEGORIES: PoiCategory[] = [
  'outcrop',
  'mineral',
  'fault',
  'sample',
  'water_camp',
  'hazard',
];

export const POI_CATEGORY_LABELS: Record<PoiCategory, string> = {
  outcrop: 'Outcrop',
  mineral: 'Mineral Occurrence',
  fault: 'Fault / Structure',
  sample: 'Sample Site',
  water_camp: 'Water / Camp',
  hazard: 'Hazard',
};

export const POI_CATEGORY_COLORS: Record<PoiCategory, string> = {
  outcrop: '#1d4ed8',
  mineral: '#0284c7',
  fault: '#dc2626',
  sample: '#7c3aed',
  water_camp: '#059669',
  hazard: '#d97706',
};

const EARTH_RADIUS_KM = 6371.0088;

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function toDegrees(rad: number): number {
  return (rad * 180) / Math.PI;
}

/** Great-circle distance in kilometers using the Haversine formula. */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/** Forward azimuth bearing in degrees [0, 360). */
export function computeBearingDeg(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const phi1 = toRadians(lat1);
  const phi2 = toRadians(lat2);
  const dLambda = toRadians(lon2 - lon1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return (toDegrees(Math.atan2(y, x)) + 360) % 360;
}

export function bearingToCardinal(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return dirs[idx];
}

export interface DeviceOrientationInput {
  /** Rotation around Z axis in degrees [0, 360). */
  alpha: number;
  /** Pitch rotation around X' axis in degrees [-180, 180]. */
  beta: number;
  /** Roll rotation around Y'' axis in degrees [-90, 90]. */
  gamma: number;
  /** Optional magnetic declination in degrees (positive = East, negative = West). */
  declinationDeg?: number;
}

export interface PlaneNormalENU {
  nE: number;
  nN: number;
  nU: number;
}

export interface OrientationPlaneResult {
  /** Right-hand-rule strike azimuth in degrees [0, 360). */
  strikeDeg: number;
  /** True dip angle from horizontal in degrees [0, 90]. */
  dipDeg: number;
  /** Down-dip azimuth in degrees [0, 360). */
  dipDirectionDeg: number;
  /** Cardinal abbreviation of down-dip direction (e.g. SE). */
  dipCardinal: string;
  /** Upper-hemisphere unit plane normal in ENU coordinates. */
  normal: PlaneNormalENU;
}

function normalizeDeg360(deg: number): number {
  const mod = ((deg % 360) + 360) % 360;
  return mod >= 359.95 ? 0 : mod;
}

/**
 * Computes the upper-hemisphere unit plane normal in East-North-Up (ENU) coordinates
 * when the device back/screen is placed flat against a rock plane.
 * Uses W3C DeviceOrientation Z-X'-Y'' intrinsic rotation order.
 */
export function computePlaneNormalENU(input: {
  alpha: number;
  beta: number;
  gamma: number;
}): PlaneNormalENU {
  const a = toRadians(input.alpha);
  const b = toRadians(input.beta);
  const g = toRadians(input.gamma);

  let nE = Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g);
  let nN = Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g);
  let nU = Math.cos(b) * Math.cos(g);

  const mag = Math.hypot(nE, nN, nU) || 1;
  nE /= mag;
  nN /= mag;
  nU /= mag;

  // Enforce upper-hemisphere normal (dip between 0° and 90°) for overhanging planes
  if (nU < 0) {
    nE = -nE;
    nN = -nN;
    nU = -nU;
  }

  return { nE, nN, nU };
}

/** Converts an upper-hemisphere ENU unit normal into Right-Hand-Rule strike, dip, and dip direction. */
export function planeNormalToStrikeDip(
  normal: PlaneNormalENU,
  declinationDeg = 0
): OrientationPlaneResult {
  const mag = Math.hypot(normal.nE, normal.nN, normal.nU) || 1;
  let nE = normal.nE / mag;
  let nN = normal.nN / mag;
  let nU = normal.nU / mag;
  if (nU < 0) {
    nE = -nE;
    nN = -nN;
    nU = -nU;
  }

  const clampedU = Math.max(0, Math.min(1, nU));
  const dipDeg = Math.round(toDegrees(Math.acos(clampedU)));
  const horizMag = Math.hypot(nE, nN);

  let dipDirectionDeg = 0;
  let strikeDeg = 0;

  if (horizMag > 1e-4) {
    const rawDipDir = toDegrees(Math.atan2(nE, nN));
    dipDirectionDeg = Math.round(normalizeDeg360(rawDipDir + declinationDeg));
    strikeDeg = Math.round(normalizeDeg360(dipDirectionDeg - 90));
  }

  return {
    strikeDeg: strikeDeg % 360,
    dipDeg: Math.max(0, Math.min(90, dipDeg)),
    dipDirectionDeg: dipDirectionDeg % 360,
    dipCardinal: bearingToCardinal(dipDirectionDeg),
    normal: { nE, nN, nU },
  };
}

/** Computes RHR strike and dip directly from W3C DeviceOrientation Euler angles. */
export function computeStrikeAndDipFromOrientation(
  input: DeviceOrientationInput
): OrientationPlaneResult {
  const normal = computePlaneNormalENU(input);
  return planeNormalToStrikeDip(normal, input.declinationDeg ?? 0);
}

/** Computes mean plane orientation across multiple upper-hemisphere ENU normal samples. */
export function averageOrientationReadings(
  normals: PlaneNormalENU[],
  declinationDeg = 0
): OrientationPlaneResult | null {
  if (normals.length === 0) return null;
  let sumE = 0;
  let sumN = 0;
  let sumU = 0;
  for (const n of normals) {
    // Align every sample to upper hemisphere so near-vertical flips do not cancel
    const sign = n.nU < 0 ? -1 : 1;
    sumE += n.nE * sign;
    sumN += n.nN * sign;
    sumU += n.nU * sign;
  }
  const mag = Math.hypot(sumE, sumN, sumU);
  if (mag < 1e-6) return null;
  return planeNormalToStrikeDip(
    { nE: sumE / mag, nN: sumN / mag, nU: sumU / mag },
    declinationDeg
  );
}

export function computeDipDirectionDeg(strikeDeg: number): number {
  return Math.round(normalizeDeg360(strikeDeg + 90)) % 360;
}

export function formatStrikeDipRhr(strikeDeg: number, dipDeg: number): string {
  const s = String(Math.round(normalizeDeg360(strikeDeg)) % 360).padStart(3, '0');
  const d = String(Math.round(Math.max(0, Math.min(90, dipDeg)))).padStart(2, '0');
  return `${s}° / ${d}°`;
}

/** Formats decimal degrees to DMS string (e.g. 36°42'18.4"N). */
export function formatDMS(value: number, axis: 'lat' | 'lon'): string {
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = (minFloat - min) * 60;
  const hemi = axis === 'lat' ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
  return `${deg}°${String(min).padStart(2, '0')}'${sec.toFixed(1).padStart(4, '0')}"${hemi}`;
}

/**
 * Converts WGS84 Lat/Lon to UTM coordinates (Zone 42N or 43N covers Badakhshan).
 */
export function latLonToUTM(
  lat: number,
  lon: number
): { zone: number; hemisphere: 'N' | 'S'; easting: number; northing: number; formatted: string } {
  const a = 6378137.0;
  const eccSquared = 0.00669438;
  const k0 = 0.9996;
  const zone = Math.floor((lon + 180) / 6) + 1;
  const lonOrigin = (zone - 1) * 6 - 180 + 3;
  const latRad = toRadians(lat);
  const lonRad = toRadians(lon);
  const lonOriginRad = toRadians(lonOrigin);
  const eccPrimeSquared = eccSquared / (1 - eccSquared);

  const N = a / Math.sqrt(1 - eccSquared * Math.sin(latRad) ** 2);
  const T = Math.tan(latRad) ** 2;
  const C = eccPrimeSquared * Math.cos(latRad) ** 2;
  const A = Math.cos(latRad) * (lonRad - lonOriginRad);

  const M =
    a *
    ((1 - eccSquared / 4 - (3 * eccSquared ** 2) / 64 - (5 * eccSquared ** 3) / 256) * latRad -
      ((3 * eccSquared) / 8 + (3 * eccSquared ** 2) / 32 + (45 * eccSquared ** 3) / 1024) *
        Math.sin(2 * latRad) +
      ((15 * eccSquared ** 2) / 256 + (45 * eccSquared ** 3) / 1024) * Math.sin(4 * latRad) -
      ((35 * eccSquared ** 3) / 3072) * Math.sin(6 * latRad));

  const easting =
    k0 *
      N *
      (A +
        ((1 - T + C) * A ** 3) / 6 +
        ((5 - 18 * T + T ** 2 + 72 * C - 58 * eccPrimeSquared) * A ** 5) / 120) +
    500000.0;

  let northing =
    k0 *
    (M +
      N *
        Math.tan(latRad) *
        (A ** 2 / 2 +
          ((5 - T + 9 * C + 4 * C ** 2) * A ** 4) / 24 +
          ((61 - 58 * T + T ** 2 + 600 * C - 330 * eccPrimeSquared) * A ** 6) / 720));

  const hemisphere: 'N' | 'S' = lat >= 0 ? 'N' : 'S';
  if (lat < 0) northing += 10000000.0;

  const eRounded = Math.round(easting);
  const nRounded = Math.round(northing);
  return {
    zone,
    hemisphere,
    easting: eRounded,
    northing: nRounded,
    formatted: `${zone}${hemisphere} ${eRounded}E ${nRounded}N`,
  };
}

/** Ray-casting point-in-polygon check; polygon points are [lat, lon]. */
export function pointInPolygon(lat: number, lon: number, polygon: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const yi = polygon[i][0];
    const xi = polygon[i][1];
    const yj = polygon[j][0];
    const xj = polygon[j][1];
    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function hash2D(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(lat: number, lon: number): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 3.2;
  for (let i = 0; i < 4; i++) {
    sum += (valueNoise2D(lat * freq, lon * freq) * 2 - 1) * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum;
}

/**
 * Deterministic synthetic DEM approximation tailored to Badakhshan Province topography:
 * rises sharply from the lower Kokcha/Fayzabad basin (~1,200 m) toward the Hindu Kush & Pamir
 * ridges (Noshaq ~7,492 m) and Wakhan Valley floor (~2,800–4,200 m).
 * Used for offline fallback topographic canvas tiles and elevation estimates when offline.
 */
export function estimateBadakhshanElevation(lat: number, lon: number): number {
  // Base west-to-east slope (western Takhar border ~1050 m -> eastern Wakhan ~4000 m)
  const eastGrad = Math.max(0, Math.min(1, (lon - 69.8) / 5.2));
  let elev = 1080 + eastGrad * 2850;

  // Major massif Gaussian peaks (lat, lon, peakBoostAboveBase, spreadDeg)
  const massifs: [number, number, number, number][] = [
    [36.4328, 71.8294, 5200, 0.28], // Mount Noshaq massif (~7,400 m)
    [36.544, 72.012, 4600, 0.26], // Kohe Shakawr
    [36.982, 72.765, 4200, 0.30], // Kohe Langar
    [36.12, 70.95, 2900, 0.32], // Central Hindu Kush / Munjan
    [35.75, 70.65, 3100, 0.32], // Southern Anjuman-Nuristan divide
    [37.45, 71.35, 2550, 0.34], // Shughnan / Eastern Badakhshan peaks
    [37.95, 70.82, 2200, 0.30], // Darvaz high peaks
    [37.18, 73.75, 2100, 0.48], // Little Pamir / Wakhjir Pass massif
    [36.82, 71.08, 1850, 0.26], // Jurm-Warduj east ridge
  ];

  // Take the dominant massif contribution instead of inflating basins by summing all overlaps
  let massifBoost = 0;
  for (const [mLat, mLon, boost, spread] of massifs) {
    const d2 = (lat - mLat) ** 2 + ((lon - mLon) * 0.82) ** 2;
    const h = boost * Math.exp(-d2 / (2 * spread * spread));
    if (h > massifBoost) massifBoost = h;
  }
  elev += massifBoost;

  // Carve major river valleys (Kokcha, Panj, Wakhan)
  const valleyLines: [number, number, number, number, number][] = [
    [37.11, 70.58, 36.87, 70.83, 620], // Fayzabad - Jurm Kokcha
    [36.87, 70.83, 36.18, 70.79, 820], // Upper Kokcha (Sar-e-Sang)
    [36.73, 71.56, 37.02, 72.72, 1050], // Wakhan River trough
    [37.11, 70.58, 37.12, 70.12, 520], // Lower Kokcha toward Takhar
    [37.65, 71.52, 38.42, 70.88, 1150], // Panj River gorge
  ];
  let valleyCut = 0;
  for (const [ax, ay, bx, by, depth] of valleyLines) {
    const abx = bx - ax;
    const aby = by - ay;
    const t = Math.max(0, Math.min(1, ((lat - ax) * abx + (lon - ay) * aby) / (abx * abx + aby * aby)));
    const px = ax + abx * t;
    const py = ay + aby * t;
    const d2 = (lat - px) ** 2 + ((lon - py) * 0.82) ** 2;
    const cut = depth * Math.exp(-d2 / (2 * 0.08 * 0.08));
    if (cut > valleyCut) valleyCut = cut;
  }
  elev -= valleyCut;

  // Natural isotropic fractal terrain modulation (no directional stripes)
  elev += fbm2D(lat, lon) * 520;

  return Math.max(580, Math.min(7492, Math.round(elev)));
}

/** Computes aggregate telemetry stats for a recorded GPS track. */
export function computeTrackStats(points: GpsPoint[]): {
  distanceKm: number;
  elevationGainM: number;
  elevationLossM: number;
  maxElevM: number;
  minElevM: number;
  durationSec: number;
} {
  if (points.length === 0) {
    return {
      distanceKm: 0,
      elevationGainM: 0,
      elevationLossM: 0,
      maxElevM: 0,
      minElevM: 0,
      durationSec: 0,
    };
  }
  let distanceKm = 0;
  let elevationGainM = 0;
  let elevationLossM = 0;
  let maxElevM = points[0].elev;
  let minElevM = points[0].elev;

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    distanceKm += haversineDistanceKm(prev.lat, prev.lon, curr.lat, curr.lon);
    const dElev = curr.elev - prev.elev;
    if (dElev > 0) elevationGainM += dElev;
    else elevationLossM += Math.abs(dElev);
    if (curr.elev > maxElevM) maxElevM = curr.elev;
    if (curr.elev < minElevM) minElevM = curr.elev;
  }

  const durationSec = Math.max(
    0,
    Math.round((points[points.length - 1].ts - points[0].ts) / 1000)
  );

  return {
    distanceKm: Math.round(distanceKm * 1000) / 1000,
    elevationGainM: Math.round(elevationGainM),
    elevationLossM: Math.round(elevationLossM),
    maxElevM: Math.round(maxElevM),
    minElevM: Math.round(minElevM),
    durationSec,
  };
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Slippy map tile index conversion. */
export function lonLatToTile(lon: number, lat: number, zoom: number): { x: number; y: number } {
  const n = 2 ** zoom;
  const x = Math.floor(((lon + 180) / 360) * n);
  const latRad = toRadians(Math.max(-85.0511, Math.min(85.0511, lat)));
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return {
    x: Math.max(0, Math.min(n - 1, x)),
    y: Math.max(0, Math.min(n - 1, y)),
  };
}

export function enumerateTilesForBBox(
  bounds: { south: number; west: number; north: number; east: number },
  minZoom: number,
  maxZoom: number,
  maxTiles = 180
): { z: number; x: number; y: number }[] {
  const tiles: { z: number; x: number; y: number }[] = [];
  for (let z = minZoom; z <= maxZoom; z++) {
    const nw = lonLatToTile(bounds.west, bounds.north, z);
    const se = lonLatToTile(bounds.east, bounds.south, z);
    for (let x = nw.x; x <= se.x; x++) {
      for (let y = nw.y; y <= se.y; y++) {
        tiles.push({ z, x, y });
        if (tiles.length >= maxTiles) return tiles;
      }
    }
  }
  return tiles;
}

export function generateSafeId(prefix = 'poi'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export interface NoteValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export interface NoteValidationMessages {
  titleMin: string;
  titleMax: (max: number) => string;
  categoryInvalid: string;
  iugsClassInvalid: string;
  iugsNameMax: (max: number) => string;
  mineralRange: (label: string) => string;
  mineralTotalExceeded: (total: number) => string;
  latitudeRange: string;
  longitudeRange: string;
  elevationRange: string;
  rockTypeMax: (max: number) => string;
  strikeRange: string;
  dipRange: string;
  notesMax: (max: number) => string;
  districtMax: (max: number) => string;
  mineralLabels?: Record<keyof MineralComposition, string>;
}

export function validateNoteInput(
  input: {
    title: string;
    category: PoiCategory;
    latitude: number;
    longitude: number;
    elevationM: number;
    rockType: string;
    iugsClass?: IugsRockClass | null;
    iugsRockName?: string | null;
    mineralComposition?: MineralComposition | null;
    strikeDeg: number | null;
    dipDeg: number | null;
    notes: string;
    district: string;
  },
  messages?: NoteValidationMessages
): NoteValidationResult {
  const errors: Record<string, string> = {};
  const trimmedTitle = input.title.trim();

  if (trimmedTitle.length < NOTE_LIMITS.titleMinLength) {
    errors.title = messages?.titleMin ?? 'Title must be at least 2 characters.';
  } else if (trimmedTitle.length > NOTE_LIMITS.titleMaxLength) {
    errors.title =
      messages?.titleMax(NOTE_LIMITS.titleMaxLength) ??
      `Title must be ${NOTE_LIMITS.titleMaxLength} characters or fewer.`;
  }

  if (!POI_CATEGORIES.includes(input.category)) {
    errors.category = messages?.categoryInvalid ?? 'Select a valid geological category.';
  }

  if (input.iugsClass && !IUGS_ROCK_CLASSES.includes(input.iugsClass)) {
    errors.iugsClass = messages?.iugsClassInvalid ?? 'Select a valid IUGS rock class.';
  }

  if (input.iugsRockName && input.iugsRockName.length > NOTE_LIMITS.iugsRockNameMaxLength) {
    errors.iugsRockName =
      messages?.iugsNameMax(NOTE_LIMITS.iugsRockNameMaxLength) ??
      `IUGS rock name must be ${NOTE_LIMITS.iugsRockNameMaxLength} characters or fewer.`;
  }

  if (input.mineralComposition) {
    const entries: [keyof MineralComposition, string, number | null][] = [
      ['quartzPct', 'Quartz', input.mineralComposition.quartzPct],
      ['alkaliFeldsparPct', 'Alkali feldspar', input.mineralComposition.alkaliFeldsparPct],
      ['plagioclasePct', 'Plagioclase', input.mineralComposition.plagioclasePct],
      ['micaPct', 'Mica', input.mineralComposition.micaPct],
      ['amphibolePyroxenePct', 'Amphibole/Pyroxene', input.mineralComposition.amphibolePyroxenePct],
      ['calciteCarbonatePct', 'Calcite/Carbonate', input.mineralComposition.calciteCarbonatePct],
      ['otherAccessoryPct', 'Other/Accessory', input.mineralComposition.otherAccessoryPct],
    ];
    for (const [key, defaultLabel, val] of entries) {
      if (val !== null && (!Number.isFinite(val) || val < 0 || val > 100)) {
        const label = messages?.mineralLabels?.[key] ?? defaultLabel;
        errors.mineralComposition =
          messages?.mineralRange(label) ?? `${label} percentage must be between 0 and 100.`;
        break;
      }
    }
    const total = computeMineralTotalPct(input.mineralComposition);
    if (!errors.mineralComposition && total > 100.01) {
      errors.mineralComposition =
        messages?.mineralTotalExceeded(total) ??
        `Mineral percentages sum to ${total}% (must be 100% or less).`;
    }
  }

  if (!Number.isFinite(input.latitude) || input.latitude < -90 || input.latitude > 90) {
    errors.latitude = messages?.latitudeRange ?? 'Latitude must be between -90 and 90.';
  }

  if (!Number.isFinite(input.longitude) || input.longitude < -180 || input.longitude > 180) {
    errors.longitude = messages?.longitudeRange ?? 'Longitude must be between -180 and 180.';
  }

  if (!Number.isFinite(input.elevationM) || input.elevationM < 0 || input.elevationM > 9000) {
    errors.elevationM = messages?.elevationRange ?? 'Elevation must be between 0 and 9,000 m.';
  }

  if (input.rockType.length > NOTE_LIMITS.rockTypeMaxLength) {
    errors.rockType =
      messages?.rockTypeMax(NOTE_LIMITS.rockTypeMaxLength) ??
      `Rock type must be ${NOTE_LIMITS.rockTypeMaxLength} characters or fewer.`;
  }

  if (input.strikeDeg !== null) {
    if (!Number.isFinite(input.strikeDeg) || input.strikeDeg < 0 || input.strikeDeg > 360) {
      errors.strikeDeg = messages?.strikeRange ?? 'Strike must be between 0° and 360°.';
    }
  }

  if (input.dipDeg !== null) {
    if (!Number.isFinite(input.dipDeg) || input.dipDeg < 0 || input.dipDeg > 90) {
      errors.dipDeg = messages?.dipRange ?? 'Dip must be between 0° and 90°.';
    }
  }

  if (input.notes.length > NOTE_LIMITS.notesMaxLength) {
    errors.notes =
      messages?.notesMax(NOTE_LIMITS.notesMaxLength) ??
      `Field notes must be ${NOTE_LIMITS.notesMaxLength} characters or fewer.`;
  }

  if (input.district.length > NOTE_LIMITS.districtMaxLength) {
    errors.district =
      messages?.districtMax(NOTE_LIMITS.districtMaxLength) ??
      `District must be ${NOTE_LIMITS.districtMaxLength} characters or fewer.`;
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function exportNotesToGeoJSON(notes: PoiNote[]): string {
  const fc = {
    type: 'FeatureCollection',
    name: 'badakhshan_field_notes',
    crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:OGC:1.3:CRS84' } },
    features: notes.map((n) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [n.longitude, n.latitude, n.elevationM],
      },
      properties: {
        id: n.id,
        title: n.title,
        category: n.category,
        rockType: n.rockType,
        iugsClass: n.iugsClass ?? null,
        iugsRockName: n.iugsRockName ?? null,
        mineralComposition: n.mineralComposition ?? null,
        strikeDeg: n.strikeDeg,
        dipDeg: n.dipDeg,
        district: n.district,
        elevationM: n.elevationM,
        notes: n.notes,
        utm: latLonToUTM(n.latitude, n.longitude).formatted,
        syncStatus: n.syncStatus,
        createdAt: new Date(n.createdAtMs).toISOString(),
        updatedAt: new Date(n.updatedAtMs).toISOString(),
      },
    })),
  };
  return JSON.stringify(fc, null, 2);
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportNotesToCSV(notes: PoiNote[]): string {
  const headers = [
    'id',
    'title',
    'category',
    'latitude',
    'longitude',
    'utm',
    'elevation_m',
    'rock_type',
    'iugs_class',
    'iugs_rock_name',
    'quartz_pct',
    'alkali_feldspar_pct',
    'plagioclase_pct',
    'mica_pct',
    'amphibole_pyroxene_pct',
    'calcite_carbonate_pct',
    'other_accessory_pct',
    'strike_deg',
    'dip_deg',
    'district',
    'sync_status',
    'notes',
    'created_at',
  ];
  const rows = notes.map((n) =>
    [
      n.id,
      n.title,
      n.category,
      n.latitude.toFixed(6),
      n.longitude.toFixed(6),
      latLonToUTM(n.latitude, n.longitude).formatted,
      Math.round(n.elevationM),
      n.rockType,
      n.iugsClass ?? '',
      n.iugsRockName ?? '',
      n.mineralComposition?.quartzPct ?? '',
      n.mineralComposition?.alkaliFeldsparPct ?? '',
      n.mineralComposition?.plagioclasePct ?? '',
      n.mineralComposition?.micaPct ?? '',
      n.mineralComposition?.amphibolePyroxenePct ?? '',
      n.mineralComposition?.calciteCarbonatePct ?? '',
      n.mineralComposition?.otherAccessoryPct ?? '',
      n.strikeDeg ?? '',
      n.dipDeg ?? '',
      n.district,
      n.syncStatus,
      n.notes,
      new Date(n.createdAtMs).toISOString(),
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function exportTrackToGeoJSON(track: ExpeditionTrack): string {
  const fc = {
    type: 'FeatureCollection',
    name: track.name.replace(/\s+/g, '_').toLowerCase(),
    features: [
      {
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: track.points.map((p) => [p.lon, p.lat, p.elev]),
        },
        properties: {
          id: track.id,
          name: track.name,
          distanceKm: track.distanceKm,
          elevationGainM: track.elevationGainM,
          elevationLossM: track.elevationLossM,
          maxElevM: track.maxElevM,
          minElevM: track.minElevM,
          durationSec: track.durationSec,
          recordedAt: new Date(track.createdAtMs).toISOString(),
        },
      },
    ],
  };
  return JSON.stringify(fc, null, 2);
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
