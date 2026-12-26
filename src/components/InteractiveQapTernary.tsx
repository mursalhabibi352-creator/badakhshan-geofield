import { useCallback, useRef, useState, type PointerEvent } from 'react';
import type { IugsRockClass } from '../types/geo';

interface InteractiveQapTernaryProps {
  q: number;
  a: number;
  p: number;
  rockClass: IugsRockClass;
  isFa: boolean;
  onChangeQap: (q: number, a: number, p: number) => void;
}

// Equilateral triangle vertices inside viewBox 0 0 320 264
const QX = 160;
const QY = 22;
const AX = 38;
const AY = 234;
const PX = 282;
const PY = 234;

function qapToXy(q: number, a: number, p: number): [number, number] {
  const s = q + a + p;
  if (s <= 0) return [QX, (QY + AY) / 2];
  return [
    (q * QX + a * AX + p * PX) / s,
    (q * QY + a * AY + p * PY) / s,
  ];
}

function xyToQap(x: number, y: number): { q: number; a: number; p: number } {
  const detT = (AY - PY) * (QX - PX) + (PX - AX) * (QY - PY);
  let l1 = ((AY - PY) * (x - PX) + (PX - AX) * (y - PY)) / detT; // Q
  let l2 = ((PY - QY) * (x - PX) + (QX - PX) * (y - PY)) / detT; // A
  let l3 = 1 - l1 - l2; // P

  // Clamp barycentric coordinates inside triangle and re-normalize to 100
  l1 = Math.max(0, l1);
  l2 = Math.max(0, l2);
  l3 = Math.max(0, l3);
  const sum = l1 + l2 + l3 || 1;
  const q = Math.round((l1 / sum) * 100);
  const a = Math.round((l2 / sum) * 100);
  const p = Math.max(0, 100 - q - a);
  return { q, a, p };
}

