import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Compass,
  Crosshair,
  Gem,
  Layers,
  LocateFixed,
  MapPin,
  Maximize2,
  Minus,
  Mountain,
  Plus,
  X,
} from 'lucide-react';
import type {
  BaseLayerId,
  ExpeditionTrack,
  GpsPoint,
  LayerVisibility,
  PoiNote,
} from '../types/geo';
import {
  BADAKHSHAN_BOUNDARY,
  BADAKHSHAN_BOUNDS,
  FAULT_LINES,
  GEOLOGICAL_UNITS,
  MINERAL_DEPOSITS,
  PEAKS_AND_TOWNS,
  RIVERS,
} from '../data/badakhshanGeo';
import {
  createContourOverlayLayer,
  createOfflineCachedLayer,
} from '../map/OfflineTileLayer';
import {
  estimateBadakhshanElevation,
  formatDMS,
  latLonToUTM,
  POI_CATEGORY_COLORS,
  pointInPolygon,
} from '../utils/geoMath';
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatMineralSummaryLocalized,
  GEO_DATA_FA,
  localizeSeedNote,
  translateRockName,
} from '../i18n/translations';
import { ATTACHED_PAPERS_DATA } from '../data/attachedPapersData';
import {
  parseUsgsRecordCoords,
  USGS_CATEGORY_COLORS,
  USGS_CATEGORY_SHORT_CODES,
} from '../utils/usgsMapLinks';

