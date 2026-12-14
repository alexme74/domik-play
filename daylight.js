import * as THREE from './vendor/three.module.js';

// Snap in the sun camera's plane. Moving by a fraction of a shadow texel
// must not change the sample pattern on stationary surfaces.
function shadowFollower(light){
 const direction=new THREE.Vector3(-16,26,13);
 const right=new THREE.Vector3().crossVectors(light.up,direction).normalize();
 const up=new THREE.Vector3().crossVectors(direction,right).normalize();
 const {camera,mapSize}=light.shadow;
 const stepX=(camera.right-camera.left)/mapSize.x,stepY=(camera.top-camera.bottom)/mapSize.y;
 return ({x,z})=>{
  const center=light.target.position.set(x,0,z);
  const u=center.dot(right),v=center.dot(up);
  center.addScaledVector(right,Math.round(u/stepX)*stepX-u);
  center.addScaledVector(up,Math.round(v/stepY)*stepY-v);
  light.position.copy(center).add(direction);
 };
}

export function createDaylight({scene,hemi,sunlight,storageBackend,onStorageError}){
 const followShadow=shadowFollower(sunlight);
 const storageKey='domik-time-v2',saveInterval=5,hoursPerSecond=.1;
 let backend=storageBackend;
 try{if(backend===undefined)backend=globalThis.localStorage;}catch(error){onStorageError?.(error);}
 const wrapHour=hour=>((hour%24)+24)%24;
 let buildMode='day',playHour=14,playing=false,saveElapsed=0;
 try{
  const saved=JSON.parse(backend?.getItem(storageKey)??'null');
  if(saved&&['day','night','auto'].includes(saved.mode)){
   playHour=wrapHour(Number.isFinite(saved.playHour)?saved.playHour:Number.isFinite(saved.hour)?saved.hour:saved.mode==='night'?22:14);
   buildMode=saved.mode==='auto'?(playHour>=6&&playHour<18?'day':'night'):saved.mode;
  }
 }catch{}
 let brightness=buildMode==='night'?0:1;
 const daySky=new THREE.Color('#86d9f8'),nightSky=new THREE.Color('#242950'),sunColor=new THREE.Color('#fff1d4'),moonColor=new THREE.Color('#8ea6fc');
 const houseLights=Array.from({length:4},()=>{const light=new THREE.PointLight('#ffd093',0,9,2);scene.add(light);return light;});
 let activeLights=0;
 function setFloors(floors){const spots=[];if(floors.length){const center=floors.reduce((p,f)=>({x:p.x+f.x,z:p.z+f.z}),{x:0,z:0});center.x=center.x/floors.length+.5;center.z=center.z/floors.length+.5;const first=floors.reduce((a,b)=>Math.hypot(a.x+.5-center.x,a.z+.5-center.z)<Math.hypot(b.x+.5-center.x,b.z+.5-center.z)?a:b);spots.push(first);for(const f of floors){if(spots.length>=4)break;if(spots.every(p=>Math.hypot(p.x-f.x,p.z-f.z)>6))spots.push(f);}}activeLights=spots.length;houseLights.forEach((l,i)=>{if(spots[i])l.position.set(spots[i].x+.5,2.12,spots[i].z+.5);else l.intensity=0;});}
 function persist(){
  let success=true;
  try{backend.setItem(storageKey,JSON.stringify({mode:buildMode,hour:playHour,playHour}));}catch(error){success=false;onStorageError?.(error);}
  saveElapsed=0;
  return success;
 }
 function setMode(next){
  if(playing||!['day','night'].includes(next)||next===buildMode)return buildMode;
  buildMode=next;persist();return buildMode;
 }
 function setPlaying(next){
  const active=next===true;
  if(playing&&!active)persist();
  playing=active;
  return playing;
 }
 function update(dt,anchor){
  const elapsed=Number.isFinite(dt)&&dt>0?dt:0;
  if(playing&&!globalThis.document?.hidden){
   playHour=wrapHour(playHour+elapsed*hoursPerSecond);
   saveElapsed+=elapsed;
   if(saveElapsed>=saveInterval)persist();
  }
  const visualHour=playing?playHour:buildMode==='night'?22:14;
  const sunHeight=Math.sin((visualHour-6)/24*Math.PI*2);
  const daylight=THREE.MathUtils.smoothstep(sunHeight,-.15,.3);
  brightness=THREE.MathUtils.damp(brightness,daylight,2.5,elapsed);
  const night=1-brightness;
  scene.background.copy(nightSky).lerp(daySky,brightness);scene.fog.color.copy(scene.background);
  scene.fog.near=35;scene.fog.far=110;
  hemi.color.set('#8caad8').lerp(new THREE.Color('#e8f9ff'),brightness);
  hemi.groundColor.set('#314858').lerp(new THREE.Color('#9a9e7c'),brightness);hemi.intensity=.75+brightness*.95;
  sunlight.color.copy(moonColor).lerp(sunColor,brightness);sunlight.intensity=.65+brightness*2.05;
  followShadow(anchor);
  for(let i=0;i<houseLights.length;i++)houseLights[i].intensity=i<activeLights?night*10+.35:0;
  const minutes=Math.floor((playHour+1e-9)*60)%1440,h=Math.floor(minutes/60),m=minutes%60;
  return {night,mode:buildMode,label:`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`,hour:playHour,visualHour,playing};
 }
 function morning(){playHour=8;buildMode='day';persist();}
 function follow(hour){if(Number.isFinite(hour))playHour=wrapHour(hour);}
 return {setFloors,setMode,setPlaying,morning,follow,update,save:persist,get state(){return {mode:buildMode,hour:playHour,playHour};},get mode(){return buildMode;}};
}