export function InteractiveQapTernary({
  q,
  a,
  p,
  rockClass,
  isFa,
  onChangeQap,
}: InteractiveQapTernaryProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const updateFromPointer = useCallback(
    (e: PointerEvent<SVGSVGElement>) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const vx = ((e.clientX - rect.left) / rect.width) * 320;
      const vy = ((e.clientY - rect.top) / rect.height) * 264;
      const next = xyToQap(vx, vy);
      onChangeQap(next.q, next.a, next.p);
    },
    [onChangeQap]
  );

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromPointer(e);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    updateFromPointer(e);
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  const [dx, dy] = qapToXy(q, a, p);

  const hLine = (qVal: number) => {
    const [x1, y1] = qapToXy(qVal, 100 - qVal, 0);
    const [x2, y2] = qapToXy(qVal, 0, 100 - qVal);
    return { x1, y1, x2, y2 };
  };
  const rLine = (pFrac: number) => {
    const [x1, y1] = qapToXy(60, 40 * (1 - pFrac), 40 * pFrac);
    const [x2, y2] = qapToXy(0, 100 * (1 - pFrac), 100 * pFrac);
    return { x1, y1, x2, y2 };
  };

  const isVolcanic = rockClass === 'volcanic_igneous';
  const labels = isVolcanic
    ? {
        top: isFa ? 'ریولیت غنی‌ازکوارتز' : 'Quartzolite',
        granite: isFa ? 'ریولیت' : 'Rhyolite',
        gd: isFa ? 'داسیت' : 'Dacite',
        ton: isFa ? 'آندزیت' : 'Andesite',
        sy: isFa ? 'تراکیت' : 'Trachyte',
        mz: isFa ? 'لاتیت' : 'Latite',
        gb: isFa ? 'بازالت' : 'Basalt',
      }
    : {
        top: isFa ? 'کوارتزولیت' : 'Quartzolite',
        granite: isFa ? 'گرانیت' : 'Granite',
        gd: isFa ? 'گرانودیوریت' : 'Granodiorite',
        ton: isFa ? 'تونالیت' : 'Tonalite',
        sy: isFa ? 'سینیت' : 'Syenite',
        mz: isFa ? 'مونزونیت' : 'Monzonite',
        gb: isFa ? 'دیوریت/گابرو' : 'Diorite/Gabbro',
      };

  const presets = [
    { label: isFa ? 'گرانیت' : 'Granite', q: 35, a: 38, p: 27 },
    { label: isFa ? 'گرانودیوریت' : 'Granodiorite', q: 30, a: 18, p: 52 },
    { label: isFa ? 'تونالیت' : 'Tonalite', q: 30, a: 4, p: 66 },
    { label: isFa ? 'گابرو/بازالت' : 'Gabbro/Basalt', q: 3, a: 4, p: 93 },
  ];

  const [grX, grY] = qapToXy(38, 35, 27);
  const [gdX, gdY] = qapToXy(34, 16, 50);
  const [tnX, tnY] = qapToXy(31, 4, 65);
  const [syX, syY] = qapToXy(10, 72, 18);
  const [mzX, mzY] = qapToXy(10, 45, 45);
  const [gbX, gbY] = qapToXy(7, 6, 87);
  const [qzX, qzY] = qapToXy(76, 12, 12);

  const q60 = hLine(60);
  const q20 = hLine(20);
  const q05 = hLine(5);
  const q90 = hLine(90);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#617372]">
        <span>
          {isFa
            ? 'روی مثلث کلیک کنید یا نقطه را بکشید تا نسبت Q-A-P زنده تنظیم شود'
            : 'Click or drag anywhere inside the triangle to set Q-A-P percentages'}
        </span>
        <div className="flex flex-wrap gap-1">
          {presets.map((pr) => (
            <button
              key={pr.label}
              type="button"
              onClick={() => onChangeQap(pr.q, pr.a, pr.p)}
              className="rounded border border-[#E5E9E8] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#617372] hover:border-[#143A39] hover:text-[#133432] cursor-pointer"
            >
              {pr.label}
            </button>
          ))}
        </div>
      </div>
      <svg
        ref={svgRef}
        viewBox="0 0 320 264"
        direction="ltr"
        style={{ direction: 'ltr', touchAction: 'none' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`w-full max-w-[300px] mx-auto select-none ${dragging ? 'cursor-grabbing' : 'cursor-crosshair'}`}
        role="slider"
        aria-label={`Interactive QAP ternary plot at Q ${q}%, A ${a}%, P ${p}%`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={q}
      >
        <polygon
          points={`${QX},${QY} ${AX},${AY} ${PX},${PY}`}
          fill="#f8fafc"
          stroke="#0f172a"
          strokeWidth="1.6"
        />
        {[q90, q60, q20, q05].map((l, idx) => (
          <line
            key={`ql-${idx}`}
            x1={l.x1}
            y1={l.y1}
            x2={l.x2}
            y2={l.y2}
            stroke="#94a3b8"
            strokeWidth="0.9"
            strokeDasharray={idx === 3 ? '3 2' : undefined}
          />
        ))}
        {[0.1, 0.35, 0.65, 0.9].map((r, idx) => {
          const l = rLine(r);
          return (
            <line
              key={`rl-${idx}`}
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              stroke="#94a3b8"
              strokeWidth="0.9"
            />
          );
        })}

        {/* Field labels */}
        <text x={qzX} y={qzY} textAnchor="middle" style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined} className="fill-slate-500 text-[7.5px] font-medium pointer-events-none">
          {labels.top}
        </text>
        <text x={grX} y={grY} textAnchor="middle" style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined} className="fill-[#133432] text-[9.5px] font-semibold pointer-events-none">
          {labels.granite}
        </text>
        <text x={gdX - 2} y={gdY - 4} textAnchor="middle" style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined} className="fill-slate-800 text-[6.8px] font-medium pointer-events-none">
          {labels.gd}
        </text>
        <text x={tnX - 4} y={tnY + 12} textAnchor="end" style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined} className="fill-slate-700 text-[6.2px] pointer-events-none">
          {labels.ton}
        </text>
        <text x={syX} y={syY + 4} textAnchor="middle" style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined} className="fill-slate-700 text-[7.5px] pointer-events-none">
          {labels.sy}
        </text>
        <text x={mzX} y={mzY + 3} textAnchor="middle" style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined} className="fill-slate-700 text-[7px] pointer-events-none">
          {labels.mz}
        </text>
        <text x={gbX - 24} y={gbY + 10} textAnchor="end" style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined} className="fill-slate-700 text-[6.2px] pointer-events-none">
          {labels.gb}
        </text>

        {/* Axis labels */}
        <text x={QX} y={14} textAnchor="middle" className="fill-slate-900 font-mono text-[11px] font-bold pointer-events-none">
          Q (100%)
        </text>
        <text x={AX - 12} y={AY + 16} textAnchor="start" className="fill-slate-900 font-mono text-[11px] font-bold pointer-events-none">
          A
        </text>
        <text x={PX + 12} y={PY + 16} textAnchor="end" className="fill-slate-900 font-mono text-[11px] font-bold pointer-events-none">
          P
        </text>
        <text x={q60.x1 - 6} y={q60.y1 + 3} textAnchor="end" className="fill-slate-500 font-mono text-[8px] pointer-events-none">60%</text>
        <text x={q20.x1 - 6} y={q20.y1 + 3} textAnchor="end" className="fill-slate-500 font-mono text-[8px] pointer-events-none">20%</text>
        <text x={q05.x1 - 6} y={q05.y1 + 3} textAnchor="end" className="fill-slate-500 font-mono text-[8px] pointer-events-none">5%</text>

        {/* Interactive point handle */}
        <circle cx={dx} cy={dy} r="10" fill="#143A39" fillOpacity="0.2" className="pointer-events-none" />
        <circle cx={dx} cy={dy} r="5" fill="#143A39" stroke="#ffffff" strokeWidth="2" className="pointer-events-none" />
      </svg>
    </div>
  );
}
