import {tvLayout} from './tv-layout.js?v=tv1';
/** Pure building and collision rules. Buildings use metre cells; trails use free coordinates. */
import {isInPond} from './pond.js';
import {fieldClear,hangarWalls,onField} from './airfield.js?v=giants1';
import {validCoating} from './wall-coverings.js?v=ride2';
import { VEHICLES, isVehicle, isBuggy, isBike, countBikes, MAX_BIKES, carFields, countBuggies, MAX_BUGGIES, vehicle, fits } from './buggy.js?v=giants1';
import { FURNITURE } from './catalog.js?v=raid1';
import { NATURE } from './nature.js';
import { getDiningLayout } from './dining-table.js';
import { normalizeExpansions, expandWorld, removeExpansion, isWorldCell, isWorldPoint, isWorldEdge, isExpansionNatureId, tileOrigin, getWorldTiles, TILE_SIZE, MAX_EXPANSIONS } from './map-expansion.js?v=ride2';
import { normalizeTrail, trailRootId, originalTrailId, trailCount, trailIsOnLand, trailCrossesFloor, trailHasClearWidth, MAX_TRAILS, MAX_TRAIL_POINTS, forestTrailX } from './trails-model.js';
import { trailFootprint, legacyTrailFootprints, areaDifference, areaSize, areaBounds, boundsOverlap, rectangleArea } from './trail-area.js';

export const WORLD_MIN = -24;
export const WORLD_MAX = 40;
export const GRID = WORLD_MAX - WORLD_MIN;
export const CELL = 1;

const FLOOR_MATERIALS = new Set(['oak', 'stone']);
const WALL_MATERIALS = new Set(['cream', 'brick', 'wood']);
const WALL_TYPES = new Set(['wall', 'window', 'door']);
const PATH_TYPES = new Set(['pathstone', 'pathgravel', 'pathwood']);
const FURNITURE_BY_TYPE = new Map([...FURNITURE,...VEHICLES].map(item => [item.type, item]));
const FURNITURE_TYPES = new Set(FURNITURE_BY_TYPE.keys());
const NATURE_BY_TYPE = new Map(NATURE.map(item => [item.type, item]));
const MAX_REMOVED_NATURE = 8192;
const validNatureId = (state, id) => {
  if (typeof id === 'string' && /^(tree|bush|rock|mushroom):\d{1,3}$/.test(id)) return true;
  if (!isExpansionNatureId(id)) return false;
  const [, cx, cz] = id.split(':');
  const origin = tileOrigin(Number(cx), Number(cz));
  return isWorldCell(state, origin.x, origin.z);
};
const DEFAULT_ON = new Set(FURNITURE.filter(item => item.defaultOn).map(item => item.type));
const PET_CARE = new Set(['foodbowl', 'waterbowl', 'litterbox']);
const validCell = (state, x, z) => isWorldCell(state, x, z);
const cellKey = (p) => `${p.x},${p.z}`;
const edgeKey = (p) => `${p.axis}:${p.x},${p.z}`;
const normalizeRotation = rotation => Number.isFinite(rotation) ? ((Math.round(rotation / 90) * 90) % 360 + 360) % 360 : 0;
const floorIndexes = new WeakMap();
const collisionIndexes = new WeakMap();
const trailCoverageIndexes = new WeakMap();

/** Layers are derived from the catalog, never trusted from saved piece fields. */
export function furnitureLayer(typeOrPiece) {
  const type = typeof typeOrPiece === 'string' ? typeOrPiece : typeOrPiece?.type;
  const mount = FURNITURE_BY_TYPE.get(type)?.mount;
  return mount === 'surface' || mount === 'ceiling' ? mount : 'ground';
}

export const furnitureKey = piece => `${cellKey(piece)}:${furnitureLayer(piece)}`;

function targetFurniture(state, piece) {
  const items = state.furniture.filter(item => item.x === piece.x && item.z === piece.z);
  if (piece.targetType !== undefined) return items.find(item => item.type === piece.targetType);
  // Old actions still select the floor-standing object when layers coexist.
  return ['ground', 'surface', 'ceiling'].map(layer => items.find(item => furnitureLayer(item) === layer)).find(Boolean);
}

function floorIndex(state) {
  let cached = floorIndexes.get(state.floors);
  if (!cached || cached.length !== state.floors.length) {
    cached = { length: state.floors.length, cells: new Set(state.floors.map(cellKey)) };
    floorIndexes.set(state.floors, cached);
  }
  return cached.cells;
}

const hasFloor = (state, x, z) => floorIndex(state).has(`${x},${z}`);

const trailLand = state => getWorldTiles(state).map(tile => {
  const origin = tileOrigin(tile.cx, tile.cz);
  return { minX: origin.x, minZ: origin.z, maxX: origin.x + TILE_SIZE, maxZ: origin.z + TILE_SIZE };
});

