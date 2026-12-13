/** Large land tiles around the original clearing. All coordinates are in metres. */
import { clipTrailsOutsideRectangle } from './trails-model.js';
export const TILE_SIZE = 64;
export const BASE_WORLD_MIN = -24;
export const MAX_EXPANSIONS = 32;
const CHUNK_LIMIT = 64;
const BASE_CHUNKS = 1;
const DIRECTIONS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const EMPTY = Object.freeze([]);
const indexes = new WeakMap();
const key = (cx, cz) => `${cx},${cz}`;
const isBase = (cx, cz) => cx >= 0 && cz >= 0 && cx < BASE_CHUNKS && cz < BASE_CHUNKS;
const validTile = (cx, cz) => Number.isInteger(cx) && Number.isInteger(cz)
  && Math.abs(cx) <= CHUNK_LIMIT && Math.abs(cz) <= CHUNK_LIMIT;
const sortTiles = (a, b) => a.cz - b.cz || a.cx - b.cx;

function baseTiles() {
  const tiles = [];
  for (let cz = 0; cz < BASE_CHUNKS; cz++) {
    for (let cx = 0; cx < BASE_CHUNKS; cx++) tiles.push({ cx, cz });
  }
  return tiles;
}

/** Keep every valid saved tile, including islands left after removing connecting land. */
export function normalizeExpansions(raw) {
  if (!Array.isArray(raw)) return [];
  const candidates = new Map();
  for (const tile of raw) {
    if (tile && validTile(tile.cx, tile.cz) && !isBase(tile.cx, tile.cz)) {
      candidates.set(key(tile.cx, tile.cz), { cx: tile.cx, cz: tile.cz });
    }
  }
  return [...candidates.values()].sort(sortTiles).slice(0, MAX_EXPANSIONS);
}

function index(state) {
  const raw = Array.isArray(state?.expansions) ? state.expansions : EMPTY;
  let cached = indexes.get(raw);
  if (cached) return cached;
  const expansions = normalizeExpansions(raw);
  const tiles = [...baseTiles(), ...expansions];
  const occupied = new Set(tiles.map(tile => key(tile.cx, tile.cz)));
  const minCX = Math.min(...tiles.map(tile => tile.cx));
  const minCZ = Math.min(...tiles.map(tile => tile.cz));
  const maxCX = Math.max(...tiles.map(tile => tile.cx)) + 1;
  const maxCZ = Math.max(...tiles.map(tile => tile.cz)) + 1;
  const minX = BASE_WORLD_MIN + minCX * TILE_SIZE;
  const minZ = BASE_WORLD_MIN + minCZ * TILE_SIZE;
  const maxX = BASE_WORLD_MIN + maxCX * TILE_SIZE;
  const maxZ = BASE_WORLD_MIN + maxCZ * TILE_SIZE;
  cached = { expansions, tiles, occupied, bounds: { minX, minZ, maxX, maxZ, width: maxX - minX, depth: maxZ - minZ } };
  indexes.set(raw, cached);
  return cached;
}

export function tileAt(x, z) {
  return {
    cx: Math.floor((x - BASE_WORLD_MIN) / TILE_SIZE),
    cz: Math.floor((z - BASE_WORLD_MIN) / TILE_SIZE),
  };
}

export function tileOrigin(cx, cz) {
  return { x: BASE_WORLD_MIN + cx * TILE_SIZE, z: BASE_WORLD_MIN + cz * TILE_SIZE };
}

/** Each option shares a complete side with already available land. */
export function getExpansionOptions(state) {
  const { expansions, tiles, occupied } = index(state);
  if (expansions.length >= MAX_EXPANSIONS) return [];
  const options = new Map();
  for (const tile of tiles) {
    for (const [dx, dz] of DIRECTIONS) {
      const cx = tile.cx + dx, cz = tile.cz + dz;
      if (validTile(cx, cz) && !occupied.has(key(cx, cz))) options.set(key(cx, cz), { cx, cz });
    }
  }
  return [...options.values()].sort(sortTiles);
}

