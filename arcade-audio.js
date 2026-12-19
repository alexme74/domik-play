import {giantSamples} from './giant-audio.js?v=giants1';
import {equipment} from './arcade-rules.js?v=giants1';

// Original mono effects. Each has a different attack, body and forest echo.
// The samples are built once, without fetching or decoding sound files.
const voices=[
 {length:.32,body:174,thump:.38,bass:.033,crack:1.1,snap:.011,rumble:.42,tail:.052,echo:.065},
 {length:.23,body:127,thump:.49,bass:.022,crack:.85,snap:.021,rumble:.72,tail:.037,echo:.043},
 {length:.30,body:87,thump:.71,bass:.046,crack:.53,snap:.016,rumble:.85,tail:.047,echo:.078},
 {length:.61,body:66,thump:.58,bass:.084,crack:.82,snap:.033,rumble:1.1,tail:.105,echo:.118}
];
const rate=24000;
export function shotSamples(kind){
 const v=voices[kind-1],samples=new Float32Array(Math.ceil(v.length*rate));
 let seed=kind*7919,mid=0,low=0,phase=0;
 for(let i=0;i<samples.length;i++){
  const t=i/rate;
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const noise=seed/2147483648-1;
  mid+=.38*(noise-mid);low+=.075*(mid-low);
  phase+=2*Math.PI*v.body*(1+1.35*Math.exp(-110*t))/rate;
  const snap=(noise-mid)*v.crack*Math.exp(-t/v.snap);
  const weight=Math.sin(phase)*v.thump*Math.exp(-t/v.bass);
  const air=((mid-low)*1.2+low*2.7)*v.rumble*Math.exp(-t/v.tail);
  samples[i]=Math.tanh((snap+air+weight)*1.55)*Math.min(1,i/9);
 }
 // Staggered and softened reflections, with a short fade at the buffer edge.
 const tap=Math.round(rate*v.echo);
 let echo=0;
 for(let i=tap;i<samples.length;i++){
  echo+=.32*(samples[i-tap]-echo);
  samples[i]=Math.max(-1,Math.min(1,samples[i]+echo*.24))*Math.min(1,(samples.length-1-i)/240);
 }
 return samples;
}

export function spatialMix(listener,x,y,z){
 const dx=x-listener.x,dz=z-listener.z,d=Math.hypot(dx,y-listener.y,dz);
 const right=dx*Math.cos(listener.yaw)-dz*Math.sin(listener.yaw);
 return {level:Math.max(0,1-d/96)/(1+(d/13)**1.5),
  pan:.86*right/Math.max(2,d),cutoff:1300+10200/(1+(d/16)**1.5)};
}

// Unlock in the menu gesture, before the async world download (mobile Safari).
let context;
export function unlockShotAudio(){
 const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
 if(!Audio)return;
 try{
  context??=new Audio();
  if(context.state==='suspended'||context.state==='interrupted')context.resume().catch(()=>{});
 }catch{/* Audio unavailable. Gameplay must still work. */}
}

export function createShotAudio(listener){
 const buffers=new Map(),sources=new Set(),peers=new Map();
 let bus,disposed=false,joined=false;
 const gestures=['pointerdown','keydown','touchend'];
 for(const name of gestures)globalThis.addEventListener?.(name,unlockShotAudio,true);
 function silence(){
  if(!document.hidden)return;
  for(const s of sources)s.stop();
  peers.clear();joined=false;
 }
 document.addEventListener('visibilitychange',silence);
 function play(kind,when,mix,generate){
  const ctx=context;
  if(!ctx||disposed||document.hidden||(!generate&&!voices[kind-1])||!mix.level)return;
  try{
   if(!bus){
    bus=ctx.createDynamicsCompressor();
    bus.threshold.value=-10;bus.ratio.value=6;bus.knee.value=7;
    bus.attack.value=.002;bus.release.value=.12;bus.connect(ctx.destination);
   }
   if(!buffers.has(kind)){
    const samples=generate?generate():shotSamples(kind),buffer=ctx.createBuffer(1,samples.length,rate);
    buffer.getChannelData(0).set(samples);buffers.set(kind,buffer);
   }
   if(sources.size>=24){
    const oldest=sources.values().next().value;oldest.stop();sources.delete(oldest);
   }
   const source=ctx.createBufferSource(),gain=ctx.createGain();
   source.buffer=buffers.get(kind);
   source.playbackRate.value=.965+Math.random()*.07;
   gain.gain.value=.43*mix.level;
   source.connect(gain);
   let end=gain;
   if(mix.cutoff<10500){
    const filter=ctx.createBiquadFilter();
    filter.type='lowpass';filter.frequency.value=mix.cutoff;filter.Q.value=.25;
    end.connect(filter);end=filter;
   }
   if(mix.pan&&ctx.createStereoPanner){
    const pan=ctx.createStereoPanner();pan.pan.value=mix.pan;
    end.connect(pan);end=pan;
   }
   end.connect(bus);
   source.onended=()=>{source.disconnect();end.disconnect();sources.delete(source);};
   source.start(when);
   sources.add(source);
  }catch{/* A device or output may disappear mid-frame. */}
 }
 function local(kind){
  if(disposed)return;
  unlockShotAudio();
  play(kind,0,{level:1,pan:0,cutoff:11500});
 }
 function receive(players,now,self){
  if(disposed)return;
  const present=new Set();
  for(const p of players){
   if(p.peer===self)continue;
   present.add(p.peer);
   const track=peers.get(p.peer)||{seq:0,next:0};
   peers.set(p.peer,track);
   const flash=p.gear?.flash;
   // An older room service only sends the most recent flash.
   const events=p.sounds||(flash?[[flash[0],flash[3],flash[2],1,...(flash[4]||[p.x,(p.y||0)+1,p.z])]]:[]);
   for(const [seq,at,kind,count,x,y,z] of events){
    if(seq<=track.seq)continue;
    track.seq=seq;
    if(now-at>(joined?1100:300)||document.hidden||context?.state!=='running'||!equipment[kind-1])continue;
    const mix=spatialMix(listener(),x,y,z);
    if(!mix.level)continue;
    const time=context.currentTime,step=equipment[kind-1].delay;
    // Space bundled events out on the audio clock. Never queue seconds of
    // stale audio after a stalled connection or a backgrounded tab.
    track.next=Math.max(time,track.next);
    for(let i=0;i<count&&track.next<=time+.55;i++){
     play(kind,track.next,mix);
     track.next+=step;
    }
   }
  }
  for(const id of peers.keys())if(!present.has(id))peers.delete(id);
  joined=true;
 }
 function dispose(){
  disposed=true;
  for(const name of gestures)globalThis.removeEventListener?.(name,unlockShotAudio,true);
  document.removeEventListener('visibilitychange',silence);
  for(const s of sources)s.stop();
  bus?.disconnect();buffers.clear();peers.clear();
  context?.close().catch(()=>{});context=undefined;
 }
 function giant(kind,impact,x,z){
  if(context?.state!=='running')return;
  const mix=spatialMix(listener(),x,impact?.5:2.7,z);
  play('boss'+kind+impact,0,mix,()=>giantSamples(kind,impact));
 }
 return {local,receive,giant,dispose};
}
