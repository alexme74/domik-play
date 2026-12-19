import {createAdventure} from './adventure.js?v=forest1';
import {createMouseLook} from './mouse-look.js?v=look1';
import {tvLayout,tvPower} from './tv-layout.js?v=tv1';
import {createRoomGadgets,portable,sourceId} from './room-gadgets.js?v=raid1';
import {createTelevision} from './television.js?v=tv1';
import {createLiveRoom,furnishingId} from './live-room.js?v=raid1';
import {installHandControls} from './hand-controls.js';
import {createFinishes} from './cabin.js';
import * as THREE from './vendor/three.module.js';
import { GRID, WORLD_MIN, WORLD_MAX, applyPiece, canWalk, findSpawn, isInside, relocation, resolveTrail, initializeForestTrail, countPieces } from './model.js?v=giants1';
import {glide} from './parachute.js?v=giants1';
import {installChargers} from './electric.js?v=giants1';
import {forestCard} from './forest-walk.js?v=admin1';
import {AIRFIELD,fieldPose,localPoint,runwayStart} from './airfield.js?v=giants1';
import {coverings,createCoverings,isSwatch,pattern} from './wall-coverings.js?v=ride2';
import {createInstruments} from './instruments.js?v=giants1';
import {prepareGround,buildGround} from './circuit.js?v=giants1';
import {chassisY,cushionHeight,VEHICLES,PAINTS,isBuggy,isVehicle,isPlane,isBike,mouseSteering,MAX_BUGGIES,countBuggies,MAX_BIKES,countBikes,fits,vehicle} from './buggy.js?v=giants1';
import {createDriving} from './driving.js?v=giants1';
import { FURNITURE, furnitureSeat } from './catalog.js?v=raid1';
import { addFurnitureVisual, updateFurnitureOpen, updateFurnitureVisual, updateFurnitureMotion } from './furniture.js?v=lifeart1';
import { createRobotVacuums } from './robot-vacuum.js?v=room2';
import { PATHS, PATH_BY_TYPE, addPathVisual, addTrailVisual, legacyTrailSegments } from './paths.js';
import { GADGETS } from './gadgets.js?v=tv1';
import { createForest } from './forest.js?v=giants1';
import { createAvatar } from './avatar.js?v=lifeart1';
import { createHomeLife } from './home-life.js?v=raid1';
import { FOODS, findStandPosition } from './life.js?v=tv1';
import { createPlayerNeeds } from './player-needs-ui.js?v=hp1';
import { createDaylight } from './daylight.js?v=look1';
import { createPlacementPreview } from './placement-preview.js?v=giants1';
import { createPets } from './pets.js?v=lifeart1';
import { NATURE, NATURE_BY_TYPE, addNatureVisual } from './nature.js';
import { getDiningLayout } from './dining-table.js';
import { TILE_SIZE, getWorldTiles, getWorldBounds, tileOrigin, isWorldPoint } from './map-expansion.js?v=ride2';
import { createExpansionUI } from './expansion-ui.js?v=ride2';
import { setupGuestAccess } from './guest-access.js?v=ray1';
import { createMultiplayer, visiblePlayer } from './multiplayer.js?v=lifeart1';
import { createSaveButton } from './world-backup.js?v=admin1';
import { formatPieceCount } from './main-menu.js?v=admin1';
import { createWildlife } from './wildlife.js?v=lifeart1';
import { createFishing } from './fishing.js';
import { getFishingSpot, isInPond, POND } from './pond.js';

export function startGame({worldId,worldLibrary,onExit}) {
const furnitureByType = new Map([...FURNITURE,...VEHICLES,AIRFIELD].map(item=>[item.type,item]));

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const guest=worldLibrary.guest===true;
const savedWorld=worldLibrary.get(worldId);
if(!savedWorld)throw new Error('Сохранённый мир не найден.');
const runtime={...savedWorld.runtime};
let sessionReady=false,saving=false,saveQueued=false;
const storageBackend={
 getItem:key=>runtime[key]??null,
 setItem(key,value){if(runtime[key]===String(value))return;runtime[key]=String(value);},
 removeItem(key){if(!(key in runtime))return;delete runtime[key];}
};
const racing=worldId===forestCard.id||savedWorld.id===forestCard.id||
 (savedWorld.name==='Лесная поляна'&&savedWorld.world.walls.some(w=>w.axis==='z'&&w.x===2)&&
  savedWorld.world.walls.some(w=>w.axis==='z'&&w.x===18));
const loadGround=world=>installChargers(prepareGround(initializeForestTrail(world),racing,worldId===forestCard.id),racing);
let state=loadGround(savedWorld.world),hangar=null;
let storageAvailable = true;
let savedPlayer=null,exiting=false;
try { savedPlayer=JSON.parse(storageBackend.getItem('domik-player-v1')||'null'); } catch {}
if($('#active-world-name'))$('#active-world-name').textContent=savedWorld.name;
let hand;
let mode = 'build', selected = 'floor', material = 'cream', rotation = 0, roofVisible = false;
let panMode=false, nearbyItem=null, moving=false, petPrompt=null;
const touchLayout=matchMedia('(pointer:coarse),(max-width:980px),(max-height:550px)');
let moveSource=null, moveAction=null, moveObject=null, moveAnchor=null, activity=null, sleepRemaining=0, homeLife;
let wallGroups=[],furnitureGroups=[],natureGroups=[];
let expansionUI=null,gridSignature='';
let interaction=null,needs,fishing=null;
let pathStroke=null;
let history = [], hover = null, hoveredAction = null, hoverPointer = null, toastTimer, doorLeaves = [];
const keys = new Set(), touchMoves = new Set();
const canvas = $('#world');
let renderer;
try { renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:false}); }
catch { const note=document.createElement('div');note.className='webgl-error';note.textContent='Для 3D-игры нужен WebGL. Открой игру в современном браузере с включённым аппаратным ускорением.';document.body.append(note);throw new Error('WebGL unavailable'); }
const mobileGPU=matchMedia('(pointer:coarse)').matches;
function pixelRatio(w,h){
 const budget=mobileGPU?1400000:2250000;
 return Math.min(devicePixelRatio,mobileGPU?1.35:1.65,Math.sqrt(budget/Math.max(1,w*h)));
}
renderer.setPixelRatio(pixelRatio(innerWidth,innerHeight));
renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#b4cbbc');
scene.fog = new THREE.Fog('#b4cbbc', 34, 80);
const camera = new THREE.PerspectiveCamera(42, 1, .06, 8000);
const hemi = new THREE.HemisphereLight('#fff7e5','#8aab91', 1.8);scene.add(hemi);
const sunlight = new THREE.DirectionalLight('#fff3d6', 2.8);
sunlight.position.set(-8,18,10);sunlight.castShadow=true;
const shadowSize=mobileGPU?1024:1536;
sunlight.shadow.mapSize.set(shadowSize,shadowSize);
Object.assign(sunlight.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:1,far:85});
sunlight.shadow.camera.updateProjectionMatrix();
sunlight.shadow.normalBias=.035; sunlight.shadow.bias=-.0003;scene.add(sunlight);
sunlight.target.position.set(8,0,8);scene.add(sunlight.target);
const world = new THREE.Group();scene.add(world);
const structure = new THREE.Group();world.add(structure);
const roofs = new THREE.Group();world.add(roofs);