export function canExpand(state, cx, cz) {
  if (!validTile(cx, cz)) return false;
  const { expansions, occupied } = index(state);
  return expansions.length < MAX_EXPANSIONS && !occupied.has(key(cx, cz))
    && DIRECTIONS.some(([dx, dz]) => occupied.has(key(cx + dx, cz + dz)));
}

/** Existing state arrays stay untouched, so the normal undo history also restores land. */
export function expandWorld(state, cx, cz) {
  if (!canExpand(state, cx, cz)) return state;
  return { ...state, expansions: [...index(state).expansions, { cx, cz }].sort(sortTiles) };
}

/** Only scenery may be discarded with land; even shared-edge walls remain protected. */
export function getExpansionRemoval(state, cx, cz) {
  if (validTile(cx, cz) && isBase(cx, cz)) return { allowed: false, reason: 'Основной участок нельзя убрать' };
  if (!validTile(cx, cz) || !index(state).occupied.has(key(cx, cz))) return { allowed: false, reason: 'Такого участка на карте нет' };
  const origin = tileOrigin(cx, cz), maxX = origin.x + TILE_SIZE, maxZ = origin.z + TILE_SIZE;
  const contains = piece => piece && piece.x >= origin.x && piece.x < maxX && piece.z >= origin.z && piece.z < maxZ;
  const touchesWall = wall => wall && (wall.axis === 'x'
    ? wall.x >= origin.x && wall.x < maxX && wall.z >= origin.z && wall.z <= maxZ
    : wall.axis === 'z' && wall.x >= origin.x && wall.x <= maxX && wall.z >= origin.z && wall.z < maxZ);
  if(state.airfield){
    const {x,z,rotation}=state.airfield,dx=rotation%180?16:4,dz=rotation%180?4:16;
    if(x+dx>=origin.x&&x-dx<maxX&&z+dz>=origin.z&&z-dz<maxZ)return {allowed:false,reason:'На участке есть аэродром'};
  }
  if ((state.floors || []).some(contains) || (state.furniture || []).some(contains) || (state.walls || []).some(touchesWall)) {
    return { allowed: false, reason: 'На участке есть постройки или предметы' };
  }
  return { allowed: true, reason: 'Можно убрать: деревья, камни, грибы и тропинки исчезнут вместе с участком' };
}

/** Removing a connecting tile never removes its neighbours or their saved objects. */
export function removeExpansion(state, cx, cz) {
  if (!getExpansionRemoval(state, cx, cz).allowed) return state;
  const next = { ...state, expansions: index(state).expansions.filter(tile => tile.cx !== cx || tile.cz !== cz) };
  const outside = piece => {
    const tile = tileAt(piece.x, piece.z);
    return tile.cx !== cx || tile.cz !== cz;
  };
  for (const field of ['nature', 'paths']) {
    if (Array.isArray(state[field])) next[field] = state[field].filter(outside);
  }
  if (Array.isArray(state.removedNature)) {
    const prefix = `tile:${cx}:${cz}:`;
    next.removedNature = state.removedNature.filter(id => typeof id !== 'string' || !id.startsWith(prefix));
  }
  if (Array.isArray(state.trails)) {
    const origin = tileOrigin(cx, cz);
    const removed = { minX: origin.x, minZ: origin.z, maxX: origin.x + TILE_SIZE, maxZ: origin.z + TILE_SIZE };
    const remaining = getWorldTiles(next).map(tile => {
      const point = tileOrigin(tile.cx, tile.cz);
      return { minX: point.x, minZ: point.z, maxX: point.x + TILE_SIZE, maxZ: point.z + TILE_SIZE };
    });
    next.trails = clipTrailsOutsideRectangle(state.trails, removed, remaining);
  }
  return next;
}

export function isWorldCell(state, x, z) {
  if (!Number.isInteger(x) || !Number.isInteger(z)) return false;
  const { cx, cz } = tileAt(x, z);
  return index(state).occupied.has(key(cx, cz));
}

