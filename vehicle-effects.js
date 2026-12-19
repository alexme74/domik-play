import * as THREE from './vendor/three.module.js';
import {isBike,isPlane,topSpeed,offset} from './buggy.js?v=giants1';

// Synthesised locally. One sound graph and two headlights, independent of fleet size.
export function vehicleEffects(scene){
 const beams=[-1,1].map(side=>{
  const light=new THREE.SpotLight('#fff0c5',0,17,.43,.59,1.45);
  scene.add(light,light.target);return {light,side};
 });
 let ctx,mix,volume,engine=[],enabled=true,lastHorn=null,lastId=null;
 function unlock(){
  if(!enabled||!globalThis.AudioContext&&!globalThis.webkitAudioContext)return;
  try{
   if(!ctx){
    ctx=new (globalThis.AudioContext||globalThis.webkitAudioContext)();
    mix=ctx.createGain();mix.gain.value=.52;mix.connect(ctx.destination);
   }
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }catch{enabled=false;}
 }
 // Electric vehicles only use the independent horn circuit.
 function airplaneMotor(){
  volume=ctx.createGain();volume.gain.value=0;volume.connect(mix);
  const warmth=ctx.createBiquadFilter();warmth.type='lowpass';warmth.frequency.value=490;warmth.connect(volume);
  for(const [harmonic,strength,wave] of [[1,.48,'triangle'],[2,.22,'sawtooth'],[3,.18,'sine'],[.502,.18,'sine']]){
   const tone=ctx.createOscillator(),gain=ctx.createGain();tone.type=wave;gain.gain.value=strength;
   tone.connect(gain);gain.connect(warmth);tone.start();engine.push({tone,harmonic});
  }
 }
 function mute(){
  enabled=!enabled;if(enabled)unlock();
  if(ctx&&mix)mix.gain.setTargetAtTime(enabled?.52:0,ctx.currentTime,.015);
  return enabled;
 }
 function beep(attenuation=1){
  if(!enabled||!ctx||!mix)return;
  const t=ctx.currentTime;
  for(const freq of [349.23,440]){
   const horn=ctx.createOscillator(),a=ctx.createGain();
   horn.type='triangle';horn.frequency.setValueAtTime(freq*.96,t);horn.frequency.linearRampToValueAtTime(freq,t+.025);
   horn.connect(a);a.connect(mix);a.gain.setValueAtTime(.0001,t);a.gain.linearRampToValueAtTime(.265*attenuation,t+.015);
   a.gain.setValueAtTime(.24*attenuation,t+.24);a.gain.exponentialRampToValueAtTime(.0001,t+.34);
   horn.start(t);horn.stop(t+.35);horn.onended=()=>{horn.disconnect();a.disconnect();};
  }
 }
 function update(car,listener,dt){
  const active=!!car&&car.phase!=='crashed'&&!document.hidden;
  const dist=car?Math.hypot(car.x-listener.x,car.z-listener.z):100;
  const level=active?Math.max(0,1-(dist-1)/18):0;
  if(active&&car.horn&&lastId===car.id&&lastHorn!==car.horn&&level)beep(level);
  lastHorn=car?.horn;lastId=car?.id;
  if(ctx&&active&&isPlane(car.type)&&enabled&&level>0){
   if(!volume)airplaneMotor();
   const load=Math.abs(car.speed)/topSpeed(car.type);
   const rev=64+50*load+Math.sin(ctx.currentTime*13)*1.5;
   for(const {tone,harmonic} of engine)tone.frequency.setTargetAtTime(harmonic*rev,ctx.currentTime,.055);
   volume.gain.setTargetAtTime((.12+.11*load)*level,ctx.currentTime,.068);
  }else if(volume){
   volume.gain.cancelScheduledValues(ctx.currentTime);
   volume.gain.value=0;
  }
  for(const {light,side} of beams){
   const on=active&&car.lights;
   light.intensity=on?(car.altitude>2?220:112):0;
   if(!on)continue;
   const plane=isPlane(car.type),bike=isBike(car.type);
   const front=offset(car,side*(plane?.9:bike?.065:.46),plane?.85:bike?.94:1.18);
   const aim=offset(car,side*1.25,7.6);
   light.position.set(front.x,(plane?.74:bike?.91:.76)+car.altitude,front.z);
   light.target.position.set(aim.x,-.31,aim.z);
  }
 }
 function silence(){if(volume)volume.gain.setTargetAtTime(0,ctx.currentTime,.018);}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();});
 window.addEventListener('pagehide',silence);
 return {unlock,mute,update,silence};
}
