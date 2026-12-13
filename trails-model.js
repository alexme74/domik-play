/** Geometry for freehand ground trails; independent of the building grid. */
import { normalizeArea, areaDifference, areaIntersection, areaSize, rectangleArea, trailFootprint } from './trail-area.js';
export const TRAIL_TYPES = Object.freeze(['pathstone', 'pathgravel', 'pathwood']);
export const TRAIL_WIDTH = .8;
// One additional stroke fits the forest trail even in a full pre-migration world.
export const MAX_TRAILS = 257;
export const MAX_TRAIL_POINTS = 1024;
export const forestTrailX = z => 7.5 + Math.sin((z - 12) * .14) * 2.7;
// Clipping can create several records from one original stroke. Count roots for
// the editing limit, so deleting land never consumes another drawing slot.
const PART_PREFIX = '~trail-part:';
const EPSILON = 1e-9;
const round = value => Math.round(value * 100) / 100 || 0;
const samePoint = (a, b) => a.x === b.x && a.z === b.z;
const interpolate = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });

export function trailRootId(id) {
  if (typeof id !== 'string') return null;
  const match = /^~trail-part:(\d{1,10}):(.+)$/.exec(id);
  const root = match ? match[2] : id;
  return root.length > 0 && root.length <= 128 && !root.startsWith(PART_PREFIX) ? root : null;
}

export const originalTrailId = id => typeof id === 'string' && trailRootId(id) === id;
export const trailCount = trails => new Set((trails || []).map(trail => trailRootId(trail.id)).filter(Boolean)).size;

/** Keep centimetres, discard duplicate consecutive points, and never snap to cells. */
export function normalizeTrail(raw) {
  if (!raw || !trailRootId(raw.id) || raw.id.length > 160
    || !TRAIL_TYPES.includes(raw.type) || !Array.isArray(raw.points)
    || raw.points.length < 2 || raw.points.length > MAX_TRAIL_POINTS) return null;
  const points = [];
  for (const point of raw.points) {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.z)) return null;
    const next = { x: round(point.x), z: round(point.z) };
    if (!Number.isFinite(next.x) || !Number.isFinite(next.z)) return null;
    if (!points.length || !samePoint(points.at(-1), next)) points.push(next);
  }
  if (points.length < 2) return null;
  const trail = { id: raw.id, type: raw.type, points, width: TRAIL_WIDTH };
  if (Object.hasOwn(raw, 'area')) {
    const area = normalizeArea(raw.area);
    if (area === null) return null;
    trail.area = area;
  }
  return trail;
}

/** Closed line/rectangle intersection, represented by the segment's parameter interval. */
export function segmentRectangleInterval(a, b, rect) {
  let start = 0, end = 1;
  for (const [axis, min, max] of [['x', rect.minX, rect.maxX], ['z', rect.minZ, rect.maxZ]]) {
    const delta = b[axis] - a[axis];
    if (Math.abs(delta) < EPSILON) {
      if (a[axis] < min - EPSILON || a[axis] > max + EPSILON) return null;
      continue;
    }
    const t1 = (min - a[axis]) / delta, t2 = (max - a[axis]) / delta;
    start = Math.max(start, Math.min(t1, t2));
    end = Math.min(end, Math.max(t1, t2));
    if (end < start - EPSILON) return null;
  }
  return [Math.max(0, start), Math.min(1, end)];
}

/** Exact interval coverage also catches tiny missing corners between sample points. */
export function trailIsOnLand(trail, rectangles) {
  for (let i = 1; i < trail.points.length; i++) {
    const a = trail.points[i - 1], b = trail.points[i];
    const intervals = rectangles.map(rect => segmentRectangleInterval(a, b, rect)).filter(Boolean).sort((p, q) => p[0] - q[0]);
    let covered = 0;
    for (const [start, end] of intervals) {
      if (start > covered + EPSILON) break;
      covered = Math.max(covered, end);
    }
    if (covered < 1 - EPSILON) return false;
  }
  return true;
}