function occupiedTrailAreas(state) {
  let cached = trailCoverageIndexes.get(state);
  if (cached) return cached;
  cached = [...legacyTrailFootprints(state.paths || []), ...(state.trails || []).map(trail => trail.area ?? trailFootprint(trail))]
    .filter(area => area.length).map(area => ({ area, bounds: areaBounds(area) }));
  trailCoverageIndexes.set(state, cached);
  return cached;
}

/** New strokes add only their previously unpainted area. Earlier materials keep priority. */
export function resolveTrail(state, rawTrail, blockedAreas = []) {
  const trail = normalizeTrail(rawTrail);
  if (!trail || (!originalTrailId(trail.id) && !(state.trails || []).some(item => item.id === trail.id))) return null;
  if (!(state.trails || []).some(item => trailRootId(item.id) === trailRootId(trail.id)) && trailCount(state.trails) >= MAX_TRAILS) return null;
  if (!trailIsOnLand(trail, trailLand(state))
    || !trailHasClearWidth(trail, (x, z, radius) => isWorldPoint(state, x, z, radius))
    || (state.floors.length && trailCrossesFloor(trail, (x, z) => hasFloor(state, x, z)))) return null;
  try {
    const footprint = trailFootprint(trail), bounds = areaBounds(footprint);
    const blocked = occupiedTrailAreas(state).filter(entry => boundsOverlap(bounds, entry.bounds)).map(entry => entry.area);
    for (const area of blockedAreas) if (boundsOverlap(bounds, areaBounds(area))) blocked.push(area);
    // Never trust a caller-supplied accepted area when creating a new stroke.
    const area = areaDifference(footprint, ...blocked);
    return { ...trail, area: areaSize(area) > 1e-9 ? area : [] };
  } catch { return null; }
}

function furnitureItem(piece, previous) {
  const item = { x: piece.x, z: piece.z, type: piece.type, rotation: normalizeRotation(piece.rotation) };
  if (isVehicle(piece.type)) Object.assign(item,carFields({...piece,rotation:item.rotation}));
  if (FURNITURE_BY_TYPE.get(piece.type)?.openable) {
    const open = typeof piece.open === 'boolean' ? piece.open : previous?.type === piece.type ? previous.open : undefined;
    if (typeof open === 'boolean') item.open = open;
  }
  if (FURNITURE_BY_TYPE.get(piece.type)?.interactive) {
    item.on = typeof piece.on === 'boolean' ? piece.on
      : previous?.type === piece.type && typeof previous.on === 'boolean' ? previous.on
      : DEFAULT_ON.has(piece.type);
  }
  if (piece.type === 'ceilingfan') {
    item.fanOn = typeof piece.fanOn === 'boolean' ? piece.fanOn
      : previous?.type === piece.type && typeof previous.fanOn === 'boolean' ? previous.fanOn
      : true;
  }
  return item;
}

function natureItem(piece) {
  const item = {type:piece.type,x:piece.x,z:piece.z,rotation:normalizeRotation(piece.rotation)};
  if (Number.isFinite(piece.scale) && piece.scale > 0 && piece.scale !== 1) item.scale = Math.max(.25,Math.min(2,piece.scale));
  return item;
}

const validEdge = (state, x, z, axis) => isWorldEdge(state, x, z, axis);

function adjacentFloor(state, x, z, axis) {
  return axis === 'x'
    ? hasFloor(state, x, z) || hasFloor(state, x, z - 1)
    : hasFloor(state, x, z) || hasFloor(state, x - 1, z);
}

function replaceAt(array, item, key) {
  const id = key(item);
  const index = array.findIndex(p => key(p) === id);
  if (index === -1) return [...array, item];
  if (Object.keys(item).length === Object.keys(array[index]).length &&
      Object.keys(item).every(k => array[index][k] === item[k])) return array;
  return array.map((p, i) => i === index ? item : p);
}

export function createEmptyWorld() {
  return { floors: [], walls: [], furniture: [], roof: false };
}

export function countPieces(world) {
 const placed = ['floors','walls','furniture','nature','paths'].reduce((sum,key)=>sum+(world[key]?.length||0),0);
 return placed+(world.trails?.filter(trail=>trail.id!=='forest-trail').length||0);
}

/** Paint once on first play, including old saves and imported maps. An erased stroke stays erased. */
export function initializeForestTrail(state) {
  if (state.forestTrailInitialized) return state;
  const points = [];
  for (let z = 11; z <= WORLD_MAX - 1; z += .5) points.push({ x: forestTrailX(z), z });
  const trail = normalizeTrail({ id: 'forest-trail', type: 'pathgravel', points });
  // Existing buildings can cross the route. Clip the paint to their edges so a
  // single floor does not cause the drawing tool to reject the entire trail.
  const bounds = state.floors.length && areaBounds(trailFootprint(trail));
  const blockedAreas = [];
  for (const { x, z } of state.floors) {
    const cell = { minX: x, minZ: z, maxX: x + 1, maxZ: z + 1 };
    if (boundsOverlap(bounds, cell)) blockedAreas.push(rectangleArea(cell));
  }
  const painted = applyPiece({ ...state, floors: [] }, { type: 'trail', trail, blockedAreas });
  return { ...painted, floors: state.floors, forestTrailInitialized: true };
}

