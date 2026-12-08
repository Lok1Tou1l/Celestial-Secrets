import * as THREE from 'three';

export interface CelestialCoord {
  raHours: number;
  decDeg: number;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const HOURS2RAD = (Math.PI * 2) / 24;

export function wrapDeltaRaRad(dRa: number): number {
  let a = dRa;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Formats J2000 Right Ascension (decimal hours) as "11h 03m 44s".
 */
export function formatRA(raHours: number): string {
  const norm = ((raHours % 24) + 24) % 24;
  const h = Math.floor(norm);
  const mFloat = (norm - h) * 60;
  const m = Math.floor(mFloat);
  const s = Math.round((mFloat - m) * 60);
  const hh = String(h).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  const ss = String(s === 60 ? 59 : s).padStart(2, '0');
  return `${hh}h ${mm}m ${ss}s`;
}

/**
 * Formats J2000 Declination (decimal degrees) as "+61° 45′".
 */
export function formatDec(decDeg: number): string {
  const sign = decDeg >= 0 ? '+' : '−';
  const abs = Math.abs(decDeg);
  const d = Math.floor(abs);
  const m = Math.round((abs - d) * 60);
  const dd = String(d).padStart(2, '0');
  const mm = String(m === 60 ? 59 : m).padStart(2, '0');
  return `${sign}${dd}° ${mm}′`;
}

/**
 * Converts J2000 (RA, Dec) to a 3D unit vector on the equatorial celestial sphere.
 */
export function celestialToUnitVec3(raHours: number, decDeg: number): THREE.Vector3 {
  const ra = raHours * HOURS2RAD;
  const dec = decDeg * DEG2RAD;
  const cosDec = Math.cos(dec);
  return new THREE.Vector3(
    cosDec * Math.cos(ra),
    Math.sin(dec),
    -cosDec * Math.sin(ra)
  );
}

/**
 * Gnomonic tangent-plane projection centered at (raCenterHours, decCenterDeg).
 * Preserves exact real-sky angular geometry as seen by an Earth observer:
 * +x = West (decreasing RA, screen right), +y = Celestial North (increasing Dec, screen up).
 */
export function projectGnomonic2D(
  raHours: number,
  decDeg: number,
  raCenterHours: number,
  decCenterDeg: number
): { x: number; y: number } {
  const ra0 = raCenterHours * HOURS2RAD;
  const dec0 = decCenterDeg * DEG2RAD;
  const ra = raHours * HOURS2RAD;
  const dec = decDeg * DEG2RAD;

  const dRa = wrapDeltaRaRad(ra - ra0);
  const sinDec0 = Math.sin(dec0);
  const cosDec0 = Math.cos(dec0);
  const sinDec = Math.sin(dec);
  const cosDec = Math.cos(dec);
  const cosDRa = Math.cos(dRa);

  const cosC = Math.max(0.15, sinDec0 * sinDec + cosDec0 * cosDec * cosDRa);
  const x = (-cosDec * Math.sin(dRa)) / cosC;
  const y = (cosDec0 * sinDec - sinDec0 * cosDec * cosDRa) / cosC;

  return { x, y };
}

/**
 * Maps a real J2000 star coordinate into the 3D observatory sky sector using the
 * exact same tangent-plane geometry (conformal scale preserving all angles & ratios).
 */
export function projectStarToObservatory3D(
  star: CelestialCoord,
  raCenterHours: number,
  decCenterDeg: number,
  sectorCenter: [number, number, number],
  angularScale = 1.48,
  skyRadius = 21.0
): [number, number, number] {
  const { x, y } = projectGnomonic2D(
    star.raHours,
    star.decDeg,
    raCenterHours,
    decCenterDeg
  );

  const obsOrigin = new THREE.Vector3(0, -4.5, 0);
  const centerVec = new THREE.Vector3(...sectorCenter);
  const dirToSky = centerVec.clone().sub(obsOrigin).normalize();

  // Screen-right in observatory horizontal plane: cross(dirToSky, worldUp)
  const worldUp = new THREE.Vector3(0, 1, 0);
  const rightVec = new THREE.Vector3().crossVectors(dirToSky, worldUp).normalize();
  const upVec = new THREE.Vector3().crossVectors(rightVec, dirToSky).normalize();

  // Offset tangentially from dirToSky and re-project onto sphere of radius skyRadius
  const sx = x * angularScale;
  const sy = y * angularScale;
  const pointDir = dirToSky
    .clone()
    .addScaledVector(rightVec, sx)
    .addScaledVector(upVec, sy)
    .normalize();

  const worldPos = obsOrigin.addScaledVector(pointDir, skyRadius);
  return [worldPos.x, worldPos.y, worldPos.z];
}

/**
 * Computes apparent star brightness weight (0.75 to 1.55) from J2000 apparent magnitude.
 */
export function magnitudeToScale(mag: number): number {
  const clamped = THREE.MathUtils.clamp(mag, 0.0, 4.5);
  return THREE.MathUtils.mapLinear(clamped, 0.0, 4.5, 1.55, 0.78);
}

/**
 * Computes normalized [0..1] 2D coordinates for a list of stars in the Journal Atlas plate,
 * keeping aspect ratio 1:1 (no stretching) and centering cleanly inside a padded viewport.
 */
export function computeAtlasLayout2D<T extends CelestialCoord>(
  stars: T[],
  raCenterHours: number,
  decCenterDeg: number,
  padding = 0.14
): {
  points: Map<T, { nx: number; ny: number }>;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
} {
  const raw = stars.map((s) => ({
    star: s,
    ...projectGnomonic2D(s.raHours, s.decDeg, raCenterHours, decCenterDeg),
  }));

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const r of raw) {
    if (r.x < minX) minX = r.x;
    if (r.x > maxX) maxX = r.x;
    if (r.y < minY) minY = r.y;
    if (r.y > maxY) maxY = r.y;
  }

  const spanX = Math.max(0.05, maxX - minX);
  const spanY = Math.max(0.05, maxY - minY);
  const maxSpan = Math.max(spanX, spanY);
  const usable = 1 - padding * 2;

  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;

  const points = new Map<T, { nx: number; ny: number }>();
  for (const r of raw) {
    const nx = 0.5 + ((r.x - cx) / maxSpan) * usable;
    // Flip Y for SVG top-down coordinates (+Dec up -> smaller SVG y)
    const ny = 0.5 - ((r.y - cy) / maxSpan) * usable;
    points.set(r.star, { nx, ny });
  }

  return {
    points,
    bounds: {
      minX: minX * RAD2DEG,
      maxX: maxX * RAD2DEG,
      minY: minY * RAD2DEG,
      maxY: maxY * RAD2DEG,
    },
  };
}