const grid = new THREE.Group();world.add(grid);
const ghost = new THREE.Group();world.add(ghost);
const trailPreview = new THREE.Group();world.add(trailPreview);
const palette = {
 cream:'#f5e9d3',brick:'#c57861',wood:'#ac7954',oak:'#d3ad78',stone:'#c3c9bf',
 trim:'#faf4e6',glass:'#a6d4d3',roof:'#cc7357',green:'#5b875c',dark:'#344f45'
};
const mats = new Map();
function mat(color, extra={}) {const key=color+JSON.stringify(extra);if(!mats.has(key))mats.set(key,new THREE.MeshStandardMaterial({color,roughness:.85,...extra}));return mats.get(key);}
const cube = new THREE.BoxGeometry(1,1,1);
const finishes=createFinishes(),coatWall=createCoverings(THREE);
const sphere = new THREE.IcosahedronGeometry(1,1);
function box(parent,x,y,z,w,h,d,color,extra={}) {const mesh=new THREE.Mesh(cube,mat(color,extra));mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
function blob(parent,x,y,z,s,color,scale=[1,1,1]){const mesh=new THREE.Mesh(sphere,mat(color));mesh.position.set(x,y,z);mesh.scale.set(s*scale[0],s*scale[1],s*scale[2]);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
function cylinder(parent,x,y,z,r1,r2,h,color,n=8){const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,n),mat(color));mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
function clearGroup(group){while(group.children.length){const obj=group.children.pop();obj.parent=null;obj.traverse(child=>{if(child.isSkinnedMesh)child.skeleton.dispose();if(child.geometry&&child.geometry!==cube&&child.geometry!==sphere&&!child.userData.sharedGeometry)child.geometry.dispose();if(child.userData?.ownedTexture)child.material.map?.dispose();if(child.userData?.ownedMaterial)child.material.dispose();});}}

const forest=createForest({scene,box,blob,cylinder,mat,min:WORLD_MIN,max:WORLD_MAX});
const wildlife=createWildlife({THREE,scene,canTraverse:forest.canTraverse});
const appearance=JSON.parse(runtime['domik-life-v1']||'{}').appearance;
const avatar=createAvatar({scene,appearance});
const player={x:7.5,z:12,yaw:0,pitch:.55,firstPitch:0,distance:5.7,bob:0,facing:0,jumpHeight:0,jumpVelocity:0};
let paint='honey',bothSides=false,wheel=0;
let multiplayer=null;
const driving=createDriving({scene,clearBoss:(...args)=>adventure.clearBoss(...args),disabled:id=>adventure.disabled(id),bail:openChute,refresh:()=>multiplayer?.refresh(),guest,world:()=>state,groups:()=>furnitureGroups,forest,player,notice:toast,
 park(next){state=next;history=[];rebuild();},leave:()=>stopActivity(true)});
const instruments=createInstruments($('.game'),driving,()=>stopActivity(),openChute);
function onDryLand(action){return fits(vehicle(action),(x,z,r)=>forest.canTraverse(x,z,r));}
function vehicleError(){
 if(isPlane(selected))return 'Нужно свободное место для крыльев · попробуй поставить на полосу';
 if(isBike(selected))return countBikes(state)>=MAX_BIKES?'В мире уже шесть байков. Перенеси или убери один из них.':'Для мотоцикла нужно свободное место на суше';
 return countBuggies(state)>=MAX_BUGGIES?'В мире уже три багги. Перенеси или убери один из них.':'Нужно свободное место на суше, примерно 2 × 3 м';
}
function colors(){
 $('#car-colors').hidden=!isVehicle(selected);
 $('#car-count').hidden=!isBuggy(selected)&&!isBike(selected);
 $('#air-tools').hidden=!state.airfield||(!isPlane(selected)&&selected!=='airfield');
 $('#park-plane').hidden=!isPlane(selected);
 $('#wall-options').hidden=!isSwatch(selected);
 $('#car-count').textContent=isBike(selected)?countBikes(state)+' / '+MAX_BIKES:countBuggies(state)+' / '+MAX_BUGGIES;
 for(const button of $$('[data-paint]'))button.setAttribute('aria-pressed',String(button.dataset.paint===paint));
}
const daylight=createDaylight({scene,hemi,sunlight,storageBackend,onStorageError:storageError});
function rebuildGrid(){
 const tiles=getWorldTiles(state),signature=JSON.stringify(tiles);if(signature===gridSignature)return;gridSignature=signature;
 for(const g of [...grid.children]){g.geometry.dispose();for(const m of Array.isArray(g.material)?g.material:[g.material])m.dispose();grid.remove(g);}
 for(const tile of tiles){const origin=tileOrigin(tile.cx,tile.cz),g=new THREE.GridHelper(TILE_SIZE,TILE_SIZE,'#7b9e71','#7b9e71');g.position.set(origin.x+TILE_SIZE/2,.035,origin.z+TILE_SIZE/2);g.material.transparent=true;g.material.opacity=.13;grid.add(g);}
}

function addWall(w,parent=structure,preview=false){
 const g=new THREE.Group();g.userData={kind:'wall',piece:w};g.position.set(w.x+(w.axis==='x'?.5:0),.12,w.z+(w.axis==='z'?.5:0));if(w.axis==='z')g.rotation.y=-Math.PI/2;parent.add(g);
 if(!preview)wallGroups.push(g);
 const c=palette[w.material]||palette.cream;
 if(w.type==='wall')box(g,0,1.1,0,1.03,2.2,.14,c);
 if(w.type==='window'){
  box(g,0,.41,0,1.03,.82,.14,c);box(g,0,1.99,0,1.03,.42,.14,c);
  box(g,-.44,1.3,0,.13,.96,.14,c);box(g,.44,1.3,0,.13,.96,.14,c);
  box(g,0,1.3,0,.77,.96,.025,palette.glass,{transparent:true,opacity:.52,roughness:.2,metalness:.1});
  for(const x of [-.37,0,.37])box(g,x,1.3,.01,.045,.97,.19,palette.trim);
  for(const y of [.82,1.3,1.78])box(g,0,y,.01,.79,.045,.19,palette.trim);
  box(g,0,.79,0,.91,.07,.31,'#e3b981');
  box(g,0,1.836,0,.90,.052,.232,palette.trim);
 }
 if(w.type==='door'){
  box(g,-.45,1.1,0,.13,2.2,.16,c);box(g,.45,1.1,0,.13,2.2,.16,c);box(g,0,2.06,0,.8,.28,.16,c);
  box(g,-.385,.94,0,.045,1.88,.19,palette.trim);box(g,.385,.94,0,.045,1.88,.19,palette.trim);box(g,0,1.89,0,.8,.07,.19,palette.trim);
  const leaf=new THREE.Group();leaf.position.set(-.36,0,0);g.add(leaf);
  const paint=w.material==='brick'?'#248e86':w.material==='wood'?'#497a6b':'#448782';
  box(leaf,.36,.92,0,.7,1.81,.055,paint);
  for(const sign of [-1,1]){
   box(leaf,.36,1.32,sign*.034,.50,.64,.021,'#95d5d2');
   for(const y of [1.0,1.32,1.64])box(leaf,.36,y,sign*.047,.54,.029,.025,'#fce7b9');
   for(const x of [.104,.36,.616])box(leaf,x,1.32,sign*.047,.028,.667,.025,'#fce7b9');
   box(leaf,.36,.467,sign*.037,.52,.62,.023,'#28655e');
   box(leaf,.36,.467,sign*.05,.459,.553,.018,paint);
   box(leaf,.619,.854,sign*.046,.058,.146,.035,'#976437');
   blob(leaf,.619,.88,sign*.081,.041,'#ffd47e');
  }
  if(!preview)doorLeaves.push({leaf,x:w.x+(w.axis==='x'?.5:0),z:w.z+(w.axis==='z'?.5:0)});
 }
 coatWall(g,w,g.children.filter(mesh=>mesh.isMesh&&mesh.material===mat(c)));
 if(w.material==='brick'||w.material==='wood'){
  for(const mesh of g.children)if(mesh.isMesh&&mesh.material===mat(c))finishes.panel(mesh,w.material);
 }
 if(w.type!=='door')box(g,0,.055,0,1.04,.11,.19,'#e4dcc8');
 box(g,0,2.22,0,1.04,.09,.19,palette.trim);
}

function supportHeight(item){
 const support=state.furniture.find(f=>f.x===item.x&&f.z===item.z&&!furnitureByType.get(f.type)?.mount);
 if(!support)return 0;
 const height=({table:.68,diningtable:.82,bed:.53,sofa:.50,chair:.52,console:.54,retroconsole:.54,tv:.54,computer:.74,stove:.92,sink:.88,microwave:1.09,washer:.89,dishwasher:.89,wardrobe:1.54,bookshelf:1.48,fridge:1.50})[support.type];
 if(height!==undefined)return height;
 // Unusual supports still place the object on top, never inside the furniture.
 const temporary=new THREE.Group(),visual=addFurnitureVisual({...support,x:0,z:0},{THREE,parent:temporary,box,blob,cylinder,mat});
 const top=new THREE.Box3().setFromObject(visual).max.y-.13;clearGroup(temporary);return Number.isFinite(top)?Math.max(0,top):0;
}
function addFurniture(item,parent=structure,original=item){
 const diningLayout=item.type==='diningtable'?(item.diningLayout||getDiningLayout(state,item)):null;
 const g=addFurnitureVisual(item,{THREE,parent,box,blob,cylinder,mat,diningLayout,
  television:parent===structure?television:null,tvLayout:parent===structure?tvLayout(state,item):null,
  supportHeight:furnitureByType.get(item.type)?.mount==='surface'?supportHeight(original):0,active:parent===structure});
 if(parent===structure)furnitureGroups.push(g);
}
function refreshGadgets(){
 if(homeLife?.context&&portable(homeLife.context.item))homeLife.closeContext();
 for(const g of furnitureGroups)if(portable(g.userData.piece)){structure.remove(g);clearGroup(g);}
 furnitureGroups=furnitureGroups.filter(g=>!portable(g.userData.piece));
 gadgets.items().filter(portable).forEach(p=>addFurniture(p));
 nearbyItem=null;
}
function addPath(item,parent=structure){return addPathVisual(item,{THREE,parent,box,blob});}
function addTrail(item,parent=structure,options={}){return addTrailVisual(item,{THREE,parent,box,blob,cylinder,mat,...options});}
function addFloor(f,parent=structure){
 const floor=box(parent,f.x+.5,.075,f.z+.5,.99,.13,.99,palette[f.material]||palette.oak);floor.userData={kind:'floor',piece:f};
 finishes.finish(floor,f.material==='stone'?'stone':'oak');
}
function addNature(item,parent=structure){const g=addNatureVisual(item,{THREE,parent,box,blob,cylinder,mat});if(parent===structure)natureGroups.push(g);return g;}
const placementPreview=createPlacementPreview({THREE,parent:ghost,clearGroup,box,addFloor,addWall,addFurniture,addNature,addPath});
const robotVacuums=createRobotVacuums({THREE,scene,canWalk,box,blob,onNotice:toast});
const petChanges=[];
const pets=createPets({THREE,scene,box,blob,cylinder,canWalk,canTraverse:forest.canTraverse,onNotice:toast,onChange:action=>petChanges.push(action),storageBackend,onStorageError:storageError});
const gadgets=createRoomGadgets({world:()=>state,playing:()=>mode==='play',refresh:refreshGadgets,
 bag:ids=>homeLife?.guestBag(ids)});
const adventure=createAdventure({THREE,scene,avatar,player,world:()=>state,id:worldId,
 guest,hour:()=>daylight.state.playHour,cylinder,
 listener:()=>({x:player.x,y:(activity?.y??0)+player.jumpHeight+1.2,z:player.z,yaw:player.yaw}),
 camera,firstPerson:()=>firstPerson,
 opponents:()=>multiplayer?.opponents()||[],health:value=>needs?.setHealth(value),respawn:respawnPlayer,
 forest,free:canWalk,clearInput,clear:lineClear,box,blob,clearGroup,toast,
 groups:()=>furnitureGroups,vehiclePosition:item=>driving.position(item.carId)||vehicle(item),
 online:()=>!!worldLibrary.room,clock:()=>live.serverTime(),
 refresh:()=>multiplayer?.refresh(),restore:()=>driving.refreshCollisions(),
 rideId:()=>driving.car?.id,
 canPlay:()=>mode==='play'&&(!activity||activity.ride)&&!interaction&&!fishing?.active&&!$('dialog[open]')&&!homeLife?.context,
 disembark:id=>{
  driving.interruptFlight(id);
  if(driving.car?.id!==id)return;
  if(driving.car.altitude>.5)openChute(true);else stopActivity(true);
  toast('Техника восстановится через 20 секунд');
 }
});
const live=createLiveRoom({arcade:adventure,world:()=>state,pets,wildlife,robots:robotVacuums,active:()=>mode==='play'&&!document.hidden,
 apply:applySwitches,onLoans:gadgets.receive,wake:()=>multiplayer?.refresh()});
const television=createTelevision({THREE,clock:live.serverTime,clearInput,change:tuneTV,watch:()=>needs.action('play'),
 find:target=>state.furniture.find(f=>f.type==='tv'&&f.x===target.x&&f.z===target.z)});
let petSound=true;
try{petSound=localStorage.getItem('domik-pet-sound')!=='off';}catch{}
pets.setSound(petSound);
function updatePetSound(){const b=$('#pet-sound');b.textContent=petSound?'Звук: вкл.':'Звук: выкл.';b.setAttribute('aria-pressed',String(petSound));}
updatePetSound();
let petHudTimer=0;
function updatePetHud(dt){
 petHudTimer-=dt;if(petHudTimer>0)return;petHudTimer=.5;
 const status=pets.getStatus();$('#pets-hud').hidden=mode!=='play'||!status.length;
 const leash=pets.getLeashStatus(player);$('#leash-toggle').hidden=mode!=='play'||(!leash.attached&&!leash.canAttach);$('#leash-toggle').textContent=leash.attached?'Отстегнуть поводок · L':'Пристегнуть поводок · L';$('#leash-toggle').setAttribute('aria-pressed',String(leash.attached));$('#leash-status').hidden=!leash.attached;$('#leash-status').textContent=leash.attached?`${leash.name} гуляет с тобой`:'';
 const rows=status.slice(0,6).map(p=>{const row=document.createElement('div');row.className='pet-status-row';const name=document.createElement('strong');name.textContent=(p.type==='cat'?'🐱 ':'🐶 ')+p.name;const details=document.createElement('span');details.textContent=p.status;const needs=document.createElement('small');needs.textContent=`Сытость ${p.hunger}% · вода ${p.thirst}%`;row.append(name,details,needs);return row;});
 const chips=status.map(p=>{
  const chip=document.createElement('div');chip.className='pet-chip';chip.title=`${p.name}: ${p.status} · Сытость ${p.hunger}% · Вода ${p.thirst}%`;
  const icon=document.createElement('span');icon.className='pet-chip-icon';icon.textContent=p.type==='cat'?'🐱':'🐶';icon.setAttribute('aria-hidden','true');chip.append(icon);
  for(const [key,label,emoji] of [['hunger','Сытость','🍽'],['thirst','Вода','💧']]){
   const need=document.createElement('span');need.className='pet-mini-need';
   const symbol=document.createElement('span');symbol.textContent=emoji;symbol.setAttribute('aria-hidden','true');
   const meter=document.createElement('progress');meter.max=100;meter.value=p[key];meter.setAttribute('aria-label',`${p.name} — ${label}`);meter.setAttribute('aria-valuetext',`${p[key]}%`);meter.style.setProperty('--pet-color',`hsl(${4+p[key]*1.1} 48% 47%)`);
   const value=document.createElement('span');value.className='pet-mini-value';value.textContent=`${p[key]}%`;need.append(symbol,meter,value);chip.append(need);
  }
  return chip;
 });
 $('#pet-summary').replaceChildren(...chips);
 if(status.length>6){const more=document.createElement('span');more.textContent=`И ещё ${status.length-6} питомцев`;rows.push(more);}
 $('#pet-status').replaceChildren(...rows);
}
function addRoofs(){
 if(!state.roof)return;
 for(const f of state.floors)box(roofs,f.x+.5,2.36,f.z+.5,1.01,.06,1.01,'#f0e5cf');
 for(const x of new Set(state.floors.map(f=>f.x))){
  const zs=state.floors.filter(f=>f.x===x).map(f=>f.z).sort((a,b)=>a-b);
  let start=0;
  for(let i=0;i<zs.length;i++){
   if(i<zs.length-1&&zs[i+1]===zs[i]+1)continue;
   const first=zs[start],last=zs[i]+1,len=last-first,half=len/2+.18,rise=Math.min(1.2,len*.23),angle=Math.atan2(rise,half);
   for(const side of [-1,1]){
    const m=box(roofs,x+.5,2.4+rise/2,(first+last)/2+side*half/2,1.035,.11,Math.hypot(half,rise),'#cf795e');
    m.rotation.order='YXZ';m.rotation.y=side<0?Math.PI:0;m.rotation.x=angle;
    finishes.panel(m,'roof','roof');
   }
   box(roofs,x+.5,2.43+rise,(first+last)/2,1.04,.13,.15,'#b7624c');
   const mid=(first+last)/2,top=z=>2.4+rise*(1-Math.abs(z-mid)/half);
   for(let z=first;z<last;z++)for(const side of [-1,1]){
    if(state.floors.some(f=>f.x===x+side&&f.z===z))continue;
    const faceX=x+(side===1?1:0);
    const points=[[faceX,2.32,z],[faceX,2.32,z+1],[faceX,top(z+1),z+1]];
    if(mid>z&&mid<z+1)points.push([faceX,top(mid),mid]);
    points.push([faceX,top(z),z]);
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
    const indices=[];for(let n=1;n<points.length-1;n++)indices.push(0,n,n+1);geometry.setIndex(indices);geometry.computeVertexNormals();
    const gable=new THREE.Mesh(geometry,mat('#eee2ca',{side:THREE.DoubleSide}));gable.castShadow=true;gable.receiveShadow=true;roofs.add(gable);
   }
   start=i+1;
  }
 }
}
function rebuild(){
 television.reset();adventure.reset();
 state=roomFurniture(state,live.changes());
 colors();
 clearGroup(structure);clearGroup(roofs);doorLeaves=[];wallGroups=[];furnitureGroups=[];natureGroups=[];
 forest.setExpansions(state.expansions||[]);rebuildGrid();
 const paved=buildGround(THREE,structure,state.airfield,racing);
 hangar=state.airfield?addFurnitureVisual(state.airfield,{THREE,parent:structure,box,blob,cylinder,mat,racing}).getObjectByName('hangar'):null;
 for(const trail of legacyTrailSegments(state.paths||[])){const g=addTrail(trail);g.userData={kind:'path',piece:trail.legacy};}
 const chargers=state.furniture.filter(f=>f.type==='charger');
 (state.trails||[]).forEach(t=>addTrail(t));state.floors.forEach(f=>addFloor(f));state.walls.forEach(w=>addWall(w));gadgets.items().forEach(f=>addFurniture(f));addRoofs();forest.setFloors([...state.floors,...paved,...chargers]);daylight.setFloors(state.floors);
 (state.nature||[]).forEach(p=>addNature(p));forest.setRemoved(state.removedNature||[]);
 pets.sync(state,furnitureGroups);petHudTimer=0;
 wildlife.sync(state,mode==='play'?player:undefined);
 robotVacuums.sync(state,furnitureGroups);
 roofs.visible=mode==='play'||roofVisible;
 $('#piece-count').textContent=formatPieceCount(countPieces(state));
 const bounds=getWorldBounds(state);$('#world-size').textContent=state.expansions?.length?`${((state.expansions.length+1)*TILE_SIZE*TILE_SIZE).toLocaleString('ru-RU')} м²`:`${bounds.width} × ${bounds.depth} м`;
 expansionUI?.refresh();
 $('#undo').disabled=!history.length;
 $('#roof-toggle').classList.toggle('active',roofVisible);
 $('#roof-toggle').setAttribute('aria-pressed',String(roofVisible));
 const roofButton=$('[data-piece="roof"]');if(roofButton){roofButton.classList.toggle('active',state.roof);roofButton.setAttribute('aria-pressed',String(state.roof));}
 updateGhost();
}
function storageError(){storageAvailable=false;$('#save-status').textContent='Не сохранено';$('#save-status').classList.add('save-error');}
let lastNotice='';
worldLibrary.events?.addEventListener('status',({detail:{message,error}})=>{
 storageAvailable=!error;
 $('#save-status').textContent=error?'Не сохранено':message;
 $('#save-status').classList.toggle('save-error',error);
 if(error&&message!==lastNotice){lastNotice=message;toast(message);}
 if(message==='Сохранено')lastNotice='';
});
// Persist construction immediately. Simulation and inventory have their own checkpoint timer.
function saveLayout(){
 live.layout(state,true);rebuild();
 if(guest)return;
 if(!sessionReady||saving||saveQueued||exiting)return;
 saveQueued=true;
 queueMicrotask(()=>{saveQueued=false;if(!exiting)saveSession();});
}
function saveSession(finishStroke=false){
 if(guest)return true;
 if(finishStroke===true)finishPathStroke();
 if(saving)return false;
 saving=true;
 let ok=true;
 try{
  for(const system of [daylight,pets,needs,homeLife])if(system?.save?.()===false)ok=false;
  const position=activity?.chute?activity.stand:activity?.ride?(driving.exitSpot(canMove)||activity.stand):activity?(findStandPosition(activity.item,activity.stand,canMove,lineClear)||findDrySpawn()||player):player;
  storageBackend.setItem('domik-player-v1',JSON.stringify({x:position.x,z:position.z,yaw:player.yaw,pitch:player.pitch,firstPitch:player.firstPitch,distance:player.distance,facing:player.facing,firstPerson,mode,view:{yaw:view.yaw,pitch:view.pitch,distance:view.distance,target:{x:view.target.x,y:view.target.y,z:view.target.z}}}));
  if(ok){worldLibrary.saveSession(worldId,live.snapshot(driving.snapshot()),runtime);if(!worldLibrary.events){storageAvailable=true;$('#save-status').textContent='Сохранено';$('#save-status').classList.remove('save-error');}}
 }catch{ok=false;}finally{saving=false;}
 if(!ok)storageError();
 return ok;
}
async function exitToMenu(){
 if(exiting)return;
 clearInput();cancelMove();cancelInteraction();fishing?.cancel();homeLife?.close();
 if(!saveSession(true)){toast('Не удалось сохранить мир. Повтори попытку.');return;}
 exiting=true;driving.silence();
 if(worldLibrary.flush){
  try{await worldLibrary.flush();}
  catch(error){
   if(!confirm(error.message+'\nВыйти без сохранения изменений?')){exiting=false;return;}
  }
 }
 multiplayer?.stop();adventure.dispose();television.dispose();clearInterval(autosaveTimer);onExit();
}
function toast(text){clearTimeout(toastTimer);$('#toast').textContent=text;$('#toast').classList.add('show');toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2600);}
function commit(next,petRelocation=null){if(guest||JSON.stringify(next)===JSON.stringify(state))return false;history.push({world:structuredClone(live.snapshot(state)),petRelocation});if(history.length>60)history.shift();if(petRelocation)pets.relocate(petRelocation.from,petRelocation.to);state=next;saveLayout();return true;}
function undo(){if(guest)return;finishPathStroke();cancelMove();if(!history.length)return;const previous=history.pop();if(previous.petRelocation)pets.relocate(previous.petRelocation.to,previous.petRelocation.from);state=previous.world;saveLayout();toast('Последнее действие отменено');}