// Legacy fixture used only to recognize untouched saves from earlier versions.
export function createStarter() {
  const state = { floors: [], walls: [], furniture: [], roof: true };
  for (let z = 5; z < 10; z++) {
    for (let x = 5; x < 11; x++) state.floors.push({ x, z, material: 'oak' });
  }
  for (let x = 5; x < 11; x++) {
    state.walls.push({ x, z: 5, axis: 'x', type: x === 6 || x === 9 ? 'window' : 'wall', material: 'cream' });
    state.walls.push({ x, z: 10, axis: 'x', type: x === 7 ? 'door' : x === 9 ? 'window' : 'wall', material: 'cream' });
  }
  for (let z = 5; z < 10; z++) {
    state.walls.push({ x: 5, z, axis: 'z', type: z === 7 ? 'window' : 'wall', material: 'cream' });
    state.walls.push({ x: 11, z, axis: 'z', type: z === 6 || z === 8 ? 'window' : 'wall', material: 'cream' });
  }
  state.furniture = [
    { x: 5, z: 6, type: 'sofa', rotation: 90 },
    { x: 6, z: 6, type: 'table', rotation: 0 },
    { x: 9, z: 5, type: 'bed', rotation: 0 },
    { x: 8, z: 5, type: 'tv', rotation: 0, on: true },
    { x: 8, z: 6, type: 'console', rotation: 0, on: true },
    { x: 10, z: 5, type: 'fridge', rotation: 270, on: false },
    { x: 10, z: 6, type: 'stove', rotation: 270, on: false },
    { x: 10, z: 7, type: 'sink', rotation: 270, on: false },
    { x: 10, z: 9, type: 'plant', rotation: 0 },
    { x: 5, z: 9, type: 'plant', rotation: 0 },
  ];
  return state;
}

function worldSignature(state) {
  return JSON.stringify([state.roof, ...['floors', 'walls', 'furniture'].map(key =>
    state[key].map(piece => JSON.stringify(piece)).sort())]);
}
const oldStarter = createStarter();
const untouchedStarters = new Set([
  worldSignature(oldStarter),
  worldSignature({ ...oldStarter, furniture: oldStarter.furniture.filter(p => ['sofa', 'table', 'bed', 'plant'].includes(p.type)) }),
]);

/** Remove only an exact old preset; retain every user edit and existing empty save. */
export function restoreWorld(raw) {
  const saved = validateState(raw);
  const hasWorldEdits = saved && ((saved.nature?.length || 0) > 0 || (saved.removedNature?.length || 0) > 0 || (saved.expansions?.length || 0) > 0 || (saved.paths?.length || 0) > 0 || (saved.trails?.length || 0) > 0);
  return !saved || (!hasWorldEdits && untouchedStarters.has(worldSignature(saved))) ? createEmptyWorld() : saved;
}

