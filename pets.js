import {playVoice} from './pet-voice.js?v=cabin1';
// The building save owns placements. This small simulation owns only pet needs,
// current positions and mess, so wandering never moves an item in the editor.
const STORAGE = 'domik-pets-v1';
const PET_TYPES = new Set(['cat', 'dog']);
const CARE_TYPES = new Set(['foodbowl', 'waterbowl', 'litterbox', 'scratchingpost', 'catwalk', 'petbed', 'pettoy']);
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const identity = item => `${item.type}:${item.x},${item.z}`;
const nameOf = type => type === 'cat' ? 'Котик' : 'Собачка';
const finite = (n, fallback) => Number.isFinite(n) ? n : fallback;

export function createPets({THREE, scene, blob, canWalk, canTraverse = () => true, onNotice = () => {}, onChange = () => {}, storageBackend, onStorageError}) {
  let backend = storageBackend;
  try { if (backend === undefined) backend = globalThis.localStorage; } catch (error) { onStorageError?.(error); }
  const animals = new Map(),remoteLeads=new Map();
  const waste = [];
  const wasteGroup = new THREE.Group();
  wasteGroup.name = 'pet-messes';
  scene.add(wasteGroup);
  const leashPositions = new Float32Array(32 * 3);
  const leashGeometry = new THREE.BufferGeometry();
  leashGeometry.setAttribute('position', new THREE.BufferAttribute(leashPositions, 3));
  const leashLine = new THREE.Line(leashGeometry, new THREE.LineBasicMaterial({color: '#dfac62'}));
  leashLine.name = 'dog-leash'; leashLine.visible = false; leashLine.frustumCulled = false; scene.add(leashLine);
  let leashId = null, leadPlayer = null;
  let state = {floors: [], walls: [], furniture: []}, collisionState = state;
  let floorSet = new Set(), care = [], navigation = new Map();
  let clock = 0, lastSave = 0, lastNotice = -10, playing = false, firstVoiceAt = 0;
  let greetings=[];
  let audio = null, audioEnabled = true, lastSound = -10;
  let saved = {animals: {}, waste: []}, restoredWaste = false, initialized = false;
  try {
    const raw = JSON.parse(backend?.getItem(STORAGE) || 'null');
    if (raw && typeof raw.animals === 'object' && Array.isArray(raw.waste)) saved = raw;
  } catch { /* A corrupt or disabled local save must never stop the game. */ }

  const hasFloor = (x, z) => floorSet.has(`${Math.floor(x)},${Math.floor(z)}`);
  const walkable = (x, z, outdoors = false) => (outdoors || hasFloor(x, z)) && canWalk(collisionState, x, z, .11) && canTraverse(x, z, .11);
  function notify(message, force = false) {
    if (force || clock - lastNotice >= 3) { lastNotice = clock; onNotice(message); }
  }
  function snapshot() {
    if (!initialized) {
      return {...JSON.parse(JSON.stringify(saved)), sound: audioEnabled};
    }
    const records = {};
    for (const pet of animals.values()) records[pet.id] = {
      x: pet.x, z: pet.z, hunger: pet.hunger, thirst: pet.thirst, toilet: pet.toilet,
    };
    return {animals: records, waste: waste.map(({x, z}) => ({x, z})), sound: audioEnabled};
  }
  function persist() {
    saved = snapshot();
    let success = true;
    try { backend.setItem(STORAGE, JSON.stringify(saved)); } catch (error) { success = false; onStorageError?.(error); }
    lastSave = clock;
    return success;
  }
  if (typeof saved.sound === 'boolean') audioEnabled = saved.sound;

  function unlockAudio() {
    if (!audioEnabled) return;
    try {
      const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContext) return;
      if (!audio) audio = new AudioContext();
      if (audio.state === 'suspended') audio.resume()?.catch(() => {});
    } catch { /* Sound is optional, including in browsers that block audio. */ }
  }
  function voice(pet, force = false) {
    if (!force && (clock - pet.lastVoice < 17 || clock - lastSound < 2)) return;
    pet.lastVoice = clock;
    pet.voiceTimer = 1.1;
    if (!audioEnabled || !audio || audio.state !== 'running') return;
    lastSound = clock;
    playVoice(audio,pet.type);
  }

  // Half-cell navigation keeps pets away from walls and large furniture. Every
  // edge is sampled too: two free endpoints alone do not prove a wall is open.
  const gridPoint = (x, z) => ({ix: Math.round((x - .25) * 2), iz: Math.round((z - .25) * 2)});
  const nodePoint = (ix, iz) => ({x: ix / 2 + .25, z: iz / 2 + .25});
  const nodeKey = (ix, iz) => `${ix},${iz}`;
  function validNode(ix, iz, outdoors = false) {
    const key = `${outdoors ? 'o' : 'i'}:${nodeKey(ix, iz)}`;
    if (!navigation.has(key)) { const p = nodePoint(ix, iz); navigation.set(key, walkable(p.x, p.z, outdoors)); }
    return navigation.get(key);
  }
  function freeSegment(a, b, outdoors = false) {
    const steps = Math.max(1, Math.ceil(distance(a, b) / .12));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!walkable(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, outdoors)) return false;
    }
    return true;
  }
  function nearestNode(point, outdoors = false) {
    const origin = gridPoint(point.x, point.z), candidates = [];
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      const ix = origin.ix + dx, iz = origin.iz + dz, p = nodePoint(ix, iz);
      if (validNode(ix, iz, outdoors) && freeSegment(point, p, outdoors)) candidates.push({ix, iz, ...p});
    }
    candidates.sort((a, b) => distance(point, a) - distance(point, b));
    return candidates[0] || null;
  }
  function findPath(pet, target, radius = .36, reachable = () => true, outdoors = !!pet.outdoors) {
    const start = nearestNode(pet, outdoors);
    if (!start) return null;
    const queue = [start], visited = new Map([[nodeKey(start.ix, start.iz), null]]);
    let destination = null;
    for (let cursor = 0; cursor < queue.length && cursor < 1800; cursor++) {
      const current = queue[cursor];
      if (distance(current, target) <= radius && reachable(current)) { destination = current; break; }
      const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      directions.sort((a, b) => distance(nodePoint(current.ix + a[0], current.iz + a[1]), target) - distance(nodePoint(current.ix + b[0], current.iz + b[1]), target));
      for (const [dx, dz] of directions) {
        const ix = current.ix + dx, iz = current.iz + dz, key = nodeKey(ix, iz);
        if (visited.has(key) || !validNode(ix, iz, outdoors)) continue;
        const next = {ix, iz, ...nodePoint(ix, iz)};
        if (!freeSegment(current, next, outdoors)) continue;
        visited.set(key, current); queue.push(next);
      }
    }
    if (!destination) return null;
    const path = [];
    for (let cursor = destination; cursor; cursor = visited.get(nodeKey(cursor.ix, cursor.iz))) path.push({x: cursor.x, z: cursor.z});
    // Skip grid corners only when the whole diagonal is clear.
    path.reverse();
    const route = [];
    let from = pet;
    for (let end = 0; end < path.length;) {
      let next = end;
      while (next + 1 < path.length && freeSegment(from, path[next + 1], outdoors)) next++;
      from = path[next]; route.push(from); end = next + 1;
    }
    return route;
  }
  function routeTo(pet, item, purpose) {
    const target = {x: item.x + .5, z: item.z + .5};
    const approachState = {...collisionState, furniture: collisionState.furniture.filter(piece => piece !== item)};
    const reachable = from => {
      const steps = Math.max(1, Math.ceil(distance(from, target) / .12));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, x = from.x + (target.x - from.x) * t, z = from.z + (target.z - from.z) * t;
        if (!hasFloor(x, z) || !canWalk(approachState, x, z, .11)) return false;
      }
      return true;
    };
    const path = findPath(pet, target, .88, reachable);
    if (!path) return false;
    pet.path = path; pet.goal = {purpose, item, target, run:purpose==='play'||(purpose==='eat'&&distance(pet,target)>2)}; pet.wait = 0;
    return true;
  }
  function seek(pet, type, purpose, ready = false) {
    const choices = care.filter(item => item.type === type && (!ready || item.on !== false));
    choices.sort((a, b) => distance(pet, {x: a.x + .5, z: a.z + .5}) - distance(pet, {x: b.x + .5, z: b.z + .5}));
    return choices.some(item => routeTo(pet, item, purpose));
  }
  function wander(pet, purpose = 'walk') {
    const nearby = state.floors.filter(f => distance(pet, {x: f.x + .5, z: f.z + .5}) < 7);
    for (let attempt = 0; attempt < 10 && nearby.length; attempt++) {
      const floor = nearby[Math.floor(Math.random() * nearby.length)];
      const target = {x: floor.x + .5, z: floor.z + .5};
      if (distance(pet, target) < .7 && purpose === 'walk') continue;
      const path = findPath(pet, target);
      if (path) {
        pet.path = path;
        pet.goal = {purpose, target, run:purpose==='walk' && distance(pet,target)>1.8 && pet.trips%2===1};
        return true;
      }
    }
    // A dog released during a walk stays where it is, rather than teleporting home.
    if (pet.outdoors) for (let attempt = 0; attempt < 8; attempt++) {
      const angle = Math.random() * Math.PI * 2, radius = 1 + Math.random() * 2;
      const target = {x: pet.x + Math.sin(angle) * radius, z: pet.z + Math.cos(angle) * radius};
      if (!walkable(target.x, target.z, true)) continue;
      const path = findPath(pet, target);
      if (path) { pet.path = path; pet.goal = {purpose, target, run:purpose==='walk'&&pet.trips%2===1}; return true; }
    }
    return false;
  }
  function reachablePet(player, pet) {
    if (!player || !Number.isFinite(player.x) || !Number.isFinite(player.z)) return false;
    const steps = Math.max(1, Math.ceil(distance(player, pet) / .08));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, x = player.x + (pet.x - player.x) * t, z = player.z + (pet.z - player.z) * t;
      if (!canWalk(collisionState, x, z, .03) || !canTraverse(x, z, .03)) return false;
    }
    return true;
  }
  function getLeashStatus(player) {
    const attached = animals.get(leashId);
    if (attached) return {attached: true, canAttach: false, name: nameOf(attached.type), id: attached.id};
    const nearest = playing && player && [...animals.values()].filter(p => p.type === 'dog' && !remoteLeads.has(p.id) && distance(p, player) <= 1.7 && reachablePet(player, p)).sort((a, b) => distance(player, a) - distance(player, b))[0];
    return {attached: false, canAttach: !!nearest, name: nearest ? nameOf(nearest.type) : 'Собачка', ...(nearest ? {id: nearest.id} : {})};
  }
  function releaseLeash() {
    const pet = animals.get(leashId);
    if (pet) { pet.path = []; pet.goal = null; pet.action = 'idle'; pet.wait = .8; }
    leashId = null; leadPlayer = null; leashLine.visible = false;
  }
  function toggleLeash(player) {
    if (leashId) { releaseLeash(); notify('Поводок снят. Собачка гуляет свободно.', true); return true; }
    const status = getLeashStatus(player);
    if (!status.canAttach) return false;
    leashId = status.id; leadPlayer = {...player};
    const pet = animals.get(leashId); pet.outdoors = true; pet.path = []; pet.goal = null; pet.wait = 0; pet.action = 'leash'; pet.nextLeadPath = 0;
    unlockAudio(); voice(pet, true); notify('Поводок пристёгнут. Собачка пойдёт за тобой!', true); updateLeashLine(player); return true;
  }
  function canLeadTo(x, z) {
    const pet = animals.get(leashId);
    if (!pet || !playing || !leadPlayer) return true;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    const next = Math.hypot(x - pet.x, z - pet.z), current = distance(leadPlayer, pet);
    // Retreat is always possible, including when a corner makes a route longer.
    return next <= 2.6 || next <= current + .00001;
  }
  function followLead(pet, player, dt) {
    pet.outdoors = true; pet.goal = null; pet.perch = null;
    const d = distance(pet, player), direct = freeSegment(pet, player, true);
    if (direct) {
      pet.path = [];
      if (d <= .85) { if (pet.action !== 'pet' || (pet.wait -= dt) <= 0) pet.action = 'leash'; return false; }
      const step = Math.min(d - .85, dt * Math.min(6.2, 2.3 + d * 1.5));
      const next = {x: pet.x + (player.x - pet.x) * step / d, z: pet.z + (player.z - pet.z) * step / d};
      if (freeSegment(pet, next, true)) { pet.yaw = Math.atan2(player.x - pet.x, player.z - pet.z); pet.x = next.x; pet.z = next.z; pet.action = 'walk'; return true; }
      return false;
    }
    if (clock >= (pet.nextLeadPath || 0)) {
      pet.path = findPath(pet, player, .85, from => freeSegment(from, player, true), true) || [];
      pet.nextLeadPath = clock + .45;
    }
    while (pet.path.length && distance(pet, pet.path[0]) < .04) pet.path.shift();
    if (!pet.path.length) { pet.action = 'leash'; return false; }
    const target = pet.path[0], length = distance(pet, target), step = Math.min(length, dt * 5.4);
    const next = {x: pet.x + (target.x - pet.x) * step / length, z: pet.z + (target.z - pet.z) * step / length};
    if (!freeSegment(pet, next, true)) { pet.path = []; pet.nextLeadPath = 0; return false; }
    pet.yaw = Math.atan2(target.x - pet.x, target.z - pet.z); pet.x = next.x; pet.z = next.z; pet.action = 'walk'; return true;
  }
  function updateLeashLine(player, handPosition) {
    const pet = animals.get(leashId);
    leashLine.visible = !!pet && !!player;
    if (!leashLine.visible) return;
    const facing = finite(player.facing, finite(player.yaw, 0));
    const hand = handPosition && [handPosition.x,handPosition.y,handPosition.z].every(Number.isFinite) ? handPosition : {x: player.x - Math.cos(facing) * .25 - Math.sin(facing) * .10, y: (hasFloor(player.x, player.z) ? .13 : 0) + .53, z: player.z + Math.sin(facing) * .25 - Math.cos(facing) * .10};
    const neck = {x: pet.x + Math.sin(pet.group.rotation.y) * .17, y: pet.group.position.y + .46, z: pet.z + Math.cos(pet.group.rotation.y) * .17};
    const points = [neck];
    if (!freeSegment(pet, player, true)) for (const waypoint of pet.path.slice(0, 14)) points.push({...waypoint, y: (hasFloor(waypoint.x, waypoint.z) ? .13 : 0) + .46});
    points.push(hand);
    let index = 0;
    for (let i = 0; i < points.length - 1 && index < 30; i++) {
      const a = points[i], b = points[i + 1];
      leashPositions.set([a.x, a.y, a.z], index++ * 3);
      leashPositions.set([(a.x + b.x) / 2, (a.y + b.y) / 2 - Math.min(.13, Math.max(0, 1.5 - distance(pet, player)) * .10), (a.z + b.z) / 2], index++ * 3);
    }
    leashPositions.set([hand.x, hand.y, hand.z], index++ * 3);
    leashGeometry.setDrawRange(0, index); leashGeometry.attributes.position.needsUpdate = true;
  }
  function addWaste(x, z) {
    if (waste.length >= 40) return;
    const group = new THREE.Group(); group.name = 'pet-waste';
    group.position.set(x, .145, z); wasteGroup.add(group);
    blob(group, 0, .055, 0, .095, '#846244', [1, .65, .85]);
    blob(group, .035, .12, 0, .068, '#967452', [1, .75, .8]);
    waste.push({x, z, group});
  }
  function arrive(pet) {
    const goal = pet.goal; pet.goal = null; pet.path = [];
    if (!goal) return;
    pet.action = goal.purpose; pet.wait = 2.5;
    if (goal.item) pet.yaw = Math.atan2(goal.target.x - pet.x, goal.target.z - pet.z);
    const item = goal.item && care.find(p => identity(p) === identity(goal.item));
    if (goal.purpose === 'eat' || goal.purpose === 'drink' || goal.purpose === 'toilet') {
      if (!item || item.on === false) { pet.action = 'idle'; pet.wait = .5; return; }
      if (goal.purpose === 'eat') { pet.hunger = 1; notify(`${nameOf(pet.type)} поел. Миску можно наполнить клавишей E.`, true); }
      if (goal.purpose === 'drink') { pet.thirst = 1; notify(`${nameOf(pet.type)} попил водички.`, true); }
      if (goal.purpose === 'toilet') { pet.toilet = 0; notify(`${nameOf(pet.type)} сходил в лоток. Подойди и нажми E, чтобы убрать.`, true); }
      onChange({type: 'pet-care', x: item.x, z: item.z, on: false});
      persist();
    } else if (goal.purpose === 'poop') {
      // A tray may have been installed while this pet was already on its way.
      if (seek(pet, 'litterbox', 'toilet', true)) { pet.wait = 0; return; }
      addWaste(pet.x, pet.z); pet.toilet = 0;
      notify(`${nameOf(pet.type)} оставил кучку. Нужен чистый лоток! Рядом с кучкой нажми E.`, true);
      persist();
    } else if (goal.purpose === 'sleep') pet.wait = 9;
    else if (goal.purpose === 'scratch' || goal.purpose === 'climb' || goal.purpose === 'play') {
      pet.wait = 5;
      if (goal.purpose === 'climb' && item) {
        const angle = (item.rotation || 0) * Math.PI / 180;
        pet.perch = {x: item.x + .5 - .14 * Math.cos(angle) - .17 * Math.sin(angle), z: item.z + .5 + .14 * Math.sin(angle) - .17 * Math.cos(angle)};
      }
    }
    else rest(pet);
  }
  function rest(pet) {
    // Idle and sleep are already replicated by the room, including time to wake.
    pet.trips++;
    const nap = pet.trips%3===0 && pet.toilet<.84 && pet.hunger>.45 && pet.thirst>.32;
    pet.action = nap?'sleep':'idle';
    pet.wait = nap?5+Math.random()*2:1.8+Math.random()*2;
  }
  function decide(pet) {
    if (pet.toilet > .88 && seek(pet, 'litterbox', 'toilet', true)) return;
    if (pet.hunger < .52 && seek(pet, 'foodbowl', 'eat', true)) return;
    if (pet.thirst < .45 && seek(pet, 'waterbowl', 'drink', true)) return;
    if (pet.toilet >= 1) {
      if (!wander(pet, 'poop')) { pet.goal = {purpose: 'poop'}; arrive(pet); }
      return;
    }
    const choice = Math.random();
    if (choice < .13 && seek(pet, 'petbed', 'sleep')) return;
    if (choice < .26 && seek(pet, 'pettoy', 'play')) return;
    if (pet.type === 'cat' && choice < .39 && seek(pet, 'scratchingpost', 'scratch')) return;
    if (pet.type === 'cat' && choice < .52 && seek(pet, 'catwalk', 'climb')) return;
    if (!wander(pet)) rest(pet);
  }
  function resetParts(pet) {
    const parts = pet.group.userData.petParts || {};
    for (const part of [parts.head, parts.tail, ...(parts.legs || [])]) {
      if (!part) continue;
      const rest = part.userData.baseRotation;
      if (rest) part.rotation.copy(rest); else part.rotation.set(0, 0, 0);
    }
    pet.group.rotation.z = 0;
  }
  function animateSimplePet(pet,parts,group,ground,walking){
    resetParts(pet);
    for (const [index, leg] of (parts.legs || []).entries()) {
      const phase=pet.type==='dog'?(index===0||index===3?0:Math.PI):index*Math.PI/2;
      if (walking) leg.rotation.x += Math.sin(pet.stepAngle + phase) * (pet.pace>1?.52:.32);
      if (pet.action === 'scratch' && (leg.userData.frontLeg??(index===1||index===3))) leg.rotation.x -= .65 + Math.sin(clock * 13 + index * Math.PI) * .35;
    }
    if (parts.tail) parts.tail.rotation.y += Math.sin(clock * (pet.type === 'dog' ? 9 : 2.5)) * (pet.type === 'dog' ? .45 : .16);
    if (parts.head) {
      const dog=pet.type==='dog',asleep=pet.action==='sleep';
      const phase=clock+(dog?1.13:0);
      const blink=asleep?.04:Math.min(1,.05+Math.abs((phase%3.7)-2.3)*9);
      for(const {mesh,y,sy} of parts.eyes||[]){
        mesh.scale.y=sy*blink;mesh.position.y=(dog?.031:.024)+(y-(dog?.031:.024))*blink;
      }
      if(parts.tongue){
        parts.tongue.visible=!asleep&&!['eat','drink'].includes(pet.action);
        parts.tongue.scale.y=.023+.006*Math.sin(phase*7)+(walking?.006:0);
      }
      for(const [i,pair] of (parts.ears||[]).entries()){
        const twitch=dog?(walking?.17*Math.sin(clock*9):0):Math.pow(Math.max(0,Math.sin(phase*2+i)),19)*.15;
        for(const ear of pair)ear.rotation.z=ear.userData.restAngle+(i?1:-1)*twitch;
      }
      if(parts.chestHeight)parts.body.scale.y=parts.chestHeight*(1+.022*Math.sin(phase*(asleep?2:3.5)));
      if(!walking&&!asleep&&!pet.action)parts.head.rotation.y+=Math.sin(phase*1.4)*.16;
      if (walking) parts.head.rotation.x += Math.sin(clock*9)*.025;
      if (pet.action === 'eat' || pet.action === 'drink') parts.head.rotation.x += .35 + Math.sin(clock * 8) * .12;
      if (pet.voiceTimer > 0) parts.head.rotation.x -= .12;
      if (pet.action === 'pet') parts.head.rotation.z += Math.sin(clock * 3) * .18;
    }
    if (pet.action === 'sleep') { group.rotation.z = .65; group.position.y = ground - .02; }
  }
  function animate(pet, dt, walking) {
    const group = pet.group, parts = group.userData.petParts || {};
    const ground = hasFloor(pet.x, pet.z) ? .13 : 0;
    const travel = walking ? Math.hypot(pet.x-group.position.x,pet.z-group.position.z) : 0;
    group.position.set(pet.x, ground + (walking && !parts.animatePet ? Math.abs(Math.sin(clock * 9)) * .018 : 0), pet.z);
    const delta = Math.atan2(Math.sin(pet.yaw - group.rotation.y), Math.cos(pet.yaw - group.rotation.y));
    group.rotation.y += delta * (1-Math.exp(-dt*12));
    if(parts.animatePet)parts.animatePet(clock,walking,pet.action,pet.voiceTimer>0,{
      dt, distance:travel>dt*7+.08?0:travel, turn:delta, wait:pet.wait, remote:pet.streaming
    });
    else {
      pet.stepAngle=((pet.stepAngle||0)+travel*(pet.pace>1?7.5:14))%(2*Math.PI);
      animateSimplePet(pet,parts,group,ground,walking);
    }
    if (!parts.animatePet && pet.action === 'play') group.position.y += Math.abs(Math.sin(clock * 5)) * .15;
    if (pet.action === 'climb' && pet.perch) {
      const progress = clamp(1 - pet.wait / 5, 0, 1);
      const height = Math.min(1, progress * 4, (1 - progress) * 4);
      const smooth = height * height * (3 - 2 * height);
      group.position.set(pet.x + (pet.perch.x - pet.x) * smooth, .13 + 1.355 * smooth, pet.z + (pet.perch.z - pet.z) * smooth);
    }
    if (!parts.animatePet&&(pet.action === 'toilet' || pet.action === 'poop')) group.position.y -= .035;
    if (pet.action === 'scratch') group.rotation.x = -.2; else group.rotation.x = 0;
    pet.voiceTimer = Math.max(0, pet.voiceTimer - dt);
  }
  function sync(nextState, furnitureGroups) {
    state = nextState;
    collisionState = {...state, furniture: state.furniture.filter(item => !PET_TYPES.has(item.type))};
    floorSet = new Set(state.floors.map(f => `${f.x},${f.z}`)); navigation = new Map();
    care = state.furniture.filter(item => CARE_TYPES.has(item.type));
    const active = new Set();
    for (const group of furnitureGroups) {
      const item = group.userData.piece;
      if (!item || !PET_TYPES.has(item.type)) continue;
      const id = identity(item); active.add(id);
      let pet = animals.get(id);
      if (!pet) {
        const old = saved.animals?.[id] || {};
        pet = {id, type: item.type, x: finite(old.x, item.x + .5), z: finite(old.z, item.z + .5),
          hunger: clamp(finite(old.hunger, .8), 0, 1), thirst: clamp(finite(old.thirst, .85), 0, 1),
          toilet: clamp(finite(old.toilet, .38), 0, 1.1), yaw: (item.rotation || 0) * Math.PI / 180,
          action: 'idle', trips:0, pace:0, wait: .5 + Math.random(), path: [], goal: null, lastVoice: -30, lastRequest: -30, voiceTimer: 0};
        animals.set(id, pet);
      }
      pet.group = group; pet.anchor = {x: item.x + .5, z: item.z + .5, rotation: (item.rotation || 0) * Math.PI / 180};
      if (pet.type === 'dog' && !hasFloor(pet.x, pet.z)) pet.outdoors = true;
      if (!walkable(pet.x, pet.z, !!pet.outdoors)) { pet.x = pet.anchor.x; pet.z = pet.anchor.z; if (pet.id === leashId) releaseLeash(); }
      pet.path = []; pet.goal = null;
      if (playing) animate(pet, 1, false);
    }
    for (const id of animals.keys()) if (!active.has(id)) animals.delete(id);
    if (leashId && !animals.has(leashId)) releaseLeash();
    // Reload persisted mess only once, and discard cells removed by editing.
    if (!restoredWaste && saved.waste) {
      for (const p of saved.waste.slice(0, 40)) if (Number.isFinite(p.x) && Number.isFinite(p.z) && hasFloor(p.x, p.z)) addWaste(p.x, p.z);
      restoredWaste = true;
    }
    for (let i = waste.length - 1; i >= 0; i--) if (!hasFloor(waste[i].x, waste[i].z)) { waste[i].group.removeFromParent(); waste.splice(i, 1); }
    initialized = true;
  }
  function update(dt, time, context = {}) {
    dt = clamp(finite(dt, 0), 0, .25);
    const wasPlaying = playing; playing = !!context.playing;
    wasteGroup.visible = true;
    if (!playing) {
      if (context.mode === 'play') {
        // Modal panels pause the world without moving the dog or detaching it.
        if (context.player) { leadPlayer = {...context.player}; updateLeashLine(context.player, context.hand); }
        return;
      }
      releaseLeash();
      for (const pet of animals.values()) {
        const {animatePet}=pet.group.userData.petParts||{};
        if(animatePet)animatePet(0,false,null,false);else resetParts(pet);
        pet.group.position.set(pet.anchor.x, .13, pet.anchor.z);
        pet.group.rotation.set(0, pet.anchor.rotation, 0);
      }
      if (wasPlaying) persist();
      return;
    }
    if (leashId && context.player) leadPlayer = {...context.player};
    else if (leashId) releaseLeash();
    if (!wasPlaying) {
      greetings=[...new Set(Array.from(animals.values(),p=>p.type))];
      firstVoiceAt=clock+.65;
      for(const pet of animals.values())pet.lastVoice=clock;
    }
    clock += dt;
    if (greetings.length && clock>=firstVoiceAt && audioEnabled && audio?.state==='running') {
      const kind=greetings.shift();
      const pet=Array.from(animals.values()).find(v=>v.type===kind);
      if (pet) {
        voice(pet,true);
        notify(kind==='cat'?'Мяу! Котик рад тебя видеть.':'Гав! Собачка рада тебя видеть.');
      }
      firstVoiceAt=clock+2.4;
    }
    for (const pet of animals.values()) {
      const remote=remoteLeads.get(pet.id)||(!context.replica?null:pet.remote);
      if(remote&&pet.id!==leashId){
        const [,x,z,yaw,action,hunger,thirst,toilet,height,wait]=remote;
        const d=Math.hypot(x-pet.x,z-pet.z);
        const k=!pet.streaming||d>6?1:1-Math.exp(-dt*10);
        if(!pet.streaming){pet.goal=null;pet.path=[];pet.perch=null;}
        pet.streaming=true;
        pet.x+=(x-pet.x)*k;pet.z+=(z-pet.z)*k;pet.yaw=yaw;
        pet.outdoors=pet.type==='dog'&&!hasFloor(x,z);
        Object.assign(pet,{action,hunger,thirst,toilet,wait});
        animate(pet,dt,d>.003&&['leash','walk'].includes(action));
        if(action==='climb')pet.group.position.y=height;
        continue;
      }
      if(context.replica&&pet.id!==leashId)continue;
      pet.streaming=false;
      pet.hunger = Math.max(0, pet.hunger - dt * .006);
      pet.thirst = Math.max(0, pet.thirst - dt * .004);
      pet.toilet = Math.min(1.1, pet.toilet + dt * .009);
      if ((pet.hunger < .42 || pet.thirst < .32) && clock - pet.lastRequest > 24) {
        pet.lastRequest = clock; voice(pet);
        notify(`${pet.type === 'cat' ? 'Мяу!' : 'Гав!'} ${nameOf(pet.type)} ${pet.hunger < .42 ? 'просит кушать. Наполни миску клавишей E.' : 'хочет пить. Нужна миска с водой.'}`);
      } else if (clock - pet.lastVoice > 30 && context.player && distance(pet, context.player) < 6) voice(pet);
      let walking = false;
      if (pet.id === leashId && context.player) {
        walking = followLead(pet, context.player, dt);
      } else if (pet.path.length) {
        const dog = pet.type==='dog';
        const pace = pet.goal?.run ? (dog?2.55:2.19) : (dog?.78:.66);
        const left = distance(pet,pet.path[pet.path.length-1]);
        // Brake before the endpoint and slow down for tight corners.
        const first = pet.path[0], angle = Math.atan2(first.x-pet.x,first.z-pet.z);
        const turn = Math.max(.24,Math.cos(angle-pet.group.rotation.y));
        const desired = Math.min(pace*turn,Math.sqrt(8*left+.01));
        pet.pace += clamp(desired-pet.pace,-dt*6,dt*4.8);
        let budget = dt*pet.pace;
        while (pet.path.length && budget>0) {
          const target = pet.path[0], d = distance(pet,target), step = Math.min(d,budget);
          if(d<.001){pet.path.shift();continue;}
          const next = {x:pet.x+(target.x-pet.x)*step/d,z:pet.z+(target.z-pet.z)*step/d};
          if(!freeSegment(pet,next,!!pet.outdoors)){
            pet.path=[];pet.goal=null;pet.wait=.5;pet.action='idle';break;
          }
          pet.yaw=Math.atan2(target.x-pet.x,target.z-pet.z);
          pet.x=next.x;pet.z=next.z;walking=true;pet.action='walk';
          budget-=step;
          if(step===d)pet.path.shift();
        }
        if(!pet.path.length){pet.pace=0;arrive(pet);}
      } else {
        pet.pace = 0;
        pet.wait -= dt;
        if (pet.wait <= 0) { pet.action = 'idle'; decide(pet); }
      }
      animate(pet, dt, walking);
    }
    updateLeashLine(context.player, context.hand);
    if (clock - lastSave >= 5) persist();
  }
  function nearestInteraction(player) {
    if (!player || !playing) return null;
    const visible = target => {
      const steps = Math.max(1, Math.ceil(distance(player, target) / .1));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        if (!canWalk(collisionState, player.x + (target.x - player.x) * t, player.z + (target.z - player.z) * t, .03)) return false;
      }
      return true;
    };
    const mess = waste.filter(p => distance(player, p) < 1.35 && visible(p)).sort((a, b) => distance(player, a) - distance(player, b))[0];
    if (mess) return {kind: 'waste', item: mess, label: 'E — убрать кучку'};
    const pet = [...animals.values()].filter(p => distance(player, p) < 1.45 && visible(p)).sort((a, b) => distance(player, a) - distance(player, b))[0];
    return pet ? {kind: 'pet', item: pet, label: `E — погладить ${pet.type === 'cat' ? 'котика' : 'собачку'}`} : null;
  }
  function interact(player) {
    const target = nearestInteraction(player);
    if (!target) return false;
    unlockAudio();
    if (target.kind === 'waste') {
      target.item.group.removeFromParent(); waste.splice(waste.indexOf(target.item), 1);
      notify('Чисто! Поставь лоток и следи, чтобы он оставался чистым.', true); persist();
    } else {
      const pet = target.item;
      pet.path = []; pet.goal = null; pet.action = 'pet'; pet.wait = 2;
      pet.yaw = Math.atan2(player.x - pet.x, player.z - pet.z);
      voice(pet, true); notify(`${nameOf(pet.type)} ${pet.type === 'cat' ? 'мурчит от удовольствия' : 'радостно виляет хвостом'}!`, true);
    }
    return true;
  }
  const round=v=>Math.round(v*1000)/1000;
  function sample(p){
    const pos=p.group.position;
    return [p.id,round(pos.x),round(pos.z),round(p.yaw),p.action,round(p.hunger),round(p.thirst),round(p.toilet),round(pos.y),round(p.wait)];
  }
  function broadcast(){
    return {pets:[...animals.values()].map(sample),waste:waste.map(p=>[round(p.x),round(p.z)])};
  }
  function receive(frame,takeOver){
    for(const row of frame.pets){
      const p=animals.get(row[0]);if(!p||p.id===leashId)continue;
      p.remote=row;
      if(takeOver){
        const [,x,z,yaw,action,hunger,thirst,toilet,,wait]=row;
        Object.assign(p,{x,z,yaw,action,hunger,thirst,toilet,wait,path:[],goal:null,outdoors:p.type==='dog'&&!hasFloor(x,z)});
      }
    }
    if(waste.length===frame.waste.length&&frame.waste.every(([x,z],i)=>distance({x,z},waste[i])<.01))return;
    for(const p of waste)p.group.removeFromParent();
    waste.length=0;
    for(const [x,z] of frame.waste)if(hasFloor(x,z))addWaste(x,z);
  }
  function leads(rows,self){
    remoteLeads.clear();
    for(const [peer,row] of rows)if(peer!==self){
      if(leashId===row[0]){releaseLeash();notify('Собачка уже на прогулке с другим игроком',true);}
      remoteLeads.set(row[0],row);
    }
  }
  function contact(id,x,z){
    if(id==='clean'){
      const i=waste.findIndex(p=>distance(p,{x,z})<.1);
      if(i>=0){waste[i].group.removeFromParent();waste.splice(i,1);}
      return;
    }
    const p=animals.get(id);
    if(!p||distance(p,{x,z})>2)return;
    Object.assign(p,{path:[],goal:null,action:'pet',wait:2});
    voice(p,true);
  }
  function getStatus() {
    const labels = {walk: 'Гуляет', leash: 'На поводке', eat: 'Кушает', drink: 'Пьёт', toilet: 'В лотке', poop: 'Нужен лоток', sleep: 'Спит', scratch: 'Точит коготки', climb: 'Играет на котоходе', play: 'Играет', pet: 'Рад ласке', idle: 'Отдыхает'};
    return [...animals.values()].map(pet => ({type: pet.type, name: nameOf(pet.type), hunger: Math.round(pet.hunger * 100), thirst: Math.round(pet.thirst * 100),
      status: pet.hunger < .42 ? 'Просит кушать' : pet.thirst < .32 ? 'Хочет пить' : labels[pet.action] || 'Гуляет'}));
  }
  function reset() {
    releaseLeash();
    for (const pet of animals.values()) { pet.hunger = .8; pet.thirst = .85; pet.toilet = .38; pet.x = pet.anchor.x; pet.z = pet.anchor.z; pet.path = []; pet.goal = null; pet.action = 'idle'; pet.wait = 1; }
    for (const p of waste) p.group.removeFromParent(); waste.length = 0; persist();
  }
  function relocate(source, target) {
    if (!source || !target || source.type !== target.type || !PET_TYPES.has(source.type)) return false;
    const oldId = identity(source), newId = identity(target), pet = animals.get(oldId);
    if (!pet || (oldId !== newId && animals.has(newId))) return false;
    if (leashId === oldId) releaseLeash();
    animals.delete(oldId); pet.id = newId; pet.x = target.x + .5; pet.z = target.z + .5;
    pet.anchor = {x: pet.x, z: pet.z, rotation: (target.rotation || 0) * Math.PI / 180};
    pet.yaw = pet.anchor.rotation; pet.path = []; pet.goal = null; pet.action = 'idle'; pet.wait = .5; pet.outdoors = false;
    animals.set(newId, pet); persist(); return true;
  }
  return {sync, update, interact,broadcast,receive,leads,contact,lead:()=>animals.has(leashId)?sample(animals.get(leashId)):null,neck:id=>animals.get(id)?.group.position, getInteraction: player => nearestInteraction(player)?.label || null, getStatus, unlockAudio, reset, save: persist, get state() { return snapshot(); },
    getInteractionTarget(player){const target=nearestInteraction(player);return target?{kind:target.kind,...(target.item.id?{id:target.item.id}:{}),x:target.item.x,z:target.item.z}:null;},
    getLeashStatus, toggleLeash, releaseLeash, canLeadTo, relocate,
    isNear: (x, z, radius = 1) => playing && [...animals.values()].some(pet => distance(pet, {x, z}) < radius),
    setSound(enabled) { audioEnabled = !!enabled; if (audioEnabled && audio) unlockAudio(); persist(); }, getSound: () => audioEnabled};
}