const view={yaw:Math.PI*.22,pitch:.72,distance:24,target:new THREE.Vector3(8,.3,8)};
const CLOSE_VIEW=1.35;

function fitMap(expanding=false){
 const b=getWorldBounds(state),pad=expanding?TILE_SIZE:0;
 view.target.set((b.minX+b.maxX)/2,0,(b.minZ+b.maxZ)/2);view.pitch=1.08;
 view.distance=Math.max(60,Math.max(b.width+pad*2,b.depth+pad*2)*2.1/Math.min(1,camera.aspect));updateCamera();
}
let firstPerson=false;
try{firstPerson=localStorage.getItem('domik-camera-view')==='first';}catch{}
if(typeof savedPlayer?.firstPerson==='boolean')firstPerson=savedPlayer.firstPerson;
function updateViewControl(){
 $('#camera-view').setAttribute('aria-pressed',String(firstPerson));
 $('#camera-view').setAttribute('aria-label',firstPerson?'Включить вид со стороны':'Включить вид из глаз персонажа');
 document.body.classList.toggle('first-person',mode==='play'&&firstPerson);
 avatar.group.visible=mode==='play'&&!firstPerson;
}
function toggleCameraView(keyboard=false){
 if(mode!=='play')return;
 mouseLook.reset();adventure.stop();drag=null;
 firstPerson=!firstPerson;
 try{localStorage.setItem('domik-camera-view',firstPerson?'first':'third');}catch{}
 updateViewControl();updateCamera();updateCutaway(1);
 if(firstPerson&&keyboard===true)mouseLook.request();
}
function updateCamera(){
 camera.far=mode==='build'?Math.max(8000,view.distance*3):8000;
 if(mode==='build'){
  const offset=new THREE.Vector3(Math.sin(view.yaw)*Math.cos(view.pitch),Math.sin(view.pitch),Math.cos(view.yaw)*Math.cos(view.pitch)).multiplyScalar(view.distance);
  camera.position.copy(view.target).add(offset);camera.lookAt(view.target);camera.fov=42;
 }else{
  const floorY=activity?.y??(isInside(state,player.x,player.z)?.13:0);
  if(firstPerson){
   camera.position.set(player.x,avatar.eyeHeight[activity?.pose||'stand']+floorY+player.jumpHeight,player.z);
   const ride=activity?.ride&&driving.car;
   if(ride){
    const bike=isBike(ride.type),plane=isPlane(ride.type);
    const lean=bike&&driving.passenger&&adventure.armed;
    const seatX=bike?(lean?-.29:0):(driving.passenger?-1:1)*(plane?.314:.347);
    const seatZ=bike?(driving.passenger?-.433:.046):plane?.018:-.121;
    // The eye and the instrument panel use the same chassis transform.
    camera.rotation.set(-ride.pitch,ride.yaw,ride.bank,'YXZ');
    camera.position.set(seatX,cushionHeight(ride.type)+avatar.eyeHeight.sit+(lean?.085:0),seatZ-.084).applyQuaternion(camera.quaternion);
    camera.position.x+=ride.x;camera.position.y+=ride.altitude+chassisY;camera.position.z+=ride.z;
    camera.rotateY(player.yaw-ride.yaw);
    camera.rotateX(-player.firstPitch-(bike?.195:plane?.169:.128));
    camera.fov=camera.aspect<.85?96:82;
   }else{camera.rotation.set(-player.firstPitch,player.yaw,0,'YXZ');camera.fov=72;}
  }else{
   const close=1-THREE.MathUtils.smoothstep(player.distance,CLOSE_VIEW,3);
   const level=activity?.pose==='lie'?.24:((activity?.pose==='sit'?.45:.85)+.44*close)*avatar.heightScale;
   const center=driving.car||player;
   const target=new THREE.Vector3(center.x,(activity?.chute?2:level)+floorY+player.jumpHeight,center.z);
   const pitch=activity?.ride?Math.max(.34,player.pitch):player.pitch*(1-.51*close);
   const offset=new THREE.Vector3(Math.sin(player.yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(player.yaw)*Math.cos(pitch)).multiplyScalar(activity?.chute?Math.max(7,player.distance):activity?.ride?Math.max(isPlane(driving.car.type)?8:4,player.distance):player.distance);
   camera.position.copy(target).add(offset);camera.lookAt(target);camera.fov=52;
  }
 }
 camera.near=.06;
 camera.updateProjectionMatrix();
 camera.updateMatrixWorld();
 updateGhost();
}
function resize(){const w=innerWidth,h=innerHeight;renderer.setPixelRatio(pixelRatio(w,h));renderer.setSize(w,h,false);camera.aspect=w/h;updateCamera();}
addEventListener('resize',resize);
function setMode(next){
 if(next===mode||(guest&&next!=='play'))return;
 if(activity?.chute||driving.car?.altitude||driving.car?.route){toast('Сначала приземлись');return;}
 mouseLook.reset();adventure.stop();
 finishPathStroke();
 fishing?.cancel();
 expansionUI?.setActive(false);
 cancelInteraction();player.jumpHeight=0;player.jumpVelocity=0;
 cancelMove();homeLife?.close();stopActivity(true);sleepRemaining=0;$('#sleep-overlay').hidden=true;if(next==='build')pets.releaseLeash();
 const spawn=next==='play'?findDrySpawn():null;
 if(next==='play'&&!spawn){toast('Нет места для прогулки. Освободи немного пространства.');return;}
 hand?.reset();mode=next;daylight.setPlaying(mode==='play');needs?.setVisible(mode==='play');keys.clear();touchMoves.clear();hover=null;hoveredAction=null;hoverPointer=null;placementPreview.hide();avatar.group.visible=mode==='play';nearbyItem=null;$('#interact').hidden=true;
 if(mode==='build')robotVacuums.update(0,{playing:false,player});
 petHudTimer=0;$('#pets-hud').hidden=true;
 natureGroups.forEach(g=>g.visible=true);
 document.body.classList.toggle('playing',mode==='play');
 const toggle=$('#mode-toggle');toggle.setAttribute('aria-label',mode==='play'?'Строить':'Гулять');toggle.title=mode==='play'?'Перейти в режим строительства':'Перейти в режим прогулки';toggle.querySelector('use').setAttribute('href',mode==='play'?'#i-hammer':'#i-play');
 $('#pet-details').hidden=true;$('#pets-toggle').setAttribute('aria-expanded','false');
 $('#play-hud').hidden=mode!=='play';$('#touch-controls').hidden=mode!=='play';grid.visible=mode==='build';roofs.visible=mode==='play'||roofVisible;
 $('#life-hud').hidden=mode!=='play';
 if(gadgets.changed)refreshGadgets();
 if(mode==='play'){
  player.x=spawn.x;player.z=spawn.z;player.pitch=.55;
  const door=state.walls.find(w=>w.type==='door');const look=door?{x:door.x+(door.axis==='x'?.5:0),z:door.z+(door.axis==='z'?.5:0)}:{x:8,z:8};
  player.yaw=Math.atan2(player.x-look.x,player.z-look.z);player.facing=player.yaw;
  toast('Прогулка началась. Двери открываются сами.');
 }else {if(hangar)hangar.visible=true;wallGroups.forEach(g=>g.scale.y=1);toast('Снова в мастерской');}
 updateViewControl();updateHint();updateCamera();multiplayer?.refresh();
}
function updateHint(){
 if(expansionUI?.active){$('#hint').textContent='Нажми на участок с плюсом · 64 × 64 м нового леса · Ctrl+Z — отменить';return;}
 if(mode==='build'&&PATH_BY_TYPE[selected]){$('#hint').textContent='Рисуй свободную линию мышью — без сетки · Ctrl+Z — отменить дорожку';$('#rotate-view').title='Повернуть камеру';$('#rotate-view').setAttribute('aria-label','Повернуть камеру');return;}
 const hints={floor:'Нажми на клетку, чтобы положить пол',wall:'Нажми на край клетки, чтобы поставить стену',window:'Поставь окно на краю пола или вместо стены',door:'Поставь дверь на краю пола или вместо стены',sofa:'Поставь диван на пол · R — повернуть',table:'Поставь стол на пол · R — повернуть',bed:'Поставь кровать на пол · R — повернуть',plant:'Поставь растение на пол',erase:'Нажми на деталь, чтобы убрать её'};
 $('#hint').textContent=mode==='play'?'W A S D — идти · E — использовать':selected==='diningtable'?'Поставь рядом со столом — секции соединятся · R — повернуть':NATURE_BY_TYPE[selected]?'Нажми на траву, чтобы поставить · R — повернуть':furnitureByType.has(selected)?'Стрелка — перед · R — повернуть · нажми, чтобы поставить':selected==='erase'?'Нажми на деталь, растение или камень, чтобы убрать':hints[selected];
 const turnLabel=furnitureByType.has(selected)||NATURE_BY_TYPE[selected]?'Повернуть деталь · R':'Повернуть камеру';
 $('#rotate-view').title=turnLabel;$('#rotate-view').setAttribute('aria-label',turnLabel);
 if(selected==='move'){$('#hint').textContent=moveSource?'Выбери новое место · R — повернуть · Esc — отменить':'Нажми на установленный объект, чтобы перенести или повернуть';$('#rotate-view').title='Повернуть выбранный объект · R';$('#rotate-view').setAttribute('aria-label','Повернуть выбранный объект');}
 if(mode==='build'&&selected==='ceilingfan')$('#hint').textContent='Выбери клетку пола — люстра будет под потолком, над мебелью';
 if(mode==='build'&&isVehicle(selected))$('#hint').textContent=isPlane(selected)?'R — повернуть · E — в кабину · Q — взлёт и посадка':'Выбери цвет · R — повернуть · E — сесть за руль';
 if(mode==='build'&&selected==='airfield')$('#hint').textContent=state.airfield?'Аэродром уже есть · выбери перенос или ластик':'Ангар и полоса 9 × 33 м · R — повернуть';
 if(mode==='build'&&selected==='charger')$('#hint').textContent='Поставь на суше · для зарядки остановись рядом на байке или багги';
 if(mode==='build'&&isSwatch(selected))$('#hint').textContent=selected==='bare'?'Нажми на стену, чтобы снять покрытие':bothSides?'Нажми на стену, чтобы покрыть обе стороны':'Нажми на видимую сторону стены, окна или двери';
 if(mode==='build'&&furnitureByType.get(selected)?.activity==='gadget')$('#hint').textContent='Положи на пол или мебель · В прогулке можно взять в руки';
}
function selectPiece(type){
 if(guest)return;
 finishPathStroke();
 clearGroup(trailPreview);
 expansionUI?.setActive(false);
 cancelMove();
 if(type==='roof'){commit(applyPiece(state,{type:'roof'}));roofVisible=state.roof;roofs.visible=roofVisible;rebuild();toast(state.roof?'Крыша добавлена. Можно скрыть её кнопкой справа.':'Крыша убрана');return;}
 if(isVehicle(type)){paint=VEHICLES.find(b=>b.type===type).paint;}
 selected=type;colors();hoveredAction=null;$$('[data-piece]').forEach(b=>{if(b.dataset.piece!=='roof'){b.classList.toggle('active',b.dataset.piece===type);b.setAttribute('aria-pressed',String(b.dataset.piece===type));}});
 grid.visible=mode==='build'&&!PATH_BY_TYPE[type];
 $('#erase').classList.toggle('active',type==='erase');$('#erase').setAttribute('aria-pressed',String(type==='erase'));
 $('#move-tool').classList.toggle('active',type==='move');$('#move-tool').setAttribute('aria-pressed',String(type==='move'));
 canvas.style.cursor=type==='erase'?'crosshair':'default';updateHint();updateGhost();
}

const raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2();
const groundPlane=new THREE.Plane(new THREE.Vector3(0,1,0),-.15);
function getGround(e){const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);const p=new THREE.Vector3();return raycaster.ray.intersectPlane(groundPlane,p)?p:null;}
function tvCell(obj,hit){
 const item=obj?.userData?.piece;
 if(item?.type!=='tv'||!tvLayout(state,item)?.main)return obj;
 const other=tvLayout(state,item).partner;
 if(Math.floor(hit.point.x)===other.x&&Math.floor(hit.point.z)===other.z)
  return furnitureGroups.find(g=>g.userData.piece===other)||obj;
 return obj;
}
function pickObject(e,includeNature=false){
 getGround(e);
 const targets=includeNature?[...structure.children,...forest.editableObjects()]:structure.children;
 for(const hit of raycaster.intersectObjects(targets,true)){
  let obj=hit.object;while(obj&&obj!==structure&&!obj.userData.kind)obj=obj.parent;
  obj=tvCell(obj,hit);
  if(obj?.userData.kind&&obj.visible)return obj;
 }
 return null;
}
function cancelMove(){if(moveObject)moveObject.visible=true;moveSource=null;moveAction=null;moveObject=null;moveAnchor=null;$('#move-controls').hidden=true;placementPreview.hide();}
function startMove(e){
 const obj=pickObject(e,true);if(!obj){toast('Выбери деталь, мебель, растение, камень или гриб');return;}
 if(obj.userData.kind==='trail'){toast('Тропинку можно убрать ластиком и нарисовать заново');return;}
 const {kind}=obj.userData,piece=kind==='furniture'?live.savedPiece(obj.userData.piece):obj.userData.piece;moveSource={kind,piece:{...piece}};moveObject=obj;moveObject.visible=false;
 rotation=piece.rotation||0;moveAction={...piece,type:kind==='floor'?'floor':piece.type};
 if(piece.natureId){moveAction.x=Math.floor(piece.x);moveAction.z=Math.floor(piece.z);}
 moveAnchor={clientX:e.clientX,clientY:e.clientY};
 $('#move-controls').hidden=false;$('#move-label').textContent=`Перенос: ${furnitureByType.get(piece.type)?.label||NATURE_BY_TYPE[piece.type]?.label||PATH_BY_TYPE[piece.type]?.label||({floor:'Пол',wall:'Стена',door:'Дверь',window:'Окно'})[piece.type||kind]||'деталь'}`;
 showMovePreview();toast(touchLayout.matches?'Выбери новое место или нажми на стрелку поворота.':'Выбери место. R — повернуть, Esc — вернуть на место.');
}
function moveTarget(point){
 if(!point||!moveSource)return null;
 const p=moveSource.piece,kind=moveSource.kind;
 if(kind==='wall'){const axis=moveAction?.axis||p.axis;return{...p,axis,x:axis==='z'?Math.round(point.x):Math.floor(point.x),z:axis==='x'?Math.round(point.z):Math.floor(point.z)};}
 return {...p,type:kind==='floor'?'floor':p.type,x:Math.floor(point.x),z:Math.floor(point.z),rotation};
}
function showMovePreview(){
 if(!moveSource||!moveAction)return;
 const result=relocation(state,moveSource,moveAction);if(isVehicle(result.action.type)&&!onDryLand(result.action))result.valid=false;placementPreview.show(result.action,result.base,result.valid);$('#move-place').disabled=!result.valid;
 $('#hint').textContent=result.valid?'Нажми, чтобы поставить · R — повернуть · Esc — отменить':'Место занято или нет опоры · выбери другую клетку';
}
function finishMove(){
 if(!moveSource||!moveAction)return;const result=relocation(state,moveSource,moveAction);if(isVehicle(result.action.type)&&!onDryLand(result.action))result.valid=false;
 if(!result.valid){toast('Нужна свободная клетка с подходящей опорой. Освободи пол под мебелью перед переносом пола.');return;}
 const petRelocation=['cat','dog'].includes(moveSource.piece.type)?{from:moveSource.piece,to:result.action}:null;
 cancelMove();commit(result.state,petRelocation);toast('Объект установлен · Ctrl+Z — отменить');
}
function getAction(point){
 if(!point||!isWorldPoint(state,point.x,point.z))return null;
 const b=getWorldBounds(state),x=Math.min(b.maxX-1,Math.floor(point.x)),z=Math.min(b.maxZ-1,Math.floor(point.z));
 const edgeX=Math.abs(point.x-Math.round(point.x)),edgeZ=Math.abs(point.z-Math.round(point.z));
 const wallType=['wall','window','door'].includes(selected);
 if(wallType||(selected==='erase'&&Math.min(edgeX,edgeZ)<.22)){
  return edgeZ<=edgeX?{type:selected,x,z:Math.round(point.z),axis:'x',material,rotation}:{type:selected,x:Math.round(point.x),z,axis:'z',material,rotation};
 }
 if(isVehicle(selected))return {type:selected,x,z,rotation,paint};
 return{type:selected,x,z,material:selected==='floor'?(material==='brick'?'stone':'oak'):material,rotation};
}
function actionAt(e){
 const point=getGround(e);
 if(isSwatch(selected)){
  const obj=pickObject(e);if(obj?.userData.kind!=='wall')return null;
  const {x,z,axis}=obj.userData.piece;
  const front=axis==='x'?camera.position.z>z:camera.position.x<x;
  return {type:'finish',x,z,axis,face:bothSides?'both':front?'front':'back',coating:selected};
 }
 if(selected==='erase'||['wall','window','door'].includes(selected)){
  const targets=selected==='erase'?[...structure.children,...forest.editableObjects()]:structure.children;
  const hits=raycaster.intersectObjects(targets,true);
  for(const hit of hits){let obj=hit.object;while(obj&&obj!==structure&&!obj.userData.kind)obj=obj.parent;
  obj=tvCell(obj,hit);
   if(!obj?.userData.kind)continue;
   const {kind,piece}=obj.userData;
   if(selected==='erase'&&kind==='airfield')return {...piece,type:'remove-airfield'};
   if(selected==='erase'&&kind==='trail')return {type:'erase-trail',id:piece.id};
   if(selected==='erase'&&kind==='path')return {type:'erase',target:'path',x:piece.x,z:piece.z};
   if(selected==='erase'&&kind==='furniture')return {type:'erase',targetType:piece.type,x:piece.x,z:piece.z};
   if(selected==='erase'&&kind==='nature'){
    if(piece.natureId)return{type:'erase-nature',natureId:piece.natureId,x:piece.x-.5,z:piece.z-.5,previewType:piece.type,rotation:piece.rotation||0,scale:piece.scale||1};
    return{type:'erase',target:'nature',x:piece.x,z:piece.z,previewType:piece.type,rotation:piece.rotation||0};
   }
   if(selected==='erase'||kind==='wall')return{type:selected,x:piece.x,z:piece.z,...(kind==='wall'?{axis:piece.axis}:{}),material,rotation};
   break;
  }
 }
 return getAction(point);
}
function updateGhost(){
 if(mode!=='build'){placementPreview.hide();clearGroup(trailPreview);return;}
 if(expansionUI?.active){placementPreview.hide();clearGroup(trailPreview);if(hoverPointer)getGround(hoverPointer);expansionUI.hover(hoverPointer?raycaster:null);updateHint();return;}
 updateHint();
 if(PATH_BY_TYPE[selected]){placementPreview.hide();if(!pathStroke){clearGroup(trailPreview);if(hoverPointer&&!panMode&&!drag?.moved){const p=trailPoint(hoverPointer);if(p){const stamp={id:'preview',type:selected,width:.8,points:[p,{x:p.x+.02,z:p.z}]};showTrailPreview(stamp);}}}return;}
 if(selected==='move'){
  if(moveSource){if(hoverPointer&&!drag?.moved&&!panMode&&(!moveAnchor||Math.hypot(hoverPointer.clientX-moveAnchor.clientX,hoverPointer.clientY-moveAnchor.clientY)>3)){moveAnchor=null;moveAction=moveTarget(getGround(hoverPointer))||moveAction;}showMovePreview();}
  else placementPreview.hide();return;
 }
 if(!hoverPointer||panMode||drag?.moved){placementPreview.hide();return;}
 hover=getGround(hoverPointer);hoveredAction=actionAt(hoverPointer);
 if(hoveredAction?.type==='erase-trail'){
  placementPreview.hide();clearGroup(trailPreview);
  const trail=state.trails?.find(t=>t.id===hoveredAction.id);
  if(trail)addTrail(trail,trailPreview,{preview:true,valid:false});
  $('#hint').textContent='Нажми, чтобы убрать всю выделенную тропинку · Ctrl+Z — вернуть';
  return;
 }else clearGroup(trailPreview);
 if(hoveredAction?.type==='remove-airfield'){
  placementPreview.show({...hoveredAction,type:'airfield'},state,false);
  $('#hint').textContent='Убрать полосу и ангар · техника останется на месте';return;
 }
 if(isVehicle(hoveredAction?.type)&&!onDryLand(hoveredAction)){
  placementPreview.show(hoveredAction,state,false);$('#hint').textContent=vehicleError();return;
 }
 const preview=placementPreview.show(hoveredAction,state);
 if(isVehicle(selected)&&preview&&!preview.valid){$('#hint').textContent=vehicleError();return;}
 if(selected==='airfield'){if(!state.airfield&&preview&&!preview.valid)$('#hint').textContent='Нужен свободный участок 9 × 33 м без воды и построек';return;}
 if(preview&&!preview.valid)$('#hint').textContent=NATURE_BY_TYPE[selected]||PATH_BY_TYPE[selected]?'Выбери клетку на земле без пола':'Здесь нужен пол · красный образ пока нельзя поставить';
 else if(preview?.piece.diningLayout?.connected)$('#hint').textContent='Столы соединятся · нажми, чтобы добавить секцию';
}
function place(e){if(selected==='move'){if(moveSource){if(!moveAnchor||Math.hypot(e.clientX-moveAnchor.clientX,e.clientY-moveAnchor.clientY)>3)moveAction=moveTarget(getGround(e))||moveAction;finishMove();}else startMove(e);return;}const action=actionAt(e);if(!action){if(isSwatch(selected))toast('Нажми на стену, окно или дверь');return;}
 if(action.type==='finish'){
  if(commit(applyPiece(state,action)))toast(selected==='bare'?'Покрытие снято':coverings.find(p=>p.id===selected).label+' · Ctrl+Z — отменить');
  return;
 }
 if(action.type==='airfield'||action.type==='remove-airfield'){
  if(commit(applyPiece(state,action)))toast(state.airfield?'Аэродром готов':'Аэродром убран · Ctrl+Z — вернуть');
  else toast(state.airfield?'На карте уже есть аэродром. Его можно перенести.':'Освободи участок 9 × 33 м для полосы');
  return;
 }
 if(action.type==='charger'){
  toast(commit(applyPiece(state,action))?'Зарядка готова · остановись рядом':'Выбери свободное место на суше');return;
 }
 if(isVehicle(action.type)){
  if(!onDryLand(action)||!commit(applyPiece(state,{...action,carId:crypto.randomUUID()})))toast(vehicleError());
  else toast(furnitureByType.get(action.type).label+' на месте · подойди и нажми E');
  return;
 }
 if(commit(applyPiece(state,action))){if(action.type==='door')toast('Дверь готова. В прогулке она откроется сама.');else if(NATURE_BY_TYPE[action.type])toast(`${NATURE_BY_TYPE[action.type].label}: установлено`);else if(action.target==='nature'||action.type==='erase-nature')toast('Объект убран · Ctrl+Z — вернуть');}else if(!['erase','erase-nature'].includes(action.type)){if(NATURE_BY_TYPE[action.type]){toast(state.nature?.some(p=>p.x===action.x&&p.z===action.z&&p.type===action.type)?'Этот объект уже здесь':'Выбери свободную клетку на траве');return;}const exists=action.axis?state.walls.some(p=>p.x===action.x&&p.z===action.z&&p.axis===action.axis&&p.type===action.type):state.floors.some(p=>p.x===action.x&&p.z===action.z);toast(exists?'Эта деталь уже здесь':'Сначала положи пол в этой клетке');}}