/** Validate saved data and return a bounded copy containing only recognized fields. */
export function validateState(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.floors) || !Array.isArray(raw.walls) || !Array.isArray(raw.furniture)) return null;
  if (Array.isArray(raw.expansions) && raw.expansions.length > MAX_EXPANSIONS * 4) return null;
  const state = { floors: [], walls: [], furniture: [], roof: raw.roof !== false };
  if (raw.forestTrailInitialized === true) state.forestTrailInitialized = true;
  // Normalize the land first: pieces are then checked against the actual purchased union.
  // An old save without this field retains its original shape and coordinates.
  if (Array.isArray(raw.expansions)) state.expansions = normalizeExpansions(raw.expansions);
  const extraTiles = state.expansions?.length || 0;
  const maxCells = GRID * GRID + extraTiles * TILE_SIZE * TILE_SIZE;
  const maxEdges = GRID * (GRID + 1) * 2 + extraTiles * TILE_SIZE * (TILE_SIZE + 1) * 2;
  // Reject unbounded data rather than spending time processing an arbitrary save.
  if (raw.floors.length > maxCells * 2 || raw.walls.length > maxEdges * 2 || raw.furniture.length > maxCells * 3 * 2) return null;
  if ((Array.isArray(raw.nature) && raw.nature.length > maxCells * 2) || (Array.isArray(raw.removedNature) && raw.removedNature.length > MAX_REMOVED_NATURE)) return null;
  if (Array.isArray(raw.paths) && raw.paths.length > maxCells * 2) return null;
  // Each original segment can be split at most twice per land tile. This bound
  // accommodates every retained tail instead of truncating a legal edited save.
  if (Array.isArray(raw.trails) && raw.trails.length > MAX_TRAILS * MAX_TRAIL_POINTS * (MAX_EXPANSIONS + 1) * 2) return null;
  const floors = new Map();
  for (const p of raw.floors) {
    if (!p || !validCell(state, p.x, p.z)) continue;
    const floor = { x: p.x, z: p.z, material: FLOOR_MATERIALS.has(p.material) ? p.material : 'oak' };
    floors.set(cellKey(floor), floor);
  }
  state.floors = [...floors.values()];
  const walls = new Map();
  for (const p of raw.walls) {
    if (!p || !validEdge(state, p.x, p.z, p.axis) || !WALL_TYPES.has(p.type)) continue;
    if (p.type !== 'wall' && !adjacentFloor(state, p.x, p.z, p.axis)) continue;
    const wall = { x: p.x, z: p.z, axis: p.axis, type: p.type, material: WALL_MATERIALS.has(p.material) ? p.material : 'cream' };
    for(const key of ['front','back'])if(validCoating(p[key]))wall[key]=p[key];
    walls.set(edgeKey(wall), wall);
  }
  state.walls = [...walls.values()];
  const furniture = new Map(), cars=new Set();
  let buggies=0;
  for (const p of raw.furniture) {
    if (!p || !validCell(state, p.x, p.z) || !FURNITURE_TYPES.has(p.type) || (!isVehicle(p.type) && p.type!=='charger' && !hasFloor(state, p.x, p.z))) continue;
    const item = furnitureItem(p);
    if(isVehicle(item.type)){
      if((isBuggy(item.type)&&++buggies>MAX_BUGGIES)||cars.has(item.carId)||furniture.has(furnitureKey(item)))continue;
      cars.add(item.carId);
    }
    furniture.set(furnitureKey(item), item);
  }
  state.furniture = [...furniture.values()];
  if (Array.isArray(raw.paths)) {
    const paths = new Map();
    for (const p of raw.paths) {
      if (!p || !PATH_TYPES.has(p.type) || !validCell(state, p.x, p.z) || hasFloor(state, p.x, p.z)) continue;
      const item = { type: p.type, x: p.x, z: p.z };
      paths.set(cellKey(item), item);
    }
    state.paths = [...paths.values()];
  }
  if (Array.isArray(raw.trails)) {
    const trails = new Map(), roots = new Set(), land = trailLand(state);
    for (const rawTrail of raw.trails) {
      const trail = normalizeTrail(rawTrail);
      if (!trail || (trail.area && !trail.area.length) || !trailIsOnLand(trail, land)) continue;
      const root = trailRootId(trail.id);
      if (!roots.has(root) && roots.size >= MAX_TRAILS) continue;
      roots.add(root); trails.set(trail.id, trail);
    }
    // Saved strokes may sit under floors added later, or end exactly at a
    // clipped land boundary. Only their centreline must remain on owned land.
    state.trails = [...trails.values()];
  }
  if (Array.isArray(raw.nature)) {
    const nature = new Map();
    for (const p of raw.nature) {
      if (!p || !validCell(state, p.x, p.z) || !NATURE_BY_TYPE.has(p.type) || hasFloor(state, p.x, p.z)) continue;
      const item = natureItem(p);
      nature.set(cellKey(item), item);
    }
    state.nature = [...nature.values()];
  }
  if(raw.trackPower===true)state.trackPower=true;
  if(Object.hasOwn(raw,'airfield')){
    const air=raw.airfield;
    if(air!==null&&!fieldClear(state,air,true))return null;
    state.airfield=air&&{type:'airfield',x:air.x,z:air.z,rotation:air.rotation};
    if(raw.forestAirfieldV2===true)state.forestAirfieldV2=true;
  }
  if (Array.isArray(raw.removedNature)) state.removedNature = [...new Set(raw.removedNature.filter(id => validNatureId(state, id)))];
  return state;
}