interface MapViewportProps {
  layers: LayerVisibility;
  onChangeLayers?: (patch: Partial<LayerVisibility>) => void;
  pois: PoiNote[];
  savedTracks: ExpeditionTrack[];
  activeTrackPoints: GpsPoint[];
  currentGps: GpsPoint | null;
  dropMode: boolean;
  onToggleDropMode: () => void;
  onMapClickForNote: (lat: number, lon: number) => void;
  onSelectNote: (note: PoiNote) => void;
  onOpenUsgsInBook?: (recordName: string, category: string) => void;
  onOpen3DAtlas?: () => void;
  onFocusNotesTab?: () => void;
  onViewPhoto?: (src: string, title: string) => void;
  onLocateGps: () => void;
  flyToTarget: { center: [number, number]; zoom: number; nonce: number } | null;
  simulateOffline: boolean;
  onCacheUpdated: () => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const BASE_TABS: { id: BaseLayerId; en: string; fa: string }[] = [
  { id: 'diagram', en: 'Diagram', fa: 'دیاگرام' },
  { id: 'satellite', en: 'Satellite', fa: 'ماهواره' },
  { id: 'topo', en: 'Topo', fa: 'توپو' },
  { id: 'relief', en: 'Relief', fa: 'برجسته' },
];

const QUICK_OVERLAYS: {
  key: 'showGeology' | 'showFaults' | 'showUsgsOccurrences' | 'showPois' | 'showTracks';
  en: string;
  fa: string;
}[] = [
  { key: 'showGeology', en: 'Geology', fa: 'سنگ‌شناسی' },
  { key: 'showFaults', en: 'Faults', fa: 'گسل‌ها' },
  { key: 'showUsgsOccurrences', en: 'USGS', fa: 'USGS' },
  { key: 'showPois', en: 'Notes', fa: 'یادداشت' },
  { key: 'showTracks', en: 'Tracks', fa: 'مسیرها' },
];

const FIT_OPTIONS: L.FitBoundsOptions = {
  paddingTopLeft: [36, 118],
  paddingBottomRight: [36, 112],
};

function getDepositPinColor(commodity: string): string {
  const c = commodity.toLowerCase();
  if (c.includes('lapis') || c.includes('لاجورد')) return '#0284C7';
  if (c.includes('ruby') || c.includes('spinel') || c.includes('یاقوت')) return '#DC2626';
  if (c.includes('gold') || c.includes('طلا')) return '#C89B3C';
  if (c.includes('lithium') || c.includes('tourmaline') || c.includes('لیتیوم')) return '#7C3AED';
  if (c.includes('beryl') || c.includes('emerald') || c.includes('بریل')) return '#2E7D5B';
  return '#143A39';
}

export function MapViewport({
  layers,
  onChangeLayers,
  pois,
  savedTracks,
  activeTrackPoints,
  currentGps,
  dropMode,
  onToggleDropMode,
  onMapClickForNote,
  onSelectNote,
  onOpenUsgsInBook,
  onOpen3DAtlas,
  onFocusNotesTab,
  onViewPhoto,
  onLocateGps,
  flyToTarget,
  simulateOffline,
  onCacheUpdated,
}: MapViewportProps) {
  const { locale, isRtl, t } = useLanguage();
  const isFa = locale === 'fa';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const scaleControlRef = useRef<L.Control.Scale | null>(null);
  const baseLayerRef = useRef<L.GridLayer | null>(null);
  const contourLayerRef = useRef<L.GridLayer | null>(null);
  const boundaryLayerRef = useRef<L.LayerGroup | null>(null);
  const geologyLayerRef = useRef<L.LayerGroup | null>(null);
  const faultsLayerRef = useRef<L.LayerGroup | null>(null);
  const riversLayerRef = useRef<L.LayerGroup | null>(null);
  const mineralsLayerRef = useRef<L.LayerGroup | null>(null);
  const usgsLayerRef = useRef<L.LayerGroup | null>(null);
  const peaksLayerRef = useRef<L.LayerGroup | null>(null);
  const tracksLayerRef = useRef<L.LayerGroup | null>(null);
  const poisLayerRef = useRef<L.LayerGroup | null>(null);
  const gpsLayerRef = useRef<L.LayerGroup | null>(null);

  const simulateOfflineRef = useRef(simulateOffline);
  simulateOfflineRef.current = simulateOffline;

  const dropModeRef = useRef(dropMode);
  dropModeRef.current = dropMode;

  const onMapClickForNoteRef = useRef(onMapClickForNote);
  onMapClickForNoteRef.current = onMapClickForNote;

  const onSelectNoteRef = useRef(onSelectNote);
  onSelectNoteRef.current = onSelectNote;

  const onOpenUsgsInBookRef = useRef(onOpenUsgsInBook);
  onOpenUsgsInBookRef.current = onOpenUsgsInBook;

  const onViewPhotoRef = useRef(onViewPhoto);
  onViewPhotoRef.current = onViewPhoto;

  const onCacheUpdatedRef = useRef(onCacheUpdated);
  onCacheUpdatedRef.current = onCacheUpdated;

  const [cursorCoords, setCursorCoords] = useState<{
    lat: number;
    lon: number;
    elev: number;
    inside: boolean;
  }>({
    lat: 36.95,
    lon: 71.75,
    elev: estimateBadakhshanElevation(36.95, 71.75),
    inside: true,
  });
  const [zoomLevel, setZoomLevel] = useState(8);
  const [legendOpen, setLegendOpen] = useState(false);

  const showSecondaryPeaks = zoomLevel >= 9;
  const expandUsgsBadges = zoomLevel >= 10;
  const isDiagram = layers.baseLayer === 'diagram';

  // Initialize Leaflet map centered strictly on Badakhshan Province
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [36.95, 71.75],
      zoom: 8,
      minZoom: 7,
      maxZoom: 16,
      zoomControl: false,
      attributionControl: false,
      maxBounds: [
        [34.9, 69.2],
        [39.1, 75.7],
      ],
      maxBoundsViscosity: 0.9,
    });

    // Dedicated high-priority mask pane above geology polygons & rivers so external provinces NEVER bleed through
    const maskPane = map.createPane('provinceMaskPane');
    maskPane.style.zIndex = '430';
    maskPane.style.pointerEvents = 'none';

    map.fitBounds(BADAKHSHAN_BOUNDS, FIT_OPTIONS);
    scaleControlRef.current = L.control
      .scale({ imperial: false, metric: true, position: 'bottomleft' })
      .addTo(map);

    geologyLayerRef.current = L.layerGroup().addTo(map);
    riversLayerRef.current = L.layerGroup().addTo(map);
    faultsLayerRef.current = L.layerGroup().addTo(map);
    boundaryLayerRef.current = L.layerGroup().addTo(map);
    peaksLayerRef.current = L.layerGroup().addTo(map);
    mineralsLayerRef.current = L.layerGroup().addTo(map);
    usgsLayerRef.current = L.layerGroup().addTo(map);
    tracksLayerRef.current = L.layerGroup().addTo(map);
    poisLayerRef.current = L.layerGroup().addTo(map);
    gpsLayerRef.current = L.layerGroup().addTo(map);

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      setCursorCoords({
        lat,
        lon: lng,
        elev: estimateBadakhshanElevation(lat, lng),
        inside: pointInPolygon(lat, lng, BADAKHSHAN_BOUNDARY),
      });
    });

    map.on('zoomend', () => {
      setZoomLevel(map.getZoom());
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (dropModeRef.current) {
        onMapClickForNoteRef.current(e.latlng.lat, e.latlng.lng);
      }
    });

    mapRef.current = map;
    setZoomLevel(map.getZoom());

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (scaleControlRef.current) {
      scaleControlRef.current.setPosition(isRtl ? 'bottomright' : 'bottomleft');
    }
  }, [isRtl]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (dropMode) el.classList.add('drop-mode');
    else el.classList.remove('drop-mode');
  }, [dropMode]);

  // Swap base layer (Diagram dot-matrix / Satellite / Topo / Relief)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }

    const tileLayer = createOfflineCachedLayer({
      source: layers.baseLayer,
      isOfflineSimulated: () => simulateOfflineRef.current,
      onTileSaved: () => onCacheUpdatedRef.current(),
      maxZoom: 16,
      minZoom: 7,
      pane: 'tilePane',
    });
    tileLayer.addTo(map);
    baseLayerRef.current = tileLayer;
  }, [layers.baseLayer, simulateOffline]);

  // Optional contour overlay (only outside diagram or when user enables it)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (contourLayerRef.current) {
      map.removeLayer(contourLayerRef.current);
      contourLayerRef.current = null;
    }

    if (layers.showContoursOverlay) {
      const overlay = createContourOverlayLayer({
        opacity: layers.topoOverlayOpacity,
        maxZoom: 16,
        minZoom: 7,
        zIndex: 250,
      });
      overlay.addTo(map);
      contourLayerRef.current = overlay;
    }
  }, [layers.showContoursOverlay, layers.topoOverlayOpacity]);

  // Complete 100% opaque exterior mask outside Badakhshan so ONLY Badakhshan is ever displayed
  useEffect(() => {
    const group = boundaryLayerRef.current;
    if (!group) return;
    group.clearLayers();

    const worldOuter: [number, number][] = [
      [20, 50],
      [50, 50],
      [50, 90],
      [20, 90],
    ];

    // Completely hide surrounding provinces/countries in #F6F7F6 studio alabaster
    L.polygon([worldOuter, BADAKHSHAN_BOUNDARY], {
      pane: 'provinceMaskPane',
      stroke: false,
      fillColor: '#F6F7F6',
      fillOpacity: 1,
      fillRule: 'evenodd',
      interactive: false,
    }).addTo(group);

    if (layers.showProvinceBoundary && !isDiagram) {
      L.polygon(BADAKHSHAN_BOUNDARY, {
        pane: 'provinceMaskPane',
        color: layers.baseLayer === 'satellite' ? '#C89B3C' : '#133432',
        weight: 2.0,
        opacity: 0.92,
        fill: false,
        interactive: false,
      }).addTo(group);
    }
  }, [layers.showProvinceBoundary, layers.baseLayer, isDiagram]);

  // Geological formations overlay (clipped cleanly inside Badakhshan by provinceMaskPane)
  useEffect(() => {
    const group = geologyLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.showGeology) return;

    const effectiveOpacity = isDiagram
      ? zoomLevel >= 10
        ? Math.min(layers.geologyOpacity, 0.16)
        : Math.min(layers.geologyOpacity, 0.07)
      : layers.geologyOpacity;

    for (const unit of GEOLOGICAL_UNITS) {
      const loc = locale === 'fa' ? GEO_DATA_FA.geologyUnits[unit.id] : undefined;
      const name = loc?.name ?? unit.name;
      const age = loc?.age ?? unit.age;
      const lithology = loc?.lithology ?? unit.lithology;
      const description = loc?.description ?? unit.description;

      const poly = L.polygon(unit.coordinates, {
        stroke: !isDiagram,
        color: unit.color,
        weight: isDiagram ? 0 : 1.15,
        opacity: isDiagram ? 0 : Math.min(0.85, effectiveOpacity + 0.25),
        fillColor: unit.color,
        fillOpacity: effectiveOpacity,
      });
      poly.bindPopup(
        `<div class="text-[#142F2E]">
          <div class="bg-[#133432] px-3.5 py-2.5 text-white">
            <div class="flex items-center gap-1.5 text-[10.5px] font-mono text-[#C89B3C]">
              <span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${unit.color};border:1px solid rgba(255,255,255,0.4);"></span>
              <span class="ltr-nums">${escapeHtml(unit.code)}</span>
              <span class="text-[#7A9E9B]">·</span>
              <span class="text-[#CFE1DF] truncate">${escapeHtml(age)}</span>
            </div>
            <div class="mt-0.5 text-[13px] font-bold leading-snug">${escapeHtml(name)}</div>
          </div>
          <div class="px-3.5 py-2.5 space-y-1.5">
            <div class="text-xs text-[#142F2E]"><strong class="text-[#133432]">${escapeHtml(t.map.popupLithology)}:</strong> ${escapeHtml(lithology)}</div>
            <p class="text-[11.5px] leading-relaxed text-[#455857]">${escapeHtml(description)}</p>
          </div>
        </div>`
      );
      poly.addTo(group);
    }
  }, [layers.showGeology, layers.geologyOpacity, isDiagram, zoomLevel, locale, t.map.popupLithology]);

  // Fault lines overlay
  useEffect(() => {
    const group = faultsLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.showFaults) return;

    for (const fault of FAULT_LINES) {
      const loc = locale === 'fa' ? GEO_DATA_FA.faultLines[fault.id] : undefined;
      const faultName = loc?.name ?? fault.name;
      const faultDesc = loc?.description ?? fault.description;
      const faultTypeLabel = t.map.faultTypes[fault.faultType] ?? fault.faultType;

      const line = L.polyline(fault.coordinates, {
        color: isDiagram ? '#9E3F33' : '#B91C1C',
        weight: isDiagram ? 1.5 : 2.0,
        dashArray: fault.faultType === 'Thrust' ? '7 4' : '4 4',
        opacity: isDiagram ? 0.65 : 0.92,
      });
      line.bindTooltip(`${faultName} (${faultTypeLabel})`, { sticky: true });
      line.bindPopup(
        `<div class="text-[#142F2E]">
          <div class="bg-[#133432] px-3.5 py-2.5 text-white">
            <div class="text-[10.5px] font-mono text-[#F4B4AC]">${escapeHtml(faultTypeLabel)} · ${escapeHtml(t.map.popupStructure)}</div>
            <div class="mt-0.5 text-[13px] font-bold leading-snug">${escapeHtml(faultName)}</div>
          </div>
          <div class="px-3.5 py-2.5">
            <p class="text-[11.5px] leading-relaxed text-[#455857]">${escapeHtml(faultDesc)}</p>
          </div>
        </div>`
      );
      line.addTo(group);
    }
  }, [layers.showFaults, isDiagram, locale, t.map.faultTypes, t.map.popupStructure]);

  // Major Badakhshan rivers
  useEffect(() => {
    const group = riversLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.showRivers) return;

    for (const river of RIVERS) {
      const riverName = locale === 'fa' ? GEO_DATA_FA.rivers[river.id] ?? river.name : river.name;
      if (!isDiagram) {
        L.polyline(river.coordinates, {
          color: layers.baseLayer === 'satellite' ? '#0B1E1D' : '#ffffff',
          weight: 3.0,
          opacity: 0.45,
          interactive: false,
        }).addTo(group);
      }

      const line = L.polyline(river.coordinates, {
        color: isDiagram ? '#38BDF8' : '#0284C7',
        weight: isDiagram ? 1.4 : 1.8,
        opacity: isDiagram ? 0.55 : 0.88,
      });
      line.bindTooltip(riverName, { sticky: true });
      line.addTo(group);
    }
  }, [layers.showRivers, layers.baseLayer, isDiagram, locale]);

  // Clean zoom-tiered town & peak micro-labels inside Badakhshan
  useEffect(() => {
    const group = peaksLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.showPeaks) return;

    const isDarkBg = layers.baseLayer === 'satellite';
    const labelFont = isFa ? "'Vazirmatn',sans-serif" : "'Plus Jakarta Sans',sans-serif";
    const tagBg = isDarkBg ? 'rgba(11,30,29,0.78)' : 'rgba(255,255,255,0.88)';
    const tagText = isDarkBg ? '#F6F7F6' : '#142F2E';
    const tagBorder = isDarkBg ? 'rgba(255,255,255,0.18)' : 'rgba(19,52,50,0.14)';

    for (const feat of PEAKS_AND_TOWNS) {
      if (isDiagram && !showSecondaryPeaks) {
        // Keep diagram airy: show only major district hubs at provincial view
        if (!['fayzabad', 'jurm', 'ishkashim', 'khandud'].includes(feat.id)) continue;
      } else if (!showSecondaryPeaks && feat.type !== 'town' && feat.elevM < 6000) {
        continue;
      }

      const featName = isFa ? GEO_DATA_FA.peaksAndTowns[feat.id] ?? feat.name : feat.name;
      let iconHtml = '';
      if (feat.type === 'town') {
        iconHtml = `<div style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap;background:${tagBg};color:${tagText};border:1px solid ${tagBorder};border-radius:6px;padding:1.5px 6px;font-size:10px;font-weight:600;font-family:${labelFont};box-shadow:0 2px 6px rgba(19,52,50,0.08);">
          <span style="display:inline-block;width:5px;height:5px;border-radius:9999px;background:#143A39;flex-shrink:0;"></span>
          <span>${escapeHtml(featName)}</span>
        </div>`;
      } else if (feat.type === 'peak') {
        iconHtml = `<div style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap;background:${tagBg};color:${tagText};border:1px solid ${tagBorder};border-radius:5px;padding:1px 5px;font-size:9.5px;font-weight:600;font-family:${labelFont};">
          <span style="display:inline-block;width:0;height:0;border-left:3.5px solid transparent;border-right:3.5px solid transparent;border-bottom:6px solid #C89B3C;flex-shrink:0;"></span>
          <span>${escapeHtml(featName)}</span>
          <span class="ltr-nums" style="font-family:'IBM Plex Mono',monospace;font-size:9px;opacity:0.75;">${feat.elevM.toLocaleString()}m</span>
        </div>`;
      } else {
        iconHtml = `<div style="display:inline-flex;align-items:center;gap:3px;white-space:nowrap;background:${tagBg};color:${tagText};border:1px solid ${tagBorder};border-radius:4px;padding:1px 5px;font-size:9.5px;font-weight:500;font-family:${labelFont};">
          <span style="color:#C89B3C;font-weight:700;">×</span>
          <span>${escapeHtml(featName)}</span>
        </div>`;
      }

      L.marker([feat.lat, feat.lon], {
        icon: L.divIcon({
          className: 'custom-peak-label',
          html: iconHtml,
          iconSize: [0, 0],
          iconAnchor: feat.type === 'town' ? [12, 10] : [8, 8],
        }),
        interactive: false,
      }).addTo(group);
    }
  }, [layers.showPeaks, layers.baseLayer, isDiagram, locale, isFa, showSecondaryPeaks]);

  // Luminous Hollow-Ring Mineral Deposit Pins (matching diagram style!)
  useEffect(() => {
    const group = mineralsLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.showMinerals) return;

    for (const dep of MINERAL_DEPOSITS) {
      const loc = locale === 'fa' ? GEO_DATA_FA.mineralDeposits[dep.id] : undefined;
      const depName = loc?.name ?? dep.name;
      const depCommodity = loc?.commodity ?? dep.commodity;
      const depHost = loc?.hostRock ?? dep.hostRock;
      const depNotes = loc?.notes ?? dep.notes;
      const depStatus = t.map.depositStatuses[dep.status] ?? dep.status;
      const ringColor = getDepositPinColor(dep.commodity);

      const iconHtml = isDiagram
        ? `<div style="width:15px;height:15px;border-radius:9999px;background:#ffffff;border:3.5px solid ${ringColor};box-shadow:0 0 0 5px ${ringColor}24, 0 3px 8px rgba(19,52,50,0.2);"></div>`
        : `<div style="width:12px;height:12px;background:#133432;border:1.8px solid #C89B3C;transform:rotate(45deg);box-shadow:0 1px 4px rgba(11,30,29,0.5);"></div>`;

      const marker = L.marker([dep.lat, dep.lon], {
        icon: L.divIcon({
          className: 'custom-mineral-marker',
          html: iconHtml,
          iconSize: isDiagram ? [15, 15] : [12, 12],
          iconAnchor: isDiagram ? [7.5, 7.5] : [6, 6],
        }),
      });
      marker.bindTooltip(`${depName} · ${depCommodity}`, { direction: 'top', offset: [0, -8] });
      marker.bindPopup(
        `<div class="text-[#142F2E]">
          <div class="bg-[#133432] px-3.5 py-2.5 text-white">
            <div class="text-[10.5px] font-mono text-[#C89B3C]">${escapeHtml(depCommodity)} · ${escapeHtml(depStatus)}</div>
            <div class="mt-0.5 text-[13px] font-bold leading-snug">${escapeHtml(depName)}</div>
          </div>
          <div class="px-3.5 py-2.5 space-y-1.5">
            <div class="text-[11px] font-mono text-[#617372]"><span class="ltr-nums">${dep.lat.toFixed(4)}°N, ${dep.lon.toFixed(4)}°E · ${dep.elevationM} m</span></div>
            <div class="text-xs text-[#142F2E]"><strong class="text-[#133432]">${escapeHtml(t.map.popupHost)}:</strong> ${escapeHtml(depHost)}</div>
            <p class="text-[11.5px] leading-relaxed text-[#455857]">${escapeHtml(depNotes)}</p>
          </div>
        </div>`
      );
      marker.addTo(group);
    }
  }, [layers.showMinerals, isDiagram, locale, t.map.depositStatuses, t.map.popupHost]);

  // USGS OFR 02-110 Catalog (34 sites — sleek ringed dots in overview, badges when zoomed in)
  useEffect(() => {
    const group = usgsLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.showUsgsOccurrences) return;

    const ch10 = ATTACHED_PAPERS_DATA[locale].ch10;
    for (const rec of ch10.catalogRecords) {
      const coords = parseUsgsRecordCoords(rec);
      if (!coords) continue;

      const color = USGS_CATEGORY_COLORS[rec.category];
      const code = USGS_CATEGORY_SHORT_CODES[rec.category];
      const catLabel = ch10.categoryLabels[rec.category];

      const iconHtml = expandUsgsBadges
        ? `<div style="width:19px;height:19px;border-radius:5px;background:${color};border:1.5px solid #ffffff;box-shadow:0 1px 4px rgba(11,30,29,0.4);display:flex;align-items:center;justify-content:center;color:#ffffff;font-family:'IBM Plex Mono',monospace;font-size:8px;font-weight:700;">${escapeHtml(code)}</div>`
        : isDiagram
          ? `<div style="width:9px;height:9px;border-radius:9999px;background:#ffffff;border:2.2px solid ${color};box-shadow:0 0 0 2.5px ${color}1f;"></div>`
          : `<div style="width:10px;height:10px;border-radius:9999px;background:${color};border:1.5px solid #ffffff;box-shadow:0 1px 3px rgba(11,30,29,0.45);"></div>`;

      const iconSize: [number, number] = expandUsgsBadges ? [19, 19] : [10, 10];
      const iconAnchor: [number, number] = expandUsgsBadges ? [9, 9] : [5, 5];

      const marker = L.marker([coords.lat, coords.lon], {
        icon: L.divIcon({
          className: 'custom-usgs-marker',
          html: iconHtml,
          iconSize,
          iconAnchor,
        }),
      });

      marker.bindTooltip(`${rec.name} (${rec.commodity})`, {
        direction: 'top',
        offset: [0, expandUsgsBadges ? -10 : -6],
      });

      const div = document.createElement('div');
      div.className = 'text-[#142F2E] min-w-[235px]';
      div.innerHTML = `
        <div class="bg-[#133432] px-3.5 py-2.5 text-white">
          <div class="flex items-center gap-1.5 text-[10.5px] font-medium">
            <span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${color};border:1px solid rgba(255,255,255,0.4);"></span>
            <span class="text-[#CFE1DF]">${escapeHtml(catLabel)}</span>
            <span class="text-[#7A9E9B]">·</span>
            <span class="font-mono text-[#C89B3C]">USGS 02-110</span>
          </div>
          <div class="mt-0.5 text-[13px] font-bold leading-snug">${escapeHtml(rec.name)}</div>
        </div>
        <div class="px-3.5 py-2.5 space-y-1.5">
          <div class="text-[11px] font-mono text-[#617372]"><span class="ltr-nums">${escapeHtml(rec.commodity)} · ${escapeHtml(rec.lat)}, ${escapeHtml(rec.lon)}${coords.isRange ? (isFa ? ' (مرکز)' : ' (mid)') : ''}</span></div>
          <div class="text-xs text-[#142F2E]"><strong class="text-[#133432]">${isFa ? 'سنگ میزبان' : 'Host'}:</strong> ${escapeHtml(rec.hostAge)} — ${escapeHtml(rec.hostRock)}</div>
          ${rec.minerals ? `<div class="text-[11px] text-[#455857]"><strong class="text-[#133432]">${isFa ? 'کانی‌ها' : 'Minerals'}:</strong> ${escapeHtml(rec.minerals)}</div>` : ''}
          ${rec.gradeSize ? `<div class="text-[11px] font-medium text-[#142F2E]"><strong class="text-[#133432]">${isFa ? 'عیار / اندازه' : 'Grade / Size'}:</strong> ${escapeHtml(rec.gradeSize)}</div>` : ''}
          ${rec.notes ? `<p class="text-[11px] leading-relaxed text-[#617372] line-clamp-3">${escapeHtml(rec.notes)}</p>` : ''}
          <button type="button" data-action="open-usgs-book" class="mt-2 w-full rounded-lg bg-[#143A39] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F2D2C] cursor-pointer transition-colors">${isFa ? 'مشاهده در کتاب درسی (فصل ۱۰)' : 'View in Textbook (Ch. 10)'}</button>
        </div>
      `;
      const btn = div.querySelector('[data-action="open-usgs-book"]');
      btn?.addEventListener('click', () => {
        onOpenUsgsInBookRef.current?.(rec.name, rec.category);
        marker.closePopup();
      });

      marker.bindPopup(div);
      marker.addTo(group);
    }
  }, [layers.showUsgsOccurrences, isDiagram, locale, isFa, expandUsgsBadges]);

  // Saved + active GPS expedition tracks
  useEffect(() => {
    const group = tracksLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.showTracks) return;

    for (const track of savedTracks) {
      if (!track.visible || track.points.length < 2) continue;
      const latlngs: [number, number][] = track.points.map((p) => [p.lat, p.lon]);
      if (!isDiagram) {
        L.polyline(latlngs, {
          color: '#ffffff',
          weight: 4.5,
          opacity: 0.4,
          interactive: false,
        }).addTo(group);
      }

      const line = L.polyline(latlngs, {
        color: '#143A39',
        weight: 2.6,
        opacity: 0.9,
      });
      const syncLabel = t.syncStates[track.syncStatus] ?? track.syncStatus;
      line.bindPopup(
        `<div class="text-[#142F2E]">
          <div class="bg-[#133432] px-3.5 py-2 text-white">
            <div class="text-[10.5px] font-mono text-[#C89B3C]">${escapeHtml(t.map.popupSavedTrack)} · ${escapeHtml(syncLabel)}</div>
            <div class="mt-0.5 text-[13px] font-bold">${escapeHtml(track.name)}</div>
          </div>
          <div class="px-3.5 py-2 text-xs font-mono text-[#617372]">
            <span class="ltr-nums">${track.distanceKm.toFixed(2)} km · +${track.elevationGainM}m / -${track.elevationLossM}m</span>
          </div>
        </div>`
      );
      line.addTo(group);
    }

    if (activeTrackPoints.length >= 2) {
      const latlngs: [number, number][] = activeTrackPoints.map((p) => [p.lat, p.lon]);
      L.polyline(latlngs, {
        color: '#C89B3C',
        weight: 3.5,
        opacity: 0.96,
      }).addTo(group);
    }
  }, [savedTracks, activeTrackPoints, layers.showTracks, isDiagram, t.map.popupSavedTrack, t.syncStates]);

  // Interactive POI Field Notes markers (clean hollow-ring pins in diagram mode)
  useEffect(() => {
    const group = poisLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.showPois) return;

    for (const note of pois) {
      const localized = localizeSeedNote(note, locale);
      const color = POI_CATEGORY_COLORS[note.category];
      const hasStrikeDip = note.strikeDeg !== null && note.dipDeg !== null;
      const strikeSymbol =
        hasStrikeDip && !isDiagram
          ? `<svg width="32" height="32" viewBox="0 0 32 32" style="position:absolute;inset:-6px;pointer-events:none;transform:rotate(${note.strikeDeg}deg);">
               <line x1="16" y1="1.5" x2="16" y2="30.5" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/>
               <line x1="16" y1="16" x2="23.5" y2="16" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/>
               <line x1="16" y1="1.5" x2="16" y2="30.5" stroke="#133432" stroke-width="1.6" stroke-linecap="round"/>
               <line x1="16" y1="16" x2="23.5" y2="16" stroke="#133432" stroke-width="1.6" stroke-linecap="round"/>
             </svg>`
          : '';

      const syncRing = note.syncStatus === 'pending' ? '#C89B3C' : '#ffffff';
      const markerHtml = isDiagram
        ? `<div style="width:16px;height:16px;border-radius:9999px;background:#ffffff;border:3.5px solid ${color};box-shadow:0 0 0 4px ${color}24, 0 3px 8px rgba(19,52,50,0.2);"></div>`
        : `<div style="position:relative;width:20px;height:20px;">
             ${strikeSymbol}
             <div style="width:20px;height:20px;border-radius:9999px;background:${color};border:2px solid ${syncRing};box-shadow:0 2px 6px rgba(11,30,29,0.45);display:flex;align-items:center;justify-content:center;color:#fff;font-size:9.5px;font-weight:700;">
               ${escapeHtml(localized.title.slice(0, 1).toUpperCase())}
             </div>
           </div>`;

      const marker = L.marker([note.latitude, note.longitude], {
        icon: L.divIcon({
          className: 'custom-poi-marker',
          html: markerHtml,
          iconSize: isDiagram ? [16, 16] : [20, 20],
          iconAnchor: isDiagram ? [8, 8] : [10, 10],
        }),
      });

      marker.bindTooltip(localized.title, { direction: 'top', offset: [0, -10] });

      const displayRock = note.iugsRockName
        ? translateRockName(note.iugsRockName, locale)
        : localized.rockType;
      const mineralSummary = formatMineralSummaryLocalized(note.mineralComposition, locale);
      const categoryLabel = t.categories[note.category];
      const syncLabel = t.syncStates[note.syncStatus] ?? t.syncStates.local;
      const div = document.createElement('div');
      div.className = 'text-[#142F2E]';
      div.innerHTML = `
        <div class="bg-[#133432] px-3.5 py-2.5 text-white">
          <div class="text-[10.5px] font-mono text-[#C89B3C]">${escapeHtml(categoryLabel)} · ${escapeHtml(syncLabel)}</div>
          <div class="mt-0.5 text-[13px] font-bold leading-snug">${escapeHtml(localized.title)}</div>
        </div>
        <div class="px-3.5 py-2.5 space-y-1.5">
          <div class="text-[11px] font-mono text-[#617372]"><span class="ltr-nums">${note.latitude.toFixed(4)}°N, ${note.longitude.toFixed(4)}°E · ${Math.round(note.elevationM)} m</span></div>
          ${note.photoDataUrl ? `<button type="button" data-action="view-photo" class="block w-full overflow-hidden rounded-lg border border-[#E5E9E8] cursor-zoom-in"><img src="${escapeHtml(note.photoDataUrl)}" alt="${escapeHtml(localized.title)}" class="h-24 w-full object-cover" /></button>` : ''}
          ${displayRock ? `<div class="text-xs text-[#142F2E]"><strong class="text-[#133432]">${escapeHtml(note.iugsRockName ? t.map.popupIugs : t.map.popupRock)}:</strong> ${escapeHtml(displayRock)}</div>` : ''}
          ${mineralSummary ? `<div class="text-[11px] font-mono tabular-nums text-[#617372]">${escapeHtml(mineralSummary)}</div>` : ''}
          ${hasStrikeDip ? `<div class="text-xs font-mono text-[#142F2E]">${escapeHtml(t.map.popupStrike)} <span class="ltr-nums">${note.strikeDeg}°</span> / ${escapeHtml(t.map.popupDip)} <span class="ltr-nums">${note.dipDeg}°</span></div>` : ''}
          ${localized.notes ? `<p class="text-[11.5px] leading-relaxed text-[#455857] line-clamp-3">${escapeHtml(localized.notes)}</p>` : ''}
          <button type="button" data-action="edit-poi" class="mt-1.5 w-full rounded-lg bg-[#C89B3C] px-2.5 py-1.5 text-xs font-semibold text-[#112D2B] hover:bg-[#B98D31] cursor-pointer transition-colors">${escapeHtml(t.map.popupOpenNote)}</button>
        </div>
      `;
      const btn = div.querySelector('[data-action="edit-poi"]');
      btn?.addEventListener('click', () => {
        onSelectNoteRef.current(note);
        marker.closePopup();
      });
      const photoBtn = div.querySelector('[data-action="view-photo"]');
      photoBtn?.addEventListener('click', () => {
        if (note.photoDataUrl) {
          onViewPhotoRef.current?.(note.photoDataUrl, localized.title);
        }
      });
      marker.bindPopup(div);
      marker.addTo(group);
    }
  }, [pois, layers.showPois, isDiagram, locale, t.categories, t.syncStates, t.map]);

  // Live GPS marker + accuracy ring
  useEffect(() => {
    const group = gpsLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!currentGps) return;

    L.circle([currentGps.lat, currentGps.lon], {
      radius: Math.max(20, currentGps.acc),
      color: '#143A39',
      weight: 1,
      fillColor: '#143A39',
      fillOpacity: 0.16,
      interactive: false,
    }).addTo(group);

    L.marker([currentGps.lat, currentGps.lon], {
      icon: L.divIcon({
        className: 'custom-gps-marker',
        html: `<div style="width:16px;height:16px;border-radius:9999px;background:#143A39;border:3px solid #ffffff;box-shadow:0 0 0 2px #143A39, 0 2px 6px rgba(19,52,50,0.45);"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      }),
      interactive: false,
    }).addTo(group);
  }, [currentGps]);

  useEffect(() => {
    if (!flyToTarget || !mapRef.current) return;
    mapRef.current.flyTo(flyToTarget.center, flyToTarget.zoom, {
      duration: 0.65,
    });
  }, [flyToTarget]);

  const utm = latLonToUTM(cursorCoords.lat, cursorCoords.lon);
  const controlSideClass = isRtl ? 'left-3' : 'right-3';
  const quickBarSideClass = isRtl ? 'right-3' : 'left-3';
  const legendSideClass = isRtl ? 'left-14' : 'right-14';
  const totalMineralSites = MINERAL_DEPOSITS.length + ATTACHED_PAPERS_DATA[locale].ch10.catalogRecords.length;

  return (
    <div className="flex h-full w-full flex-1 flex-col overflow-hidden bg-[#F6F7F6]">
      {/* Upper Isolated Badakhshan Map Stage */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div
          ref={containerRef}
          data-testid="badakhshan-map"
          className="h-full w-full z-0"
          aria-label={t.map.ariaLabel}
        />

        {/* Editorial Diagram Header matching reference composition (positioned safely below top bar, fades when zoomed in or dropping waypoint) */}
        <div
          className={`pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-[435] w-[calc(100%-6rem)] max-w-md text-center transition-opacity duration-200 select-none ${
            zoomLevel >= 10 || dropMode ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="inline-flex items-center gap-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#617372]">
            <span className="h-[1.5px] w-5 bg-[#C89B3C]" />
            <span>{isFa ? 'اطلس زمین‌شناسی ولایت' : 'Badakhshan Province'}</span>
            <span className="h-[1.5px] w-5 bg-[#C89B3C]" />
          </div>
          <h1 className="mt-0.5 text-lg sm:text-xl font-extrabold tracking-tight text-[#142F2E]">
            {isFa ? 'دیاگرام زمین‌شناسی بدخشان' : 'Badakhshan geological diagram'}
            <span className="text-[#C89B3C]">.</span>
          </h1>
        </div>

        {/* Compact Top Mode & Layer Bar (Start Corner) */}
        {onChangeLayers ? (
          <div
            className={`pointer-events-auto absolute top-3 ${quickBarSideClass} z-[440] flex items-center gap-1 rounded-xl border border-[#E5E9E8] bg-white/95 p-1 shadow-[0_4px_14px_rgba(19,52,50,0.08)] backdrop-blur-xs max-w-[calc(100%-5.5rem)] overflow-x-auto`}
          >
            <div className="flex items-center rounded-lg bg-[#F2F5F4] p-0.5">
              {BASE_TABS.map((tab) => {
                const active = layers.baseLayer === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onChangeLayers({ baseLayer: tab.id })}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#133432] text-white shadow-2xs'
                        : 'text-[#617372] hover:text-[#142F2E]'
                    }`}
                  >
                    {isFa ? tab.fa : tab.en}
                  </button>
                );
              })}
            </div>

            <span className="hidden xl:inline-block h-4 w-px shrink-0 bg-[#E5E9E8]" aria-hidden="true" />

            <div className="hidden xl:flex items-center gap-1 pe-0.5">
              {QUICK_OVERLAYS.map((ov) => {
                const active = Boolean(layers[ov.key]);
                return (
                  <button
                    key={ov.key}
                    type="button"
                    onClick={() => onChangeLayers({ [ov.key]: !active })}
                    aria-pressed={active}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                      active
                        ? 'border-[#143A39]/30 bg-[#143A39]/10 text-[#133432] font-semibold'
                        : 'border-transparent bg-transparent text-[#788887] hover:bg-[#F3F5F4] hover:text-[#142F2E]'
                    }`}
                  >
                    {isFa ? ov.fa : ov.en}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Drop-waypoint crosshair notice banner */}
        {dropMode ? (
          <div className="pointer-events-auto absolute top-14 left-1/2 -translate-x-1/2 z-[450] flex items-center gap-3 rounded-xl border border-[#C89B3C]/55 bg-[#133432] px-3.5 py-2 text-xs font-medium text-white shadow-[0_8px_20px_rgba(11,30,29,0.28)]">
            <Crosshair className="h-3.5 w-3.5 text-[#C89B3C]" />
            <span className="whitespace-nowrap">{t.map.dropBanner}</span>
            <button
              type="button"
              onClick={onToggleDropMode}
              aria-label={t.map.cancelWaypointAria}
              className="text-[#8FB1AE] hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {/* Unified Cartographic Control Dock: North Arrow + Tool Stack */}
        <div className={`pointer-events-auto absolute top-3 ${controlSideClass} z-[450] flex flex-col items-center gap-2`}>
          <div
            className="flex h-8 w-8 flex-col items-center justify-center rounded-xl border border-[#E5E9E8] bg-white/95 shadow-[0_4px_12px_rgba(19,52,50,0.08)] select-none"
            title={isFa ? 'جهت شمال جغرافیایی' : 'True North'}
            aria-label={isFa ? 'شمال' : 'North'}
          >
            <span className="text-[7.5px] font-mono font-bold leading-none text-[#133432]">N</span>
            <svg width="12" height="14" viewBox="0 0 14 16" className="mt-0.5" aria-hidden="true">
              <polygon points="7,1 11,13 7,10" fill="#C89B3C" />
              <polygon points="7,1 3,13 7,10" fill="#133432" />
            </svg>
          </div>

          <div className="flex flex-col overflow-hidden rounded-xl border border-[#E5E9E8] bg-white/95 shadow-[0_4px_14px_rgba(19,52,50,0.1)] divide-y divide-[#E5E9E8]">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn()}
              aria-label={t.map.zoomIn}
              title={t.map.zoomIn}
              className="flex h-8 w-8 items-center justify-center text-[#142F2E] hover:bg-[#F3F5F4] cursor-pointer transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut()}
              aria-label={t.map.zoomOut}
              title={t.map.zoomOut}
              className="flex h-8 w-8 items-center justify-center text-[#142F2E] hover:bg-[#F3F5F4] cursor-pointer transition-colors"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.fitBounds(BADAKHSHAN_BOUNDS, FIT_OPTIONS)}
              aria-label={t.map.fitProvince}
              title={t.map.fitProvince}
              className="flex h-8 w-8 items-center justify-center text-[#142F2E] hover:bg-[#F3F5F4] cursor-pointer transition-colors"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onLocateGps}
              aria-label={t.map.locateGps}
              title={t.map.locateGps}
              className="flex h-8 w-8 items-center justify-center text-[#142F2E] hover:bg-[#F3F5F4] cursor-pointer transition-colors"
            >
              <LocateFixed className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleDropMode}
              aria-label={dropMode ? t.map.exitDropMode : t.map.dropWaypoint}
              title={t.map.dropWaypoint}
              className={`flex h-8 w-8 items-center justify-center cursor-pointer transition-colors ${
                dropMode
                  ? 'bg-[#C89B3C] text-[#112D2B]'
                  : 'text-[#142F2E] hover:bg-[#F3F5F4]'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setLegendOpen((v) => !v)}
              aria-label={t.map.toggleLegend}
              aria-expanded={legendOpen}
              title={t.map.legendTitle}
              className={`flex h-8 w-8 items-center justify-center cursor-pointer transition-colors ${
                legendOpen
                  ? 'bg-[#133432] text-[#C89B3C]'
                  : 'text-[#142F2E] hover:bg-[#F3F5F4]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
            </button>
            {onOpen3DAtlas ? (
              <button
                type="button"
                onClick={onOpen3DAtlas}
                aria-label={isFa ? 'نمای برجسته سه‌بعدی' : '3D Relief View'}
                title={isFa ? 'اطلس سه‌بعدی بدخشان' : 'Badakhshan 3D Relief'}
                className="flex h-8 w-8 items-center justify-center text-[#A67C21] hover:bg-[#F3F5F4] cursor-pointer transition-colors"
              >
                <Mountain className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Bottom 3 Floating Elevated Summary Cards (matching the reference diagram composition!) */}
        <div
          className={`pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-[440] hidden md:grid grid-cols-3 gap-3.5 w-[min(600px,calc(100%-10rem))] transition-opacity duration-200 ${
            zoomLevel >= 11 ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          {/* Card 1: Mineral Deposits & USGS Occurrences */}
          <button
            type="button"
            onClick={() =>
              onChangeLayers?.({
                showMinerals: true,
                showUsgsOccurrences: !layers.showUsgsOccurrences,
              })
            }
            className="pointer-events-auto relative rounded-2xl border border-[#EDF1F0] bg-white px-4 py-3 text-center shadow-[0_12px_30px_rgba(19,52,50,0.08)] transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <span className="absolute -top-2.5 end-3 flex h-8 w-8 items-center justify-center rounded-xl bg-[#0284C7] text-white shadow-[0_6px_14px_rgba(2,132,199,0.35)]">
              <Gem className="h-4 w-4" />
            </span>
            <div className="font-mono ltr-nums text-xl font-extrabold tracking-tight text-[#142F2E]">
              {totalMineralSites.toLocaleString()}
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-[#708280] truncate">
              {isFa ? 'کانسارها و نقاط USGS' : 'Deposits & USGS Sites'}
            </div>
          </button>

          {/* Card 2: Field Notes & Outcrops */}
          <button
            type="button"
            onClick={() => onFocusNotesTab?.()}
            className="pointer-events-auto relative rounded-2xl border border-[#EDF1F0] bg-white px-4 py-3 text-center shadow-[0_12px_30px_rgba(19,52,50,0.08)] transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <span className="absolute -top-2.5 end-3 flex h-8 w-8 items-center justify-center rounded-xl bg-[#143A39] text-white shadow-[0_6px_14px_rgba(20,58,57,0.35)]">
              <MapPin className="h-4 w-4" />
            </span>
            <div className="font-mono ltr-nums text-xl font-extrabold tracking-tight text-[#142F2E]">
              {pois.length.toLocaleString()}
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-[#708280] truncate">
              {isFa ? 'یادداشت‌ها و رخنمون‌ها' : 'Field Observations'}
            </div>
          </button>

          {/* Card 3: Geological Units & Faults */}
          <button
            type="button"
            onClick={() => setLegendOpen((v) => !v)}
            className="pointer-events-auto relative rounded-2xl border border-[#EDF1F0] bg-white px-4 py-3 text-center shadow-[0_12px_30px_rgba(19,52,50,0.08)] transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <span className="absolute -top-2.5 end-3 flex h-8 w-8 items-center justify-center rounded-xl bg-[#C89B3C] text-[#112D2B] shadow-[0_6px_14px_rgba(200,155,60,0.38)]">
              <Compass className="h-4 w-4" />
            </span>
            <div className="font-mono ltr-nums text-xl font-extrabold tracking-tight text-[#142F2E]">
              {GEOLOGICAL_UNITS.length} <span className="text-sm font-semibold text-[#809190]">/ {FAULT_LINES.length}</span>
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-[#708280] truncate">
              {isFa ? 'واحد سنگ‌شناسی / گسل' : 'Rock Units / Faults'}
            </div>
          </button>
        </div>

        {/* Organized Collapsible Geological Legend Card */}
        {legendOpen ? (
          <div
            className={`pointer-events-auto absolute ${legendSideClass} top-14 z-[455] w-[300px] max-w-[calc(100vw-4.5rem)] max-h-[calc(100%-5rem)] overflow-hidden rounded-xl border border-[#D8E0DE] bg-white shadow-[0_12px_30px_rgba(11,30,29,0.2)] flex flex-col`}
          >
            <div className="flex items-center justify-between bg-[#133432] px-3.5 py-2.5 text-white shrink-0">
              <div className="flex items-center gap-2">
                <Layers className="h-3.5 w-3.5 text-[#C89B3C]" />
                <h2 className="text-xs font-bold">{t.map.legendTitle}</h2>
              </div>
              <button
                type="button"
                onClick={() => setLegendOpen(false)}
                aria-label={t.map.closeLegend}
                className="rounded p-0.5 text-[#CFE1DF] hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="overflow-y-auto field-scroll p-3.5 space-y-3.5">
              <div>
                <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#617372]">
                  {isFa ? 'واحدهای سنگ‌چینه‌شناسی بدخشان' : 'Badakhshan Lithostratigraphy'}
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {GEOLOGICAL_UNITS.map((u) => {
                    const unitName = locale === 'fa' ? GEO_DATA_FA.geologyUnits[u.id]?.name ?? u.name : u.name;
                    return (
                      <div key={u.id} className="flex items-center gap-2 text-[11px]">
                        <span
                          className="h-3 w-3.5 shrink-0 rounded-[3px] border border-[#142F2E]/25"
                          style={{ backgroundColor: u.color, opacity: Math.max(0.5, layers.geologyOpacity) }}
                        />
                        <span className="ltr-nums font-mono text-[10.5px] font-semibold text-[#133432] shrink-0">
                          {u.code}
                        </span>
                        <span className="truncate text-[#455857]">{unitName}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-[#E5E9E8] pt-3">
                <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#617372]">
                  {isFa ? 'ساختار، کانسار و ناوبری' : 'Structures, Deposits & Survey'}
                </div>
                <div className="grid grid-cols-1 gap-1.5 text-[11px] text-[#142F2E]">
                  <div className="flex items-center gap-2.5">
                    <span className="w-4 border-t-2 border-dashed border-[#9E3F33] shrink-0" />
                    <span>{t.map.legendFault}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="ms-0.5 h-3 w-3 rounded-full bg-white border-[3px] border-[#0284C7] shrink-0" />
                    <span>{t.map.legendMineral}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="ms-0.5 h-2.5 w-2.5 rounded-full bg-white border-2 border-violet-700 shrink-0" />
                    <span>
                      {isFa
                        ? 'کاتالوگ USGS OFR 02-110 (۳۴ محل)'
                        : 'USGS OFR 02-110 Catalog (34 sites)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-4 border-t-2 border-sky-500 shrink-0" />
                    <span>{t.map.legendRiver}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-4 border-t-[3px] border-[#143A39] shrink-0" />
                    <span>{t.map.legendTrack}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Dedicated Collision-Free Bottom Cartographic Telemetry Strip */}
      <footer
        className="no-print flex h-8 shrink-0 items-center justify-between gap-3 border-t border-[#E5E9E8] bg-white px-3 text-[11px] text-[#455857]"
        aria-label={isFa ? 'نوار مختصات و اطلاعات نقشه' : 'Map coordinate telemetry bar'}
      >
        <div className="flex min-w-0 items-center gap-2.5 font-mono tabular-nums">
          <span className="ltr-nums font-medium text-[#142F2E] truncate">
            {formatDMS(cursorCoords.lat, 'lat')} {formatDMS(cursorCoords.lon, 'lon')}
          </span>
          <span className="hidden sm:inline text-[#D5DEDC]" aria-hidden="true">|</span>
          <span className="hidden sm:inline ltr-nums text-[#617372]">{utm.formatted}</span>
          <span className="hidden md:inline text-[#D5DEDC]" aria-hidden="true">|</span>
          <span className="hidden md:inline ltr-nums text-[#142F2E]">
            ~{cursorCoords.elev.toLocaleString()} m
          </span>
          <span className="text-[#D5DEDC]" aria-hidden="true">|</span>
          <span className="ltr-nums font-semibold text-[#133432]">Z{zoomLevel}</span>
          <span className="hidden xs:inline text-[#D5DEDC]" aria-hidden="true">|</span>
          <span
            className={`hidden xs:inline font-sans font-semibold ${
              cursorCoords.inside ? 'text-[#2E7D5B]' : 'text-[#809190]'
            }`}
          >
            {cursorCoords.inside ? `● ${t.map.insideProvince}` : `○ ${t.map.outsideBorder}`}
          </span>
        </div>

        <div className="hidden lg:block truncate text-[10.5px] text-[#758685]">
          {isDiagram
            ? isFa
              ? 'فقط ولایت بدخشان · USGS OFR 02-110'
              : 'Badakhshan Province Only · USGS OFR 02-110'
            : t.map.attribution}
        </div>
      </footer>
    </div>
  );
}
