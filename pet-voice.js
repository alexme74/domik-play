import {barks} from './dog-voice.js?v=cabin1';
export const sampleRate=24000;
const tau=Math.PI*2;
function resonator(){
 let a=0,b=0;
 return (x,f,bw)=>{
  const r=Math.exp(-Math.PI*bw/sampleRate);
  const y=x*(1-r)+2*r*Math.cos(tau*f/sampleRate)*a-r*r*b;
  b=a;a=y;return y;
 };
}
const smooth=t=>t<0?0:t>1?1:t*t*(3-2*t);
const decoded=[];
function bark(index){
 if(!decoded[index]){
  const bytes=atob(barks[index]);
  const pcm=new Float32Array(bytes.length/2);
  for(let i=0;i<pcm.length;i++){
   const value=bytes.charCodeAt(i*2)|(bytes.charCodeAt(i*2+1)<<8);
   pcm[i]=((value<<16)>>16)/32768;
  }
  decoded[index]=pcm;
 }
 return decoded[index];
}
function dogSamples(variant){
 if(variant>=2)return bark((variant-2)%4);
 const a=bark(variant*2),b=bark(variant*2+1);
 const gap=Math.round(22050*(variant?.17:.155));
 const pair=new Float32Array(a.length+gap+b.length);
 pair.set(a);pair.set(b,a.length+gap);
 return pair;
}
export function petSamples(kind,variant=0){
 if(kind==='dog')return dogSamples(variant);
 const data=new Float32Array(Math.round(.8*sampleRate));
 let seed=303,peak=0;
 const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1;};
 const low=resonator(),middle=resonator(),high=resonator();
 let phase=0,vary=0;
 for(let i=0;i<.78*sampleRate;i++){
  const t=i/sampleRate,u=t/.78,open=smooth(u/.31),close=smooth((u-.38)/.56);
  vary=.92*vary+.08*rand();
  const freq=398+226*open-317*close+8*Math.sin(43*t)+vary*32;
  phase+=tau*freq/sampleRate;
  const source=Math.tanh(2.1*Math.sin(phase)+.94*Math.sin(phase*2)+.5*Math.sin(phase*3))+rand()*.054;
  const tone=low(source,442+529*open-534*close,195)+
   middle(source,2060-904*close,330)*1.5+high(source,3480-1110*close,412)*.92;
  const env=smooth(u/.13)*(1-smooth((u-.57)/.41))*(.46+.5*open);
  data[i]=Math.tanh(tone*.61)*env;
  peak=Math.max(peak,Math.abs(data[i]));
 }
 for(let i=0;i<data.length;i++)data[i]*=.235/peak;
 return data;
}
const voices=new WeakMap();
export function playVoice(audio,kind){
 let state=voices.get(audio);
 if(!state){state={buffers:new Map(),last:-1,current:null};voices.set(audio,state);}
 // A double greeting, followed by different short calls without overlapping tails.
 const dog=kind==='dog';
 const variant=dog?(state.last<0?0:(state.last+1+Math.floor(Math.random()*5))%6):-1;
 if(dog)state.last=variant;
 if(!state.buffers.has(variant)){
  const clip=petSamples(kind,variant),buffer=audio.createBuffer(1,clip.length,dog?22050:sampleRate);
  buffer.getChannelData(0).set(clip);state.buffers.set(variant,buffer);
 }
 const node=audio.createBufferSource();node.buffer=state.buffers.get(variant);
 node.playbackRate.value=dog?.982+Math.random()*.058:.966+Math.random()*.069;
 node.connect(audio.destination);
 if(dog){
  if(state.current&&audio.currentTime-state.start<.23){node.disconnect();return;}
  state.current?.stop?.();state.current=node;state.start=audio.currentTime;
 }
 node.onended=()=>{if(state.current===node)state.current=null;node.disconnect();};
 node.start();
}