/** Return a new state for valid edits. The incoming state and its arrays are never mutated. */
export function applyPiece(state, piece) {
  return editPiece(state,piece,false);
}
function editPiece(state,piece,moving) {
  if (!piece || typeof piece !== 'object') return state;
  const { type, x, z, axis } = piece;
  if(type==='airfield'){
    const airfield={type,x,z,rotation:normalizeRotation(piece.rotation)};
    if(state.airfield||!fieldClear(state,airfield))return state;
    return {...state,airfield};
  }
  if(type==='remove-airfield')return state.airfield?{...state,airfield:null}:state;
  if(type==='finish'){
    const wall=state.walls.find(w=>w.x===x&&w.z===z&&w.axis===axis);
    const {face,coating}=piece;
    if(!wall||!['front','back','both'].includes(face)||!(validCoating(coating)||coating==='bare'))return state;
    const next={...wall};
    for(const key of face==='both'?['front','back']:[face]){
      if(coating==='bare')delete next[key];else next[key]=coating;
    }
    const walls=replaceAt(state.walls,next,edgeKey);
    return walls===state.walls?state:{...state,walls};
  }
  if(state.airfield){
    if((type==='floor'||PATH_TYPES.has(type))&&onField(state.airfield,x+.5,z+.5,.49))return state;
    if(WALL_TYPES.has(type)&&onField(state.airfield,x,z,1))return state;
    if(NATURE_BY_TYPE.has(type)&&onField(state.airfield,x+.5,z+.5,1.1))return state;
    if(type==='trail'&&piece.trail?.points?.some(p=>onField(state.airfield,p.x,p.z,1.5)))return state;
  }
  if (type === 'expand') return expandWorld(state, piece.cx, piece.cz);
  if (type === 'remove-expansion') return removeExpansion(state, piece.cx, piece.cz);
  if (type === 'trail') {
    const trails = state.trails || [];
    // A stroke ID identifies one immutable paint action; erasing is a separate action.
    if (trails.some(item => item.id === piece.trail?.id)) return state;
    const trail = resolveTrail(state, piece.trail, piece.blockedAreas || []);
    return !trail || !trail.area.length ? state : { ...state, trails: [...trails, trail] };
  }
  if (type === 'erase-trail') {
    if (!state.trails || typeof piece.id !== 'string') return state;
    const trails = state.trails.filter(trail => trail.id !== piece.id);
    return trails.length === state.trails.length ? state : { ...state, trails };
  }
  if (type === 'roof') {
    const roof = typeof piece.enabled === 'boolean' ? piece.enabled : !state.roof;
    return roof === state.roof ? state : { ...state, roof };
  }
  if (type === 'floor') {
    if (!validCell(state, x, z)) return state;
    const floor = { x, z, material: FLOOR_MATERIALS.has(piece.material) ? piece.material : 'oak' };
    const floors = replaceAt(state.floors, floor, cellKey);
    const nature = state.nature?.filter(p => p.x !== x || p.z !== z);
    const paths = state.paths?.filter(p => p.x !== x || p.z !== z);
    const removesPlant = nature && nature.length !== state.nature.length;
    const removesPath = paths && paths.length !== state.paths.length;
    if (floors === state.floors && !removesPlant && !removesPath) return state;
    return { ...state, floors, ...(removesPlant ? { nature } : {}), ...(removesPath ? { paths } : {}) };
  }
  if (PATH_TYPES.has(type)) {
    if (!validCell(state, x, z) || hasFloor(state, x, z)) return state;
    const paths = replaceAt(state.paths || [], { type, x, z }, cellKey);
    return paths === state.paths ? state : { ...state, paths };
  }
  if (NATURE_BY_TYPE.has(type)) {
    if (!validCell(state, x, z) || hasFloor(state, x, z)) return state;
    const item = natureItem(piece);
    const nature = replaceAt(state.nature || [], item, cellKey);
    return nature === state.nature ? state : { ...state, nature };
  }
  if (type === 'erase-nature') {
    if (!validNatureId(state, piece.natureId) || state.removedNature?.includes(piece.natureId)) return state;
    const removedNature = state.removedNature || [];
    if (removedNature.length >= MAX_REMOVED_NATURE) return state;
    return { ...state, removedNature: [...removedNature, piece.natureId] };
  }
  if (WALL_TYPES.has(type)) {
    if (!validEdge(state, x, z, axis) || (type !== 'wall' && !adjacentFloor(state, x, z, axis))) return state;
    const wall = { x, z, axis, type, material: WALL_MATERIALS.has(piece.material) ? piece.material : 'cream' };
    const original=state.walls.find(w=>edgeKey(w)===edgeKey(wall));
    for(const key of ['front','back']){
      const finish=piece[key]??original?.[key];
      if(validCoating(finish))wall[key]=finish;
    }
    const walls = replaceAt(state.walls, wall, edgeKey);
    return walls === state.walls ? state : { ...state, walls };
  }
  if (FURNITURE_TYPES.has(type)) {
    if (!validCell(state, x, z))return state;
    if(type==='charger'){
      if(onField(state.airfield,x+.5,z+.5,.5)||!canWalk(state,x+.5,z+.5,.49)||isInPond(x+.5,z+.5,.55)||state.furniture.some(f=>f.x===x&&f.z===z))return state;
    }else if(isVehicle(type)){
      // A legacy world may already have more bikes. Keep those bikes movable.
      if(!moving&&isBike(type)&&countBikes(state)>=MAX_BIKES)return state;
      if((isBuggy(type)&&countBuggies(state)>=MAX_BUGGIES)||state.furniture.some(f=>f.carId===carFields(piece).carId))return state;
      if(!fits(vehicle(piece),(a,b,r)=>canWalk(state,a,b,r)))return state;
    }else if(!hasFloor(state,x,z)||state.furniture.some(f=>isVehicle(f.type)&&f.x===x&&f.z===z))return state;
    const item = furnitureItem(piece, state.furniture.find(p => furnitureKey(p) === furnitureKey(piece)));
    const furniture = replaceAt(state.furniture, item, furnitureKey);
    return furniture === state.furniture ? state : { ...state, furniture };
  }
  if (type === 'pet-care' || type === 'toggle') {
    if (!validCell(state, x, z)) return state;
    const target = targetFurniture(state, piece);
    if (!target || !FURNITURE_BY_TYPE.get(target.type)?.interactive) return state;
    if (type === 'pet-care' && (!PET_CARE.has(target.type) || typeof piece.on !== 'boolean')) return state;
    const on = typeof target.on === 'boolean' ? target.on : DEFAULT_ON.has(target.type);
    const nextOn = type === 'pet-care' ? piece.on : PET_CARE.has(target.type) ? true : !on;
    const pair=tvLayout(state,target);
    const furniture=pair?state.furniture.map(f=>f===target||f===pair.partner?{...f,on:nextOn}:f)
      :replaceAt(state.furniture,{...target,on:nextOn},furnitureKey);
    return { ...state, furniture };
  }
  if (type === 'toggle-fan') {
    if (!validCell(state, x, z)) return state;
    const target = targetFurniture(state, { ...piece, targetType: piece.targetType ?? 'ceilingfan' });
    if (target?.type !== 'ceilingfan') return state;
    const fanOn = typeof target.fanOn === 'boolean' ? target.fanOn : true;
    return { ...state, furniture: replaceAt(state.furniture, { ...target, fanOn: !fanOn }, furnitureKey) };
  }
  if (type === 'open') {
    if (!validCell(state, x, z)) return state;
    const target = targetFurniture(state, piece);
    if (!target || !FURNITURE_BY_TYPE.get(target.type)?.openable) return state;
    const open = typeof piece.open === 'boolean' ? piece.open : !target.open;
    if (target.open === open) return state;
    return { ...state, furniture: replaceAt(state.furniture, { ...target, open }, furnitureKey) };
  }
  if (type === 'erase' || type === 'eraser') {
    if (piece.target === 'path') {
      if (!validCell(state, x, z) || !state.paths) return state;
      const paths = state.paths.filter(p => p.x !== x || p.z !== z || (piece.targetType !== undefined && p.type !== piece.targetType));
      return paths.length === state.paths.length ? state : { ...state, paths };
    }
    if (piece.target === 'nature') {
      if (!validCell(state, x, z) || !state.nature) return state;
      const nature = state.nature.filter(p => p.x !== x || p.z !== z);
      return nature.length === state.nature.length ? state : { ...state, nature };
    }
    if (axis === 'x' || axis === 'z') {
      if (!validEdge(state, x, z, axis)) return state;
      const walls = state.walls.filter(p => edgeKey(p) !== edgeKey(piece));
      return walls.length === state.walls.length ? state : { ...state, walls };
    }
    if (!validCell(state, x, z)) return state;
    const target = targetFurniture(state, piece);
    if (target) return { ...state, furniture: state.furniture.filter(p => p !== target) };
    if (piece.targetType !== undefined) return state;
    const floors = state.floors.filter(p => p.x !== x || p.z !== z);
    if (floors.length === state.floors.length) return state;
    const next = { ...state, floors };
    // Windows and doors need a floor on at least one side, including after an edit.
    next.walls = next.walls.filter(p => p.type === 'wall' || adjacentFloor(next, p.x, p.z, p.axis));
    return next;
  }
  return state;
}

