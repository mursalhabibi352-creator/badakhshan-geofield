import L from 'leaflet';
import { BADAKHSHAN_BOUNDARY } from '../data/badakhshanGeo';
import { estimateBadakhshanElevation, pointInPolygon } from '../utils/geoMath';
import { getCachedTileBlob, putCachedTileBlob } from '../storage/offlineDb';

export type TileSourceType = 'diagram' | 'satellite' | 'topo' | 'relief' | 'osm';

function tileToLatLon(x: number, y: number, z: number): { lat: number; lon: number } {
  const n = 2 ** z;
  const lon = (x / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n)));
  const lat = (latRad * 180) / Math.PI;
  return { lat, lon };
}

function getElevationColor(elev: number): [number, number, number] {
  // Refined cartographic hypsometric tint tailored to Hindu Kush / Pamir altitudes
  if (elev < 1400) return [214, 224, 198];
  if (elev < 2000) return [224, 219, 192];
  if (elev < 2800) return [212, 198, 173];
  if (elev < 3600) return [192, 178, 158];
  if (elev < 4500) return [176, 173, 170];
  if (elev < 5500) return [210, 218, 228];
  return [242, 246, 251];
}

/**
 * Draws a crisp procedural offline topographic tile with hypsometric tint,
 * northwest hillshading, contour intervals, and a subtle coordinate graticule.
 */