/** Visit every crossed cell exactly, including segments too short for a .25m sample. */
export function trailCrossesFloor(trail, hasFloor) {
  for (let i = 1; i < trail.points.length; i++) {
    const a = trail.points[i - 1], b = trail.points[i];
    if (hasFloor(Math.floor(a.x), Math.floor(a.z)) || hasFloor(Math.floor(b.x), Math.floor(b.z))) return true;
    const dx = b.x - a.x, dz = b.z - a.z;
    const stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    let boundaryX = dx > 0 ? Math.floor(a.x) + 1 : Math.ceil(a.x) - 1;
    let boundaryZ = dz > 0 ? Math.floor(a.z) + 1 : Math.ceil(a.z) - 1;
    let t = 0;
    while (t < 1 - EPSILON) {
      const tx = dx === 0 ? Infinity : (boundaryX - a.x) / dx;
      const tz = dz === 0 ? Infinity : (boundaryZ - a.z) / dz;
      const next = Math.min(1, tx, tz);
      const middle = interpolate(a, b, (t + next) / 2);
      if (hasFloor(Math.floor(middle.x), Math.floor(middle.z))) return true;
      if (tx <= next + EPSILON) boundaryX += stepX;
      if (tz <= next + EPSILON) boundaryZ += stepZ;
      t = next;
    }
  }
  return false;
}

/** Preview checks the complete strip width at intervals no longer than .25m. */
export function trailHasClearWidth(trail, isClear) {
  for (let i = 1; i < trail.points.length; i++) {
    const a = trail.points[i - 1], b = trail.points[i];
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .25));
    for (let step = 0; step <= steps; step++) {
      const point = interpolate(a, b, step / steps);
      if (!isClear(point.x, point.z, trail.width / 2)) return false;
    }
  }
  return true;
}

/** Cut at exact rectangle intersections, keeping disconnected tails as separate lines. */
export function clipTrailOutsideRectangle(trail, rect) {
  const fragments = [];
  let points = [];
  const append = point => {
    const next = { x: round(point.x), z: round(point.z) };
    if (!points.length || !samePoint(points.at(-1), next)) points.push(next);
  };
  const finish = () => {
    if (points.length > 1) fragments.push({ ...trail, points });
    points = [];
  };
  for (let i = 1; i < trail.points.length; i++) {
    const a = trail.points[i - 1], b = trail.points[i];
    const interval = segmentRectangleInterval(a, b, rect);
    const middle = interval && interpolate(a, b, (interval[0] + interval[1]) / 2);
    // A tangent or a line along the boundary does not enter the deleted tile.
    const enters = interval && interval[1] - interval[0] > EPSILON
      && middle.x > rect.minX + EPSILON && middle.x < rect.maxX - EPSILON
      && middle.z > rect.minZ + EPSILON && middle.z < rect.maxZ - EPSILON;
    if (!enters) { append(a); append(b); continue; }
    if (interval[0] > EPSILON) { append(a); append(interpolate(a, b, interval[0])); }
    finish();
    if (interval[1] < 1 - EPSILON) { append(interpolate(a, b, interval[1])); append(b); }
  }
  finish();
  return fragments;
}

/** Fragment IDs remain unique and keep their original stroke's drawing-budget slot. */
export function clipTrailsOutsideRectangle(trails, rect, remainingLand) {
  const usedIds = new Set(trails.map(trail => trail.id)), serials = new Map();
  const nextId = trail => {
    const root = trailRootId(trail.id);
    let serial = serials.get(root) || 0, id;
    do { id = `${PART_PREFIX}${++serial}:${root}`; } while (usedIds.has(id));
    serials.set(root, serial); usedIds.add(id);
    return id;
  };
  const result = [];
  for (const trail of trails) {
    const fragments = clipTrailOutsideRectangle(trail, rect).filter(part => trailIsOnLand(part, remainingLand));
    if (Object.hasOwn(trail, 'area')) {
      // Accepted paint never grows back when a crossing trail or a land tile is removed.
      let remaining = areaDifference(trail.area, rectangleArea(rect));
      let kept = 0;
      for (const part of fragments) {
        const area = areaIntersection(remaining, trailFootprint(part));
        if (areaSize(area) <= 1e-9) continue;
        result.push({ ...part, area, id: kept++ === 0 ? trail.id : nextId(trail) });
        remaining = areaDifference(remaining, area);
      }
      continue;
    }
    if (fragments.length === 1 && fragments[0].points.length === trail.points.length
      && fragments[0].points.every((point, i) => samePoint(point, trail.points[i]))) result.push(trail);
    else fragments.forEach((part, i) => result.push({ ...part, id: i === 0 ? trail.id : nextId(trail) }));
  }
  return result;
}
