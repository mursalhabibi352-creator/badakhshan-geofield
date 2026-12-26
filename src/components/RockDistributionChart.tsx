import { useMemo, useState } from 'react';
import { PieChart } from 'lucide-react';
import type { IugsRockClass, LayerVisibility, PoiNote } from '../types/geo';
import { GEOLOGICAL_UNITS, MINERAL_DEPOSITS } from '../data/badakhshanGeo';
import { ATTACHED_PAPERS_DATA } from '../data/attachedPapersData';
import { useLanguage } from '../i18n/LanguageContext';
import { GEO_DATA_FA } from '../i18n/translations';

interface RockDistributionChartProps {
  pois: PoiNote[];
  onJumpToZone: (center: [number, number], zoom: number) => void;
  onChangeLayers: (patch: Partial<LayerVisibility>) => void;
}

type ChartDatasetMode = 'units' | 'samples';

interface ChartSlice {
  id: string;
  code: string;
  label: string;
  sublabel: string;
  value: number;
  pct: number;
  color: string;
  center: [number, number];
  zoom: number;
}

function computePolygonAreaKm2AndCentroid(coords: [number, number][]): {
  areaKm2: number;
  centroid: [number, number];
} {
  if (coords.length < 3) {
    return { areaKm2: 0, centroid: [36.95, 71.75] };
  }
  const avgLat = coords.reduce((sum, [lat]) => sum + lat, 0) / coords.length;
  const avgLon = coords.reduce((sum, [, lon]) => sum + lon, 0) / coords.length;
  const cosLat = Math.cos((avgLat * Math.PI) / 180);

  let twiceArea = 0;
  for (let i = 0; i < coords.length; i++) {
    const [lat1, lon1] = coords[i];
    const [lat2, lon2] = coords[(i + 1) % coords.length];
    const x1 = lon1 * 111.32 * cosLat;
    const y1 = lat1 * 110.57;
    const x2 = lon2 * 111.32 * cosLat;
    const y2 = lat2 * 110.57;
    twiceArea += x1 * y2 - x2 * y1;
  }
  return {
    areaKm2: Math.abs(twiceArea) * 0.5,
    centroid: [avgLat, avgLon],
  };
}

function classifyRockText(raw: string): IugsRockClass {
  const s = raw.toLowerCase();
  if (
    s.includes('pegmatite') ||
    s.includes('vein') ||
    s.includes('hydrothermal') ||
    s.includes('skarn') ||
    s.includes('breccia') ||
    s.includes('fault') ||
    s.includes('پگماتیت') ||
    s.includes('رگه')
  ) {
    return 'vein_hydrothermal';
  }
  if (
    s.includes('granite') ||
    s.includes('granitoid') ||
    s.includes('granodiorite') ||
    s.includes('diorite') ||
    s.includes('gabbro') ||
    s.includes('pluton') ||
    s.includes('intrus') ||
    s.includes('tonalite') ||
    s.includes('syenite') ||
    s.includes('گرانیت')
  ) {
    return 'plutonic_igneous';
  }
  if (
    s.includes('volcan') ||
    s.includes('andesit') ||
    s.includes('basalt') ||
    s.includes('rhyolit') ||
    s.includes('tuff') ||
    s.includes('آتشفشان') ||
    s.includes('آندزیت')
  ) {
    return 'volcanic_igneous';
  }
  if (
    s.includes('alluv') ||
    s.includes('placer') ||
    s.includes('gravel') ||
    s.includes('sand') ||
    s.includes('limestone') ||
    s.includes('conglomerate') ||
    s.includes('sediment') ||
    s.includes('silt') ||
    s.includes('loess') ||
    s.includes('dolostone') ||
    s.includes('آبرفت') ||
    s.includes('رسوب')
  ) {
    return 'sedimentary';
  }
  return 'metamorphic';
}

const CLASS_META: Record<
  IugsRockClass,
  {
    code: string;
    en: string;
    fa: string;
    subEn: string;
    subFa: string;
    color: string;
    center: [number, number];
    zoom: number;
  }
