import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, Compass, LocateFixed, Smartphone, Upload, X, ZoomIn } from 'lucide-react';
import { StrikeDipClinometer } from './StrikeDipClinometer';
import { InteractiveQapTernary } from './InteractiveQapTernary';
import { PhotoLightbox } from './PhotoLightbox';
import { AiRockAnalyzer, type ApplyAnalysisPayload } from './AiRockAnalyzer';
import { compressImageToDataUrl, estimateDataUrlBytes } from '../utils/photoUtils';
import type {
  GpsPoint,
  IugsRockClass,
  MineralComposition,
  PoiCategory,
  PoiNote,
} from '../types/geo';
import { BADAKHSHAN_BOUNDARY } from '../data/badakhshanGeo';
import {
  computeMineralTotalPct,
  estimateBadakhshanElevation,
  generateSafeId,
  hasAnyMineralValue,
  IUGS_ROCK_CLASSES,
  IUGS_ROCK_NAMES_BY_CLASS,
  latLonToUTM,
  normalizeQapf,
  NOTE_LIMITS,
  POI_CATEGORIES,
  pointInPolygon,
  suggestIugsRockName,
  validateNoteInput,
} from '../utils/geoMath';
import { useLanguage } from '../i18n/LanguageContext';
import { translateRockName } from '../i18n/translations';

interface NoteEditorModalProps {
  open: boolean;
  initialNote: PoiNote | null;
  initialCoords: { lat: number; lon: number } | null;
  currentGps: GpsPoint | null;
  ownerId: string;
  effectiveOnline?: boolean;
  onOpenChapter?: (chapterId: string) => void;
  onClose: () => void;
  onSave: (note: PoiNote) => void;
}

const MINERAL_FIELDS: {
  key: keyof MineralComposition;
  placeholder: string;
}[] = [
  { key: 'quartzPct', placeholder: '30' },
  { key: 'alkaliFeldsparPct', placeholder: '25' },
  { key: 'plagioclasePct', placeholder: '25' },
  { key: 'micaPct', placeholder: '15' },
  { key: 'amphibolePyroxenePct', placeholder: '5' },
  { key: 'calciteCarbonatePct', placeholder: '0' },
  { key: 'otherAccessoryPct', placeholder: '0' },
];

type MineralStringMap = Record<keyof MineralComposition, string>;

const EMPTY_MINERALS: MineralStringMap = {
  quartzPct: '',
  alkaliFeldsparPct: '',
  plagioclasePct: '',
  micaPct: '',
  amphibolePyroxenePct: '',
  calciteCarbonatePct: '',
  otherAccessoryPct: '',
};

function parseOptionalPct(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  return parsed;
}

