import { useEffect, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  Play,
  Radio,
  Square,
  Trash2,
} from 'lucide-react';
import type { ExpeditionTrack, GpsPoint } from '../types/geo';
import { SIMULATION_ROUTES } from '../data/badakhshanGeo';
import {
  bearingToCardinal,
  computeTrackStats,
  downloadTextFile,
  exportTrackToGeoJSON,
  formatDuration,
} from '../utils/geoMath';
import { useLanguage } from '../i18n/LanguageContext';
import { GEO_DATA_FA } from '../i18n/translations';

interface TracksPanelProps {
  isTracking: boolean;
  isSimulating: boolean;
  gpsError: string | null;
  currentGps: GpsPoint | null;
  activePoints: GpsPoint[];
  savedTracks: ExpeditionTrack[];
  onStartLiveGps: () => void;
  onStartSimulation: (routeId: string) => void;
  onStopAndSaveTrack: (trackName: string) => void;
  onCancelTracking: () => void;
  onToggleTrackVisibility: (id: string) => void;
  onDeleteTrack: (id: string) => void;
  onDropNoteAtGps: () => void;
}

function ElevationSparkline({ points }: { points: GpsPoint[] }) {
  const { t } = useLanguage();
  if (points.length < 2) {
    return (
      <div className="flex h-20 items-center justify-center rounded-lg border border-dashed border-[#D5DEDC] bg-[#F6F7F6] text-[11px] text-[#809190]">
        {t.tracksPanel.recordTwoFixes}
      </div>
    );
  }
  const w = 280;
  const h = 76;
  const pad = 6;
  const elevs = points.map((p) => p.elev);
  const minE = Math.min(...elevs);
  const maxE = Math.max(...elevs);
  const range = Math.max(20, maxE - minE);

  const path = points
    .map((p, i) => {
      const x = pad + (i / (points.length - 1)) * (w - pad * 2);
      const y = h - pad - ((p.elev - minE) / range) * (h - pad * 2);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const fillPath = `${path} L${w - pad},${h - pad} L${pad},${h - pad} Z`;

  return (
    <div className="rounded-lg border border-[#E5E9E8] bg-white p-2">
      <div className="flex items-center justify-between text-[10px] font-mono text-[#617372]">
        <span>
          {t.tracksPanel.min}{' '}
          <span className="ltr-nums">
            {Math.round(minE)} {t.tracksPanel.m}
          </span>
        </span>
        <span className="font-sans">{t.tracksPanel.elevationProfile}</span>
        <span>
          {t.tracksPanel.max}{' '}
          <span className="ltr-nums">
            {Math.round(maxE)} {t.tracksPanel.m}
          </span>
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="mt-1 h-16 w-full" preserveAspectRatio="none">
        <path d={fillPath} fill="rgba(20,58,57,0.14)" />
        <path d={path} fill="none" stroke="#143A39" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function TracksPanel({
  isTracking,
  isSimulating,
  gpsError,
  currentGps,
  activePoints,
  savedTracks,
  onStartLiveGps,
  onStartSimulation,
  onStopAndSaveTrack,
  onCancelTracking,
  onToggleTrackVisibility,
  onDeleteTrack,
  onDropNoteAtGps,
}: TracksPanelProps) {
  const { locale, t } = useLanguage();
  const [selectedRouteId, setSelectedRouteId] = useState(SIMULATION_ROUTES[0].id);
  const [trackName, setTrackName] = useState(t.tracksPanel.defaultTrackName);

  useEffect(() => {
    setTrackName((prev) => {
      if (
        prev === 'Badakhshan Field Traverse' ||
        prev === 'پیمایش میدانی بدخشان'
      ) {
        return t.tracksPanel.defaultTrackName;
      }
      return prev;
    });
  }, [t.tracksPanel.defaultTrackName]);

  const stats = computeTrackStats(activePoints);

  return (
    <div className="space-y-5 p-4">
      {/* Live GPS Controls */}
      <section>
        <h2 className="text-xs font-semibold text-[#142F2E]">{t.tracksPanel.title}</h2>
        <p className="mt-1 text-[11px] text-[#617372] leading-relaxed">
          {t.tracksPanel.subtitle}
        </p>

        {!isTracking ? (
          <div className="mt-3 space-y-2.5">
            <button
              type="button"
              onClick={onStartLiveGps}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#143A39] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0F2D2C] cursor-pointer transition-colors"
            >
              <Radio className="h-3.5 w-3.5" />
              <span>{t.tracksPanel.startLiveGps}</span>
            </button>

            <div className="border-t border-[#F0F3F2] pt-3">
              <label htmlFor="sim-route-select" className="block text-[11px] font-medium text-[#142F2E]">
                {t.tracksPanel.previewRouteLabel}
              </label>
              <div className="mt-1.5 flex gap-2">
                <select
                  id="sim-route-select"
                  value={selectedRouteId}
                  onChange={(e) => setSelectedRouteId(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-[#E5E9E8] bg-white px-2 py-1.5 text-xs text-[#142F2E] focus:border-[#143A39] focus:outline-none"
                >
                  {SIMULATION_ROUTES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {locale === 'fa' ? GEO_DATA_FA.simulationRoutes[r.id]?.name ?? r.name : r.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const route = SIMULATION_ROUTES.find((r) => r.id === selectedRouteId);
                    if (route) {
                      setTrackName(
                        locale === 'fa'
                          ? GEO_DATA_FA.simulationRoutes[route.id]?.name ?? route.name
                          : route.name
                      );
                    }
                    onStartSimulation(selectedRouteId);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E5E9E8] bg-white px-3 py-1.5 text-xs font-medium text-[#142F2E] hover:bg-[#F6F7F6] cursor-pointer whitespace-nowrap"
                >
                  <Play className="h-3 w-3 text-[#143A39]" />
                  <span>{t.tracksPanel.simulate}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-3 space-y-3 rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#142F2E]">
                {isSimulating ? t.tracksPanel.simulatingTrek : t.tracksPanel.recordingLiveGps}
              </span>
              <span className="font-mono tabular-nums text-[#9A721E] font-medium">
                {t.tracksPanel.fixes(activePoints.length)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="border-t border-[#E5E9E8] pt-1.5">
                <div className="text-[11px] text-[#617372]">{t.tracksPanel.distance}</div>
                <div className="font-mono ltr-nums text-sm font-semibold tabular-nums text-[#142F2E]">
                  {stats.distanceKm.toFixed(2)} {t.tracksPanel.km}
                </div>
              </div>
              <div className="border-t border-[#E5E9E8] pt-1.5">
                <div className="text-[11px] text-[#617372]">{t.tracksPanel.elevation}</div>
                <div className="font-mono ltr-nums text-sm font-semibold tabular-nums text-[#142F2E]">
                  {currentGps ? `${Math.round(currentGps.elev)} ${t.tracksPanel.m}` : '—'}
                </div>
              </div>
              <div className="border-t border-[#E5E9E8] pt-1.5">
                <div className="text-[11px] text-[#617372]">{t.tracksPanel.gainLoss}</div>
                <div className="font-mono ltr-nums text-xs font-medium tabular-nums text-[#142F2E]">
                  +{stats.elevationGainM}m / -{stats.elevationLossM}m
                </div>
              </div>
              <div className="border-t border-[#E5E9E8] pt-1.5">
                <div className="text-[11px] text-[#617372]">{t.tracksPanel.bearingAcc}</div>
                <div className="font-mono text-xs font-medium tabular-nums text-[#142F2E]">
                  {currentGps?.heading !== null && currentGps?.heading !== undefined
                    ? `${Math.round(currentGps.heading)}° ${t.cardinals[bearingToCardinal(currentGps.heading)] ?? bearingToCardinal(currentGps.heading)}`
                    : '—'}{' '}
                  <span className="ltr-nums">
                    {currentGps ? `±${Math.round(currentGps.acc)}m` : ''}
                  </span>
                </div>
              </div>
            </div>

            <ElevationSparkline points={activePoints} />

            <button
              type="button"
              onClick={onDropNoteAtGps}
              className="w-full rounded-lg border border-[#C89B3C]/45 bg-[#C89B3C]/12 px-3 py-1.5 text-xs font-semibold text-[#133432] hover:bg-[#C89B3C]/22 cursor-pointer transition-colors"
            >
              {t.tracksPanel.dropWaypointAtGps}
            </button>

            <div className="space-y-2 border-t border-[#E5E9E8] pt-2">
              <input
                type="text"
                value={trackName}
                onChange={(e) => setTrackName(e.target.value)}
                aria-label={t.tracksPanel.trackNameAria}
                maxLength={120}
                placeholder={t.tracksPanel.trackNamePlaceholder}
                className="w-full rounded-lg border border-[#E5E9E8] bg-white px-2.5 py-1.5 text-xs text-[#142F2E] focus:border-[#143A39] focus:outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onStopAndSaveTrack(trackName.trim() || t.toasts.defaultExpeditionTrack)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#133432] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1B4543] cursor-pointer"
                >
                  <Square className="h-3 w-3" />
                  <span>{t.tracksPanel.stopAndSave}</span>
                </button>
                <button
                  type="button"
                  onClick={onCancelTracking}
                  className="rounded-lg border border-[#E5E9E8] bg-white px-3 py-1.5 text-xs font-medium text-[#617372] hover:bg-[#F3F5F4] cursor-pointer"
                >
                  {t.tracksPanel.discard}
                </button>
              </div>
            </div>
          </div>
        )}

        {gpsError ? (
          <p className="mt-2 rounded-lg border border-[#C89B3C]/35 bg-[#C89B3C]/10 p-2 text-[11px] text-[#7A5913]">
            {gpsError}
          </p>
        ) : null}
      </section>

      {/* Saved Tracks */}
      <section className="border-t border-[#E5E9E8] pt-4">
        <h2 className="text-xs font-semibold text-[#142F2E]">
          {t.tracksPanel.savedTracks}{' '}
          <span className="font-mono ltr-nums font-normal text-[#617372] tabular-nums">
            ({savedTracks.length})
          </span>
        </h2>

        {savedTracks.length === 0 ? (
          <p className="mt-2 text-xs text-[#617372]">{t.tracksPanel.noSavedTracks}</p>
        ) : (
          <ul className="mt-2.5 divide-y divide-[#E5E9E8] border border-[#E5E9E8] rounded-lg overflow-hidden">
            {savedTracks.map((track) => (
              <li key={track.id} className="bg-white p-3 hover:bg-[#F6F7F6] transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[#142F2E]">{track.name}</div>
                    <div className="mt-0.5 text-[11px] font-mono ltr-nums tabular-nums text-[#617372]">
                      {track.distanceKm.toFixed(2)} km · +{track.elevationGainM}m ·{' '}
                      {formatDuration(track.durationSec)}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#809190]">
                      {t.tracksPanel.points(track.points.length)} ·{' '}
                      {t.syncStates[track.syncStatus] ?? t.syncStates.local}
                    </div>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-3 text-[11px]">
                  <button
                    type="button"
                    onClick={() => onToggleTrackVisibility(track.id)}
                    aria-label={
                      track.visible
                        ? t.tracksPanel.hideAria(track.name)
                        : t.tracksPanel.showAria(track.name)
                    }
                    className="inline-flex items-center gap-1 font-medium text-[#142F2E] hover:text-[#143A39] cursor-pointer"
                  >
                    {track.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                    <span>{track.visible ? t.tracksPanel.visible : t.tracksPanel.hidden}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${track.name.replace(/\s+/g, '-').toLowerCase()}.geojson`,
                        exportTrackToGeoJSON(track),
                        'application/geo+json'
                      )
                    }
                    className="inline-flex items-center gap-1 font-semibold text-[#143A39] hover:underline cursor-pointer"
                  >
                    <Download className="h-3 w-3" />
                    <span>{t.tracksPanel.geojson}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTrack(track.id)}
                    aria-label={t.tracksPanel.deleteAria(track.name)}
                    className="ms-auto inline-flex items-center gap-1 font-medium text-[#9E3F33] hover:text-[#7D3127] cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>{t.tracksPanel.delete}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