> = {
  metamorphic: {
    code: 'MET',
    en: 'Metamorphic',
    fa: 'دگرگونی (مرمر، گنیس، شیست)',
    subEn: 'Marble, gneiss, slate, schist',
    subFa: 'مرمر، گنیس، اسلیت و شیست',
    color: '#6B4E8E',
    center: [36.21, 70.79],
    zoom: 9,
  },
  plutonic_igneous: {
    code: 'PLU',
    en: 'Plutonic Igneous',
    fa: 'آذرین درونی (گرانیتوئید)',
    subEn: 'Granite, granodiorite, diorite',
    subFa: 'گرانیت، گرانودیوریت و دیوریت',
    color: '#C95A4B',
    center: [35.95, 70.85],
    zoom: 9,
  },
  vein_hydrothermal: {
    code: 'V/P',
    en: 'Vein & Pegmatite',
    fa: 'رگه‌ای و پگماتیتی',
    subEn: 'Li-Be pegmatites, quartz veins, skarn',
    subFa: 'پگماتیت‌ها، رگه‌های کوارتز و اسکارن',
    color: '#C89B3C',
    center: [36.12, 70.95],
    zoom: 9,
  },
  sedimentary: {
    code: 'SED',
    en: 'Sedimentary & Alluvial',
    fa: 'رسوبی و آبرفتی',
    subEn: 'Alluvial placer gravel, limestone',
    subFa: 'آبرفت‌های طلا‌دار و سنگ‌آهک',
    color: '#2E7D5B',
    center: [37.08, 70.42],
    zoom: 9,
  },
  volcanic_igneous: {
    code: 'VOL',
    en: 'Volcanic & Arc',
    fa: 'آذرین بیرونی (آتشفشانی)',
    subEn: 'Andesite, tuff, volcaniclastic',
    subFa: 'آندزیت، توف و آواری‌آتشفشانی',
    color: '#0284C7',
    center: [38.05, 70.78],
    zoom: 9,
  },
};

