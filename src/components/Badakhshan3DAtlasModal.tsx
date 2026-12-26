import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Mountain, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import badakhshan3dMap from '../assets/images/badakhshan_3d_relief_atlas.jpg';
import { useLanguage } from '../i18n/LanguageContext';

interface Badakhshan3DAtlasModalProps {
  open: boolean;
  onClose: () => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3.5;
const ZOOM_STEP = 0.5;

export function Badakhshan3DAtlasModal({ open, onClose }: Badakhshan3DAtlasModalProps) {
  const { locale } = useLanguage();
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; originX: number; originY: number } | null>(null);

  const resetView = useCallback(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (!open) {
      resetView();
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))));
      } else if (e.key === '-') {
        setZoom((z) => {
          const next = Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2)));
          if (next === 1) setOffset({ x: 0, y: 0 });
          return next;
        });
      } else if (e.key === '0') {
        resetView();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, resetView]);

  if (!open) return null;

  const isFa = locale === 'fa';

  const handleZoomIn = () => {
    setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))));
  };

  const handleZoomOut = () => {
    setZoom((z) => {
      const next = Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2)));
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    setZoom((z) => {
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((z + delta).toFixed(2))));
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset({
      x: dragStartRef.current.originX + dx,
      y: dragStartRef.current.originY + dy,
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = badakhshan3dMap;
    link.download = 'badakhshan-3d-relief-map.jpg';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      className="no-print fixed inset-0 z-[1200] flex items-center justify-center bg-[#0B1E1D]/90 p-2 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={isFa ? 'اطلس سه‌بعدی برجسته ولایت بدخشان' : '3D Topographic Relief Map of Badakhshan Province'}
      onClick={onClose}
    >
      <div
        className="flex h-full max-h-[92vh] w-full max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0F2624] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Toolbar */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#133432] px-3 sm:px-5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#C89B3C]/40 bg-[#C89B3C]/15 text-[#C89B3C]">
              <Mountain className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold tracking-tight text-white">
                {isFa ? 'ماکت سه‌بعدی توپوگرافی ولایت بدخشان' : 'Badakhshan Province — 3D Topographic Relief Plate'}
              </h2>
              <p className="hidden truncate text-[11px] text-[#8FB1AE] sm:block">
                {isFa
                  ? 'رشته‌کوه هندوکش، دهلیز واخان، دریاهای پنج و کوکچه و فیض‌آباد — بازه ارتفاعی ۱۰۰۰ تا ۷۵۰۰ متر'
                  : 'Hindu Kush peaks, Wakhan Corridor, Panj & Kokcha Rivers, Faizabad — Elevation 1,000m–7,500m'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="hidden sm:flex items-center gap-1 rounded-lg border border-white/15 bg-[#19403E] p-0.5">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= MIN_ZOOM}
                title={isFa ? 'کوچک‌نمایی' : 'Zoom out'}
                aria-label={isFa ? 'کوچک‌نمایی' : 'Zoom out'}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#CFE1DF] hover:bg-[#1B4543] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[44px] text-center font-mono text-[11px] text-[#CFE1DF] tabular-nums ltr-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= MAX_ZOOM}
                title={isFa ? 'بزرگ‌نمایی' : 'Zoom in'}
                aria-label={isFa ? 'بزرگ‌نمایی' : 'Zoom in'}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#CFE1DF] hover:bg-[#1B4543] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={resetView}
                disabled={zoom === 1 && offset.x === 0 && offset.y === 0}
                title={isFa ? 'بازنشانی نما' : 'Reset view'}
                aria-label={isFa ? 'بازنشانی نما' : 'Reset view'}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#CFE1DF] hover:bg-[#1B4543] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#C89B3C] px-2.5 sm:px-3 text-xs font-semibold text-[#112D2B] hover:bg-[#B98D31] cursor-pointer transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isFa ? 'دانلود تصویر' : 'Download'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={isFa ? 'بستن' : 'Close'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#19403E] text-[#CFE1DF] hover:bg-[#1B4543] hover:text-white cursor-pointer transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Interactive Canvas Viewport */}
        <div
          className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#0D211F] select-none touch-none ${
            zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
          }`}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={() => (zoom > 1 ? resetView() : setZoom(2))}
        >
          <img
            src={badakhshan3dMap}
            alt={
              isFa
                ? 'نقشه برجسته سه‌بعدی ولایت بدخشان با دهلیز واخان، دریای پنج و کوکچه و فیض‌آباد'
                : 'Photorealistic 3D topographic relief map of Badakhshan Province showing the Hindu Kush, Wakhan Corridor, Panj River, Kokcha River, and Faizabad'
            }
            referrerPolicy="no-referrer"
            draggable={false}
            style={{
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
              transition: isDragging ? 'none' : 'transform 160ms ease-out',
            }}
            className="max-h-full max-w-full object-contain will-change-transform"
          />
        </div>

        {/* Footer Caption */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#133432] px-3 sm:px-5 py-2 text-[11px] text-[#8FB1AE]">
          <span>
            {isFa
              ? 'راهنما: برای بزرگ‌نمایی از چرخ ماوس یا دو بار کلیک استفاده کنید؛ در حالت بزرگ‌نمایی نقشه را بکشید.'
              : 'Tip: Scroll or double-click to zoom in; drag to pan across mountain ridges and valleys.'}
          </span>
          <span className="font-mono text-[#7A9E9B] ltr-nums">
            {isFa ? 'بدخشان • شمال‌شرق افغانستان' : 'Plate 01 • NE Afghanistan'}
          </span>
        </div>
      </div>
    </div>
  );
}