function showTrailPreview(stroke){
 const accepted=resolveTrail(state,stroke);
 clearGroup(trailPreview);
 addTrail(accepted||stroke,trailPreview,{preview:true,valid:!!accepted});
 $('#hint').textContent=!accepted?'Рисуй по доступной земле, за пределами пола':accepted.area.length?'Рисуй по свободной земле · существующие тропинки сохранятся':'Здесь уже есть тропинка · продолжи по свободной земле';
 return accepted;
}
function paintPath(e){
 const point=trailPoint(e);if(!point)return;
 if(!pathStroke)pathStroke={id:`trail-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,type:selected,width:.8,points:[point]};
 else{const last=pathStroke.points.at(-1);if(Math.hypot(last.x-point.x,last.z-point.z)<.08)return;if(pathStroke.points.length>=1024)return;pathStroke.points.push(point);}
 const trail=pathStroke.points.length>1?pathStroke:{...pathStroke,points:[point,{x:point.x+.02,z:point.z}]};
 showTrailPreview(trail);
}
function trailPoint(e){getGround(e);const p=new THREE.Vector3();return raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-.035),p)?{x:p.x,z:p.z}:null;}
function finishPathStroke(){
 if(!pathStroke)return;const stroke=pathStroke;pathStroke=null;
 clearGroup(trailPreview);
 if(stroke.points.length===1)stroke.points.push({x:stroke.points[0].x+.02,z:stroke.points[0].z});
 const accepted=resolveTrail(state,stroke);
 if(commit(applyPiece(state,{type:'trail',trail:stroke})))toast('Тропинка добавлена на свободной земле · Ctrl+Z — отменить');
 else toast(accepted&&!accepted.area.length?'Здесь уже есть тропинка — ничего не изменилось':'Тропинка должна идти по доступной земле без пола');
}
let drag=null;
function turnView(dx,dy){
 player.yaw-=dx*.004;
 if(firstPerson)player.firstPitch=THREE.MathUtils.clamp(player.firstPitch+dy*.004,-1.25,1.25);
 else player.pitch=THREE.MathUtils.clamp(player.pitch+dy*.004,.15,1.15);
 updateCamera();
 if(firstPerson&&player.passenger)avatar.setView(true,true,player.riding,camera);
}
const mouseLook=createMouseLook({
 canvas,enabled:()=>firstPerson&&!exiting&&adventure.mouseReady,
 steering:()=>activity?.ride&&!driving.passenger,
 turn:turnView,trigger:()=>adventure.trigger(),stop:adventure.stop
});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{if(e.button!==0&&e.button!==2)return;
 if(mouseLook.down(e)){drag=null;return;}
 canvas.setPointerCapture(e.pointerId);
 if(e.button===0&&mode==='play'&&adventure.armed){
  getGround(e);
  const point=adventure.pick(raycaster);
  if(point&&adventure.trigger(point)){drag=null;return;}
 }
 drag={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false,button:e.button,pan:e.button===2||(mode==='build'&&(e.shiftKey||panMode))};hoverPointer={clientX:e.clientX,clientY:e.clientY};if(mode==='build'&&!expansionUI?.active&&PATH_BY_TYPE[selected]&&!drag.pan){drag.path=true;paintPath(e);}updateGhost();});
canvas.addEventListener('pointerleave',()=>wheel=0);
canvas.addEventListener('pointermove',e=>{
 if(e.pointerType==='mouse'&&activity?.ride&&!driving.passenger){
  wheel=mouseSteering(e.clientX,innerWidth);return;
 }
 if(mouseLook.move(e))return;
 if(mode==='build')hoverPointer={clientX:e.clientX,clientY:e.clientY};
 if(!drag){updateGhost();return;}
 if(drag.path){paintPath(e);return;}
 const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;
 if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)drag.moved=true;
 if(drag.moved){
  if(mode==='build'){
   if(drag.pan){const b=getWorldBounds(state),pad=expansionUI?.active?TILE_SIZE:0,k=view.distance*.0015;view.target.x=THREE.MathUtils.clamp(view.target.x+(-dx*Math.cos(view.yaw)-dy*Math.sin(view.yaw))*k,b.minX-pad,b.maxX+pad);view.target.z=THREE.MathUtils.clamp(view.target.z+(dx*Math.sin(view.yaw)-dy*Math.cos(view.yaw))*k,b.minZ-pad,b.maxZ+pad);}
   else{view.yaw-=dx*.007;view.pitch=THREE.MathUtils.clamp(view.pitch+dy*.005,.25,1.4);}placementPreview.hide();updateCamera();}
  else turnView(dx,dy);
 }
 drag.lastX=e.clientX;drag.lastY=e.clientY;
 updateGhost();
});
canvas.addEventListener('lostpointercapture',()=>adventure.stop());
canvas.addEventListener('pointerup',e=>{adventure.stop();if(drag?.path){paintPath(e);finishPathStroke();}else if(drag&&!drag.moved&&drag.button===0&&!drag.pan){if(mode==='build'){if(expansionUI?.active){getGround(e);expansionUI.click(raycaster);}else place(e);}else if(!activity&&!interaction&&!fishing?.active){const obj=pickObject(e),item=obj?.userData.kind==='furniture'?obj.userData.piece:null;if(item&&canInteract(item)){nearbyItem=item;if(isVehicle(item.type))board(item);else homeLife.showFurniture(item,furnitureByType.get(item.type));}else homeLife.closeContext();}}drag=null;updateGhost();});
canvas.addEventListener('pointercancel',()=>{finishPathStroke();drag=null;hoverPointer=null;updateGhost();});
canvas.addEventListener('pointerleave',()=>{if(!drag){hover=null;hoveredAction=null;hoverPointer=null;updateGhost();}});
canvas.addEventListener('wheel',e=>{e.preventDefault();if(mode==='build')view.distance=THREE.MathUtils.clamp(view.distance+e.deltaY*.025,10,Math.max(600,(getWorldBounds(state).width+getWorldBounds(state).depth)*3));else if(!firstPerson)player.distance=THREE.MathUtils.clamp(player.distance+e.deltaY*.007,CLOSE_VIEW,9);updateCamera();},{passive:false});
function rotate(){if(selected==='move'){if(!moveSource){toast('Сначала выбери установленный объект');return;}if(moveSource.kind==='wall')moveAction.axis=moveAction.axis==='x'?'z':'x';else{rotation=(rotation+90)%360;moveAction.rotation=rotation;}showMovePreview();return;}if(furnitureByType.has(selected)||NATURE_BY_TYPE[selected]){rotation=(rotation+90)%360;toast(`Поворот детали: ${rotation}°`);}else{view.yaw+=Math.PI/2;updateCamera();}updateGhost();}

function buildCatalog(){
 const previewRenderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});previewRenderer.setSize(180,130);previewRenderer.setPixelRatio(1);previewRenderer.outputColorSpace=THREE.SRGBColorSpace;
 const previewScene=new THREE.Scene();previewScene.add(new THREE.HemisphereLight('#fff5df','#7f9b87',2.3));const light=new THREE.DirectionalLight('#fff0dc',2.7);light.position.set(-3,5,4);previewScene.add(light);
 const previewCamera=new THREE.OrthographicCamera(-1.15,1.15,.83,-.83,.1,15);previewCamera.position.set(2.8,2.1,3.4);previewCamera.lookAt(0,.75,0);
 const objects=new THREE.Group();previewScene.add(objects);
 for(const item of [...FURNITURE,...VEHICLES,AIRFIELD,...NATURE,...PATHS]){
  const button=document.createElement('button');button.type='button';button.className='piece';button.dataset.piece=item.type;button.dataset.group=item.category;button.hidden=true;button.title=item.hint?`${item.label} · ${item.hint}`:item.label;button.setAttribute('aria-pressed','false');
  const garden=!!NATURE_BY_TYPE[item.type];
  const g=PATH_BY_TYPE[item.type]?addTrail({type:item.type,width:.8,points:[{x:-.75,z:.28},{x:-.35,z:.12},{x:0,z:.16},{x:.40,z:-.22},{x:.75,z:-.30}]},objects):(garden?addNatureVisual:addFurnitureVisual)({type:item.type,x:0,z:0,rotation:0},{THREE,parent:objects,box,blob,cylinder,mat});g.position.set(0,0,0);
  if(isVehicle(item.type)){g.scale.setScalar(isPlane(item.type)?.32:isBike(item.type)?.86:.69);g.position.y=.21;g.rotation.y=-.2;}
  else if(item.type==='airfield'){g.scale.setScalar(.135);g.position.set(0,.28,1.42);}
  else if(garden||item.type==='charger'){const bounds=new THREE.Box3().setFromObject(g),size=bounds.getSize(new THREE.Vector3()),factor=1.42/Math.max(size.y,size.x,size.z);g.scale.multiplyScalar(factor);g.position.y=.08;}
  else if(item.mount==='ceiling'||item.mount==='surface'||item.type==='robotvacuum'||PATH_BY_TYPE[item.type]){const bounds=new THREE.Box3().setFromObject(g),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3()),factor=1.35/Math.max(size.x,size.y,size.z);g.scale.multiplyScalar(factor);g.position.set(-center.x*factor,.65-center.y*factor,-center.z*factor);}
  previewRenderer.render(previewScene,previewCamera);
  const thumbnail=document.createElement('img');thumbnail.src=previewRenderer.domElement.toDataURL('image/png');thumbnail.alt='';thumbnail.className='piece-art';thumbnail.draggable=false;
  const label=document.createElement('span');label.textContent=item.label;button.append(thumbnail,label);$('#piece-grid').append(button);clearGroup(objects);
 }
 previewRenderer.dispose();previewRenderer.forceContextLoss();
}
function canMove(x,z){return adventure.clearBoss(x,z,.25)&&driving.canWalk(x,z)&&forest.canTraverse(x,z,.22)&&pets.canLeadTo(x,z);}
function findDrySpawn(){return findSpawn(state,(x,z)=>forest.canTraverse(x,z,.22));}
function respawnPlayer(){
 clearInput();cancelInteraction();fishing?.cancel();homeLife?.close();pets.releaseLeash();
 for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
 if(activity?.chute){player.canopy=false;activity=null;setInteractionButtons(false);}
 stopActivity(true);avatar.clearGesture();avatar.setPose(null);
 const others=multiplayer?.others||[];
 const spawn=findSpawn(state,(x,z)=>canMove(x,z)&&others.every(p=>Math.hypot(p.x-x,p.z-z)>4))||findDrySpawn();
 if(spawn){player.x=spawn.x;player.z=spawn.z;}
 Object.assign(player,{yaw:0,facing:0,pitch:.55,firstPitch:0,jumpHeight:0,jumpVelocity:0,bob:0});
 multiplayer?.respawn();updateCamera();updateInteraction();
}
function spotNear(other,others=[]){
 const radians=Math.atan2(player.x-other.x,player.z-other.z);
 for(const radius of [1.45,1,.72,2]){
  for(const offset of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6]){
   const a=radians+offset*Math.PI/6;
   const spot={x:other.x+radius*Math.sin(a),z:other.z+radius*Math.cos(a)};
   if(canMove(spot.x,spot.z)&&lineClear(spot,other)&&!others.some(p=>Math.hypot(p.x-spot.x,p.z-spot.z)<.6))return spot;
  }
 }
}
function facePeer(spot,other){
 player.x=spot.x;player.z=spot.z;
 player.facing=Math.atan2(spot.x-other.x,spot.z-other.z);
 player.yaw=player.facing+(firstPerson?0:.73);
 player.jumpHeight=player.jumpVelocity=0;player.pitch=.4;
 clearInput();homeLife.closeContext();updateCamera();
}
function meet(other){
 if(mode==='build'){
  view.target.set(other.x,.4,other.z);view.distance=14;updateCamera();return;
 }
 if(activity||interaction||fishing?.active||sleepRemaining){toast('Сначала заверши текущее действие');return;}
 const spot=spotNear(other);
 if(spot)facePeer(spot,other);else toast('Рядом с игроком пока нет свободного места.');
}
function applyLiveMap(next){
 if(!guest||exiting)return;
 next=loadGround(next);
 live.layout(next);
 next=roomFurniture(next,live.changes());
 if(driving.syncVehicles(next)){
  state=next;
  if(activity?.ride)activity.item=next.furniture.find(f=>f.carId===activity.item.carId)||activity.item;
  return;
 }
 if(activity?.ride){
  const vehicle=next.furniture.find(p=>p.carId===activity.item.carId);
  if(vehicle)activity.item=vehicle;else stopActivity(true);
 }else if(activity&&!activity.chute){
  const {x,z,type,rotation}=activity.item;
  if(!next.furniture.some(p=>p.x===x&&p.z===z&&p.type===type&&p.rotation===rotation)){
   cancelInteraction();stopActivity(true);
  }
 }
 homeLife.closeContext();nearbyItem=null;
 petChanges.length=0;state=next;rebuild();
 if(!activity&&!canMove(player.x,player.z)){
  const safe=spotNear(player)||findDrySpawn();
  if(safe){
   fishing?.cancel();clearInput();player.x=safe.x;player.z=safe.z;
   toast('Здесь теперь постройка. Ты на свободном месте.');
  }
 }
 updateCamera();updateInteraction();
}
function updateCutaway(dt){
 if(hangar){
  const p=localPoint(state.airfield,player.x,player.z);
  hangar.visible=!!(firstPerson||driving.car?.altitude>5||Math.abs(p.x)>4.35||p.z< -16.3||p.z> -4.5);
 }
 if(firstPerson){roofs.visible=state.roof;wallGroups.forEach(g=>g.scale.y=1);natureGroups.forEach(g=>g.visible=true);return;}
 const inside=isInside(state,player.x,player.z);roofs.visible=!inside&&state.roof;
 const dx=Math.sin(player.yaw),dz=Math.cos(player.yaw);
 for(const g of wallGroups){const x=g.position.x-player.x,z=g.position.z-player.z;const inFront=x*dx+z*dz>-.15;const lateral=Math.abs(x*dz-z*dx);const hidden=inside&&inFront&&lateral<4.2&&Math.hypot(x,z)<7;g.scale.y=THREE.MathUtils.damp(g.scale.y,hidden?.14:1,14,dt);}
 for(const g of natureGroups){const x=g.position.x-player.x,z=g.position.z-player.z,cx=camera.position.x-player.x,cz=camera.position.z-player.z,l=cx*cx+cz*cz,p=l?Math.max(0,Math.min(1,(x*cx+z*cz)/l)):0;const canopy=['pine','birch'].includes(g.userData.piece.type)?1.65:.65;g.visible=!(p>.08&&Math.hypot(x-cx*p,z-cz*p)<canopy);}
}
function itemPosition(item){if(isVehicle(item.type))return driving.position(item.carId)||vehicle(item);const group=item.type==='robotvacuum'?furnitureGroups.find(g=>g.userData.piece===item):null;return group?{x:group.position.x,z:group.position.z}:{x:item.x+.5,z:item.z+.5};}
function reachable(item){return lineClear(player,itemPosition(item));}
function lineClear(from,to){
 return !state.walls.some(w=>{if(w.type==='door')return false;const ax=w.axis==='x',denom=ax?to.z-from.z:to.x-from.x;if(Math.abs(denom)<.0001)return false;const t=((ax?w.z:w.x)-(ax?from.z:from.x))/denom;if(t<=0||t>=1)return false;const cross=(ax?from.x:from.z)+t*(ax?to.x-from.x:to.z-from.z);return cross>(ax?w.x:w.z)-.05&&cross<(ax?w.x:w.z)+1.05;});
}
function canInteract(item){if(item.carId&&adventure.disabled(item.carId))return false;const info=furnitureByType.get(item.type),pos=itemPosition(item);return info&&(info.interactive||info.activity||info.openable)&&Math.hypot(pos.x-player.x,pos.z-player.z)<(isPlane(item.type)?3.5:isVehicle(item.type)?2.42:1.7)&&reachable(item);}
function clearInput(){mouseLook.reset();adventure.stop();wheel=0;hand?.reset();keys.clear();touchMoves.clear();moving=false;drag=null;}
function setInteractionButtons(disabled){for(const id of ['inventory','use-held','stow-held','drop-gadget','jump-control'])if($('#'+id))$('#'+id).disabled=disabled;}
function cancelInteraction(){if(!interaction)return;const old=interaction;interaction=null;avatar.clearGesture();$('#interaction-progress').hidden=true;setInteractionButtons(false);if(old.type==='toilet')stopActivity(true);}
function startInteraction(type,{duration=1.5,label='',gesture='reach',finish=()=>{},target=null}={}){
 if(mode!=='play'||interaction||fishing?.active||sleepRemaining||player.jumpHeight>.02)return false;
 clearInput();homeLife?.close();if(target)player.facing=Math.atan2(player.x-target.x,player.z-target.z);
 interaction={type,duration,left:duration,finish};avatar.playGesture(gesture,duration);setInteractionButtons(true);
 $('#interaction-progress').hidden=false;$('#interaction-action').textContent=label;$('#interaction-meter').value=0;
 return true;
}
function jump(){if(mode!=='play'||activity||interaction||fishing?.active||$('dialog[open]')||player.jumpHeight>0||player.jumpVelocity>0)return;player.jumpVelocity=5.5;}
function openChute(emergency=false){
 if(!activity?.ride||!isPlane(driving.car?.type))return;
 const c=driving.car,passenger=driving.passenger;
 if(!driving.eject(emergency===true))return;
 clearInput();avatar.setPose(null);avatar.clearGesture();
 const target=c.phase==='falling'&&c.route?.target;
 if(target){player.yaw=Math.atan2(player.x-target.x,player.z-target.z);player.firstPitch=.38;}
 player.canopy=true;player.facing=player.yaw;player.pitch=target?.46:.36;
 activity={chute:true,stand:activity.stand,y:c.altitude+.7,vx:Math.sin(c.yaw)*c.speed*.55,vz:Math.cos(c.yaw)*c.speed*.55};
 document.body.classList.remove('riding');instruments.update();
 $('#stand-up').textContent='Встать · E';
 toast((c.phase==='falling'?(driving.noHangar?'Ангара нет · парашют раскрыт':'Ангар занят · парашют раскрыт'):passenger?'Парашют раскрыт':'Автопилот включён')+(touchLayout.matches?' · управляй джойстиком':' · управляй парашютом на WASD'));
 updateCamera();
}
function stopActivity(force=false){
 if(activity?.chute)return false;
 if(interaction?.type==='toilet'){cancelInteraction();return true;}
 if(!activity)return true;
 const ride=activity.ride;
 if(ride&&driving.car?.route&&!force){toast('Идёт посадка · дождись остановки в ангаре');return false;}
 if(ride&&driving.car?.altitude&&driving.noHangar&&!force){toast('Ангара нет · Q или J для прыжка с парашютом');return false;}
 if(ride&&driving.car?.altitude&&!force){toast('Q — посадка · J — парашют с 5 м');return false;}
 if(ride&&driving.car&&Math.abs(driving.car.speed)>1.2&&!force){toast('Дождись остановки · пробел — тормоз');return false;}
 const pos=ride?driving.exitSpot((x,z)=>canMove(x,z)&&lineClear(player,{x,z}))||spotNear(player)||findDrySpawn()||activity.stand:findStandPosition(activity.item,activity.stand,canMove,lineClear);
 if(ride){
  document.body.classList.remove('riding');driving.finish();instruments.update();setInteractionButtons(false);
  $('#stand-up').textContent='Встать · E';
 }
 if(!pos&&!force){toast('Рядом нет места, чтобы встать. Освободи проход в строительстве.');return false;}
 if(pos){player.x=pos.x;player.z=pos.z;}
 activity=null;avatar.setPose(null);$('#activity-bar').hidden=true;sleepRemaining=0;$('#sleep-overlay').hidden=true;clearInput();return true;
}
function board(item){
 if(activity||interaction||fishing?.active||player.jumpHeight||!canInteract(item))return;
 const stand={x:player.x,z:player.z};
 if(!driving.join(item))return;
 document.body.classList.add('riding');
 clearInput();pets.releaseLeash();homeLife.closeContext();setInteractionButtons(true);
 activity={item,pose:'sit',ride:true,stand,y:player.y};instruments.update();
 avatar.group.rotation.y=player.facing;avatar.setPose('sit');
 $('#activity-bar').hidden=true;
 $('#stand-up').textContent=touchLayout.matches?'Выйти':'Выйти · E';
 $('#activity-label').textContent=driving.passenger?'Пассажир':'За рулём';
 toast(driving.passenger?'Ты на пассажирском месте':isPlane(item.type)?(driving.noHangar?'Без ангара самолёт разобьётся при посадке. Прыгай с парашютом!':'Кнопка самолёта или Q — взлёт и посадка'):matchMedia('(pointer:coarse)').matches?'Джойстик — газ и поворот':'W / S — вперёд и назад · мышь — руль · пробел — тормоз');
 updateCamera();updateInteraction();
}
function startActivity(item,pose,sleep=false){
 if(isInPond(item.x+.5,item.z+.5,.22)){toast('Здесь вода. Поставь мебель на суше.');return false;}
 if(interaction||fishing?.active||player.jumpHeight>.02||!canInteract(item)||!stopActivity())return false;
 const stand={x:player.x,z:player.z};
 const spot=furnitureSeat(item,avatar.heightScale);
 activity={item,pose,stand,y:spot.y};
 Object.assign(player,spot);
 avatar.group.rotation.y=player.facing;avatar.setPose(pose);clearInput();homeLife.closeContext();
 $('#activity-bar').hidden=false;$('#activity-label').textContent=pose==='sit'?'Ты сидишь':'Ты лежишь';
 avatar.update(player,.04,false,activity.y);updateCamera();
 if(sleep){sleepRemaining=3;$('#sleep-overlay').hidden=false;}else toast(touchLayout.matches?'Чтобы встать, сдвинь джойстик':pose==='sit'?'Устраивайся поудобнее · E — встать':'Можно отдохнуть · E — встать');
 return true;
}
function wakeUp(morning=true){
 if(!sleepRemaining)return;
 sleepRemaining=0;$('#sleep-overlay').hidden=true;
 if(morning){daylight.morning();needs.action('sleep');$$('[data-time]').forEach(b=>{b.classList.toggle('active',b.dataset.time===daylight.mode);b.setAttribute('aria-pressed',String(b.dataset.time===daylight.mode));});}
 stopActivity();toast(morning?'Доброе утро! Сейчас 08:00.':'Ты проснулся');
}
function furnitureAction(type,source){
 if(mode!=='play'||interaction||fishing?.active)return;
 const item=gadgets.items().find(f=>f.x===source.x&&f.z===source.z&&f.type===source.type);
 if(!item||!canInteract(item)){homeLife.closeContext();toast('Подойди поближе к предмету');return;}
 if(type.startsWith('supply-')){
  homeLife.closeContext();adventure.takeSupply(item,Number(type.slice(7)));return;
 }
 if(type==='inspect'){homeLife.showFurniture(item,furnitureByType.get(item.type));return;}
 if(type==='use-here'){if(useGadget(item.type))homeLife.closeContext();return;}
 if(type==='take-gadget'){takePortable(item);return;}
 if(item.type==='tv'&&(type==='play'||type==='remote')){
  const remote=!!homeLife.state.gadgets.tvremote;
  if(type==='play'&&!item.on)tuneTV(item,null);
  homeLife.closeContext();television.open(item,remote);return;
 }
 if(type==='sit'||type==='lie'||type==='sleep'){startActivity(item,type==='sit'?'sit':'lie',type==='sleep');return;}
 if(type==='toilet'){
  if(!startActivity(item,'sit'))return;
  startInteraction('toilet',{duration:3,label:'В туалете',gesture:'read',finish:()=>{needs.action('toilet');stopActivity();toast('Теперь всё в порядке');}});return;
 }
 if(type==='play'){
  if(!stopActivity())return;
  if(!item.on){state=applyPiece(state,{type:'toggle',x:item.x,z:item.z,targetType:item.type});refreshFurnitureState(item);}
  startInteraction('play',{duration:6,label:'Играешь',gesture:'play',target:{x:item.x+.5,z:item.z+.5},finish:()=>{needs.action('play');toast('Радость восстановлена');}});return;
 }
 const next=applyPiece(state,{type,x:item.x,z:item.z,targetType:item.type});
 if(next!==state){
  avatar.playGesture('reach',.8);const position=itemPosition(item);player.facing=Math.atan2(player.x-position.x,player.z-position.z);
  state=next;const updated=refreshFurnitureState(item);
  if(item.type==='robotvacuum'){robotVacuums.sync(state,furnitureGroups);toast(updated.on?'Робот начал уборку':'Уборка остановлена');}
  homeLife.showFurniture(updated,furnitureByType.get(updated.type));
  if(['foodbowl','waterbowl','litterbox'].includes(item.type)){pets.sync(state,furnitureGroups);toast(item.type==='litterbox'?'Лоток чистый':'Миска наполнена');}
 }
}
function roomFurniture(map,changes,onChange){
 tvPower(map,changes);
 if(!changes.size)return map;
 let dirty=false;
 const furniture=map.furniture.map(item=>{
  const props=changes.get(furnishingId(item));
  if(!props)return item;
  const info=furnitureByType.get(item.type);
  const patch={};
  for(const [k,v] of Object.entries(props)){
   if(k==='channel'&&item.type==='tv'&&Number.isInteger(v)&&v>=1&&v<=6&&v!==item.channel)patch.channel=v;
   const allowed=k==='on'?info?.interactive:k==='open'?info?.openable:k==='fanOn'&&item.type==='ceilingfan';
   if(allowed&&typeof v==='boolean'&&v!==item[k])patch[k]=v;
  }
  if(!Object.keys(patch).length)return item;
  dirty=true;
  const updated={...item,...patch};
  onChange?.(item,updated,info);
  return updated;
 });
 return dirty?{...map,furniture}:map;
}
function applySwitches(changes){
 let care=false,robot=false;
 state=roomFurniture(state,changes,(item,updated,info)=>{
  care||=['foodbowl','waterbowl','litterbox'].includes(item.type);
  robot||=item.type==='robotvacuum';
  const group=furnitureGroups.find(g=>furnishingId(g.userData.piece)===furnishingId(item));
  if(group){group.userData.piece=updated;updateFurnitureVisual(group,updated.on);}
  if(homeLife?.context&&furnishingId(homeLife.context.item)===furnishingId(item))homeLife.showFurniture(updated,info);
 });
 if(care)pets.sync(state,furnitureGroups);
 if(robot)robotVacuums.sync(state,furnitureGroups);
}
function refreshFurnitureState(item){
 const match=f=>f.x===item.x&&f.z===item.z&&f.type===item.type;
 const updated=state.furniture.find(match),group=furnitureGroups.find(g=>match(g.userData.piece));
 const pair=tvLayout(state,item);
 if(pair){
  const second=furnitureGroups.find(g=>furnishingId(g.userData.piece)===furnishingId(pair.partner));
  if(second){
   live.change(second.userData.piece,pair.partner);
   second.userData.piece=pair.partner;updateFurnitureVisual(second,pair.partner.on);
  }
 }
 live.change(item,updated);
 if(group&&updated){group.userData.piece=updated;updateFurnitureVisual(group,updated.on);}
 return updated;
}
function tuneTV(item,number){
 const pair=tvLayout(state,item),switches=new Map();
 for(const tv of pair?[item,pair.partner]:[item]){
  const patch=number?{channel:number,on:true}:{on:!item.on};
  switches.set(furnishingId(tv),patch);
  live.change(tv,{...tv,...patch});
 }
 applySwitches(switches);avatar.playGesture('reach',.6);
}
function takePortable(item){
 if(!portable(item))return;
 if(homeLife.state.gadgets[item.type]>=20){toast('В рюкзаке нет места');return;}
 const id=sourceId(item);
 function collect(ok){
  if(!ok){toast('Эту вещь уже взяли или переложили');return;}
  const source=state.furniture.find(p=>furnishingId(p)===id);
  if(!source)return;
  if(!guest){
   const next=applyPiece(state,{type:'erase',x:source.x,z:source.z,targetType:source.type});
   if(next===state||!homeLife.receiveGadget(source.type))return;
   history=[];$('#undo').disabled=true;state=next;live.layout(state);refreshGadgets();
  }
  avatar.playGesture('reach',.8);homeLife.closeContext();toast(furnitureByType.get(item.type).label+' — в руках');
 }
 if(!worldLibrary.guestEnabled){collect(true);return;}
 if(!live.transfer('take',id,item,collect)){toast('Дождись передачи предмета');return;}
 homeLife.closeContext();toast('Берём предмет…');
}
function dropGadget(id){
 if(mode!=='play'||interaction||fishing?.active||sleepRemaining||!GADGETS.some(g=>g.id===id))return false;
 const occupied=guest?gadgets.items():[...state.furniture,...gadgets.items()];
 const candidates=state.floors.filter(f=>Math.hypot(f.x+.5-player.x,f.z+.5-player.z)<2.2&&lineClear(player,{x:f.x+.5,z:f.z+.5})&&!occupied.some(p=>p.x===f.x&&p.z===f.z&&portable(p)));
 candidates.sort((a,b)=>(supportHeight(b)>0?1:0)-(supportHeight(a)>0?1:0)||Math.hypot(a.x+.5-player.x,a.z+.5-player.z)-Math.hypot(b.x+.5-player.x,b.z+.5-player.z));
 if(!candidates.length){toast('Рядом нужен свободный стол или клетка пола');return false;}
 const p=candidates[0],target={type:id,x:p.x,z:p.z,rotation:((Math.round((player.facing+Math.PI)*2/Math.PI)%4+4)%4)*90};
 if(guest){
  const source=gadgets.held(id);
  if(!source||!live.transfer('drop',source,target,ok=>{
   if(ok)avatar.playGesture('reach',.8);
   toast(ok?'Предмет положен рядом':'Здесь уже занято, попробуй другое место');
  }))return false;
  return 'pending';
 }
 const next=applyPiece(state,target);
 if(next===state)return false;
 if(worldLibrary.guestEnabled)live.forget(furnishingId(target));
 history=[];$('#undo').disabled=true;state=next;live.layout(state);refreshGadgets();avatar.playGesture('reach',.8);toast('Предмет положен рядом');return true;
}
function useGadget(id){
 if(mode!=='play'||interaction||fishing?.active||sleepRemaining)return false;
 if(id==='tvremote'){
  const tv=state.furniture.filter(f=>f.type==='tv'&&Math.hypot(f.x+.5-player.x,f.z+.5-player.z)<7&&reachable(f)).sort((a,b)=>Math.hypot(a.x+.5-player.x,a.z+.5-player.z)-Math.hypot(b.x+.5-player.x,b.z+.5-player.z))[0];
  if(!tv){toast('Наведи пульт на телевизор поблизости');return false;}
  homeLife.close();television.open(tv,true);avatar.playGesture('reach',.7);return true;
 }
 const label={iphone:'Играешь на iPhone',tablet:'Играешь на планшете',headphones:'Слушаешь музыку'}[id];
 return !!label&&startInteraction('gadget',{duration:4,label,gesture:id==='headphones'?'read':'play',finish:()=>{needs.action('play');toast('Немного отдыха — радости стало больше');}});
}
let outfitPreview;
function renderOutfit(id,canvas){
 if(!outfitPreview){
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});renderer.setSize(300,400);renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene();scene.add(new THREE.HemisphereLight('#fff5df','#849d84',2.4));const light=new THREE.DirectionalLight('#fff5e5',2.6);light.position.set(-3,4,-4);scene.add(light);
  const camera=new THREE.PerspectiveCamera(32,.75,.1,15);camera.position.set(2,1.5,-3.3);camera.lookAt(0,.8,0);
  const model=createAvatar({scene,appearance});model.group.visible=true;outfitPreview={renderer,scene,camera,model};
 }
 const v=outfitPreview;v.model.setOutfit(id);v.model.update({x:0,z:0,facing:0,yaw:0,bob:0},1,false,0);v.renderer.render(v.scene,v.camera);
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(v.renderer.domElement,0,0,canvas.width,canvas.height);
}
function updateInteraction(){
 if(activity||interaction||fishing?.active){nearbyItem=null;petPrompt=null;$('#interact').hidden=true;$('#interaction-hint').hidden=true;return;}
 nearbyItem=gadgets.items().filter(canInteract).sort((a,b)=>{const pa=itemPosition(a),pb=itemPosition(b);return Math.hypot(pa.x-player.x,pa.z-player.z)-Math.hypot(pb.x-player.x,pb.z-player.z);})[0]||null;
 if(homeLife.context&&!canInteract(homeLife.context.item))homeLife.closeContext();
 if(!homeLife.context&&adventure.near()){
  nearbyItem=null;petPrompt=null;$('#interact').hidden=false;$('#interaction-hint').hidden=false;
  const hint=touchLayout.matches?'Открыть сундук':'E — открыть сундук';
  if($('#interaction-hint').textContent!==hint)$('#interaction-hint').textContent=hint;
  return;
 }
 const careNeedsAttention=nearbyItem&&['foodbowl','waterbowl','litterbox'].includes(nearbyItem.type)&&!nearbyItem.on;
 petPrompt=careNeedsAttention?null:pets.getInteraction(player);
 $('#interact').hidden=!nearbyItem&&!petPrompt;$('#interaction-hint').hidden=!nearbyItem&&!petPrompt;
 const caption=petPrompt||(isVehicle(nearbyItem?.type)?driving.hasDriver(nearbyItem.carId)?'E — сесть пассажиром':'E — сесть за руль':'')||furnitureByType.get(nearbyItem?.type)?.label||'';
 const hint=touchLayout.matches?caption.replace(/^E — (.)/,(_,c)=>c.toUpperCase()):caption;
 if($('#interaction-hint').textContent!==hint)$('#interaction-hint').textContent=hint;
}
function interact(){
 if(mode!=='play')return;
 if(fishing?.active){fishing.action();return;}
 if(interaction){cancelInteraction();return;}
 if(activity){if(sleepRemaining)wakeUp(false);else stopActivity();return;}
 if(homeLife.context){homeLife.closeContext();return;}
 const chest=adventure.near();if(chest){adventure.open(chest);return;}
 pets.unlockAudio();
 if(petPrompt){const target=pets.getInteractionTarget(player);if(pets.interact(player)){live.touched(target);startInteraction(target?.kind==='pet'?'pet':'clean',{duration:target?.kind==='pet'?2:1,label:target?.kind==='pet'?'Гладишь питомца':'Убираешь',gesture:target?.kind==='pet'?'pet':'reach',target,finish:()=>{if(target?.kind==='pet')needs.action('pet');}});updateInteraction();return;}}
 if(!nearbyItem){fishing?.action();return;}const item=nearbyItem;const info=furnitureByType.get(item.type);
 if(isVehicle(item.type))board(item);
 else if(info.activity==='supply')homeLife.showFurniture(item,info);
 else if(['foodbowl','waterbowl','litterbox'].includes(item.type))furnitureAction('toggle',item);
 else homeLife.showFurniture(item,info);
 updateInteraction();
}
needs=createPlayerNeeds({onNotice:toast,storageBackend,onStorageError:storageError});
homeLife=createHomeLife({arcade:adventure,guest,storageBackend,onStorageError:storageError,getNearbyObjects:item=>gadgets.items().filter(f=>f.x===item.x&&f.z===item.z&&f.type!==item.type&&canInteract(f)).map(f=>({item:f,label:furnitureByType.get(f.type).label})),onAction:furnitureAction,onDropGadget:dropGadget,onUseGadget:useGadget,onOutfit:id=>avatar.setOutfit(id),onHeld:id=>avatar.setHeldItem(id),onGesture:type=>avatar.playGesture(type==='change'?'reach':type,.8),onRead:()=>{needs.action('read');avatar.playGesture('read',2);},onConsume:(id,finish)=>{const type=FOODS.find(f=>f.id===id)?.drink?'drink':'eat';return startInteraction(type,{duration:2,label:type==='drink'?'Пьёшь':'Ешь',gesture:type,finish:()=>{if(finish())needs.action(type,{foodId:id});}});},renderOutfit,clearInput,toast});
fishing=createFishing({THREE,scene,avatar,getPlayer:()=>player,
 getSpot:()=>{if(mode!=='play'||activity||interaction||sleepRemaining||player.jumpHeight>.02||!canMove(player.x,player.z)||isInside(state,player.x,player.z))return null;const spot=getFishingSpot(player.x,player.z);return spot&&lineClear(player,spot.target)?spot:null;},
 onStart:()=>{if(mode!=='play'||interaction||activity||sleepRemaining)return false;clearInput();homeLife.close();setInteractionButtons(true);player.facing=Math.atan2(player.x-POND.x,player.z-POND.z);player.yaw=player.facing;updateCamera();return true;},
 onStop:()=>{clearInput();setInteractionButtons(false);const held=homeLife.state.held;avatar.setHeldItem(held?.kind==='book'?'book':held?.kind==='fish'?'fish':held?.id||null);},
 onCatch:result=>{if(!homeLife.receiveFish(result)){toast('В рюкзаке уже много рыбы этого вида');return false;}needs.action('read');return true;},onNotice:toast
});
if(!guest)expansionUI=createExpansionUI({THREE,scene,getState:()=>state,onRemove:(cx,cz)=>{const changed=commit(applyPiece(state,{type:'remove-expansion',cx,cz}));if(changed){fitMap(true);toast('Участок убран · Ctrl+Z — вернуть');}return changed;},onExpand:(cx,cz)=>{const changed=commit(applyPiece(state,{type:'expand',cx,cz}));if(changed){fitMap(true);toast('Добавлен участок 64 × 64 м с новым лесом · Ctrl+Z — отменить');}return changed;},onToggle:active=>{finishPathStroke();cancelMove();hoverPointer=null;panMode=false;$('#pan-mode').setAttribute('aria-pressed','false');$('#pan-mode').classList.remove('active');if(active)fitMap(true);updateHint();updateGhost();},onFocus:(cx,cz)=>{const p=tileOrigin(cx,cz);view.target.set(p.x+TILE_SIZE/2,.3,p.z+TILE_SIZE/2);view.distance=60;view.pitch=.85;updateCamera();}});
if(!guest){
 buildCatalog();
 for(const swatch of coverings){
  const b=document.createElement('button'),label=document.createElement('span'),sample=document.createElement('i');
  b.type='button';b.hidden=true;b.className='piece';b.dataset.group='decor';b.dataset.piece=swatch.id;
  label.textContent=swatch.label;
  b.title=(swatch.id==='bare'?'':swatch.paper?'Обои · ':'Краска · ')+swatch.label;
  b.setAttribute('aria-label',b.title);sample.className='wall-swatch';
  sample.style.backgroundColor=swatch.color;
  if(swatch.paper||swatch.id==='bare')sample.style.backgroundImage='url('+pattern(swatch.id).toDataURL()+')';
  b.append(sample,label);$('#piece-grid').append(b);
 }
 for(const btn of $$('#wall-options button'))btn.onclick=()=>{
  bothSides=btn.id==='two-faces';
  for(const b of $$('#wall-options button'))b.setAttribute('aria-pressed',String(b===btn));
  updateGhost();
 };
 $('#show-airfield').onclick=()=>{
  if(!state.airfield)return;
  const p=fieldPose(state.airfield);
  view.target.set(p.x-6*Math.sin(p.yaw),.6,p.z-6*Math.cos(p.yaw));
  view.distance=26;view.pitch=.88;view.yaw=p.yaw+.42;updateCamera();
 };
 $('#park-plane').onclick=()=>{
  if(!state.airfield)return;
  $('#show-airfield').click();
  const action={...runwayStart(state.airfield),paint,carId:crypto.randomUUID()};
  if(onDryLand(action)&&commit(applyPiece(state,action)))toast('Самолёт на полосе · Q для взлёта');
  else toast('Начало полосы занято');
 };
 for(const [id,[name,color]] of Object.entries(PAINTS)){
  const b=document.createElement('button');b.type='button';b.dataset.paint=id;b.style.backgroundColor=color;
  b.title=name;b.setAttribute('aria-label',name);b.onclick=()=>{paint=id;colors();updateGhost();};
  $('#car-colors [role=group]').append(b);
 }
}
$('#mode-toggle').addEventListener('click',()=>setMode(mode==='build'?'play':'build'));
$('#pets-toggle').addEventListener('click',()=>{const details=$('#pet-details');details.hidden=!details.hidden;$('#pets-toggle').setAttribute('aria-expanded',String(!details.hidden));});
$$('[data-piece]').forEach(b=>b.addEventListener('click',()=>selectPiece(b.dataset.piece)));
$$('[data-category]').forEach(b=>b.addEventListener('click',()=>{
 const category=b.dataset.category;$$('[data-category]').forEach(btn=>{btn.classList.toggle('active',btn===b);btn.setAttribute('aria-pressed',String(btn===b));});
 $$('[data-piece]').forEach(btn=>{btn.hidden=btn.dataset.group!==category;});
 $('#car-colors').hidden=category!=='transport';$('#materials').hidden=category!=='structure';selectPiece($$('[data-piece]').find(btn=>!btn.hidden)?.dataset.piece||'floor');
}));
$$('[data-material]').forEach(b=>b.addEventListener('click',()=>{material=b.dataset.material;$('#material-name').textContent=({cream:'Сливочный',brick:'Терракота',wood:'Дерево'})[material];$$('[data-material]').forEach(btn=>{btn.classList.toggle('active',btn===b);btn.setAttribute('aria-pressed',String(btn===b));});toast(({cream:'Светлая штукатурка · дубовый пол',brick:'Терракотовый кирпич · каменный пол',wood:'Деревянные стены · дубовый пол'})[material]);updateGhost();}));
$('#undo').addEventListener('click',undo);$('#erase').addEventListener('click',()=>selectPiece(selected==='erase'?'floor':'erase'));
$('#move-tool').addEventListener('click',()=>{panMode=false;$('#pan-mode').classList.remove('active');$('#pan-mode').setAttribute('aria-pressed','false');selectPiece(selected==='move'?'floor':'move');});
$('#move-rotate').addEventListener('click',rotate);$('#move-cancel').addEventListener('click',()=>{cancelMove();updateHint();});$('#move-place').addEventListener('click',finishMove);
$('#stand-up').addEventListener('click',()=>stopActivity());$('#wake-up').addEventListener('click',()=>wakeUp(false));
function toggleLeash(){if(mode!=='play'||sleepRemaining||fishing?.active)return;if(activity){toast('Сначала встань с мебели');return;}if(!pets.toggleLeash(player))toast('Подойди поближе к собаке');petHudTimer=0;updatePetHud(0);}
$('#leash-toggle').addEventListener('click',toggleLeash);
$('#roof-toggle').addEventListener('click',()=>{roofVisible=!roofVisible;roofs.visible=roofVisible;$('#roof-toggle').classList.toggle('active',roofVisible);$('#roof-toggle').setAttribute('aria-pressed',String(roofVisible));toast(roofVisible?(state.roof?'Крыша видна':'Добавь крышу в мастерской'):'Крыша скрыта для строительства');});
$('#zoom-in').addEventListener('click',()=>{view.distance=Math.max(10,view.distance-3);updateCamera();});
$('#zoom-out').addEventListener('click',()=>{view.distance=Math.min(Math.max(600,(getWorldBounds(state).width+getWorldBounds(state).depth)*3),view.distance+Math.max(4,view.distance*.12));updateCamera();});
$('#reset-view').addEventListener('click',()=>{view.yaw=Math.PI*.22;view.pitch=.72;view.distance=24;view.target.set(8,.3,8);updateCamera();});
$('#rotate-view').addEventListener('click',rotate);
$('#home-view').addEventListener('click',()=>$('#reset-view').click());
$('#map-toggle').addEventListener('click',()=>{fitMap(expansionUI?.active);toast('Вся твоя карта · «К поляне» вернёт к дому');});
$('#pan-mode').addEventListener('click',()=>{panMode=!panMode;$('#pan-mode').classList.toggle('active',panMode);$('#pan-mode').setAttribute('aria-pressed',String(panMode));toast(panMode?'Перетаскивай участок, чтобы перемещать камеру':'Можно снова ставить детали');updateGhost();});
$('#interact').addEventListener('click',interact);
$('#camera-view').addEventListener('click',toggleCameraView);
$('#jump-control').addEventListener('click',jump);$('#cancel-interaction').addEventListener('click',cancelInteraction);
 $('#pet-sound').addEventListener('click',()=>{petSound=!petSound;pets.setSound(petSound);pets.unlockAudio();updatePetSound();try{localStorage.setItem('domik-pet-sound',petSound?'on':'off');}catch{}});
 addEventListener('pointerdown',()=>{pets.unlockAudio();if(mode==='play')driving.unlock();});
 addEventListener('keydown',()=>{pets.unlockAudio();if(mode==='play')driving.unlock();});
$$('[data-time]').forEach(b=>{b.classList.toggle('active',b.dataset.time===daylight.mode);b.setAttribute('aria-pressed',String(b.dataset.time===daylight.mode));b.addEventListener('click',()=>{daylight.setMode(b.dataset.time);$$('[data-time]').forEach(btn=>{btn.classList.toggle('active',btn===b);btn.setAttribute('aria-pressed',String(btn===b));});toast(b.dataset.time==='auto'?'Время идёт само. Полные сутки — 4 минуты.':b.dataset.time==='night'?'Ночь в лесу. В доме и вдоль тропинки горит свет.':'Солнечный день на лесной поляне');});});
$('#help').addEventListener('click',()=>$('#help-dialog').showModal());
setupGuestAccess(worldLibrary,clearInput);
if(guest){
 canvas.setAttribute('aria-label','Гостевая прогулка');
 $('#mode-toggle').hidden=true;$('#mode-toggle').disabled=true;
 $('#main-menu-button').title='Завершить прогулку';
 $('#save-status').hidden=true;
}
if(!guest)createSaveButton($('.header-right'),async()=>{
 cancelMove();clearInput();
 if(!saveSession(true))throw new Error('Не удалось сохранить мир. Повтори попытку.');
 await worldLibrary.flush();
 toast('Мир сохранён на сервере');
},toast);
$('#main-menu-button').addEventListener('click',exitToMenu);
addEventListener('keydown',e=>{
 if($('dialog[open]'))return;
 if(e.code==='Escape'&&(e.repeat||mouseLook.escape()))return;
 if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
 if(e.code==='Escape'){if(!$('#pet-details').hidden){$('#pet-details').hidden=true;$('#pets-toggle').setAttribute('aria-expanded','false');$('#pets-toggle').focus();return;}if(fishing?.active){fishing.cancel();return;}if(pathStroke){pathStroke=null;clearGroup(trailPreview);drag=null;return;}if(expansionUI?.active)expansionUI.setActive(false);else if(interaction)cancelInteraction();else if(sleepRemaining)wakeUp(false);else if(activity)stopActivity();else if(homeLife.context)homeLife.closeContext();else if(moveSource){cancelMove();updateHint();}else if(mode==='play')setMode('build');return;}
 if(mode==='build'){
  if(/^Digit[1-5]$/.test(e.code)){const items=$$('[data-piece]').filter(b=>!b.hidden);const item=items[Number(e.code.slice(-1))-1];if(item)selectPiece(item.dataset.piece);}
  if(e.code==='KeyZ'&&(e.ctrlKey||e.metaKey)){e.preventDefault();undo();}
  if(e.code==='KeyX')selectPiece(selected==='erase'?'floor':'erase');
  if(e.code==='KeyR')rotate();
  if(e.code==='KeyM'&&!e.repeat)$('#move-tool').click();
  if(e.code==='KeyP')setMode('play');
 }else{
   if(e.code==='KeyR'&&!e.repeat){adventure.trigger();return;}
   const command=({KeyB:'lights',KeyH:'horn',KeyQ:'flight',KeyJ:'chute',KeyM:'sound'})[e.code];
   if(activity?.ride&&command){if(!e.repeat)instruments.command(command);return;}
   if(e.code==='KeyV'){if(!e.repeat)toggleCameraView(true);}else if(e.code==='KeyF'&&!e.repeat){if(!fishing?.action())toast('Для рыбалки подойди к берегу озера');}else if(e.code==='KeyE'&&!e.repeat)interact();else if(e.code==='KeyL'&&!e.repeat)toggleLeash();else if(e.code==='KeyI'&&!activity?.ride&&!activity?.chute&&!e.repeat&&!sleepRemaining&&!interaction&&!fishing?.active){clearInput();homeLife.inventory();}else if(e.code==='Space'&&!e.repeat){if(activity?.ride)keys.add(e.code);else if(activity)stopActivity();else jump();}else keys.add(e.code);}
});
addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyR')adventure.stop();});
addEventListener('blur',()=>{adventure.stop();wheel=0;driving.silence();finishPathStroke();keys.clear();touchMoves.clear();drag=null;});
document.addEventListener('visibilitychange',()=>{adventure.stop();wheel=0;driving.silence();finishPathStroke();keys.clear();touchMoves.clear();drag=null;if(document.hidden)saveSession();});
addEventListener('pagehide',()=>{if(!exiting)saveSession(true);});
addEventListener('beforeunload',()=>{if(!exiting)saveSession(true);});
$$('[data-move], [data-look]').forEach(b=>{
 const action=b.dataset.move||`look-${b.dataset.look}`;
 let pressedAt=0;
 b.addEventListener('pointerdown',e=>{e.preventDefault();if(mode!=='play'||interaction||fishing?.active||sleepRemaining||$('dialog[open]'))return;if(activity&&!activity.ride&&!activity.chute&&!action.startsWith('look-')){if(!stopActivity())return;}pressedAt=performance.now();b.setPointerCapture(e.pointerId);touchMoves.add(action);});
 b.addEventListener('pointerup',()=>{if(activity?.ride||activity?.chute||mode!=='play'||interaction||fishing?.active||sleepRemaining||$('dialog[open]')||performance.now()-pressedAt>180)return;if(action.startsWith('look-')){player.yaw+=action==='look-left'?.18:-.18;return;}const f=action==='forward'?1:action==='back'?-1:0,s=action==='right'?1:action==='left'?-1:0;
  for(let i=0;i<6;i++){const dx=(-Math.sin(player.yaw)*f+Math.cos(player.yaw)*s)*.05,dz=(-Math.cos(player.yaw)*f-Math.sin(player.yaw)*s)*.05;if(canMove(player.x+dx,player.z))player.x+=dx;if(canMove(player.x,player.z+dz))player.z+=dz;player.facing=Math.atan2(-dx,-dz);}
 });
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>touchMoves.delete(action));
});
hand=installHandControls({
 surface:canvas,
 canWalk:()=>mode==='play'&&!interaction&&!fishing?.active&&!sleepRemaining&&!$('dialog[open]')&&(!activity||activity.ride||activity.chute||stopActivity()),
 startPinch:()=>{finishPathStroke();drag=null;hoverPointer=null;placementPreview.hide();},
 scaleView:ratio=>{
  if(mode==='build'){
   const bounds=getWorldBounds(state);
   view.distance=THREE.MathUtils.clamp(view.distance*ratio,10,Math.max(600,(bounds.width+bounds.depth)*3));
  }else if(!firstPerson)player.distance=THREE.MathUtils.clamp(player.distance*ratio,CLOSE_VIEW,9);
  updateCamera();
 }
});
let lastTime=performance.now(),nextPaint=0,nextShadow=0;
function tick(time){
 if(exiting)return;
 if(document.hidden||time+.6<nextPaint){requestAnimationFrame(tick);return;}
 const interval=1000/(mode==='build'&&!drag&&!driving.autopilot?30:60);
 nextPaint=time-nextPaint>interval?time+interval:nextPaint+interval;
 // Moving meshes must never sample the previous pose's shadow depth.
 if(mode==='play'||time>=nextShadow){
  renderer.shadowMap.needsUpdate=true;
  nextShadow=time+100;
 }
 const dt=document.hidden?0:Math.max(0,Math.min((time-lastTime)/1000,.04));lastTime=time;
 const running=keys.has('ShiftLeft')||hand.motion.run;
 needs.update(dt,{playing:mode==='play',running:moving&&running,resting:!!activity});
 if(mode==='play'&&!$('dialog[open]')&&(player.jumpHeight>0||player.jumpVelocity>0)){player.jumpVelocity-=15*dt;player.jumpHeight=Math.max(0,player.jumpHeight+player.jumpVelocity*dt);if(player.jumpHeight===0)player.jumpVelocity=0;}
 if(interaction&&mode==='play'){interaction.left-=dt;$('#interaction-meter').value=1-interaction.left/interaction.duration;if(interaction.left<=0){const complete=interaction.finish;interaction=null;avatar.clearGesture();$('#interaction-progress').hidden=true;setInteractionButtons(false);complete();}}
 if(mode==='play'&&!$('dialog[open]')){
  const forward=hand.motion.forward+Number(keys.has('KeyW')||keys.has('ArrowUp')||touchMoves.has('forward'))-Number(keys.has('KeyS')||keys.has('ArrowDown')||touchMoves.has('back'));
  const side=hand.motion.side+Number(keys.has('KeyD')||touchMoves.has('right'))-Number(keys.has('KeyA')||touchMoves.has('left'));
  const look=Number(keys.has('ArrowLeft')||touchMoves.has('look-left'))-Number(keys.has('ArrowRight')||touchMoves.has('look-right'));
  if(!activity?.ride||driving.passenger)player.yaw+=look*dt*1.6;
  const braking=keys.has('Space')||instruments.braking;
  const throttle=hand.motion.forward+Number(keys.has('KeyW')||touchMoves.has('forward'))-Number(keys.has('KeyS')||touchMoves.has('back'));
  driving.tick(dt,braking?0:throttle,hand.motion.side||wheel,braking);
  if(activity?.ride){activity.y=player.y;instruments.update(hand.motion.side||wheel);}

  if(activity?.chute&&glide(player,activity,state,forward,side,dt,canMove,findDrySpawn)){
   player.canopy=false;activity=null;setInteractionButtons(false);clearInput();toast('Мягкая посадка!');
  }
  moving=!activity?.ride&&!activity?.chute&&!!(forward||side);
  if(sleepRemaining||interaction||fishing?.active)moving=false;
  if(moving&&activity&&!stopActivity())moving=false;
  if(moving){const speed=(running?5.2:2.6)*dt/Math.max(1,Math.hypot(forward,side));const dx=(-Math.sin(player.yaw)*forward+Math.cos(player.yaw)*side)*speed,dz=(-Math.cos(player.yaw)*forward-Math.sin(player.yaw)*side)*speed;
   // Axis-separated circle collision lets the player slide along walls.
   if(canMove(player.x+dx,player.z))player.x+=dx;
   if(canMove(player.x,player.z+dz))player.z+=dz;
   player.facing=Math.atan2(-dx,-dz);player.bob+=dt*(running?14:10);
  }
  adventure.prepare();
  $('#location').textContent=isInside(state,player.x,player.z)?'Ты дома':getFishingSpot(player.x,player.z,{maxDistance:4})?'У озера':(player.x<0||player.x>16||player.z<0||player.z>16)?'В лесу':'На лесной поляне';updateCamera();avatar.update(player,dt,moving,activity?.y??(isInside(state,player.x,player.z)?.13:0));updateInteraction();updateCutaway(dt);
 }
 if(mode==='build'||$('dialog[open]'))driving.tick(dt,0,0,false,false);
 if(mode==='play'&&$('dialog[open]'))avatar.update(player,dt,false,activity?.y??(isInside(state,player.x,player.z)?.13:0));
 if(sleepRemaining){sleepRemaining-=dt;if(sleepRemaining<=0){sleepRemaining=.001;wakeUp();}}
 for(const g of furnitureGroups){updateFurnitureOpen(g,g.userData.piece.open,dt);updateFurnitureMotion(g,mode==='play'?dt:0);}
 const paused=!!$('dialog[open]:not(#tv-room)');
 robotVacuums.update(paused?0:dt,{playing:mode==='play',player,replica:!live.simulating});
 const cleaningRobots=robotVacuums.getStatus();
 for(const d of doorLeaves){const open=multiplayer?.near(d.x,d.z)||mode==='play'&&(Math.hypot(player.x-d.x,player.z-d.z)<1.65||pets.isNear(d.x,d.z,1)||cleaningRobots.some(r=>Math.hypot(r.x-d.x,r.z-d.z)<1));d.leaf.rotation.y=THREE.MathUtils.damp(d.leaf.rotation.y,open?-Math.PI*.48:0,8,dt);}
 pets.update(dt,time/1000,{playing:mode==='play'&&!paused,mode,player,replica:!live.simulating,hand:avatar.getHandPosition()});
 wildlife.update(dt,{playing:mode==='play'&&!paused,player,replica:!live.simulating,others:multiplayer?.others});
 fishing.update(dt,{playing:mode==='play',paused:document.hidden||!!$('dialog[open]'),time:time/1000});
 if(petChanges.length){
  for(const action of petChanges.splice(0)){
   const item=state.furniture.find(p=>p.x===action.x&&p.z===action.z&&['foodbowl','waterbowl','litterbox'].includes(p.type));
   if(!item)continue;
   state=applyPiece(state,{...action,targetType:item.type});refreshFurnitureState(item);
  }
  pets.sync(state,furnitureGroups);
 }
 updatePetHud(dt);
 const lightState=daylight.update(dt,mode==='play'?player:view.target);if(mode==='build'){scene.fog.near=Math.max(35,view.distance*1.05);scene.fog.far=Math.max(110,view.distance*2.2);}$('#clock-label').textContent=lightState.label;document.body.classList.toggle('night',lightState.night>.5);forest.update({night:lightState.night,time:time/1000,camera,player,playing:mode==='play'});
 multiplayer?.update(dt,mode==='play'&&moving);
 avatar.setView(mode==='play',firstPerson,player.riding,player.passenger?camera:null);
 adventure.update(dt,mode==='play');
 mouseLook.sync();
 television.update(dt,camera);
 renderer.render(scene,camera);
 const controls=mode==='play'&&firstPerson&&activity?.ride&&!driving.passenger?driving.car:null;
 document.body.classList.toggle('driving-view',!!controls);
 requestAnimationFrame(tick);
}
rebuild();resize();updateViewControl();updateHint();selectPiece('floor');
if(guest){
 setMode('play');
 if(mode!=='play')throw new Error('В этом мире нет свободного места для прогулки.');
 toast(touchLayout.matches?'Подойди к предмету и нажми «Использовать».':'Ты в гостях. Подойди к предмету и нажми E.');
}
if(savedPlayer){
 if(savedPlayer.view){
  const v=savedPlayer.view;
  if(Number.isFinite(v.yaw))view.yaw=v.yaw;
  if(Number.isFinite(v.pitch))view.pitch=THREE.MathUtils.clamp(v.pitch,.25,1.4);
  if(Number.isFinite(v.distance))view.distance=THREE.MathUtils.clamp(v.distance,10,Math.max(600,(getWorldBounds(state).width+getWorldBounds(state).depth)*3));
  for(const key of ['x','y','z'])if(Number.isFinite(v.target?.[key]))view.target[key]=v.target[key];
 }
 if(savedPlayer.mode==='play')setMode('play');
 if(Number.isFinite(savedPlayer.x)&&Number.isFinite(savedPlayer.z)&&canMove(savedPlayer.x,savedPlayer.z)){player.x=savedPlayer.x;player.z=savedPlayer.z;}
 for(const key of ['yaw','pitch','firstPitch','distance','facing'])if(Number.isFinite(savedPlayer[key]))player[key]=savedPlayer[key];
 player.pitch=THREE.MathUtils.clamp(player.pitch,.15,1.15);player.firstPitch=THREE.MathUtils.clamp(player.firstPitch,-1.25,1.25);player.distance=THREE.MathUtils.clamp(player.distance,CLOSE_VIEW,9);
 updateViewControl();updateCamera();
}
sessionReady=true;saveSession();
const autosaveTimer=guest?null:setInterval(()=>{if(!exiting)saveSession();},10000);
if(!guest)addEventListener('online',()=>{if(!exiting)saveSession(true);});
multiplayer=createMultiplayer({live,pets,
 session:worldLibrary,scene,camera,avatar,player,applyMap:applyLiveMap,meet,
 riders:driving.riders,seatPosition:driving.seatPosition,
 read:cue=>{
  const packet=visiblePlayer(avatar,player,moving,mode==='build',activity?.y??(isInside(state,player.x,player.z)?.13:0),cue);
  if(activity?.ride||driving.autopilot&&mode==='play')packet.ride=driving.packet();
  if(activity?.ride&&Number.isFinite(player.aim))packet.aim=player.aim;
  if(mode==='play'&&player.arcadeDirection)packet.arcadeDirection=player.arcadeDirection;
  if(driving.autopilot)packet.flights=driving.flights(mode==='build');
  if(activity?.chute)packet.canopy=true;
  if(!guest)packet.hour=mode==='build'?(daylight.mode==='night'?22:14):Math.floor(daylight.state.hour*60)/60;
  return packet;
 },
 followHost:owner=>daylight.follow(owner.hour),
 separate:others=>{
  const other=others.find(p=>Math.hypot(p.x-player.x,p.z-player.z)<.8);
  if(other&&!activity&&!moving){
   const spot=spotNear(other,others);if(spot)facePeer(spot,other);
  }
 },
 closeVisit:()=>{toast('Владелец закрыл гостевой вход. Возвращаемся в меню.');setTimeout(exitToMenu,2000);}
});
requestAnimationFrame(tick);
return {save:saveSession,exitToMenu};
}