export function RockDistributionChart({
  pois,
  onJumpToZone,
  onChangeLayers,
}: RockDistributionChartProps) {
  const { locale } = useLanguage();
  const isFa = locale === 'fa';
  const [mode, setMode] = useState<ChartDatasetMode>('units');
  const [activeId, setActiveId] = useState<string | null>(null);

  const unitSlices = useMemo<ChartSlice[]>(() => {
    const measured = GEOLOGICAL_UNITS.map((unit) => {
      const { areaKm2, centroid } = computePolygonAreaKm2AndCentroid(unit.coordinates);
      const faUnit = isFa ? GEO_DATA_FA.geologyUnits[unit.id] : undefined;
      return {
        id: unit.id,
        code: unit.code,
        label: faUnit?.name ?? unit.name,
        sublabel: faUnit?.lithology ?? unit.lithology,
        value: Math.round(areaKm2),
        color: unit.color,
        center: centroid,
      };
    });
    const total = measured.reduce((sum, item) => sum + item.value, 0) || 1;
    return measured
      .sort((a, b) => b.value - a.value)
      .map((item) => ({
        ...item,
        pct: Math.round((item.value / total) * 1000) / 10,
        zoom: 9,
      }));
  }, [isFa]);

  const sampleSlices = useMemo<ChartSlice[]>(() => {
    const counts: Record<IugsRockClass, number> = {
      metamorphic: 0,
      plutonic_igneous: 0,
      vein_hydrothermal: 0,
      sedimentary: 0,
      volcanic_igneous: 0,
    };

    for (const note of pois) {
      if (note.iugsClass) {
        counts[note.iugsClass]++;
      } else {
        counts[classifyRockText(`${note.iugsRockName ?? ''} ${note.rockType}`)]++;
      }
    }

    for (const dep of MINERAL_DEPOSITS) {
      counts[classifyRockText(`${dep.hostRock} ${dep.commodity}`)]++;
    }

    for (const rec of ATTACHED_PAPERS_DATA.en.ch10.catalogRecords) {
      counts[classifyRockText(`${rec.hostRock} ${rec.minerals}`)]++;
    }

    const total = Object.values(counts).reduce((sum, n) => sum + n, 0) || 1;
    return (Object.keys(counts) as IugsRockClass[])
      .filter((k) => counts[k] > 0)
      .sort((a, b) => counts[b] - counts[a])
      .map((key) => {
        const meta = CLASS_META[key];
        return {
          id: key,
          code: meta.code,
          label: isFa ? meta.fa : meta.en,
          sublabel: isFa ? meta.subFa : meta.subEn,
          value: counts[key],
          pct: Math.round((counts[key] / total) * 1000) / 10,
          color: meta.color,
          center: meta.center,
          zoom: meta.zoom,
        };
      });
  }, [pois, isFa]);

  const slices = mode === 'units' ? unitSlices : sampleSlices;
  const totalValue = useMemo(
    () => slices.reduce((sum, s) => sum + s.value, 0),
    [slices]
  );

  const focusedSlice = slices.find((s) => s.id === activeId) ?? slices[0] ?? null;

  // Build SVG Donut arcs using strokeDasharray on a circle (r = 38, C ≈ 238.76)
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  return (
    <section
      className="border-t border-[#E5E9E8] pt-4"
      aria-label={isFa ? 'نمودار توزیع انواع سنگ بدخشان' : 'Badakhshan rock type distribution chart'}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-xs font-semibold text-[#142F2E]">
          <PieChart className="h-3.5 w-3.5 text-[#143A39]" />
          <span>{isFa ? 'توزیع درصدی سنگ‌ها' : 'Rock Type Distribution'}</span>
        </h2>

        <div className="inline-flex rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] p-0.5 text-[10.5px]">
          <button
            type="button"
            onClick={() => {
              setMode('units');
              setActiveId(null);
            }}
            className={`rounded-md px-2 py-0.5 font-semibold transition-colors cursor-pointer ${
              mode === 'units'
                ? 'bg-[#133432] text-white'
                : 'text-[#617372] hover:text-[#142F2E]'
            }`}
          >
            {isFa ? 'مساحت واحدها' : 'Map Area'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('samples');
              setActiveId(null);
            }}
            className={`rounded-md px-2 py-0.5 font-semibold transition-colors cursor-pointer ${
              mode === 'samples'
                ? 'bg-[#133432] text-white'
                : 'text-[#617372] hover:text-[#142F2E]'
            }`}
          >
            {isFa ? 'نمونه‌ها + USGS' : 'Samples'}
          </button>
        </div>
      </div>

      {/* Interactive Donut + Live Focus Readout Card */}
      <div className="mt-2.5 rounded-xl border border-[#E5E9E8] bg-[#FAFBFB] p-3">
        <div className="flex items-center gap-3">
          <div className="relative h-24 w-24 shrink-0">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="#E5E9E8"
                strokeWidth="13"
              />
              {slices.map((slice) => {
                const segLength = totalValue > 0 ? (slice.value / totalValue) * circumference : 0;
                const dashOffset = -runningOffset;
                runningOffset += segLength;
                const isSelected = focusedSlice?.id === slice.id;
                const isDimmed = Boolean(activeId && activeId !== slice.id);
                return (
                  <circle
                    key={slice.id}
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={isSelected ? 15.5 : 13}
                    strokeDasharray={`${Math.max(0, segLength - 1.2)} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    opacity={isDimmed ? 0.38 : 0.96}
                    className="transition-all duration-200 cursor-pointer"
                    onMouseEnter={() => setActiveId(slice.id)}
                    onMouseLeave={() => setActiveId(null)}
                    onClick={() => {
                      setActiveId(slice.id);
                      onChangeLayers({ showGeology: true });
                      onJumpToZone(slice.center, slice.zoom);
                    }}
                  />
                );
              })}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono ltr-nums text-sm font-extrabold leading-none text-[#133432]">
                {focusedSlice ? `${focusedSlice.pct.toFixed(1)}%` : '100%'}
              </span>
              <span className="mt-0.5 font-mono ltr-nums text-[9.5px] font-semibold text-[#617372]">
                {focusedSlice?.code ?? ''}
              </span>
            </div>
          </div>

          {focusedSlice ? (
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: focusedSlice.color }}
                />
                <span className="truncate text-xs font-bold text-[#142F2E]">
                  {focusedSlice.label}
                </span>
              </div>
              <p className="text-[11px] leading-snug text-[#617372] line-clamp-2">
                {focusedSlice.sublabel}
              </p>
              <div className="font-mono ltr-nums text-[10.5px] font-semibold text-[#133432]">
                {mode === 'units'
                  ? `~${focusedSlice.value.toLocaleString()} km² · ${focusedSlice.pct}%`
                  : `${focusedSlice.value} ${isFa ? 'مورد شناسایی‌شده' : 'sites'} · ${focusedSlice.pct}%`}
              </div>
            </div>
          ) : null}
        </div>

        {/* Interactive Percentage Breakdown Bars (click to fly to unit/sector on map) */}
        <div className="mt-3 space-y-1.5">
          {slices.map((slice) => {
            const isSelected = activeId === slice.id;
            return (
              <button
                key={slice.id}
                type="button"
                onMouseEnter={() => setActiveId(slice.id)}
                onMouseLeave={() => setActiveId(null)}
                onClick={() => {
                  setActiveId(slice.id);
                  onChangeLayers({ showGeology: true });
                  onJumpToZone(slice.center, slice.zoom);
                }}
                className={`w-full rounded-lg border px-2 py-1.5 text-start transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#143A39]/40 bg-white shadow-2xs'
                    : 'border-transparent bg-transparent hover:border-[#E5E9E8] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="truncate font-medium text-[#142F2E]">
                      {slice.label}
                    </span>
                  </span>
                  <span className="font-mono ltr-nums shrink-0 font-semibold text-[#133432]">
                    {slice.pct.toFixed(1)}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E9E8]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(3, slice.pct)}%`,
                      backgroundColor: slice.color,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        <p className="mt-2 text-[10px] text-[#758685]">
          {isFa
            ? 'روی هر بخش نمودار یا نوار کلیک کنید تا نقشه به همان زون سنگی منتقل شود.'
            : 'Hover to inspect percentages or click any slice/bar to fly the map to that rock zone.'}
        </p>
      </div>
    </section>
  );
}
