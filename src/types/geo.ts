export type BaseLayerId = 'diagram' | 'satellite' | 'topo' | 'relief' | 'osm';

export type PoiCategory =
  | 'outcrop'
  | 'mineral'
  | 'fault'
  | 'sample'
  | 'water_camp'
  | 'hazard';

export type SyncStatus = 'synced' | 'pending' | 'local' | 'error';

export type IugsRockClass =
  | 'plutonic_igneous'
  | 'volcanic_igneous'
  | 'metamorphic'
  | 'sedimentary'
  | 'vein_hydrothermal';

export interface MineralComposition {
  quartzPct: number | null;
  alkaliFeldsparPct: number | null;
  plagioclasePct: number | null;
  micaPct: number | null;
  amphibolePyroxenePct: number | null;
  calciteCarbonatePct: number | null;
  otherAccessoryPct: number | null;
}

export interface PoiNote {
  id: string;
  ownerId: string;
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
  hasLocalPhoto?: boolean;
  photoDataUrl?: string | null;
  syncStatus: SyncStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface GpsPoint {
  lat: number;
  lon: number;
  elev: number;
  acc: number;
  speed: number | null;
  heading: number | null;
  ts: number;
}

export interface ExpeditionTrack {
  id: string;
  ownerId: string;
  name: string;
  points: GpsPoint[];
  distanceKm: number;
  elevationGainM: number;
  elevationLossM: number;
  maxElevM: number;
  minElevM: number;
  durationSec: number;
  visible: boolean;
  syncStatus: SyncStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface LayerVisibility {
  baseLayer: BaseLayerId;
  geologyOpacity: number;
  topoOverlayOpacity: number;
  showProvinceBoundary: boolean;
  showDistricts: boolean;
  showGeology: boolean;
  showFaults: boolean;
  showMinerals: boolean;
  showUsgsOccurrences: boolean;
  showRivers: boolean;
  showPeaks: boolean;
  showPois: boolean;
  showTracks: boolean;
  showContoursOverlay: boolean;
}

export interface GeologyUnit {
  id: string;
  code: string;
  name: string;
  age: string;
  lithology: string;
  description: string;
  color: string;
  coordinates: [number, number][]; // [lat, lon]
}

export interface FaultLine {
  id: string;
  name: string;
  faultType: 'Thrust' | 'Strike-Slip' | 'Normal' | 'Shear Zone';
  description: string;
  coordinates: [number, number][]; // [lat, lon]
}

export interface MineralDeposit {
  id: string;
  name: string;
  commodity: string;
  status: 'Active' | 'Historic' | 'Prospect';
  elevationM: number;
  lat: number;
  lon: number;
  hostRock: string;
  notes: string;
}

export interface DistrictZone {
  id: string;
  name: string;
  center: [number, number];
  zoom: number;
  elevationM: number;
  focus: string;
}

export interface OfflineSector {
  id: string;
  name: string;
  description: string;
  bounds: {
    south: number;
    west: number;
    north: number;
    east: number;
  };
  minZoom: number;
  maxZoom: number;
  recommendedLayer: 'topo' | 'satellite';
}

export interface CachedPackRecord {
  sectorId: string;
  layer: 'topo' | 'satellite';
  tileCount: number;
  bytes: number;
  cachedAtMs: number;
}

export type SyncQueueItem = {
  id: string;
  entityType: 'poi' | 'track' | 'diagnosis';
  entityId: string;
  action: 'upsert' | 'delete';
  queuedAtMs: number;
  attempts: number;
  lastError?: string;
};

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

export interface DiagnosisMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  photoIds?: string[]; // references to offline IndexedDB diagnosisPhotos store
  photoDataUrls?: string[]; // hydrated locally for display; NEVER persisted to Firestore
  status?: DiagnosisStatus;
  primaryName?: string;
  primaryNameEn?: string;
  confidencePct?: number;
  keyObservations?: string[];
  veinOrStructureDetails?: DiagnosisVeinDetails | null;
  followUpQuestions?: DiagnosisFollowUpQuestion[];
  recommendedChapters?: { chapterId: string; title: string; relevance: string }[];
  suggestedNoteCategory?: 'outcrop' | 'mineral' | 'fault' | 'sample' | 'hazard';
  error?: boolean;
  createdAtMs: number;
}

export interface DiagnosisSession {
  id: string;
  ownerId: string;
  title: string;
  subject: DiagnosisSubject;
  status: DiagnosisStatus;
  primaryName: string;
  primaryNameEn: string;
  confidencePct: number;
  latitude: number | null;
  longitude: number | null;
  elevationM: number | null;
  district: string;
  messages: DiagnosisMessage[];
  syncStatus: SyncStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

export type FieldConsoleTab = 'layers' | 'notes' | 'tracks' | 'offline';
