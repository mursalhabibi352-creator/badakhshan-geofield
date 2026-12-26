/**
 * Pure structural geology math for lower-hemisphere equal-area (Schmidt) stereonet projection
 * and bidirectional strike rose diagrams using Right-Hand-Rule (RHR) strike/dip conventions.
 */

export interface StereonetPoint {
  x: number; // normalized [-1, 1] where +x = East, +y = North (SVG flips y)
  y: number;
}

export interface RoseBin {
  startDeg: number;
  endDeg: number;
  count: number;
}

export interface StrikeStats {
  count: number;
  meanStrikeDeg: number | null; // bidirectional axial mean in [0, 180)
  meanDipDeg: number | null;
  resultantR: number; // [0, 1] concentration metric for axial strike data
  dipHistogram: { label: string; count: number }[];
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/**
 * Given a plane in RHR (strike 0..360, dip 0..90), dip direction = (strike + 90) % 360.
 * The lower-hemisphere pole to the plane has:
 *   trend = (dipDir + 180) % 360 = (strike + 270) % 360
 *   plunge = 90 - dip
 * Lambert azimuthal equal-area radius: r = sqrt(2) * sin((90 - plunge) / 2) = sqrt(2) * sin(dip / 2)
 */
export function projectPoleEqualArea(strikeDeg: number, dipDeg: number): StereonetPoint {
  const safeDip = Math.max(0, Math.min(90, dipDeg));
  const poleTrendRad = (((strikeDeg + 270) % 360) + 360) % 360 * DEG2RAD;
  const r = Math.SQRT2 * Math.sin((safeDip * DEG2RAD) / 2);
  return {
    x: r * Math.sin(poleTrendRad),
    y: r * Math.cos(poleTrendRad),
  };
}

/**
 * Projects a lower-hemisphere lineation vector given trend (deg clockwise from North) and plunge (deg down).
 */
export function projectLineationEqualArea(trendDeg: number, plungeDeg: number): StereonetPoint {
  const p = Math.max(0, Math.min(90, plungeDeg));
  const tRad = (((trendDeg % 360) + 360) % 360) * DEG2RAD;
  const colatRad = (90 - p) * DEG2RAD;
  const r = Math.SQRT2 * Math.sin(colatRad / 2);
  return {
    x: r * Math.sin(tRad),
    y: r * Math.cos(tRad),
  };
}

/**
 * Generates lower-hemisphere great-circle points for a plane in RHR (strikeDeg, dipDeg).
 * Uses true spherical geometry: tangent to the plane rotated by rake angle 0..180 deg.
 */
export function computeGreatCirclePoints(
  strikeDeg: number,
  dipDeg: number,
  steps = 36
): StereonetPoint[] {
  const sRad = (((strikeDeg % 360) + 360) % 360) * DEG2RAD;
  const dRad = Math.max(0, Math.min(90, dipDeg)) * DEG2RAD;

  // Unit vector along strike (horizontal)
  const sx = Math.sin(sRad);
  const sy = Math.cos(sRad);
  const sz = 0;

  // Unit vector along true dip direction (pointing DOWN into lower hemisphere, z <= 0)
  const dipDirRad = (sRad + Math.PI / 2);
  const dx = Math.cos(dRad) * Math.sin(dipDirRad);
  const dy = Math.cos(dRad) * Math.cos(dipDirRad);
  const dz = -Math.sin(dRad);

  const pts: StereonetPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI; // 0 .. pi sweeps strike -> down-dip -> opposite strike
    const c = Math.cos(theta);
    const s = Math.sin(theta);

    const vx = c * sx + s * dx;
    const vy = c * sy + s * dy;
    const vz = c * sz + s * dz; // always <= 0

    // Lambert equal-area projection from lower hemisphere (unit vector, vz <= 0):
    // scale = sqrt(1 / (1 - vz)) maps unit sphere hemisphere to disk of radius 1
    const scale = 1 / Math.sqrt(Math.max(1e-9, 1 - vz));
    pts.push({
      x: vx * scale,
      y: vy * scale,
    });
  }
  return pts;
}

/**
 * Bins RHR strikes into symmetric bidirectional bins (e.g. 10° or 15° over 0..180°).
 * Each plane contributes to its axial strike bin [0, 180).
 */
export function computeStrikeRoseBins(strikes: number[], binWidthDeg = 15): RoseBin[] {
  const count = Math.max(1, Math.round(180 / binWidthDeg));
  const bins: RoseBin[] = Array.from({ length: count }, (_, idx) => ({
    startDeg: idx * binWidthDeg,
    endDeg: (idx + 1) * binWidthDeg,
    count: 0,
  }));

  for (const raw of strikes) {
    if (!Number.isFinite(raw)) continue;
    const axial = ((raw % 180) + 180) % 180;
    const idx = Math.min(count - 1, Math.floor(axial / binWidthDeg));
    bins[idx].count += 1;
  }
  return bins;
}

/**
 * Computes bidirectional axial mean strike (doubled-angle method) and dip summary stats.
 */
export function computeStrikeStats(planes: { strikeDeg: number; dipDeg: number }[]): StrikeStats {
  const valid = planes.filter(
    (p) => Number.isFinite(p.strikeDeg) && Number.isFinite(p.dipDeg)
  );
  const dipBuckets = [
    { label: '0–30°', min: 0, max: 30, count: 0 },
    { label: '30–60°', min: 30, max: 60, count: 0 },
    { label: '60–90°', min: 60, max: 91, count: 0 },
  ];

  if (valid.length === 0) {
    return {
      count: 0,
      meanStrikeDeg: null,
      meanDipDeg: null,
      resultantR: 0,
      dipHistogram: dipBuckets.map(({ label, count }) => ({ label, count })),
    };
  }

  let sumCos2 = 0;
  let sumSin2 = 0;
  let sumDip = 0;

  for (const p of valid) {
    const axialRad = (((p.strikeDeg % 180) + 180) % 180) * DEG2RAD;
    sumCos2 += Math.cos(2 * axialRad);
    sumSin2 += Math.sin(2 * axialRad);
    sumDip += Math.max(0, Math.min(90, p.dipDeg));
    for (const b of dipBuckets) {
      if (p.dipDeg >= b.min && p.dipDeg < b.max) {
        b.count += 1;
        break;
      }
    }
  }

  const r = Math.hypot(sumCos2, sumSin2) / valid.length;
  let mean2Rad = Math.atan2(sumSin2, sumCos2);
  if (mean2Rad < 0) mean2Rad += 2 * Math.PI;
  const meanStrikeDeg = (mean2Rad / 2) * RAD2DEG;

  return {
    count: valid.length,
    meanStrikeDeg: Math.round(meanStrikeDeg),
    meanDipDeg: Math.round(sumDip / valid.length),
    resultantR: Number(r.toFixed(2)),
    dipHistogram: dipBuckets.map(({ label, count }) => ({ label, count })),
  };
}