/** Take only the selected object out of a temporary placement state. */
export function withoutPiece(state, source) {
  const kind = source?.kind;
  if(kind==='airfield'&&source.piece&&state.airfield)return {...state,airfield:null};
  const list = kind === 'floor' ? 'floors' : kind === 'wall' ? 'walls' : kind === 'nature' ? 'nature' : kind === 'furniture' ? 'furniture' : kind === 'path' ? 'paths' : null;
  if (!list || !source.piece) return state;
  const p = source.piece;
  if (kind === 'nature' && p.natureId) {
    if (!NATURE_BY_TYPE.has(p.type)) return state;
    return applyPiece(state,{type:'erase-nature',natureId:p.natureId});
  }
  const items = state[list] || [];
  const index = items.findIndex(item => item.x === p.x && item.z === p.z && (kind !== 'wall' || item.axis === p.axis) && (kind === 'floor' || item.type === p.type));
  if (index < 0) return state;
  return { ...state, [list]: items.filter((_,i) => i !== index) };
}

/** Atomic relocation: occupied/unsupported destinations leave the original intact. */
export function relocation(state, source, destination) {
  const base = withoutPiece(state, source);
  if (base === state || !destination) return { valid:false, state, base, action:destination };
  const p = source.piece, kind = source.kind;
  const action = { ...p, ...destination, type:kind === 'floor' ? 'floor' : p.type };
  // A moved native object becomes an ordinary grid object; the original id
  // belongs only in removedNature so undo can restore it atomically.
  delete action.natureId;
  if(isVehicle(action.type)){delete action.dx;delete action.dz;delete action.yaw;}
  let valid = validCell(base, action.x, action.z);
  if (kind === 'wall') valid = validEdge(base, action.x, action.z, action.axis) && !base.walls.some(w => edgeKey(w) === edgeKey(action));
  else if (kind === 'floor') {
    valid = valid && !base.floors.some(f => cellKey(f) === cellKey(action)) && !(base.nature || []).some(f => cellKey(f) === cellKey(action));
    if (action.x !== p.x || action.z !== p.z) {
      valid = valid && !state.furniture.some(f => cellKey(f) === cellKey(p));
    }
  } else if (kind === 'furniture') valid = valid && !base.furniture.some(f => furnitureKey(f) === furnitureKey(action));
  else if (kind === 'nature') valid = valid && !(base.nature || []).some(f => cellKey(f) === cellKey(action));
  else if (kind === 'path') valid = valid && !(base.paths || []).some(f => cellKey(f) === cellKey(action));
  const next = valid ? editPiece(base, action,true) : base;
  valid = valid && next !== base;
  if (kind === 'floor') valid = valid && next.walls.every(w => w.type === 'wall' || adjacentFloor(next, w.x, w.z, w.axis));
  return { valid, state:valid ? next : state, base, action };
}

