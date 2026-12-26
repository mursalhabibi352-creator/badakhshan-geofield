import { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Lock, RotateCcw, Smartphone, Unlock, Check } from 'lucide-react';
import {
  averageOrientationReadings,
  bearingToCardinal,
  computeDipDirectionDeg,
  computePlaneNormalENU,
  computeStrikeAndDipFromOrientation,
  formatStrikeDipRhr,
  type PlaneNormalENU,
} from '../utils/geoMath';
import { useLanguage } from '../i18n/LanguageContext';

interface DeviceOrientationEventiOS extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
}

interface DeviceOrientationConstructorWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

interface StrikeDipClinometerProps {
  initialStrike: number | null;
  initialDip: number | null;
  onApply: (strikeDeg: number, dipDeg: number) => void;
  onClose: () => void;
}

const DEFAULT_BADAKHSHAN_DECLINATION = 4; // Regional IGRF approximation ~+4°E

export function StrikeDipClinometer({
  initialStrike,
  initialDip,
  onApply,
  onClose,
}: StrikeDipClinometerProps) {
  const { t } = useLanguage();
  const [sensorMode, setSensorMode] = useState<'live' | 'manual'>('manual');
  const [sensorStatus, setSensorStatus] = useState<
    'idle' | 'requesting' | 'active' | 'unsupported' | 'denied'
  >('idle');
  const [declinationDeg, setDeclinationDeg] = useState<number>(DEFAULT_BADAKHSHAN_DECLINATION);
  const [isAbsoluteSource, setIsAbsoluteSource] = useState(false);

  const [strikeDeg, setStrikeDeg] = useState<number>(
    initialStrike !== null && Number.isFinite(initialStrike) ? Math.round(initialStrike) : 45
  );
  const [dipDeg, setDipDeg] = useState<number>(
    initialDip !== null && Number.isFinite(initialDip) ? Math.round(initialDip) : 35
  );
  const [locked, setLocked] = useState(false);
  const [isAveraging, setIsAveraging] = useState(false);
  const [sampleCount, setSampleCount] = useState(0);

  const sampleBufferRef = useRef<PlaneNormalENU[]>([]);
  const fallbackCleanupRef = useRef<(() => void) | null>(null);
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const averagingRef = useRef(isAveraging);
  averagingRef.current = isAveraging;
  const declinationRef = useRef(declinationDeg);
  declinationRef.current = declinationDeg;

  const handleOrientation = useCallback((event: DeviceOrientationEvent) => {
    if (lockedRef.current) return;
    if (event.beta === null || event.gamma === null) return;

    const iosEvent = event as DeviceOrientationEventiOS;
    let alpha = event.alpha ?? 0;
    const hasAbsolute = event.absolute === true || typeof iosEvent.webkitCompassHeading === 'number';
    if (typeof iosEvent.webkitCompassHeading === 'number' && Number.isFinite(iosEvent.webkitCompassHeading)) {
      // Convert clockwise magnetic heading to W3C CCW alpha
      alpha = (360 - iosEvent.webkitCompassHeading) % 360;
    }

    setIsAbsoluteSource(hasAbsolute);
    const activeDeclination = hasAbsolute ? declinationRef.current : 0;
    const normal = computePlaneNormalENU({
      alpha,
      beta: event.beta,
      gamma: event.gamma,
    });

    if (averagingRef.current) {
      sampleBufferRef.current.push(normal);
      setSampleCount(sampleBufferRef.current.length);
      if (sampleBufferRef.current.length >= 12) {
        const averaged = averageOrientationReadings(sampleBufferRef.current, activeDeclination);
        if (averaged) {
          setStrikeDeg(averaged.strikeDeg);
          setDipDeg(averaged.dipDeg);
        }
        sampleBufferRef.current = [];
        setIsAveraging(false);
        setLocked(true);
      }
      return;
    }

    const res = computeStrikeAndDipFromOrientation({
      alpha,
      beta: event.beta,
      gamma: event.gamma,
      declinationDeg: activeDeclination,
    });
    setStrikeDeg(res.strikeDeg);
    setDipDeg(res.dipDeg);
  }, []);

  const stopSensors = useCallback(() => {
    if (fallbackCleanupRef.current) {
      fallbackCleanupRef.current();
      fallbackCleanupRef.current = null;
    }
    window.removeEventListener('deviceorientationabsolute', handleOrientation as EventListener);
    window.removeEventListener('deviceorientation', handleOrientation);
  }, [handleOrientation]);

  useEffect(() => {
    return () => {
      stopSensors();
    };
  }, [stopSensors]);

  const startLiveSensors = async () => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setSensorStatus('unsupported');
      setSensorMode('manual');
      return;
    }

    setSensorStatus('requesting');
    const DOE = DeviceOrientationEvent as unknown as DeviceOrientationConstructorWithPermission;
    if (typeof DOE.requestPermission === 'function') {
      try {
        const permission = await DOE.requestPermission();
        if (permission !== 'granted') {
          setSensorStatus('denied');
          setSensorMode('manual');
          return;
        }
      } catch {
        setSensorStatus('denied');
        setSensorMode('manual');
        return;
      }
    }

    stopSensors();
    let receivedAbsolute = false;
    let receivedAny = false;

    const absoluteHandler = (event: Event) => {
      receivedAbsolute = true;
      receivedAny = true;
      handleOrientation(event as DeviceOrientationEvent);
    };
    const relativeHandler = (event: DeviceOrientationEvent) => {
      if (receivedAbsolute) return;
      receivedAny = true;
      handleOrientation(event);
    };

    window.addEventListener('deviceorientationabsolute', absoluteHandler);
    window.addEventListener('deviceorientation', relativeHandler);

    // Store cleanup refs via DOM-safe references by overriding removal in stopSensors
    fallbackCleanupRef.current = () => {
      window.removeEventListener('deviceorientationabsolute', absoluteHandler);
      window.removeEventListener('deviceorientation', relativeHandler);
    };

    setSensorMode('live');
    setSensorStatus('active');
    setLocked(false);

    // If desktop browser fires no events within 1.2s, gently show guidance without closing
    window.setTimeout(() => {
      if (!receivedAny) {
        setSensorStatus('unsupported');
      }
    }, 1200);
  };

  const handleToggleLock = () => {
    if (locked) {
      setLocked(false);
      setIsAveraging(false);
      setSampleCount(0);
      sampleBufferRef.current = [];
    } else if (sensorMode === 'live' && sensorStatus === 'active') {
      sampleBufferRef.current = [];
      setSampleCount(0);
      setIsAveraging(true);
    } else {
      setLocked(true);
    }
  };

  const handleResetManual = () => {
    setLocked(false);
    setIsAveraging(false);
    setSampleCount(0);
    setStrikeDeg(45);
    setDipDeg(35);
  };

  const dipDir = computeDipDirectionDeg(strikeDeg);
  const dipCardinal = bearingToCardinal(dipDir);
  const dipCardinalLabel = t.cardinals[dipCardinal] ?? dipCardinal;
  const rhrText = formatStrikeDipRhr(strikeDeg, dipDeg);

  // Clinometer bubble offset along the dip vector inside the dial (max radius 34 px at 90°)
  const dipRad = (dipDir * Math.PI) / 180;
  const bubbleDist = (dipDeg / 90) * 34;
  const bubbleX = 64 + Math.sin(dipRad) * bubbleDist;
  const bubbleY = 64 - Math.cos(dipRad) * bubbleDist;

  return (
    <div
      data-testid="strike-dip-clinometer"
      className="rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] p-3 space-y-3"
    >
      {/* Header & mode switch */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Compass className="h-3.5 w-3.5 text-[#143A39]" />
          <span className="text-xs font-semibold text-[#142F2E]">{t.clinometer.title}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (sensorMode === 'live') {
                stopSensors();
                setSensorMode('manual');
                setSensorStatus('idle');
                setIsAveraging(false);
              } else {
                void startLiveSensors();
              }
            }}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
              sensorMode === 'live'
                ? 'border-[#143A39] bg-[#143A39] text-white'
                : 'border-[#E5E9E8] bg-white text-[#617372] hover:bg-[#F3F5F4]'
            }`}
          >
            <Smartphone className="h-3 w-3" />
            <span>{sensorMode === 'live' ? t.clinometer.sensorsOn : t.clinometer.useSensors}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-[#E5E9E8] bg-white px-2 py-1 text-[11px] font-medium text-[#617372] hover:text-[#142F2E] cursor-pointer"
          >
            {t.clinometer.close}
          </button>
        </div>
      </div>

      {/* Sensor status hint */}
      {sensorStatus === 'requesting' ? (
        <p className="text-[11px] text-[#617372]">{t.clinometer.statusRequesting}</p>
      ) : sensorStatus === 'denied' ? (
        <p className="text-[11px] text-[#8A6619]">{t.clinometer.statusDenied}</p>
      ) : sensorStatus === 'unsupported' ? (
        <p className="text-[11px] text-[#8A6619]">{t.clinometer.statusUnsupported}</p>
      ) : sensorMode === 'live' ? (
        <p className="text-[11px] text-[#617372]">{t.clinometer.statusLive(isAbsoluteSource)}</p>
      ) : (
        <p className="text-[11px] text-[#809190]">
          {t.clinometer.statusManualPrefix}
          <span className="font-medium text-[#142F2E]">{t.clinometer.useSensors}</span>
          {t.clinometer.statusManualSuffix}
        </p>
      )}

      {/* Dial + Live Numeric Readout */}
      <div className="flex flex-col sm:flex-row items-center gap-3.5 rounded-md border border-[#E5E9E8] bg-white p-3">
        <svg
          viewBox="-8 -8 144 144"
          className="h-28 w-28 shrink-0"
          role="img"
          aria-label={`${t.clinometer.strikeRhr} ${strikeDeg}°, ${t.clinometer.dipAngle} ${dipDeg}° ${dipCardinalLabel}`}
        >
          {/* Outer compass ring */}
          <circle cx="64" cy="64" r="52" fill="#f6f7f6" stroke="#8fb1ae" strokeWidth="1.25" />
          {/* 30° and 60° dip circles */}
          <circle cx="64" cy="64" r="34" fill="none" stroke="#e5e9e8" strokeWidth="0.9" strokeDasharray="2 2" />
          <circle cx="64" cy="64" r="17" fill="none" stroke="#e5e9e8" strokeWidth="0.9" strokeDasharray="2 2" />
          {/* Crosshairs */}
          <line x1="64" y1="12" x2="64" y2="116" stroke="#e5e9e8" strokeWidth="0.8" />
          <line x1="12" y1="64" x2="116" y2="64" stroke="#e5e9e8" strokeWidth="0.8" />

          {/* Cardinal ticks & labels */}
          <text x="64" y="4" textAnchor="middle" className="fill-[#142F2E] font-mono text-[9px] font-bold">
            {t.clinometer.dialCardinalN}
          </text>
          <text x="126" y="67" textAnchor="middle" className="fill-[#809190] font-mono text-[9px] font-semibold">
            {t.clinometer.dialCardinalE}
          </text>
          <text x="64" y="130" textAnchor="middle" className="fill-[#809190] font-mono text-[9px] font-semibold">
            {t.clinometer.dialCardinalS}
          </text>
          <text x="2" y="67" textAnchor="middle" className="fill-[#809190] font-mono text-[9px] font-semibold">
            {t.clinometer.dialCardinalW}
          </text>

          {/* RHR Strike & Dip Symbol rotated around center */}
          <g transform={`rotate(${strikeDeg} 64 64)`}>
            <line x1="64" y1="20" x2="64" y2="108" stroke="#133432" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="64" y1="64" x2="80" y2="64" stroke="#133432" strokeWidth="2.4" strokeLinecap="round" />
            {/* Small arrowhead pointing along RHR strike direction */}
            <polygon points="64,17 60.5,24 67.5,24" fill="#143A39" />
          </g>

          {/* Dip vector dot (down-dip magnitude) */}
          <circle cx={bubbleX} cy={bubbleY} r="4.5" fill="#C89B3C" stroke="#133432" strokeWidth="1.5" />
          {/* Center pivot */}
          <circle cx="64" cy="64" r="2" fill="#133432" />
        </svg>

        <div className="w-full min-w-0 flex-1 space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <div className="text-[10px] tracking-wide text-[#809190]">{t.clinometer.strikeRhr}</div>
              <div className="ltr-nums font-mono text-lg font-semibold tabular-nums text-[#142F2E]">
                {String(strikeDeg).padStart(3, '0')}°
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wide text-[#809190]">{t.clinometer.dipAngle}</div>
              <div className="ltr-nums font-mono text-lg font-semibold tabular-nums text-[#142F2E]">
                {String(dipDeg).padStart(2, '0')}°
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wide text-[#809190]">{t.clinometer.dipDir}</div>
              <div className="font-mono text-sm font-semibold tabular-nums text-[#143A39] leading-7">
                <span className="ltr-nums">{String(dipDir).padStart(3, '0')}°</span> {dipCardinalLabel}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E9E8] pt-2 text-[11px] font-mono text-[#617372]">
            <span>
              {t.clinometer.notation}:{' '}
              <span dir="ltr" className="inline-block tabular-nums">
                {rhrText}
              </span>
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-sans text-[#617372]">
              <span>{t.clinometer.declinationLabel}</span>
              <input
                type="number"
                step="0.5"
                min={-30}
                max={30}
                value={declinationDeg}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setDeclinationDeg(Number.isFinite(val) ? val : 0);
                }}
                aria-label={t.clinometer.declinationAria}
                className="ltr-nums w-14 rounded border border-[#E5E9E8] bg-[#F6F7F6] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#142F2E] focus:border-[#143A39] focus:outline-none"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Fine manual sliders (active in manual mode or when locked/adjusting) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <div className="flex items-center justify-between text-[11px] text-[#617372]">
            <label htmlFor="clinometer-strike-slider">{t.clinometer.strikeSlider}</label>
            <span className="ltr-nums font-mono tabular-nums text-[#142F2E]">{strikeDeg}°</span>
          </div>
          <input
            id="clinometer-strike-slider"
            type="range"
            min={0}
            max={359}
            value={strikeDeg}
            onChange={(e) => {
              setSensorMode('manual');
              stopSensors();
              setStrikeDeg(Number(e.target.value));
            }}
            className="mt-1 w-full accent-[#143A39] cursor-pointer"
          />
        </div>
        <div>
          <div className="flex items-center justify-between text-[11px] text-[#617372]">
            <label htmlFor="clinometer-dip-slider">{t.clinometer.dipSlider}</label>
            <span className="ltr-nums font-mono tabular-nums text-[#142F2E]">{dipDeg}°</span>
          </div>
          <input
            id="clinometer-dip-slider"
            type="range"
            min={0}
            max={90}
            value={dipDeg}
            onChange={(e) => {
              setSensorMode('manual');
              stopSensors();
              setDipDeg(Number(e.target.value));
            }}
            className="mt-1 w-full accent-[#143A39] cursor-pointer"
          />
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleLock}
            className="inline-flex items-center gap-1 rounded-md border border-[#E5E9E8] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#142F2E] hover:bg-[#F3F5F4] cursor-pointer"
          >
            {locked ? (
              <>
                <Unlock className="h-3 w-3" />
                <span>{t.clinometer.unlock}</span>
              </>
            ) : isAveraging ? (
              <span>{t.clinometer.sampling(sampleCount)}</span>
            ) : (
              <>
                <Lock className="h-3 w-3" />
                <span>{sensorMode === 'live' ? t.clinometer.captureAvg : t.clinometer.holdReading}</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleResetManual}
            className="inline-flex items-center gap-1 rounded-md border border-[#E5E9E8] bg-white px-2 py-1.5 text-[11px] font-medium text-[#617372] hover:bg-[#F3F5F4] cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{t.clinometer.reset}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onApply(strikeDeg, dipDeg)}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#143A39] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#0F2D2C] cursor-pointer"
        >
          <Check className="h-3.5 w-3.5" />
          <span>
            {t.clinometer.applyToNote(rhrText).split(rhrText)[0]}
            <span dir="ltr" className="inline-block font-mono tabular-nums">
              {rhrText}
            </span>
            {t.clinometer.applyToNote(rhrText).split(rhrText)[1] ?? ''}
          </span>
        </button>
      </div>
    </div>
  );
}