export function renderOfflineReliefCanvas(
  canvas: HTMLCanvasElement,
  coords: { x: number; y: number; z: number },
  mode: 'full' | 'contour-only' = 'full'
): void {
  const size = 256;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const step = 4;
  const gridDim = size / step + 1;
  const elevs = new Float32Array(gridDim * gridDim);

  for (let gy = 0; gy < gridDim; gy++) {
    const py = coords.y + (gy * step) / size;
    for (let gx = 0; gx < gridDim; gx++) {
      const px = coords.x + (gx * step) / size;
      const { lat, lon } = tileToLatLon(px, py, coords.z);
      elevs[gy * gridDim + gx] = estimateBadakhshanElevation(lat, lon);
    }
  }

  const contourInterval = coords.z >= 11 ? 200 : coords.z >= 9 ? 350 : 500;
  const majorInterval = contourInterval * 2;

  if (mode === 'full') {
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;

    for (let gy = 0; gy < gridDim - 1; gy++) {
      for (let gx = 0; gx < gridDim - 1; gx++) {
        const e00 = elevs[gy * gridDim + gx];
        const e10 = elevs[gy * gridDim + (gx + 1)];
        const e01 = elevs[(gy + 1) * gridDim + gx];

        const dx = (e10 - e00) * 0.032;
        const dy = (e01 - e00) * 0.032;
        const shade = Math.max(0.76, Math.min(1.14, 1.0 - (dx + dy) * 0.22));

        const [br, bg, bb] = getElevationColor(e00);
        const r = Math.min(255, Math.max(0, Math.round(br * shade)));
        const g = Math.min(255, Math.max(0, Math.round(bg * shade)));
        const b = Math.min(255, Math.max(0, Math.round(bb * shade)));

        for (let sy = 0; sy < step; sy++) {
          const row = (gy * step + sy) * size * 4;
          for (let sx = 0; sx < step; sx++) {
            const idx = row + (gx * step + sx) * 4;
            data[idx] = r;
            data[idx + 1] = g;
            data[idx + 2] = b;
            data[idx + 3] = 255;
          }
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } else {
    ctx.clearRect(0, 0, size, size);
  }

  for (let gy = 0; gy < gridDim - 1; gy++) {
    for (let gx = 0; gx < gridDim - 1; gx++) {
      const e00 = elevs[gy * gridDim + gx];
      const e10 = elevs[gy * gridDim + (gx + 1)];
      const e01 = elevs[(gy + 1) * gridDim + gx];
      const b00 = Math.floor(e00 / contourInterval);
      const b10 = Math.floor(e10 / contourInterval);
      const b01 = Math.floor(e01 / contourInterval);

      if (b00 !== b10 || b00 !== b01) {
        const level = Math.max(b00, b10, b01) * contourInterval;
        const isMajor = level % majorInterval === 0;
        ctx.fillStyle =
          mode === 'contour-only'
            ? isMajor
              ? 'rgba(255, 255, 255, 0.38)'
              : 'rgba(255, 255, 255, 0.16)'
            : isMajor
              ? 'rgba(71, 59, 44, 0.42)'
              : 'rgba(98, 84, 66, 0.22)';
        ctx.fillRect(gx * step, gy * step, isMajor ? 2 : 1, isMajor ? 2 : 1);
      }
    }
  }

  if (mode === 'full') {
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.12)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, size - 1, size - 1);

    if ((coords.x + coords.y) % 3 === 0 && coords.z >= 9) {
      const midElev = Math.round(elevs[Math.floor((gridDim * gridDim) / 2)] / 10) * 10;
      ctx.font = '500 9px "IBM Plex Mono", monospace';
      ctx.fillStyle = 'rgba(30, 41, 59, 0.52)';
      ctx.fillText(`${midElev}m`, 12, 18);
    }
  }
}

/**
 * Draws a crisp isolated dot-matrix infographic tile strictly inside Badakhshan Province,
 * matching the minimalist studio diagram style with zero neighboring province clutter.
 */
export function renderBadakhshanDotMatrixCanvas(
  canvas: HTMLCanvasElement,
  coords: { x: number; y: number; z: number }
): void {
  const size = 256;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Pure studio alabaster background
  ctx.fillStyle = '#F6F7F6';
  ctx.fillRect(0, 0, size, size);

  // Fast bounding-box reject outside Badakhshan extent
  const topLeft = tileToLatLon(coords.x, coords.y, coords.z);
  const bottomRight = tileToLatLon(coords.x + 1, coords.y + 1, coords.z);
  if (
    topLeft.lat < 35.4 ||
    bottomRight.lat > 38.6 ||
    bottomRight.lon < 69.8 ||
    topLeft.lon > 75.1
  ) {
    return;
  }

  const spacing = coords.z >= 11 ? 10 : 8;
  for (let py = spacing / 2; py < size; py += spacing) {
    const lat = tileToLatLon(coords.x, coords.y + py / size, coords.z).lat;
    for (let px = spacing / 2; px < size; px += spacing) {
      const lon = tileToLatLon(coords.x + px / size, coords.y, coords.z).lon;
      if (!pointInPolygon(lat, lon, BADAKHSHAN_BOUNDARY)) continue;

      const elev = estimateBadakhshanElevation(lat, lon);
      const t = Math.max(0, Math.min(1, (elev - 1100) / 4800));
      // Crisp stipple contrast inside Badakhshan so the dot-matrix silhouette reads cleanly with zero outer border
      const r = Math.round(166 - t * 88);
      const g = Math.round(182 - t * 76);
      const b = Math.round(181 - t * 74);
      const radius = 1.45 + t * 0.65;

      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function getRemoteTileUrl(
  source: Exclude<TileSourceType, 'relief' | 'diagram'>,
  z: number,
  x: number,
  y: number
): string {
  const subs = ['a', 'b', 'c'];
  const sub = subs[(x + y + z) % subs.length];
  if (source === 'satellite') {
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
  }
  if (source === 'topo') {
    return `https://${sub}.tile.opentopomap.org/${z}/${x}/${y}.png`;
  }
  return `https://${sub}.tile.openstreetmap.org/${z}/${x}/${y}.png`;
}

export interface OfflineTileLayerOptions extends L.GridLayerOptions {
  source: TileSourceType;
  isOfflineSimulated: () => boolean;
  onTileCacheHit?: () => void;
  onTileSaved?: () => void;
}

/**
 * Custom Leaflet GridLayer:
 * Calls `done()` IMMEDIATELY after painting the procedural offline topographic relief canvas
 * so Leaflet reveals every tile instantaneously with ZERO blank/gray gaps while remote
 * high-resolution satellite or topo tiles load and cross-fade in on top.
 */
export function createOfflineCachedLayer(options: OfflineTileLayerOptions): L.GridLayer {
  const { source, isOfflineSimulated, onTileCacheHit, onTileSaved, ...gridOpts } = options;

  const LayerClass = L.GridLayer.extend({
    createTile(coords: L.Coords, done: L.DoneCallback): HTMLElement {
      const container = document.createElement('div');
      container.style.width = '256px';
      container.style.height = '256px';
      container.style.overflow = 'hidden';

      const canvas = document.createElement('canvas');
      canvas.style.width = '256px';
      canvas.style.height = '256px';
      canvas.style.display = 'block';
      if (source === 'diagram') {
        renderBadakhshanDotMatrixCanvas(canvas, coords);
      } else {
        renderOfflineReliefCanvas(canvas, coords, 'full');
      }
      container.appendChild(canvas);

      // Reveal tile immediately so no gray voids appear while network images stream in
      setTimeout(() => done(undefined, container), 0);

      if (source === 'relief' || source === 'diagram') {
        return container;
      }

      const mountBlob = (blob: Blob) => {
        if (!container.isConnected) return;
        const img = document.createElement('img');
        const objUrl = URL.createObjectURL(blob);
        img.src = objUrl;
        img.alt = '';
        img.style.position = 'absolute';
        img.style.inset = '0';
        img.style.width = '256px';
        img.style.height = '256px';
        img.style.objectFit = 'cover';
        img.style.opacity = '0';
        img.style.transition = 'opacity 180ms ease';
        img.onload = () => {
          img.style.opacity = '1';
          URL.revokeObjectURL(objUrl);
        };
        img.onerror = () => {
          URL.revokeObjectURL(objUrl);
        };
        container.appendChild(img);
      };

      (async () => {
        const cached = await getCachedTileBlob(source, coords.z, coords.x, coords.y);
        if (cached) {
          onTileCacheHit?.();
          mountBlob(cached);
          return;
        }

        if (!navigator.onLine || isOfflineSimulated()) {
          return;
        }

        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 8000);
        try {
          const url = getRemoteTileUrl(source, coords.z, coords.x, coords.y);
          const res = await fetch(url, { signal: controller.signal, mode: 'cors' });
          window.clearTimeout(timer);
          if (!res.ok) return;
          const blob = await res.blob();
          if (blob.size > 200) {
            putCachedTileBlob(source, coords.z, coords.x, coords.y, blob).then(() =>
              onTileSaved?.()
            );
            mountBlob(blob);
          }
        } catch {
          window.clearTimeout(timer);
        }
      })();

      return container;
    },
  });

  return new (LayerClass as new (opts: L.GridLayerOptions) => L.GridLayer)(gridOpts);
}

export function createContourOverlayLayer(options?: L.GridLayerOptions): L.GridLayer {
  const LayerClass = L.GridLayer.extend({
    createTile(coords: L.Coords, done: L.DoneCallback): HTMLElement {
      const canvas = document.createElement('canvas');
      renderOfflineReliefCanvas(canvas, coords, 'contour-only');
      setTimeout(() => done(undefined, canvas), 0);
      return canvas;
    },
  });
  return new (LayerClass as new (opts?: L.GridLayerOptions) => L.GridLayer)(options);
}
