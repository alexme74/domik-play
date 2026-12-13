import { createEmptyWorld, validateState, countPieces } from './model.js?v=hood1';
import { restoreLife } from './life.js?v=grove1';
import { restoreNeeds } from './player-needs.js';

export const WORLD_LIBRARY_PREFIX = 'domik-saved-world-v1:';
export const LEGACY_WORLD_ID = 'legacy-v1';
export const WORLD_RUNTIME_KEYS = Object.freeze([
  'domik-life-v1', 'domik-player-needs-v1', 'domik-pets-v1', 'domik-time-v2', 'domik-player-v1',
]);
const runtimeKeys = new Set(WORLD_RUNTIME_KEYS);
const worldArrays = ['floors', 'walls', 'furniture', 'nature', 'removedNature', 'expansions', 'paths', 'trails'];
const maxRecordBytes = 32 * 1024 * 1024;
const maxRuntimeBytes = 1024 * 1024;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const clone = value => JSON.parse(JSON.stringify(value));
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(id);
const nameOf = name => typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : 'Новый мир';
const finitePosition = value => Number.isFinite(value) && Math.abs(value) <= 100000;
const clamp = value => Math.max(0, Math.min(1, value));

export function checkedWorld(raw) {
  const world = validateState(raw);
  if (!world) throw new Error('Карта повреждена или несовместима с этой версией игры.');
  for (const key of worldArrays) {
    if (raw[key] !== undefined && (!Array.isArray(raw[key]) || raw[key].length !== (world[key]?.length || 0))) {
      throw new Error('Карта содержит повреждённые объекты. Исходное сохранение не изменено.');
    }
  }
  return world;
}

function checkedRuntimeValue(key, value) {
  if (!runtimeKeys.has(key)) throw new Error('Неизвестный раздел сохранения мира.');
  if (typeof value !== 'string' || value.length > maxRuntimeBytes) throw new Error('Не удалось прочитать состояние персонажа или питомцев.');
  let raw;
  try { raw = JSON.parse(value); } catch { throw new Error('Состояние персонажа или питомцев повреждено. Исходное сохранение не изменено.'); }
  if (!object(raw)) throw new Error('Состояние персонажа или питомцев повреждено. Исходное сохранение не изменено.');
  let result;
  if (key === 'domik-life-v1') result = restoreLife(raw);
  else if (key === 'domik-player-needs-v1') result = restoreNeeds(raw);
  else if (key === 'domik-time-v2') {
    if (!['day', 'night', 'auto'].includes(raw.mode)) throw new Error('Время сохранённого мира повреждено.');
    const hour = Number.isFinite(raw.playHour) ? raw.playHour : Number.isFinite(raw.hour) ? raw.hour : raw.mode === 'night' ? 22 : 14;
    const wrapped = hour >= 0 && hour < 24 ? hour : ((hour % 24) + 24) % 24;
    result = { mode: raw.mode, hour: wrapped, playHour: wrapped };
  } else if (key === 'domik-pets-v1') {
    if (!object(raw.animals) || !Array.isArray(raw.waste) || Object.keys(raw.animals).length > 4096 || raw.waste.length > 40) throw new Error('Сохранение питомцев повреждено или слишком большое.');
    const animals = {};
    for (const [id, pet] of Object.entries(raw.animals)) {
      if (!/^(cat|dog):-?\d+,-?\d+$/.test(id) || !object(pet)) throw new Error('Сохранение питомцев содержит неизвестные данные.');
      const entry = {};
      for (const field of ['x', 'z']) if (finitePosition(pet[field])) entry[field] = pet[field];
      for (const field of ['hunger', 'thirst', 'toilet']) if (Number.isFinite(pet[field])) entry[field] = clamp(pet[field]);
      animals[id] = entry;
    }
    const waste = raw.waste.map(point => {
      if (!finitePosition(point?.x) || !finitePosition(point?.z)) throw new Error('Сохранение питомцев содержит повреждённые координаты.');
      return { x: point.x, z: point.z };
    });
    result = { animals, waste };
    if (typeof raw.sound === 'boolean') result.sound = raw.sound;
  } else {
    result = {};
    for (const field of ['x', 'z', 'yaw', 'pitch', 'firstPitch', 'distance', 'facing']) if (finitePosition(raw[field])) result[field] = raw[field];
    if (typeof raw.firstPerson === 'boolean') result.firstPerson = raw.firstPerson;
    if (['build', 'play'].includes(raw.mode)) result.mode = raw.mode;
    if (object(raw.view)) {
      result.view = {};
      for (const field of ['yaw', 'pitch', 'distance']) if (finitePosition(raw.view[field])) result.view[field] = raw.view[field];
      if (object(raw.view.target)) {
        result.view.target = {};
        for (const field of ['x', 'y', 'z']) if (finitePosition(raw.view.target[field])) result.view.target[field] = raw.view.target[field];
      }
    }
    if (object(raw.camera)) {
      result.camera = {};
      for (const field of ['x', 'y', 'z', 'yaw', 'pitch', 'distance']) if (finitePosition(raw.camera[field])) result.camera[field] = raw.camera[field];
    }
    if (object(raw.buildCamera)) {
      result.buildCamera = {};
      for (const field of ['azimuth', 'polar', 'distance']) if (finitePosition(raw.buildCamera[field])) result.buildCamera[field] = raw.buildCamera[field];
      if (object(raw.buildCamera.target)) {
        result.buildCamera.target = {};
        for (const field of ['x', 'y', 'z']) if (finitePosition(raw.buildCamera.target[field])) result.buildCamera.target[field] = raw.buildCamera.target[field];
      }
    }
  }
  return JSON.stringify(result);
}