export function NoteEditorModal({
  open,
  initialNote,
  initialCoords,
  currentGps,
  ownerId,
  effectiveOnline = true,
  onOpenChapter,
  onClose,
  onSave,
}: NoteEditorModalProps) {
  const { locale, t } = useLanguage();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PoiCategory>('outcrop');
  const [latitude, setLatitude] = useState('36.8648');
  const [longitude, setLongitude] = useState('70.8342');
  const [elevationM, setElevationM] = useState('1585');
  const [rockType, setRockType] = useState('');
  const [iugsClass, setIugsClass] = useState<IugsRockClass | ''>('');
  const [iugsRockName, setIugsRockName] = useState('');
  const [minerals, setMinerals] = useState<MineralStringMap>(EMPTY_MINERALS);
  const [strikeDeg, setStrikeDeg] = useState('');
  const [dipDeg, setDipDeg] = useState('');
  const [district, setDistrict] = useState('Jurm');
  const [notes, setNotes] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoCompressing, setPhotoCompressing] = useState(false);
  const [photoPreviewOpen, setPhotoPreviewOpen] = useState(false);
  const [clinometerOpen, setClinometerOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setClinometerOpen(false);
    if (initialNote) {
      setTitle(initialNote.title);
      setCategory(initialNote.category);
      setLatitude(initialNote.latitude.toFixed(5));
      setLongitude(initialNote.longitude.toFixed(5));
      setElevationM(String(Math.round(initialNote.elevationM)));
      setRockType(initialNote.rockType);
      setIugsClass(initialNote.iugsClass ?? '');
      setIugsRockName(initialNote.iugsRockName ?? '');
      const mc = initialNote.mineralComposition;
      setMinerals({
        quartzPct: mc?.quartzPct !== null && mc?.quartzPct !== undefined ? String(mc.quartzPct) : '',
        alkaliFeldsparPct:
          mc?.alkaliFeldsparPct !== null && mc?.alkaliFeldsparPct !== undefined
            ? String(mc.alkaliFeldsparPct)
            : '',
        plagioclasePct:
          mc?.plagioclasePct !== null && mc?.plagioclasePct !== undefined
            ? String(mc.plagioclasePct)
            : '',
        micaPct: mc?.micaPct !== null && mc?.micaPct !== undefined ? String(mc.micaPct) : '',
        amphibolePyroxenePct:
          mc?.amphibolePyroxenePct !== null && mc?.amphibolePyroxenePct !== undefined
            ? String(mc.amphibolePyroxenePct)
            : '',
        calciteCarbonatePct:
          mc?.calciteCarbonatePct !== null && mc?.calciteCarbonatePct !== undefined
            ? String(mc.calciteCarbonatePct)
            : '',
        otherAccessoryPct:
          mc?.otherAccessoryPct !== null && mc?.otherAccessoryPct !== undefined
            ? String(mc.otherAccessoryPct)
            : '',
      });
      setStrikeDeg(initialNote.strikeDeg !== null ? String(initialNote.strikeDeg) : '');
      setDipDeg(initialNote.dipDeg !== null ? String(initialNote.dipDeg) : '');
      setDistrict(initialNote.district);
      setNotes(initialNote.notes);
      setPhotoDataUrl(initialNote.photoDataUrl ?? null);
    } else {
      const lat = initialCoords?.lat ?? currentGps?.lat ?? 36.8648;
      const lon = initialCoords?.lon ?? currentGps?.lon ?? 70.8342;
      const elev = currentGps && !initialCoords
        ? Math.round(currentGps.elev)
        : estimateBadakhshanElevation(lat, lon);
      setTitle('');
      setCategory('outcrop');
      setLatitude(lat.toFixed(5));
      setLongitude(lon.toFixed(5));
      setElevationM(String(elev));
      setRockType('');
      setIugsClass('');
      setIugsRockName('');
      setMinerals(EMPTY_MINERALS);
      setStrikeDeg('');
      setDipDeg('');
      setDistrict('');
      setNotes('');
      setPhotoDataUrl(null);
    }
  }, [open, initialNote, initialCoords, currentGps]);

  if (!open) return null;

  const latNum = parseFloat(latitude);
  const lonNum = parseFloat(longitude);
  const coordsValid = Number.isFinite(latNum) && Number.isFinite(lonNum);
  const insideProvince = coordsValid ? pointInPolygon(latNum, lonNum, BADAKHSHAN_BOUNDARY) : false;
  const utmLabel = coordsValid ? latLonToUTM(latNum, lonNum).formatted : '—';

  const mineralComp: MineralComposition = {
    quartzPct: parseOptionalPct(minerals.quartzPct),
    alkaliFeldsparPct: parseOptionalPct(minerals.alkaliFeldsparPct),
    plagioclasePct: parseOptionalPct(minerals.plagioclasePct),
    micaPct: parseOptionalPct(minerals.micaPct),
    amphibolePyroxenePct: parseOptionalPct(minerals.amphibolePyroxenePct),
    calciteCarbonatePct: parseOptionalPct(minerals.calciteCarbonatePct),
    otherAccessoryPct: parseOptionalPct(minerals.otherAccessoryPct),
  };

  const hasMinerals = hasAnyMineralValue(mineralComp);
  const mineralTotal = computeMineralTotalPct(mineralComp);
  const mineralOver100 = Number.isFinite(mineralTotal) && mineralTotal > 100.01;
  const qap = normalizeQapf(mineralComp);
  const isIgneousClass = iugsClass === 'plutonic_igneous' || iugsClass === 'volcanic_igneous';
  const suggestedName = qap && isIgneousClass ? suggestIugsRockName(qap, iugsClass) : null;
  const rockNameSuggestions = iugsClass ? IUGS_ROCK_NAMES_BY_CLASS[iugsClass] : [];

  const handleUseGps = () => {
    if (currentGps) {
      setLatitude(currentGps.lat.toFixed(5));
      setLongitude(currentGps.lon.toFixed(5));
      setElevationM(String(Math.round(currentGps.elev)));
    } else if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLatitude(pos.coords.latitude.toFixed(5));
          setLongitude(pos.coords.longitude.toFixed(5));
          const elev = pos.coords.altitude
            ? Math.round(pos.coords.altitude)
            : estimateBadakhshanElevation(pos.coords.latitude, pos.coords.longitude);
          setElevationM(String(elev));
        },
        () => {
          setErrors((prev) => ({
            ...prev,
            latitude: t.noteModal.gpsUnavailableError,
          }));
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    }
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        photo: locale === 'fa' ? 'حجم فایل خام نباید بیشتر از ۱۵ مگابایت باشد.' : 'Raw image file must be under 15 MB.',
      }));
      return;
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next.photo;
      return next;
    });
    setPhotoCompressing(true);
    try {
      const result = await compressImageToDataUrl(file, 1280, 0.78);
      setPhotoDataUrl(result.dataUrl);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        photo:
          err instanceof Error
            ? err.message
            : locale === 'fa'
              ? 'فشرده‌سازی عکس ناموفق بود.'
              : 'Failed to compress image.',
      }));
    } finally {
      setPhotoCompressing(false);
    }
  };

  const handleInteractiveQapChange = (nextQ: number, nextA: number, nextP: number) => {
    const others =
      (parseOptionalPct(minerals.micaPct) ?? 0) +
      (parseOptionalPct(minerals.amphibolePyroxenePct) ?? 0) +
      (parseOptionalPct(minerals.calciteCarbonatePct) ?? 0) +
      (parseOptionalPct(minerals.otherAccessoryPct) ?? 0);
    const budget = Math.max(0, Math.min(100, 100 - others));
    const qVal = Math.round((nextQ / 100) * budget);
    const aVal = Math.round((nextA / 100) * budget);
    const pVal = Math.max(0, budget - qVal - aVal);

    setMinerals((prev) => ({
      ...prev,
      quartzPct: String(qVal),
      alkaliFeldsparPct: String(aVal),
      plagioclasePct: String(pVal),
    }));
    if (errors.mineralComposition) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.mineralComposition;
        return next;
      });
    }
    if (isIgneousClass) {
      const suggestion = suggestIugsRockName({ q: nextQ, a: nextA, p: nextP }, iugsClass);
      if (suggestion) {
        setIugsRockName(suggestion);
      }
    }
  };

  const handleApplySuggestion = () => {
    if (!suggestedName) return;
    setIugsRockName(suggestedName);
    if (!rockType.trim()) {
      setRockType(suggestedName);
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next.iugsRockName;
      return next;
    });
  };

  const handleApplyAiAnalysis = (payload: ApplyAnalysisPayload) => {
    if (payload.rockType) {
      setRockType(payload.rockType.slice(0, NOTE_LIMITS.rockTypeMaxLength));
    }
    if (payload.iugsClass) {
      setIugsClass(payload.iugsClass);
    }
    if (payload.iugsRockName) {
      setIugsRockName(payload.iugsRockName.slice(0, NOTE_LIMITS.iugsRockNameMaxLength));
    }
    if (payload.category) {
      setCategory(payload.category);
    }
    if (payload.minerals) {
      const mc = payload.minerals;
      setMinerals({
        quartzPct: mc.quartzPct !== null && mc.quartzPct !== undefined ? String(mc.quartzPct) : '0',
        alkaliFeldsparPct:
          mc.alkaliFeldsparPct !== null && mc.alkaliFeldsparPct !== undefined
            ? String(mc.alkaliFeldsparPct)
            : '0',
        plagioclasePct:
          mc.plagioclasePct !== null && mc.plagioclasePct !== undefined
            ? String(mc.plagioclasePct)
            : '0',
        micaPct: mc.micaPct !== null && mc.micaPct !== undefined ? String(mc.micaPct) : '0',
        amphibolePyroxenePct:
          mc.amphibolePyroxenePct !== null && mc.amphibolePyroxenePct !== undefined
            ? String(mc.amphibolePyroxenePct)
            : '0',
        calciteCarbonatePct:
          mc.calciteCarbonatePct !== null && mc.calciteCarbonatePct !== undefined
            ? String(mc.calciteCarbonatePct)
            : '0',
        otherAccessoryPct:
          mc.otherAccessoryPct !== null && mc.otherAccessoryPct !== undefined
            ? String(mc.otherAccessoryPct)
            : '0',
      });
    }
    if (payload.notesToAppend) {
      setNotes((prev) => {
        const trimmed = prev.trim();
        const combined = trimmed ? `${trimmed}\n\n${payload.notesToAppend}` : payload.notesToAppend!;
        return combined.slice(0, NOTE_LIMITS.notesMaxLength);
      });
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next.rockType;
      delete next.iugsClass;
      delete next.iugsRockName;
      delete next.mineralComposition;
      delete next.notes;
      return next;
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const elevVal = parseFloat(elevationM);
    const strikeVal = strikeDeg.trim() === '' ? null : parseFloat(strikeDeg);
    const dipVal = dipDeg.trim() === '' ? null : parseFloat(dipDeg);
    const normalizedIugsClass: IugsRockClass | null = iugsClass || null;
    const normalizedIugsName = iugsRockName.trim() || null;
    const normalizedMinerals: MineralComposition | null = hasMinerals ? mineralComp : null;
    const effectiveRockType = rockType.trim() || normalizedIugsName || '';

    const check = validateNoteInput(
      {
        title,
        category,
        latitude: latNum,
        longitude: lonNum,
        elevationM: elevVal,
        rockType: effectiveRockType,
        iugsClass: normalizedIugsClass,
        iugsRockName: normalizedIugsName,
        mineralComposition: normalizedMinerals,
        strikeDeg: strikeVal,
        dipDeg: dipVal,
        notes,
        district,
      },
      {
        ...t.validation,
        mineralLabels: t.mineralLabels,
      }
    );

    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    const now = Date.now();
    const saved: PoiNote = {
      id: initialNote?.id ?? generateSafeId('poi'),
      ownerId: initialNote?.ownerId ?? ownerId,
      title: title.trim(),
      category,
      latitude: latNum,
      longitude: lonNum,
      elevationM: elevVal,
      rockType: effectiveRockType,
      iugsClass: normalizedIugsClass,
      iugsRockName: normalizedIugsName,
      mineralComposition: normalizedMinerals,
      strikeDeg: strikeVal,
      dipDeg: dipVal,
      district: district.trim(),
      notes: notes.trim(),
      hasLocalPhoto: Boolean(photoDataUrl),
      photoDataUrl,
      syncStatus: 'pending',
      createdAtMs: initialNote?.createdAtMs ?? now,
      updatedAtMs: now,
    };

    onSave(saved);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#0B1E1D]/65 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="note-editor-heading"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#E5E9E8] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 bg-[#133432] px-5 py-3.5 text-white">
          <h2 id="note-editor-heading" className="text-sm font-semibold text-white">
            {initialNote ? t.noteModal.editTitle : t.noteModal.newTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.noteModal.closeAria}
            className="text-[#CFE1DF] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto field-scroll px-5 py-4 space-y-4">
          <div>
            <label htmlFor="poi-title" className="block text-xs font-medium text-[#142F2E]">
              {t.noteModal.titleLabel}
            </label>
            <input
              id="poi-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={NOTE_LIMITS.titleMaxLength}
              placeholder={t.noteModal.titlePlaceholder}
              className="mt-1 w-full rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-3 py-2 text-sm text-[#142F2E] focus:border-[#143A39] focus:bg-white focus:outline-none"
            />
            {errors.title ? <p className="mt-1 text-xs text-[#9E3F33]">{errors.title}</p> : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="poi-category" className="block text-xs font-medium text-[#142F2E]">
                {t.noteModal.categoryLabel}
              </label>
              <select
                id="poi-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as PoiCategory)}
                className="mt-1 w-full rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-3 py-2 text-sm text-[#142F2E] focus:border-[#143A39] focus:bg-white focus:outline-none"
              >
                {POI_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t.categories[c]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="poi-district" className="block text-xs font-medium text-[#142F2E]">
                {t.noteModal.districtLabel}
              </label>
              <input
                id="poi-district"
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                maxLength={NOTE_LIMITS.districtMaxLength}
                placeholder={t.noteModal.districtPlaceholder}
                className="mt-1 w-full rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-3 py-2 text-sm text-[#142F2E] focus:border-[#143A39] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Coordinates + GPS quick fill */}
          <div className="border-t border-[#E5E9E8] pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#142F2E]">{t.noteModal.gpsCoordsLabel}</span>
              <button
                type="button"
                onClick={handleUseGps}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#143A39] hover:underline cursor-pointer"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                <span>{t.noteModal.useGpsFix}</span>
              </button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="poi-lat" className="block text-[11px] text-[#617372]">
                  {t.noteModal.latitude}
                </label>
                <input
                  id="poi-lat"
                  type="number"
                  step="any"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  className="ltr-nums mt-0.5 w-full rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#142F2E] focus:border-[#143A39] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="poi-lon" className="block text-[11px] text-[#617372]">
                  {t.noteModal.longitude}
                </label>
                <input
                  id="poi-lon"
                  type="number"
                  step="any"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  className="ltr-nums mt-0.5 w-full rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#142F2E] focus:border-[#143A39] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="poi-elev" className="block text-[11px] text-[#617372]">
                  {t.noteModal.elevationM}
                </label>
                <input
                  id="poi-elev"
                  type="number"
                  step="1"
                  value={elevationM}
                  onChange={(e) => setElevationM(e.target.value)}
                  className="ltr-nums mt-0.5 w-full rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#142F2E] focus:border-[#143A39] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-[#617372]">
              <span className="ltr-nums">{utmLabel}</span>
              <span className={insideProvince ? 'text-[#2E7D5B] font-medium' : 'text-[#A67C22]'}>
                {insideProvince ? t.noteModal.insideBadakhshan : t.noteModal.outsideBadakhshan}
              </span>
            </div>
            {errors.latitude || errors.longitude || errors.elevationM ? (
              <p className="mt-1 text-xs text-[#9E3F33]">
                {errors.latitude || errors.longitude || errors.elevationM}
              </p>
            ) : null}
          </div>

          {/* Geology & Structural Measurements */}
          <div className="border-t border-[#E5E9E8] pt-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#142F2E]">
                {t.noteModal.structuralSectionTitle}
              </span>
              <button
                type="button"
                onClick={() => setClinometerOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                  clinometerOpen
                    ? 'border-[#143A39] bg-[#143A39] text-white'
                    : 'border-[#E5E9E8] bg-[#F6F7F6] text-[#143A39] hover:bg-[#F3F5F4]'
                }`}
              >
                <Smartphone className="h-3 w-3" />
                <span>
                  {clinometerOpen ? t.noteModal.hideClinometer : t.noteModal.measureStrikeDip}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-1">
                <label htmlFor="poi-rock" className="block text-[11px] font-medium text-[#617372]">
                  {t.noteModal.fieldLithology}
                </label>
                <input
                  id="poi-rock"
                  type="text"
                  value={rockType}
                  onChange={(e) => setRockType(e.target.value)}
                  maxLength={NOTE_LIMITS.rockTypeMaxLength}
                  placeholder={t.noteModal.lithologyPlaceholder}
                  className="mt-1 w-full rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 py-1.5 text-xs text-[#142F2E] focus:border-[#143A39] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="poi-strike" className="flex items-center gap-1 text-[11px] font-medium text-[#617372]">
                  <Compass className="h-3 w-3 text-[#809190]" />
                  <span>{t.noteModal.strikeLabel}</span>
                </label>
                <input
                  id="poi-strike"
                  type="number"
                  min={0}
                  max={360}
                  value={strikeDeg}
                  onChange={(e) => setStrikeDeg(e.target.value)}
                  placeholder="0–360"
                  className="ltr-nums mt-1 w-full rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#142F2E] focus:border-[#143A39] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="poi-dip" className="block text-[11px] font-medium text-[#617372]">
                  {t.noteModal.dipLabel}
                </label>
                <input
                  id="poi-dip"
                  type="number"
                  min={0}
                  max={90}
                  value={dipDeg}
                  onChange={(e) => setDipDeg(e.target.value)}
                  placeholder="0–90"
                  className="ltr-nums mt-1 w-full rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#142F2E] focus:border-[#143A39] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {clinometerOpen ? (
              <StrikeDipClinometer
                initialStrike={strikeDeg.trim() === '' ? null : parseFloat(strikeDeg)}
                initialDip={dipDeg.trim() === '' ? null : parseFloat(dipDeg)}
                onApply={(s, d) => {
                  setStrikeDeg(String(s));
                  setDipDeg(String(d));
                  setErrors((prev) => {
                    const next = { ...prev };
                    delete next.strikeDeg;
                    delete next.dipDeg;
                    return next;
                  });
                  setClinometerOpen(false);
                }}
                onClose={() => setClinometerOpen(false)}
              />
            ) : null}

            {errors.strikeDeg || errors.dipDeg ? (
              <p className="text-xs text-[#9E3F33]">{errors.strikeDeg || errors.dipDeg}</p>
            ) : null}
          </div>

          {/* IUGS Classification & Modal Mineral Composition */}
          <div className="border-t border-[#E5E9E8] pt-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#142F2E]">
                {t.noteModal.iugsSectionTitle}
              </span>
              {hasMinerals ? (
                <button
                  type="button"
                  onClick={() => setMinerals(EMPTY_MINERALS)}
                  className="text-[11px] font-medium text-[#617372] hover:text-[#142F2E] cursor-pointer"
                >
                  {t.noteModal.clearPct}
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="poi-iugs-class" className="block text-[11px] font-medium text-[#617372]">
                  {t.noteModal.iugsClassLabel}
                </label>
                <select
                  id="poi-iugs-class"
                  value={iugsClass}
                  onChange={(e) => setIugsClass(e.target.value as IugsRockClass | '')}
                  className="mt-1 w-full rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 py-1.5 text-xs text-[#142F2E] focus:border-[#143A39] focus:bg-white focus:outline-none"
                >
                  <option value="">{t.noteModal.unspecified}</option>
                  {IUGS_ROCK_CLASSES.map((cls) => (
                    <option key={cls} value={cls}>
                      {t.iugsClasses[cls]}
                    </option>
                  ))}
                </select>
                {errors.iugsClass ? <p className="mt-1 text-xs text-[#9E3F33]">{errors.iugsClass}</p> : null}
              </div>

              <div>
                <label htmlFor="poi-iugs-name" className="block text-[11px] font-medium text-[#617372]">
                  {t.noteModal.iugsRockNameLabel}
                </label>
                <input
                  id="poi-iugs-name"
                  type="text"
                  list="iugs-rock-name-options"
                  value={iugsRockName}
                  onChange={(e) => setIugsRockName(e.target.value)}
                  maxLength={NOTE_LIMITS.iugsRockNameMaxLength}
                  placeholder={
                    iugsClass
                      ? t.noteModal.iugsNamePlaceholderSelected
                      : t.noteModal.iugsNamePlaceholderEmpty
                  }
                  className="mt-1 w-full rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 py-1.5 text-xs text-[#142F2E] focus:border-[#143A39] focus:bg-white focus:outline-none"
                />
                <datalist id="iugs-rock-name-options">
                  {rockNameSuggestions.map((name) => (
                    <option
                      key={name}
                      value={name}
                      label={locale === 'fa' ? translateRockName(name, locale) : undefined}
                    />
                  ))}
                </datalist>
                {locale === 'fa' && iugsRockName && translateRockName(iugsRockName, 'fa') !== iugsRockName ? (
                  <p className="mt-1 text-[11px] text-[#617372]">
                    {translateRockName(iugsRockName, 'fa')}
                  </p>
                ) : null}
                {errors.iugsRockName ? (
                  <p className="mt-1 text-xs text-[#9E3F33]">{errors.iugsRockName}</p>
                ) : null}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-[#617372]">{t.noteModal.modalMineralTitle}</span>
                <span
                  className={`font-mono tabular-nums ${
                    mineralOver100 ? 'font-semibold text-[#9E3F33]' : 'text-[#617372]'
                  }`}
                >
                  {t.noteModal.totalLabel(
                    Number.isFinite(mineralTotal)
                      ? mineralTotal.toFixed(mineralTotal % 1 === 0 ? 0 : 1)
                      : '—'
                  )}
                  {mineralOver100 ? t.noteModal.exceeds100 : ''}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#F3F5F4]">
                <div
                  className={`h-full transition-all ${mineralOver100 ? 'bg-[#9E3F33]' : 'bg-[#143A39]'}`}
                  style={{ width: `${Math.max(0, Math.min(100, Number.isFinite(mineralTotal) ? mineralTotal : 0))}%` }}
                />
              </div>

              <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {MINERAL_FIELDS.map((field) => (
                  <div key={field.key}>
                    <label
                      htmlFor={`mineral-${field.key}`}
                      className="block truncate text-[11px] text-[#617372]"
                      title={t.mineralLabels[field.key]}
                    >
                      <span className="font-semibold text-[#142F2E]">
                        {t.mineralAbbr[field.key]}
                      </span>{' '}
                      <span className="text-[#809190]">%</span>
                    </label>
                    <input
                      id={`mineral-${field.key}`}
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      value={minerals[field.key]}
                      onChange={(e) => {
                        const val = e.target.value;
                        setMinerals((prev) => ({ ...prev, [field.key]: val }));
                        if (errors.mineralComposition) {
                          setErrors((prev) => {
                            const next = { ...prev };
                            delete next.mineralComposition;
                            return next;
                          });
                        }
                      }}
                      placeholder={field.placeholder}
                      className="ltr-nums mt-0.5 w-full rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-2 py-1.5 font-mono text-xs tabular-nums text-[#142F2E] focus:border-[#143A39] focus:bg-white focus:outline-none"
                    />
                  </div>
                ))}
              </div>
              {errors.mineralComposition ? (
                <p className="mt-1.5 text-xs text-[#9E3F33]">{errors.mineralComposition}</p>
              ) : null}
            </div>

            {isIgneousClass ? (
              <div className="rounded-md border border-[#E5E9E8] bg-[#F6F7F6] p-3 space-y-2.5">
                <InteractiveQapTernary
                  q={qap?.q ?? 34}
                  a={qap?.a ?? 33}
                  p={qap?.p ?? 33}
                  rockClass={iugsClass}
                  isFa={locale === 'fa'}
                  onChangeQap={handleInteractiveQapChange}
                />
                {qap && suggestedName ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E9E8] pt-2">
                    <div className="text-xs text-[#617372]">
                      {t.noteModal.qapfSuggestion}:{' '}
                      <span className="font-semibold text-[#142F2E]">
                        {translateRockName(suggestedName, locale)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleApplySuggestion}
                      className="inline-flex items-center rounded border border-[#143A39] bg-white px-2 py-1 text-[11px] font-medium text-[#143A39] hover:bg-[#143A39] hover:text-white cursor-pointer transition-colors"
                    >
                      {t.noteModal.useSuggestion}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : qap && !iugsClass ? (
              <p className="text-[11px] text-[#617372]">{t.noteModal.qapfHintSelectClass}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="poi-notes" className="block text-xs font-medium text-[#142F2E]">
              {t.noteModal.fieldNotesLabel}
            </label>
            <textarea
              id="poi-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={NOTE_LIMITS.notesMaxLength}
              placeholder={t.noteModal.fieldNotesPlaceholder}
              className="mt-1 w-full rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-3 py-2 text-xs leading-relaxed text-[#142F2E] focus:border-[#143A39] focus:bg-white focus:outline-none"
            />
            {errors.notes ? <p className="mt-1 text-xs text-[#9E3F33]">{errors.notes}</p> : null}
          </div>

          {/* Local offline photo capture with client-side compression */}
          <div className="border-t border-[#E5E9E8] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#142F2E]">{t.noteModal.fieldPhotoTitle}</span>
                {photoDataUrl ? (
                  <span className="rounded bg-[#2E7D5B]/10 border border-[#2E7D5B]/30 px-1.5 py-0.5 font-mono ltr-nums text-[10px] text-[#2E7D5B]">
                    {Math.max(1, Math.round(estimateDataUrlBytes(photoDataUrl) / 1024))} KB
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-1.5">
                <label className="inline-flex items-center gap-1 rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 py-1 text-xs font-medium text-[#142F2E] hover:bg-[#F3F5F4] cursor-pointer">
                  <Camera className="h-3.5 w-3.5 text-[#143A39]" />
                  <span>{locale === 'fa' ? 'دوربین' : 'Camera'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </label>
                <label className="inline-flex items-center gap-1 rounded-md border border-[#E5E9E8] bg-[#F6F7F6] px-2.5 py-1 text-xs font-medium text-[#142F2E] hover:bg-[#F3F5F4] cursor-pointer">
                  <Upload className="h-3.5 w-3.5 text-[#143A39]" />
                  <span>{photoDataUrl ? t.noteModal.replacePhoto : t.noteModal.attachPhoto}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
            {photoCompressing ? (
              <p className="mt-2 text-[11px] text-[#143A39]">
                {locale === 'fa' ? 'در حال فشرده‌سازی برای ذخیره آفلاین...' : 'Compressing for offline IndexedDB cache...'}
              </p>
            ) : null}
            {photoDataUrl ? (
              <div className="relative mt-2 overflow-hidden rounded-md border border-[#E5E9E8] group">
                <img
                  src={photoDataUrl}
                  alt={t.noteModal.fieldPhotoTitle}
                  onClick={() => setPhotoPreviewOpen(true)}
                  className="h-36 w-full object-cover cursor-zoom-in"
                />
                <button
                  type="button"
                  onClick={() => setPhotoPreviewOpen(true)}
                  aria-label={locale === 'fa' ? 'بزرگ‌نمایی عکس' : 'Zoom photo'}
                  className="absolute bottom-1.5 start-1.5 inline-flex items-center gap-1 rounded bg-[#133432]/85 px-2 py-0.5 text-[10.5px] font-medium text-white hover:bg-[#133432] cursor-pointer"
                >
                  <ZoomIn className="h-3 w-3" />
                  <span>{locale === 'fa' ? 'بزرگ‌نمایی' : 'Zoom'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl(null)}
                  className="absolute top-1.5 end-1.5 rounded bg-[#133432]/85 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-[#133432] cursor-pointer"
                >
                  {t.noteModal.removePhoto}
                </button>
              </div>
            ) : (
              <p className="mt-1 text-[11px] text-[#617372]">
                {locale === 'fa'
                  ? 'عکس‌های بزرگ گوشی به صورت خودکار برای ذخیره آفلاین (حدود ۱۰۰–۲۵۰ کیلوبایت) فشرده می‌شوند.'
                  : 'Large outcrop photos auto-compress offline (1280px JPEG, ~100–250 KB) into IndexedDB.'}
              </p>
            )}
            {errors.photo ? <p className="mt-1 text-xs text-[#9E3F33]">{errors.photo}</p> : null}

            <AiRockAnalyzer
              photoDataUrl={photoDataUrl}
              effectiveOnline={effectiveOnline}
              latitude={coordsValid ? latNum : null}
              longitude={coordsValid ? lonNum : null}
              elevationM={Number.isFinite(parseFloat(elevationM)) ? parseFloat(elevationM) : null}
              district={district}
              strikeDeg={strikeDeg.trim() !== '' && Number.isFinite(parseFloat(strikeDeg)) ? parseFloat(strikeDeg) : null}
              dipDeg={dipDeg.trim() !== '' && Number.isFinite(parseFloat(dipDeg)) ? parseFloat(dipDeg) : null}
              existingRockType={rockType}
              onApply={handleApplyAiAnalysis}
              onOpenChapter={onOpenChapter}
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E5E9E8] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#E5E9E8] bg-white px-4 py-2 text-xs font-medium text-[#142F2E] hover:bg-[#F3F5F4] cursor-pointer"
            >
              {t.noteModal.cancel}
            </button>
            <button
              type="submit"
              disabled={photoCompressing}
              className="rounded-md bg-[#143A39] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F2D2C] disabled:opacity-50 cursor-pointer"
            >
              {t.noteModal.save}
            </button>
          </div>
        </form>
      </div>
      <PhotoLightbox
        src={photoPreviewOpen ? photoDataUrl : null}
        alt={title.trim() || t.noteModal.fieldPhotoTitle}
        caption={
          photoDataUrl
            ? `${Math.max(1, Math.round(estimateDataUrlBytes(photoDataUrl) / 1024))} KB · Offline JPEG`
            : undefined
        }
        onClose={() => setPhotoPreviewOpen(false)}
      />
    </div>
  );
}