/** A circular footprint must fit in the actual tile union, including concave corners. */
export function isWorldPoint(state, x, z, margin = 0) {
  if (![x, z, margin].every(Number.isFinite) || margin < 0) return false;
  const { occupied, bounds } = index(state);
  const center = tileAt(x, z);
  if (!occupied.has(key(center.cx, center.cz))) return false;
  if (margin === 0) return true;
  if (x - margin < bounds.minX || z - margin < bounds.minZ
    || x + margin > bounds.maxX || z + margin > bounds.maxZ) return false;
  const start = tileAt(x - margin, z - margin);
  const end = tileAt(x + margin, z + margin);
  for (let cz = start.cz; cz <= end.cz; cz++) {
    for (let cx = start.cx; cx <= end.cx; cx++) {
      if (occupied.has(key(cx, cz))) continue;
      const origin = tileOrigin(cx, cz);
      const dx = Math.max(origin.x - x, 0, x - origin.x - TILE_SIZE);
      const dz = Math.max(origin.z - z, 0, z - origin.z - TILE_SIZE);
      if (dx * dx + dz * dz < margin * margin - 1e-10) return false;
    }
  }
  return true;
}

/** x-axis walls border north/south cells; z-axis walls border east/west cells. */
export function isWorldEdge(state, x, z, axis) {
  if (!Number.isInteger(x) || !Number.isInteger(z)) return false;
  if (axis === 'x') return isWorldCell(state, x, z) || isWorldCell(state, x, z - 1);
  if (axis === 'z') return isWorldCell(state, x, z) || isWorldCell(state, x - 1, z);
  return false;
}

/** Max coordinates are exclusive; the rectangle may contain unpurchased corners. */
export function getWorldBounds(state) {
  return { ...index(state).bounds };
}

/** Enumerate only available land, useful for choosing spawn points without scanning holes. */
export function getWorldTiles(state) {
  return index(state).tiles.map(tile => ({ ...tile }));
}

function seededRandom(cx, cz) {
  let seed = (Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663) ^ 0x6d2b79f5) >>> 0;
  return () => {
    seed += 0x6d2b79f5;
    let value = seed;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

/** Stable native objects: their IDs survive reloads and individually removed items stay gone. */
export function generateTileNature(cx, cz) {
  if (!validTile(cx, cz)) return [];
  const random = seededRandom(cx, cz);
  const origin = tileOrigin(cx, cz);
  // A shuffled, gently jittered lattice keeps trunks apart and leaves clear tile edges.
  const columns = 14, rows = 12, border = 2.8;
  const slots = Array.from({ length: columns * rows }, (_, i) => ({ col: i % columns, row: Math.floor(i / columns) }));
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  return slots.map((slot, i) => {
    const type = i < 80 ? (i % 3 === 0 ? 'birch' : 'pine')
      : i < 104 ? (i % 3 === 0 ? 'flowerbush' : 'bush')
      : i < 136 ? ['rock', 'rockpile', 'mossrock'][i % 3]
      : i % 3 === 0 ? 'flyagaric' : 'mushroom';
    return {
      type,
      x: origin.x + border + slot.col * (TILE_SIZE - border * 2) / (columns - 1) + (random() - .5) * .9,
      z: origin.z + border + slot.row * (TILE_SIZE - border * 2) / (rows - 1) + (random() - .5) * .9,
      rotation: Math.floor(random() * 4) * 90,
      scale: .8 + random() * (i < 80 ? .32 : .4),
      natureId: `tile:${cx}:${cz}:${i}`,
    };
  });
}

export function isExpansionNatureId(id) {
  if (typeof id !== 'string') return false;
  const match = /^tile:(-?\d{1,2}):(-?\d{1,2}):(\d{1,3})$/.exec(id);
  if (!match) return false;
  const cx = Number(match[1]), cz = Number(match[2]), item = Number(match[3]);
  return validTile(cx, cz) && !isBase(cx, cz) && item >= 0 && item <= 999
    && id === `tile:${cx}:${cz}:${item}`;
}