export function checkedRuntime(raw = {}) {
  if (!object(raw)) throw new Error('Не удалось прочитать состояние сохранённого мира.');
  return Object.fromEntries(WORLD_RUNTIME_KEYS.filter(key => Object.hasOwn(raw, key)).map(key => [key, checkedRuntimeValue(key, raw[key])]));
}

function withMetadata(record) {
  return { ...record, pieceCount: countPieces(record.world), tileCount: 1 + (record.world.expansions?.length || 0) };
}

/** Each world and all of its runtime data are committed in one localStorage write. */
export function createWorldLibrary({ storage = globalThis.localStorage, now = () => new Date(), makeId = () => globalThis.crypto?.randomUUID?.() ?? `world-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}` } = {}) {
  function read(key) {
    try { return storage.getItem(key); } catch { throw new Error('Хранилище браузера недоступно. Не удалось прочитать сохранённые миры.'); }
  }
  function timestamp() {
    const value = new Date(now());
    if (!Number.isFinite(value.getTime())) throw new Error('Не удалось определить время сохранения.');
    return value.toISOString();
  }
  function keyFor(id) {
    if (!validId(id)) throw new Error('Неизвестный сохранённый мир.');
    return WORLD_LIBRARY_PREFIX + id;
  }
  function get(id) {
    const text = read(keyFor(id));
    if (text === null) return null;
    if (typeof text !== 'string' || text.length > maxRecordBytes) throw new Error('Сохранённый мир слишком большой или повреждён.');
    let raw;
    try { raw = JSON.parse(text); } catch { throw new Error('Сохранённый мир повреждён. Исходное сохранение не изменено.'); }
    if (!object(raw) || raw.format !== 'domik-world' || raw.version !== 1 || raw.id !== id
      || typeof raw.name !== 'string' || typeof raw.createdAt !== 'string' || typeof raw.updatedAt !== 'string'
      || !Number.isFinite(Date.parse(raw.createdAt)) || !Number.isFinite(Date.parse(raw.updatedAt))) {
      throw new Error('Сохранённый мир повреждён или имеет неподдерживаемую версию.');
    }
    const record = { format: 'domik-world', version: 1, id, name: nameOf(raw.name), createdAt: raw.createdAt, updatedAt: raw.updatedAt, world: checkedWorld(raw.world), runtime: checkedRuntime(raw.runtime) };
    if (raw.migratedFrom === 'domik-world-v1') record.migratedFrom = raw.migratedFrom;
    return withMetadata(record);
  }
  function requireRecord(id) {
    const record = get(id);
    if (!record) throw new Error('Этот мир больше не найден в сохранениях.');
    return record;
  }
  function write(record) {
    const { pieceCount, tileCount, ...data } = record;
    const text = JSON.stringify(data);
    if (new TextEncoder().encode(text).byteLength > maxRecordBytes) throw new Error('Мир слишком большой для сохранения. Скачайте резервную копию карты.');
    try { storage.setItem(keyFor(data.id), text); }
    catch { throw new Error('Не удалось сохранить мир: хранилище браузера заполнено или недоступно. Скачайте резервную копию карты.'); }
    return withMetadata(clone(data));
  }
  function list({ onError } = {}) {
    const ids = [];
    try {
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (typeof key === 'string' && key.startsWith(WORLD_LIBRARY_PREFIX)) ids.push(key.slice(WORLD_LIBRARY_PREFIX.length));
      }
    } catch { throw new Error('Хранилище браузера недоступно. Не удалось прочитать сохранённые миры.'); }
    return ids.map(id => {
      try { return get(id); }
      catch (error) { if (typeof onError !== 'function') throw error; onError(error, id); return null; }
    }).filter(Boolean).map(({ id, name, createdAt, updatedAt, pieceCount, tileCount }) => ({ id, name, createdAt, updatedAt, pieceCount, tileCount }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
  }
  function create(name, world = createEmptyWorld(), runtime = {}) {
    const normalizedWorld = checkedWorld(world), normalizedRuntime = checkedRuntime(runtime), date = timestamp();
    let id;
    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = makeId();
      if (validId(candidate) && candidate !== LEGACY_WORLD_ID && read(keyFor(candidate)) === null) { id = candidate; break; }
    }
    if (!id) throw new Error('Не удалось создать отдельное сохранение. Попробуйте ещё раз.');
    return write({ format: 'domik-world', version: 1, id, name: nameOf(name), createdAt: date, updatedAt: date, world: normalizedWorld, runtime: normalizedRuntime });
  }
  function saveWorld(id, world) {
    const normalized = checkedWorld(world), current = requireRecord(id);
    return write({ ...current, world: normalized, updatedAt: timestamp() });
  }
  function saveSession(id, world, runtime) {
    const normalizedWorld = checkedWorld(world), normalizedRuntime = checkedRuntime(runtime), current = requireRecord(id);
    return write({ ...current, world: normalizedWorld, runtime: normalizedRuntime, updatedAt: timestamp() });
  }
  function runtimeStorage(id) {
    keyFor(id);
    return {
      getItem(key) { return runtimeKeys.has(key) ? requireRecord(id).runtime[key] ?? null : null; },
      setItem(key, value) {
        const normalized = checkedRuntimeValue(key, value), current = requireRecord(id);
        if (current.runtime[key] === normalized) return;
        write({ ...current, updatedAt: timestamp(), runtime: { ...current.runtime, [key]: normalized } });
      },
      removeItem(key) {
        if (!runtimeKeys.has(key)) return;
        const current = requireRecord(id);
        if (!Object.hasOwn(current.runtime, key)) return;
        const runtime = { ...current.runtime }; delete runtime[key];
        write({ ...current, updatedAt: timestamp(), runtime });
      },
    };
  }
  function migrateLegacy() {
    // A deterministic record is the migration marker: even a crash directly
    // after this single write cannot import the old map a second time.
    const existing = get(LEGACY_WORLD_ID);
    if (existing) return existing;
    const text = read('domik-world-v1');
    if (text === null) return null;
    if (typeof text !== 'string' || text.length > maxRecordBytes) throw new Error('Прежнее сохранение слишком большое или повреждено.');
    let raw;
    try { raw = JSON.parse(text); } catch { throw new Error('Не удалось перенести прежнюю карту: сохранение повреждено. Исходные данные сохранены.'); }
    const world = checkedWorld(raw), runtime = {};
    for (const key of WORLD_RUNTIME_KEYS) { const value = read(key); if (value !== null) runtime[key] = value; }
    const normalizedRuntime = checkedRuntime(runtime), date = timestamp();
    return write({ format: 'domik-world', version: 1, id: LEGACY_WORLD_ID, name: 'Мой мир', createdAt: date, updatedAt: date, world, runtime: normalizedRuntime, migratedFrom: 'domik-world-v1' });
  }
  return { list, get, create, saveWorld, saveSession, runtimeStorage, migrateLegacy };
}