export function relocatePiece(state, source, destination) { return relocation(state, source, destination).state; }

function pointSegmentDistanceSquared(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return (px - (ax + t * dx)) ** 2 + (pz - (az + t * dz)) ** 2;
}

/** States are immutable: cache a spatial index so even a full map stays responsive. */
function collisionIndex(state) {
  const cached = collisionIndexes.get(state);
  if (cached && cached.walls === state.walls && cached.furniture === state.furniture
    && cached.nature === state.nature && cached.floors === state.floors
    && cached.wallCount === state.walls.length && cached.furnitureCount === state.furniture.length
    && cached.natureCount === (state.nature?.length || 0) && cached.floorCount === state.floors.length) return cached.buckets;
  const buckets = new Map();
  const insert = (obstacle, minX, minZ, maxX, maxZ) => {
    for (let z = Math.floor(minZ); z <= Math.floor(maxZ); z++) {
      for (let x = Math.floor(minX); x <= Math.floor(maxX); x++) {
        const key = `${x},${z}`;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(obstacle);
      }
    }
  };
  for(const [a,b] of hangarWalls(state.airfield)){
    insert({kind:'wall',ax:a.x,az:a.z,bx:b.x,bz:b.z},Math.min(a.x,b.x)-.1,Math.min(a.z,b.z)-.1,Math.max(a.x,b.x)+.1,Math.max(a.z,b.z)+.1);
  }
  for (const wall of state.walls) {
    if (wall.type === 'door') continue;
    const bx = wall.x + (wall.axis === 'x' ? 1 : 0);
    const bz = wall.z + (wall.axis === 'z' ? 1 : 0);
    insert({ kind: 'wall', ax: wall.x, az: wall.z, bx, bz }, wall.x, wall.z, bx, bz);
  }
  for (const item of state.furniture) {
    if (item.type === 'cat' || item.type === 'dog' || furnitureLayer(item) !== 'ground' || FURNITURE_BY_TYPE.get(item.type)?.blocking === false) continue;
    let [hx, hz] = FURNITURE_BY_TYPE.get(item.type)?.footprint || [0.3, 0.3];
    const rotation = normalizeRotation(item.rotation);
    let x = item.x + 0.5, z = item.z + 0.5;
    if(isVehicle(item.type)){
      const car=vehicle(item);x=car.x;z=car.z;
      const c=Math.abs(Math.cos(car.yaw)),s=Math.abs(Math.sin(car.yaw));
      [hx,hz]=[hx*c+hz*s,hx*s+hz*c];
    }
    if (item.type === 'diningtable') {
      const layout = getDiningLayout(state, item);
      if (layout.connected) {
        const centerX = (layout.minX + layout.maxX) / 2;
        const centerZ = (layout.minZ + layout.maxZ) / 2;
        const [cos, sin] = [[1, 0], [0, 1], [-1, 0], [0, -1]][rotation / 90];
        x += centerX * cos + centerZ * sin;
        z += -centerX * sin + centerZ * cos;
        hx = (layout.maxX - layout.minX) / 2 + .01;
        hz = (layout.maxZ - layout.minZ) / 2 + .01;
      }
    }
    if (!isVehicle(item.type)&&rotation % 180 === 90) [hx, hz] = [hz, hx];
    insert({ kind: 'furniture', x, z, hx, hz }, x - hx, z - hz, x + hx, z + hz);
  }
  for (const item of state.nature || []) {
    const entry = NATURE_BY_TYPE.get(item.type);
    if (!entry || hasFloor(state, item.x, item.z)) continue;
    let [hx, hz] = entry.footprint;
    const scale = Number.isFinite(item.scale) ? Math.max(.25,Math.min(2,item.scale)) : 1;
    hx *= scale; hz *= scale;
    if (normalizeRotation(item.rotation) % 180 === 90) [hx, hz] = [hz, hx];
    const x = item.x + 0.5, z = item.z + 0.5;
    insert({ kind: 'nature', x, z, hx, hz }, x - hx, z - hz, x + hx, z + hz);
  }
  collisionIndexes.set(state, { walls: state.walls, furniture: state.furniture, nature: state.nature, floors: state.floors,
    wallCount: state.walls.length, furnitureCount: state.furniture.length, natureCount: state.nature?.length || 0, floorCount: state.floors.length, buckets });
  return buckets;
}

