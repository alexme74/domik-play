/** Continuous XZ paint areas. Coordinates are GeoJSON MultiPolygon arrays. */
import polygonClipping from './vendor/polygon-clipping.js';
export { polygonClipping };

export const MAX_AREA_VERTICES = 65536;
const AREA_EPSILON = 1e-10;
const footprintCache = new WeakMap(), boundsCache = new WeakMap(), legacyCache = new WeakMap();
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const signedRingArea = ring => {
  let sum = 0;
  for (let i = 1; i < ring.length; i++) sum += ring[i - 1][0] * ring[i][1] - ring[i][0] * ring[i - 1][1];
  return sum / 2;
};

/** Bound saved geometry without rounding Boolean intersection coordinates. */
export function normalizeArea(raw) {
  if (!Array.isArray(raw) || raw.length > 8192) return null;
  let vertices = 0, rings = 0;
  const result = [];
  for (const polygon of raw) {
    if (!Array.isArray(polygon) || !polygon.length) return null;
    const nextPolygon = [];
    for (const ring of polygon) {
      if (++rings > 16384 || !Array.isArray(ring) || ring.length < 4 || (vertices += ring.length) > MAX_AREA_VERTICES) return null;
      const nextRing = [];
      for (const point of ring) {
        if (!Array.isArray(point) || point.length !== 2 || !point.every(value => Number.isFinite(value) && Math.abs(value) <= 8192)) return null;
        const next = [point[0] || 0, point[1] || 0];
        if (!nextRing.length || !same(nextRing.at(-1), next)) nextRing.push(next);
      }
      if (!same(nextRing[0], nextRing.at(-1))) nextRing.push([...nextRing[0]]);
      if (nextRing.length < 4 || Math.abs(signedRingArea(nextRing)) <= AREA_EPSILON) return null;
      nextPolygon.push(nextRing);
    }
    result.push(nextPolygon);
  }
  return result;
}

export function areaSize(area) {
  let size = 0;
  for (const polygon of area || []) for (let i = 0; i < polygon.length; i++) size += Math.abs(signedRingArea(polygon[i])) * (i ? -1 : 1);
  return Math.max(0, size);
}

export function areaBounds(area) {
  if (!area?.length) return null;
  let bounds = boundsCache.get(area);
  if (bounds) return bounds;
  bounds = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
  for (const polygon of area) for (const ring of polygon) for (const [x, z] of ring) {
    bounds.minX = Math.min(bounds.minX, x); bounds.maxX = Math.max(bounds.maxX, x);
    bounds.minZ = Math.min(bounds.minZ, z); bounds.maxZ = Math.max(bounds.maxZ, z);
  }
  boundsCache.set(area, bounds);
  return bounds;
}

export const boundsOverlap = (a, b) => !!a && !!b && a.minX <= b.maxX && a.maxX >= b.minX && a.minZ <= b.maxZ && a.maxZ >= b.minZ;
const nonempty = areas => areas.filter(area => area?.length);
export function areaUnion(...areas) {
  const present = nonempty(areas);
  return present.length ? polygonClipping.union(...present) : [];
}
export function areaDifference(subject, ...clips) {
  if (!subject?.length) return [];
  const bounds = areaBounds(subject), present = nonempty(clips).filter(clip => boundsOverlap(bounds, areaBounds(clip)));
  return present.length ? polygonClipping.difference(subject, ...present) : subject;
}
export function areaIntersection(subject, ...clips) {
  if (!subject?.length || clips.some(clip => !clip?.length)) return [];
  if (!clips.length) return subject;
  if (clips.some(clip => !boundsOverlap(areaBounds(subject), areaBounds(clip)))) return [];
  return polygonClipping.intersection(subject, ...clips);
}
export const rectangleArea = rect => [[[[rect.minX, rect.minZ], [rect.maxX, rect.minZ], [rect.maxX, rect.maxZ], [rect.minX, rect.maxZ], [rect.minX, rect.minZ]]]];

/** Match the current renderer's two triangles per ribbon segment and 20-sided caps. */
export function trailFootprint(trail, width = (trail.width || .8) + .10) {
  if (!trail || !Array.isArray(trail.points) || trail.points.length < 2 || !Number.isFinite(width) || width <= 0) return [];
  let cached = footprintCache.get(trail);
  if (cached?.has(width)) return cached.get(width);
  const points = trail.points, pairs = [], pieces = [];
  const triangle = (a, b, c) => { const ring = [a, b, c, a]; if (Math.abs(signedRingArea(ring)) > AREA_EPSILON) pieces.push([[ring]]); };
  for (let i = 0; i < points.length; i++) {
    const before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 1)], p = points[i];
    let dx = after.x - before.x, dz = after.z - before.z;
    if (Math.hypot(dx, dz) < .0001) { dx = p.x - before.x; dz = p.z - before.z; }
    const length = Math.hypot(dx, dz) || 1, nx = -dz / length * width / 2, nz = dx / length * width / 2;
    pairs.push([[p.x + nx, p.z + nz], [p.x - nx, p.z - nz]]);
    if (i) { const [a, c] = pairs[i - 1], [b, d] = pairs[i]; triangle(a, b, c); triangle(b, d, c); }
  }
  const caps = [points[0], points.at(-1)];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1], b = points[i], c = points[i + 1], dx = b.x - a.x, dz = b.z - a.z, ex = c.x - b.x, ez = c.z - b.z;
    const length = Math.hypot(dx, dz) * Math.hypot(ex, ez);
    if (length && (dx * ex + dz * ez) / length < .35) caps.push(b);
  }
  for (const p of caps) {
    const ring = Array.from({ length: 20 }, (_, i) => { const angle = i * Math.PI / 10; return [p.x + Math.sin(angle) * width / 2, p.z + Math.cos(angle) * width / 2]; });
    ring.push([...ring[0]]); pieces.push([[ring]]);
  }
  const area = areaUnion(...pieces);
  if (!cached) { cached = new Map(); footprintCache.set(trail, cached); }
  cached.set(width, area);
  return area;
}

/** Mirror legacyTrailSegments without importing any rendering code. */
export function legacyTrailFootprints(paths = []) {
  if (legacyCache.has(paths)) return legacyCache.get(paths);
  const cells = new Map(paths.map(p => [`${p.x},${p.z}`, p])), result = [];
  for (const p of paths) {
    const point = { x: p.x + .5, z: p.z + .5 }; let joined = false;
    for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      if (cells.get(`${p.x + dx},${p.z + dz}`)?.type !== p.type) continue;
      joined = true; if (dx < 0 || dz < 0) continue;
      result.push(trailFootprint({ width: .8, points: [point, { x: point.x + dx, z: point.z + dz }] }));
    }
    if (!joined) result.push(trailFootprint({ width: .8, points: [{ x: point.x - .015, z: point.z }, point] }));
  }
  legacyCache.set(paths, result); return result;
}
