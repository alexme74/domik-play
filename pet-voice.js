// A voiced pulse through moving resonances, plus a short noisy attack for a bark.
// Generate once per species. Playback doesn't need a network request.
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
export function petSamples(kind){
 const cat=kind==='cat',data=new Float32Array(Math.round((cat?.8:.72)*sampleRate));
 let seed=303,peak=0;
 const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1;};
 function call(start,duration,pitch){
  const low=resonator(),middle=resonator(),high=resonator();
  let phase=0,vary=0;
  for(let i=0;i<duration*sampleRate;i++){
   const t=i/sampleRate,u=t/duration,open=smooth(u/.31),close=smooth((u-.38)/.56);
   vary=.92*vary+.08*rand();
   const freq=cat?398+226*open-317*close+8*Math.sin(43*t)+vary*32:
    pitch+112*smooth(u/.15)-175*smooth((u-.11)/.68)+24*Math.sin(t*112)+vary*184;
   phase+=tau*freq/sampleRate;
   const source=Math.tanh(2.1*Math.sin(phase)+.94*Math.sin(phase*2)+.5*Math.sin(phase*3))+
    rand()*(cat?.054:.49+.7*Math.exp(-u*16))+(cat?0:.46*Math.sin(phase*.49));
   const tone=cat?low(source,442+529*open-534*close,195)+
    middle(source,2060-904*close,330)*1.5+high(source,3480-1110*close,412)*.92:
    low(source,611+420*Math.sin(3.9*u),364)+middle(source,1500-600*u,380)*1.85+high(source,2810,690)*1.13;
   const env=cat?smooth(u/.13)*(1-smooth((u-.57)/.41))*(.46+.5*open):
    smooth(t/.013)*(1-smooth((u-.34)/.65))*Math.exp(-u*1.23);
   const value=Math.tanh(tone*(cat?.61:1.42))*env;
   data[i+Math.round(start*sampleRate)]=value;
   peak=Math.max(peak,Math.abs(value));
  }
 }
 if(cat)call(0,.78);else{call(0,.255,209);call(.344,.326,178);}
 for(let i=0;i<data.length;i++)data[i]*=.235/peak;
 return data;
}
const clips=new Map();
export function playVoice(audio,kind){
 if(!clips.has(kind))clips.set(kind,petSamples(kind));
 const clip=clips.get(kind),buffer=audio.createBuffer(1,clip.length,sampleRate);
 buffer.getChannelData(0).set(clip);
 const node=audio.createBufferSource();node.buffer=buffer;
 node.playbackRate.value=.966+Math.random()*.069;node.connect(audio.destination);
 node.onended=()=>node.disconnect();node.start();
}
