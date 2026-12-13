import { validateState } from './model.js?v=cabin1';
import { restoreLife } from './life.js?v=grove1';
import { restoreNeeds } from './player-needs.js';

export const WORLD_RUNTIME_KEYS = Object.freeze([
  'domik-life-v1', 'domik-player-needs-v1', 'domik-pets-v1', 'domik-time-v2', 'domik-player-v1',
]);
const runtimeKeys = new Set(WORLD_RUNTIME_KEYS);
const worldArrays = ['floors', 'walls', 'furniture', 'nature', 'removedNature', 'expansions', 'paths', 'trails'];
const maxRuntimeBytes = 1024 * 1024;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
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
