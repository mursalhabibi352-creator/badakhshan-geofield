import { Eye, Layers, Navigation } from 'lucide-react';
import type { BaseLayerId, LayerVisibility, PoiNote } from '../types/geo';
import { DISTRICT_ZONES, GEOLOGICAL_UNITS } from '../data/badakhshanGeo';
import { useLanguage } from '../i18n/LanguageContext';
import { GEO_DATA_FA } from '../i18n/translations';
import { RockDistributionChart } from './RockDistributionChart';

interface LayersPanelProps {
  layers: LayerVisibility;
  pois?: PoiNote[];
  onChangeLayers: (patch: Partial<LayerVisibility>) => void;
  onJumpToZone: (center: [number, number], zoom: number) => void;
}

const BASE_LAYER_IDS: BaseLayerId[] = ['diagram', 'satellite', 'topo', 'relief', 'osm'];

const OVERLAY_KEYS = [
  'showGeology',
  'showFaults',
  'showMinerals',
  'showUsgsOccurrences',
  'showContoursOverlay',
  'showProvinceBoundary',
  'showRivers',
  'showPeaks',
  'showPois',
  'showTracks',
] as const;

export function LayersPanel({
  layers,
  pois = [],
  onChangeLayers,
  onJumpToZone,
}: LayersPanelProps) {
  const { locale, t } = useLanguage();
  const isFa = locale === 'fa';

  const applyPreset = (preset: 'geology' | 'clean' | 'survey') => {
    const showBorder = layers.baseLayer !== 'diagram';
    if (preset === 'geology') {
      onChangeLayers({
        showGeology: true,
        showFaults: true,
        showMinerals: true,
        showUsgsOccurrences: false,
        showRivers: true,
        showPeaks: true,
        showPois: true,
        showTracks: true,
        showProvinceBoundary: showBorder,
        geologyOpacity: 0.24,
      });
    } else if (preset === 'clean') {
      onChangeLayers({
        showGeology: false,
        showFaults: false,
        showMinerals: false,
        showUsgsOccurrences: false,
        showContoursOverlay: false,
        showRivers: true,
        showPeaks: true,
        showPois: true,
        showTracks: true,
        showProvinceBoundary: showBorder,
      });
    } else {
      onChangeLayers({
        showGeology: true,
        showFaults: true,
        showMinerals: true,
        showUsgsOccurrences: true,
        showRivers: true,
        showPeaks: true,
        showPois: true,
        showTracks: true,
        showProvinceBoundary: showBorder,
        geologyOpacity: 0.22,
      });
    }
  };

  return (
    <div className="space-y-5 p-4">
      {/* Map View Presets */}
      <section>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#142F2E]">
          <Eye className="h-3.5 w-3.5 text-[#143A39]" />
          <span>{isFa ? 'چیدمان سریع نقشه' : 'Map View Presets'}</span>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => applyPreset('geology')}
            className="rounded-lg border border-[#E5E9E8] bg-[#FAFBFB] px-2 py-1.5 text-[11px] font-medium text-[#142F2E] hover:border-[#143A39]/35 hover:bg-[#143A39]/6 transition-colors cursor-pointer"
          >
            {isFa ? 'متعادل' : 'Balanced'}
          </button>
          <button
            type="button"
            onClick={() => applyPreset('survey')}
            className="rounded-lg border border-[#E5E9E8] bg-[#FAFBFB] px-2 py-1.5 text-[11px] font-medium text-[#142F2E] hover:border-[#143A39]/35 hover:bg-[#143A39]/6 transition-colors cursor-pointer"
          >
            {isFa ? 'کامل علمی' : 'Full Survey'}
          </button>
          <button
            type="button"
            onClick={() => applyPreset('clean')}
            className="rounded-lg border border-[#E5E9E8] bg-[#FAFBFB] px-2 py-1.5 text-[11px] font-medium text-[#142F2E] hover:border-[#143A39]/35 hover:bg-[#143A39]/6 transition-colors cursor-pointer"
          >
            {isFa ? 'خلوت / پایه' : 'Clean Terrain'}
          </button>
        </div>
      </section>

      {/* Base Imagery */}
      <section className="border-t border-[#E5E9E8] pt-4">
        <h2 className="text-xs font-semibold text-[#142F2E]">{t.layersPanel.baseImagery}</h2>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {BASE_LAYER_IDS.map((id) => {
            const active = layers.baseLayer === id;
            const info = t.layersPanel.baseLayers[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeLayers({ baseLayer: id })}
                aria-pressed={active}
                className={`rounded-lg border px-2.5 py-2 text-start transition-colors cursor-pointer ${
                  active
                    ? 'border-[#143A39] bg-[#143A39]/8 text-[#133432]'
                    : 'border-[#E5E9E8] bg-white text-[#617372] hover:bg-[#F6F7F6] hover:text-[#142F2E]'
                }`}
              >
                <div className="text-xs font-semibold leading-tight">{info.label}</div>
                <div className="mt-0.5 text-[11px] text-[#617372] leading-tight">{info.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Geological Overlays */}
      <section className="border-t border-[#E5E9E8] pt-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-xs font-semibold text-[#142F2E]">
            <Layers className="h-3.5 w-3.5 text-[#143A39]" />
            <span>{t.layersPanel.overlaysTitle}</span>
          </h2>
        </div>
        <div className="mt-2.5 divide-y divide-[#F3F5F4] rounded-lg border border-[#E5E9E8] bg-[#FAFBFB] px-2.5">
          {OVERLAY_KEYS.map((key) => (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between gap-3 py-2 text-xs text-[#142F2E]"
            >
              <span className="leading-snug">{t.layersPanel.overlays[key]}</span>
              <input
                type="checkbox"
                checked={Boolean(layers[key])}
                onChange={(e) => onChangeLayers({ [key]: e.target.checked })}
                className="h-4 w-4 shrink-0 rounded border-[#D5DEDC] accent-[#143A39] cursor-pointer"
              />
            </label>
          ))}
        </div>

        {/* Opacity Controls */}
        <div className="mt-4 space-y-3 border-t border-[#F0F3F2] pt-3">
          <div>
            <div className="flex items-center justify-between text-[11px]">
              <label htmlFor="geology-opacity" className="font-medium text-[#142F2E]">
                {t.layersPanel.geologyOpacity}
              </label>
              <span className="font-mono ltr-nums tabular-nums text-[#617372]">
                {Math.round(layers.geologyOpacity * 100)}%
              </span>
            </div>
            <input
              id="geology-opacity"
              type="range"
              min={0.1}
              max={0.85}
              step={0.05}
              value={layers.geologyOpacity}
              onChange={(e) => onChangeLayers({ geologyOpacity: parseFloat(e.target.value) })}
              className="mt-1.5 w-full accent-[#143A39] cursor-pointer"
            />
          </div>

          {layers.showContoursOverlay ? (
            <div>
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="contour-opacity" className="font-medium text-[#142F2E]">
                  {t.layersPanel.contourOpacity}
                </label>
                <span className="font-mono ltr-nums tabular-nums text-[#617372]">
                  {Math.round(layers.topoOverlayOpacity * 100)}%
                </span>
              </div>
              <input
                id="contour-opacity"
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={layers.topoOverlayOpacity}
                onChange={(e) => onChangeLayers({ topoOverlayOpacity: parseFloat(e.target.value) })}
                className="mt-1.5 w-full accent-[#143A39] cursor-pointer"
              />
            </div>
          ) : null}
        </div>
      </section>

      {/* Interactive Rock Type Distribution Chart */}
      <RockDistributionChart
        pois={pois}
        onJumpToZone={onJumpToZone}
        onChangeLayers={onChangeLayers}
      />

      {/* Stratigraphic Reference */}
      <section className="border-t border-[#E5E9E8] pt-4">
        <h2 className="text-xs font-semibold text-[#142F2E]">{t.layersPanel.lithostratKey}</h2>
        <ul className="mt-2.5 space-y-2">
          {GEOLOGICAL_UNITS.map((unit) => {
            const faUnit = locale === 'fa' ? GEO_DATA_FA.geologyUnits[unit.id] : null;
            return (
              <li key={unit.id} className="flex items-start gap-2.5 text-[11px]">
                <span
                  className="mt-0.5 h-3 w-3 shrink-0 rounded-[2px] border border-[#142F2E]/20"
                  style={{ backgroundColor: unit.color }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono ltr-nums font-medium text-[#142F2E]">{unit.code}</span>
                    <span className="text-[#809190]">·</span>
                    <span className="truncate font-medium text-[#142F2E]">
                      {faUnit?.name ?? unit.name}
                    </span>
                  </div>
                  <div className="text-[#617372] truncate">
                    {faUnit?.age ?? unit.age} — {faUnit?.lithology ?? unit.lithology}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Quick Sector Navigation */}
      <section className="border-t border-[#E5E9E8] pt-4">
        <h2 className="text-xs font-semibold text-[#142F2E]">{t.layersPanel.fieldSectors}</h2>
        <div className="mt-2.5 divide-y divide-[#F0F3F2] border border-[#E5E9E8] rounded-lg overflow-hidden">
          {DISTRICT_ZONES.map((zone) => {
            const faZone = locale === 'fa' ? GEO_DATA_FA.districtZones[zone.id] : null;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => onJumpToZone(zone.center, zone.zoom)}
                className="flex w-full items-center justify-between gap-2 bg-white px-3 py-2 text-start hover:bg-[#F6F7F6] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-[#142F2E]">
                    {faZone?.name ?? zone.name}
                  </div>
                  <div className="truncate text-[11px] text-[#617372]">
                    {faZone?.focus ?? zone.focus}
                  </div>
                </div>
                <Navigation className="h-3.5 w-3.5 shrink-0 text-[#809190]" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