/** Circle-versus-scene collision for walking, including wall ends and furniture corners. */
export function canWalk(state, x, z, radius = 0.18) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius < 0) return false;
  if (!isWorldPoint(state, x, z, radius)) return false;
  const wallRadius = radius + 0.065;
  const buckets = collisionIndex(state);
  for (let tileZ = Math.floor(z - wallRadius); tileZ <= Math.floor(z + wallRadius); tileZ++) {
    for (let tileX = Math.floor(x - wallRadius); tileX <= Math.floor(x + wallRadius); tileX++) {
      for (const obstacle of buckets.get(`${tileX},${tileZ}`) || []) {
        if (obstacle.kind === 'wall') {
          if (pointSegmentDistanceSquared(x, z, obstacle.ax, obstacle.az, obstacle.bx, obstacle.bz) < wallRadius ** 2) return false;
        } else {
          const dx = Math.max(0, Math.abs(x - obstacle.x) - obstacle.hx);
          const dz = Math.max(0, Math.abs(z - obstacle.z) - obstacle.hz);
          if (dx * dx + dz * dz < radius * radius || (radius === 0 && dx === 0 && dz === 0)) return false;
        }
      }
    }
  }
  return true;
}

export function isInside(state, x, z) {
  return Number.isFinite(x) && Number.isFinite(z) && hasFloor(state, Math.floor(x), Math.floor(z));
}

/** Prefer the front garden, then a safe outdoor spot, then indoors. Null means no safe spawn. */
export function findSpawn(state, canStand = () => true) {
  const preferred = { x: 7.5, z: 12 };
  if (canWalk(state, preferred.x, preferred.z) && canStand(preferred.x, preferred.z) && !isInside(state, preferred.x, preferred.z)) return preferred;
  let indoor = null;
  const check = (x, z) => {
    const inside = isInside(state, x, z);
    if ((inside && indoor) || !canWalk(state, x, z) || !canStand(x, z)) return null;
    const candidate = { x, z };
    if (!inside) return candidate;
    indoor = candidate;
    return null;
  };
  const checkBase = (dx, dz) => {
    const x = preferred.x + dx / 4, z = preferred.z + dz / 4;
    if (x <= WORLD_MIN || z <= WORLD_MIN || x >= WORLD_MAX || z >= WORLD_MAX) return null;
    return check(x, z);
  };
  // Expanding rings retain quarter-cell passage coverage without sorting 65,000 points.
  // Spatial collision buckets keep the worst-case fully occupied search bounded and local.
  const maxRing = Math.ceil(Math.max(preferred.x - WORLD_MIN, WORLD_MAX - preferred.x, preferred.z - WORLD_MIN, WORLD_MAX - preferred.z) * 4);
  checkBase(0, 0);
  for (let ring = 1; ring <= maxRing; ring++) {
    for (let offset = -ring; offset <= ring; offset++) {
      const candidate = checkBase(offset, -ring) || checkBase(offset, ring);
      if (candidate) return candidate;
    }
    for (let offset = -ring + 1; offset < ring; offset++) {
      const candidate = checkBase(-ring, offset) || checkBase(ring, offset);
      if (candidate) return candidate;
    }
  }
  // Search only purchased tiles, even for long thin extensions or unpurchased holes.
  // Each tile keeps the same quarter-cell coverage; no rectangle spanning distant
  // tiles is allocated or scanned. Try its centre before the detailed local sweep.
  const tiles = normalizeExpansions(state.expansions).map(tile => tileOrigin(tile.cx, tile.cz));
  const distance = tile => (tile.x + TILE_SIZE / 2 - preferred.x) ** 2 + (tile.z + TILE_SIZE / 2 - preferred.z) ** 2;
  tiles.sort((a, b) => distance(a) - distance(b));
  for (const tile of tiles) {
    const center = check(tile.x + TILE_SIZE / 2, tile.z + TILE_SIZE / 2);
    if (center) return center;
    for (let quarterZ = 0; quarterZ <= TILE_SIZE * 4; quarterZ++) {
      for (let quarterX = 0; quarterX <= TILE_SIZE * 4; quarterX++) {
        const candidate = check(tile.x + quarterX / 4, tile.z + quarterZ / 4);
        if (candidate) return candidate;
      }
    }
  }
  return indoor;
}
