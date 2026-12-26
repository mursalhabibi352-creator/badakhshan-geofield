import { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Download, MapPin, Pencil, X } from 'lucide-react';
import type { PoiCategory, PoiNote } from '../types/geo';
import {
  computeGreatCirclePoints,
  computeStrikeRoseBins,
  computeStrikeStats,
  projectPoleEqualArea,
} from '../utils/stereonetMath';
import { downloadTextFile, formatStrikeDipRhr, POI_CATEGORIES, POI_CATEGORY_COLORS } from '../utils/geoMath';
import { useLanguage } from '../i18n/LanguageContext';
import { localizeSeedNote } from '../i18n/translations';

interface StereonetModalProps {
  open: boolean;
  notes: PoiNote[];
  onClose: () => void;
  onFocusNote: (note: PoiNote) => void;
  onEditNote: (note: PoiNote) => void;
}

const NET_SIZE = 320;
const CX = NET_SIZE / 2;
const CY = NET_SIZE / 2;
const R = 128;

export function StereonetModal({
  open,
  notes,
  onClose,
  onFocusNote,
  onEditNote,
}: StereonetModalProps) {
  const { locale, t } = useLanguage();
  const isFa = locale === 'fa';
  const netSvgRef = useRef<SVGSVGElement | null>(null);

  const [showCircles, setShowCircles] = useState(true);
  const [showPoles, setShowPoles] = useState(true);
  const [catFilter, setCatFilter] = useState<'all' | PoiCategory>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const structuralNotes = useMemo(() => {
    return notes.filter((n) => {
      if (n.strikeDeg === null || n.dipDeg === null) return false;
      if (catFilter !== 'all' && n.category !== catFilter) return false;
      return true;
    });
  }, [notes, catFilter]);

  const stats = useMemo(
    () =>
      computeStrikeStats(
        structuralNotes.map((n) => ({ strikeDeg: n.strikeDeg!, dipDeg: n.dipDeg! }))
      ),
    [structuralNotes]
  );

  const roseBins = useMemo(
    () => computeStrikeRoseBins(structuralNotes.map((n) => n.strikeDeg!), 15),
    [structuralNotes]
  );

  const maxRoseCount = Math.max(1, ...roseBins.map((b) => b.count));

  if (!open) return null;

  const selectedNote = structuralNotes.find((n) => n.id === selectedId) ?? structuralNotes[0] ?? null;

  const handleExportCsv = () => {
    const header = 'Title,Category,District,Latitude,Longitude,Strike_RHR_Deg,Dip_Deg\n';
    const rows = structuralNotes
      .map(
        (n) =>
          `"${n.title.replace(/"/g, '""')}",${n.category},"${n.district.replace(/"/g, '""')}",${n.latitude.toFixed(5)},${n.longitude.toFixed(5)},${n.strikeDeg},${n.dipDeg}`
      )
      .join('\n');
    downloadTextFile('badakhshan-structural-planes.csv', header + rows, 'text/csv;charset=utf-8');
  };

  const handleExportSvg = () => {
    if (!netSvgRef.current) return;
    const xml = new XMLSerializer().serializeToString(netSvgRef.current);
    downloadTextFile('badakhshan-schmidt-stereonet.svg', xml, 'image/svg+xml;charset=utf-8');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isFa ? 'تحلیل استریونت و نمودار گل‌سرخی' : 'Stereonet & Rose Diagram Analysis'}
      className="fixed inset-0 z-[1150] flex items-center justify-center bg-[#0B1E1D]/70 p-3 sm:p-5 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E5E9E8] bg-[#F6F7F6] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#133432] text-white px-5 py-3">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[#C89B3C]" />
            <div>
              <h2 className="text-sm font-bold text-white">
                {isFa ? 'استریونت هم‌مساحت اشمیت و نمودار گل‌سرخی امتداد' : 'Equal-Area Schmidt Stereonet & Strike Rose Diagram'}
              </h2>
              <p className="text-[11px] text-[#8FB1AE]">
                {isFa
                  ? 'تصویر نیم‌کرهٔ پایینی (قانون دست راست — RHR) از تمام اندازه‌گیری‌های ثبت‌شده'
                  : 'Lower-hemisphere projection (Right-Hand-Rule) from saved field measurements'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExportSvg}
              disabled={structuralNotes.length === 0}
              className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#19403E] px-2.5 py-1.5 text-[11px] font-medium text-[#CFE1DF] hover:bg-[#1B4543] disabled:opacity-40 cursor-pointer"
            >
              <Download className="h-3 w-3" />
              SVG
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={structuralNotes.length === 0}
              className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#19403E] px-2.5 py-1.5 text-[11px] font-medium text-[#CFE1DF] hover:bg-[#1B4543] disabled:opacity-40 cursor-pointer"
            >
              <Download className="h-3 w-3" />
              CSV
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isFa ? 'بستن استریونت' : 'Close stereonet'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-[#19403E] text-[#CFE1DF] hover:bg-[#1B4543] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E9E8] bg-white px-5 py-2.5 text-xs text-[#142F2E]">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showCircles}
                onChange={(e) => setShowCircles(e.target.checked)}
                className="accent-[#143A39]"
              />
              <span>{isFa ? 'دایره‌های عظیمه (صفحات)' : 'Great circles (planes)'}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showPoles}
                onChange={(e) => setShowPoles(e.target.checked)}
                className="accent-[#143A39]"
              />
              <span>{isFa ? 'قطب صفحات' : 'Poles to planes'}</span>
            </label>
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'all' | PoiCategory)}
            className="rounded-md border border-[#E5E9E8] bg-[#F3F5F4] px-2.5 py-1 text-xs text-[#142F2E] focus:border-[#143A39] focus:outline-none"
          >
            <option value="all">{isFa ? 'همهٔ دسته‌ها' : 'All categories'}</option>
            {POI_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t.categories[c]}
              </option>
            ))}
          </select>
        </div>

        {/* Main Body */}
        <div className="flex-1 overflow-y-auto field-scroll p-5 space-y-5">
          {structuralNotes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#E5E9E8] bg-white p-10 text-center space-y-1">
              <p className="text-sm font-semibold text-[#142F2E]">
                {isFa ? 'هنوز هیچ اندازه‌گیری امتداد و شیبی ثبت نشده است' : 'No strike & dip measurements recorded yet'}
              </p>
              <p className="text-xs text-[#809190]">
                {isFa
                  ? 'در ویرایشگر یادداشت میدانی از شیب‌سنج دیجیتال یا ورود دستی امتداد و شیب استفاده کنید.'
                  : 'Add strike and dip readings in the Field Note editor or digital clinometer.'}
              </p>
            </div>
          ) : (
            <>
              {/* Stats Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg border border-[#E5E9E8] bg-white px-3 py-2">
                  <div className="text-[11px] text-[#809190]">{isFa ? 'تعداد صفحات' : 'Planes (n)'}</div>
                  <div className="font-mono ltr-nums text-lg font-bold text-[#142F2E]">{stats.count}</div>
                </div>
                <div className="rounded-lg border border-[#E5E9E8] bg-white px-3 py-2">
                  <div className="text-[11px] text-[#809190]">{isFa ? 'امتداد میانگین' : 'Mean Strike'}</div>
                  <div className="font-mono ltr-nums text-lg font-bold text-[#143A39]">
                    {stats.meanStrikeDeg !== null ? `${String(stats.meanStrikeDeg).padStart(3, '0')}°` : '—'}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E5E9E8] bg-white px-3 py-2">
                  <div className="text-[11px] text-[#809190]">{isFa ? 'شیب میانگین' : 'Mean Dip'}</div>
                  <div className="font-mono ltr-nums text-lg font-bold text-[#142F2E]">
                    {stats.meanDipDeg !== null ? `${stats.meanDipDeg}°` : '—'}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E5E9E8] bg-white px-3 py-2">
                  <div className="text-[11px] text-[#809190]">{isFa ? 'تمرکز برداری (R)' : 'Axial Strength (R)'}</div>
                  <div className="font-mono ltr-nums text-lg font-bold text-[#2E7D5B]">{stats.resultantR.toFixed(2)}</div>
                </div>
              </div>

              {/* Dual Plots */}
              <div className="grid md:grid-cols-2 gap-5">
                {/* Schmidt Equal-Area Net */}
                <figure className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                  <figcaption className="text-xs font-bold text-slate-800 text-center">
                    {isFa ? 'شبکهٔ هم‌مساحت اشمیت (نیم‌کرهٔ پایینی)' : 'Schmidt Equal-Area Net (Lower Hemisphere)'}
                  </figcaption>
                  <svg
                    ref={netSvgRef}
                    viewBox={`0 0 ${NET_SIZE} ${NET_SIZE}`}
                    direction="ltr"
                    style={{ direction: 'ltr' }}
                    className="w-full max-w-[300px] mx-auto"
                    role="img"
                    aria-label="Schmidt equal-area stereonet"
                  >
                    <rect x="0" y="0" width={NET_SIZE} height={NET_SIZE} fill="#ffffff" />
                    {/* Concentric dip reference circles (30° and 60° from outer rim) */}
                    {[30, 60].map((d) => {
                      const rr = Math.SQRT2 * Math.sin(((90 - d) * Math.PI) / 360) * R;
                      return (
                        <circle
                          key={d}
                          cx={CX}
                          cy={CY}
                          r={rr}
                          fill="none"
                          stroke="#e2e8f0"
                          strokeWidth="1"
                          strokeDasharray="3 3"
                        />
                      );
                    })}
                    {/* Crosshair */}
                    <line x1={CX - R} y1={CY} x2={CX + R} y2={CY} stroke="#cbd5e1" strokeWidth="1" />
                    <line x1={CX} y1={CY - R} x2={CX} y2={CY + R} stroke="#cbd5e1" strokeWidth="1" />
                    {/* Primitive circle */}
                    <circle cx={CX} cy={CY} r={R} fill="none" stroke="#0f172a" strokeWidth="1.6" />
                    {/* 10° perimeter ticks */}
                    {Array.from({ length: 36 }).map((_, i) => {
                      const ang = (i * 10 * Math.PI) / 180;
                      const inner = i % 9 === 0 ? R - 7 : i % 3 === 0 ? R - 5 : R - 3;
                      return (
                        <line
                          key={i}
                          x1={CX + inner * Math.sin(ang)}
                          y1={CY - inner * Math.cos(ang)}
                          x2={CX + R * Math.sin(ang)}
                          y2={CY - R * Math.cos(ang)}
                          stroke="#475569"
                          strokeWidth={i % 9 === 0 ? 1.4 : 0.7}
                        />
                      );
                    })}
                    <text x={CX} y={CY - R - 8} textAnchor="middle" className="font-mono text-[11px] font-bold fill-slate-900">N</text>
                    <text x={CX + R + 12} y={CY + 4} textAnchor="middle" className="font-mono text-[11px] font-bold fill-slate-700">E</text>
                    <text x={CX} y={CY + R + 16} textAnchor="middle" className="font-mono text-[11px] font-bold fill-slate-700">S</text>
                    <text x={CX - R - 12} y={CY + 4} textAnchor="middle" className="font-mono text-[11px] font-bold fill-slate-700">W</text>

                    {/* Great circles */}
                    {showCircles
                      ? structuralNotes.map((n) => {
                          const pts = computeGreatCirclePoints(n.strikeDeg!, n.dipDeg!, 36);
                          const d = pts
                            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${(CX + p.x * R).toFixed(1)},${(CY - p.y * R).toFixed(1)}`)
                            .join(' ');
                          const isSel = selectedNote?.id === n.id;
                          return (
                            <path
                              key={`gc-${n.id}`}
                              d={d}
                              fill="none"
                              stroke={POI_CATEGORY_COLORS[n.category]}
                              strokeWidth={isSel ? 2.6 : 1.3}
                              strokeOpacity={isSel ? 1 : 0.65}
                              className="cursor-pointer"
                              onClick={() => setSelectedId(n.id)}
                            />
                          );
                        })
                      : null}

                    {/* Poles */}
                    {showPoles
                      ? structuralNotes.map((n) => {
                          const pt = projectPoleEqualArea(n.strikeDeg!, n.dipDeg!);
                          const isSel = selectedNote?.id === n.id;
                          return (
                            <circle
                              key={`pl-${n.id}`}
                              cx={CX + pt.x * R}
                              cy={CY - pt.y * R}
                              r={isSel ? 6 : 4.2}
                              fill={POI_CATEGORY_COLORS[n.category]}
                              stroke="#ffffff"
                              strokeWidth={isSel ? 2 : 1.2}
                              className="cursor-pointer"
                              onClick={() => setSelectedId(n.id)}
                            >
                              <title>{`${n.title}: ${formatStrikeDipRhr(n.strikeDeg!, n.dipDeg!)}`}</title>
                            </circle>
                          );
                        })
                      : null}
                  </svg>
                </figure>

                {/* Bidirectional Strike Rose Diagram */}
                <figure className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                  <figcaption className="text-xs font-bold text-slate-800 text-center">
                    {isFa ? 'نمودار گل‌سرخی امتداد (فاصلهٔ ۱۵ درجه)' : 'Bidirectional Strike Rose Diagram (15° bins)'}
                  </figcaption>
                  <svg
                    viewBox={`0 0 ${NET_SIZE} ${NET_SIZE}`}
                    direction="ltr"
                    style={{ direction: 'ltr' }}
                    className="w-full max-w-[300px] mx-auto"
                    role="img"
                    aria-label="Strike rose diagram"
                  >
                    <rect x="0" y="0" width={NET_SIZE} height={NET_SIZE} fill="#ffffff" />
                    {[0.33, 0.66, 1].map((f) => (
                      <circle
                        key={f}
                        cx={CX}
                        cy={CY}
                        r={R * f}
                        fill="none"
                        stroke="#e2e8f0"
                        strokeWidth="1"
                      />
                    ))}
                    <line x1={CX - R} y1={CY} x2={CX + R} y2={CY} stroke="#cbd5e1" strokeWidth="1" />
                    <line x1={CX} y1={CY - R} x2={CX} y2={CY + R} stroke="#cbd5e1" strokeWidth="1" />

                    {/* Symmetric petals */}
                    {roseBins.map((bin) => {
                      if (bin.count === 0) return null;
                      const petalR = (bin.count / maxRoseCount) * (R - 4);
                      const a1 = (bin.startDeg * Math.PI) / 180;
                      const a2 = (bin.endDeg * Math.PI) / 180;
                      const drawWedge = (offsetRad: number) => {
                        const x1 = CX + petalR * Math.sin(a1 + offsetRad);
                        const y1 = CY - petalR * Math.cos(a1 + offsetRad);
                        const x2 = CX + petalR * Math.sin(a2 + offsetRad);
                        const y2 = CY - petalR * Math.cos(a2 + offsetRad);
                        return `M ${CX},${CY} L ${x1.toFixed(1)},${y1.toFixed(1)} A ${petalR.toFixed(1)},${petalR.toFixed(1)} 0 0 1 ${x2.toFixed(1)},${y2.toFixed(1)} Z`;
                      };
                      return (
                        <g key={bin.startDeg}>
                          <path d={drawWedge(0)} fill="#143A39" fillOpacity="0.72" stroke="#133432" strokeWidth="0.8" />
                          <path d={drawWedge(Math.PI)} fill="#143A39" fillOpacity="0.48" stroke="#133432" strokeWidth="0.8" />
                        </g>
                      );
                    })}

                    {/* Mean axial strike vector */}
                    {stats.meanStrikeDeg !== null ? (
                      <line
                        x1={CX - (R + 2) * Math.sin((stats.meanStrikeDeg * Math.PI) / 180)}
                        y1={CY + (R + 2) * Math.cos((stats.meanStrikeDeg * Math.PI) / 180)}
                        x2={CX + (R + 2) * Math.sin((stats.meanStrikeDeg * Math.PI) / 180)}
                        y2={CY - (R + 2) * Math.cos((stats.meanStrikeDeg * Math.PI) / 180)}
                        stroke="#dc2626"
                        strokeWidth="2"
                        strokeDasharray="5 3"
                      />
                    ) : null}

                    <text x={CX} y={CY - R - 8} textAnchor="middle" className="font-mono text-[11px] font-bold fill-slate-900">N</text>
                    <text x={CX + R + 12} y={CY + 4} textAnchor="middle" className="font-mono text-[11px] font-bold fill-slate-700">E</text>
                    <text x={CX} y={CY + R + 16} textAnchor="middle" className="font-mono text-[11px] font-bold fill-slate-700">S</text>
                    <text x={CX - R - 12} y={CY + 4} textAnchor="middle" className="font-mono text-[11px] font-bold fill-slate-700">W</text>
                    <text x={CX} y={NET_SIZE - 4} textAnchor="middle" className="font-mono text-[9px] fill-slate-500">
                      max = {maxRoseCount} · {isFa ? 'خط‌چین سرخ: امتداد میانگین' : 'Red dashed: mean strike'}
                    </text>
                  </svg>
                </figure>
              </div>

              {/* Selected Plane Detail + Table */}
              {selectedNote ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#143A39]/25 bg-white px-4 py-3 text-xs">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: POI_CATEGORY_COLORS[selectedNote.category] }}
                      />
                      <span className="font-bold text-[#142F2E] truncate">
                        {localizeSeedNote(selectedNote, locale).title}
                      </span>
                      <span className="font-mono ltr-nums font-semibold text-[#143A39]">
                        {formatStrikeDipRhr(selectedNote.strikeDeg!, selectedNote.dipDeg!)}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#617372]">
                      {t.categories[selectedNote.category]} · {localizeSeedNote(selectedNote, locale).district || 'Badakhshan'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onFocusNote(selectedNote);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5E9E8] bg-[#F3F5F4] px-2.5 py-1.5 text-[11px] font-medium text-[#133432] hover:bg-[#E5E9E8] cursor-pointer"
                    >
                      <MapPin className="h-3 w-3" />
                      {t.notesPanel.locate}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onEditNote(selectedNote);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-[#143A39] px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-[#0F2D2C] cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" />
                      {t.notesPanel.edit}
                    </button>
                  </div>
                </div>
              ) : null}

              {/* Dip Distribution Histogram */}
              <div className="rounded-lg border border-[#E5E9E8] bg-white p-3 space-y-2">
                <div className="text-xs font-bold text-[#142F2E]">
                  {isFa ? 'توزیع زاویهٔ شیب (Dip Distribution)' : 'Dip Angle Distribution'}
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {stats.dipHistogram.map((b) => {
                    const pct = stats.count > 0 ? Math.round((b.count / stats.count) * 100) : 0;
                    return (
                      <div key={b.label} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono ltr-nums text-[#617372]">
                          <span>{b.label}</span>
                          <span className="font-semibold text-[#142F2E]">{b.count} ({pct}%)</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#E5E9E8] overflow-hidden">
                          <div className="h-full bg-[#143A39] rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
