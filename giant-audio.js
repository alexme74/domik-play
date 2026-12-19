// Original procedural voices, rendered into the game's shared 24 kHz audio bus.
export function giantSamples(kind,impact){
 const rate=24000,duration=impact?.86:1.44;
 const sound=new Float32Array(Math.round(rate*duration));
 const tau=2*Math.PI,osc=Math.sin;
 let low=0,mid=0,phase=0,seed=294915+kind;
 for(let i=0;i<sound.length;i++){
  const t=i/rate,u=t/duration;
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const air=seed/2147483648-1;
  mid+=.32*(air-mid);low+=.045*(mid-low);
  const rumble=low*4,hiss=mid-low;
  const tone=f=>{phase+=tau*f/rate;return osc(phase);};
  const vibrato=osc(tau*t*21);
  let v;
  if(impact){
   const bass=tone([94,48,154,91,208,63,54][kind]*(.56+1.9*Math.exp(-18*t)));
   v=(bass+rumble)*Math.exp(-6*t)+hiss*1.9*Math.exp(-14*t);
   if(kind===0){
    for(const delay of [0,.083,.195]){
     const a=t-delay;
     if(a>=0)v+=(air*1.6+osc(32*Math.sqrt(a)))*Math.exp(-30*a);
    }
   }else if(kind===2||kind===4)v+=osc(phase*3)*Math.exp(-4*t);
   else if(kind===3)v+=osc(tau*775*t)*.6*Math.exp(-3*t);
  }else if(kind===0){
   // A warped, descending circus call with three cackling echoes.
   const cycle=t*3.28%1;
   v=(tone(390-144*u+74*osc(cycle*4)+vibrato*6)+.48*osc(2.03*phase)+.2*hiss)*Math.sin(Math.PI*cycle)**2;
  }else if(kind===1){
   const chest=t*3%1;
   v=tone(76+34*osc(Math.PI*u)+6*vibrato)*.53+rumble*.66+osc(phase*.51)*Math.exp(-chest*6);
  }else if(kind===2){
   v=tone(170+Math.floor(t*9)*47+2*vibrato)*(.6+.31*osc(40*t))+.2*osc(phase*2.02)+.2*hiss;
  }else if(kind===3){
   const ring=t*3.4%1;
   v=(osc(2131*t)+.51*osc(3681*t)+hiss)*Math.exp(-4*ring)+.42*tone(118-39*u);
  }else if(kind===4){
   v=tone(830-650*u+119*osc(19*t))*.63+.34*osc(1.017*phase)+hiss*.18;
  }else if(kind===5){
   v=(tone(135+118*u+18*vibrato)+hiss*1.7+rumble*.4)*(.72+.3*osc(t*14));
  }else{
   v=tone(69+88*Math.sin(Math.PI*u**.57)+6*vibrato)+.55*osc(1.51*phase)+rumble*.8+hiss*.37;
  }
  const env=Math.min(1,t/(impact?.004:.055),(duration-t)/(impact?.06:.26));
  sound[i]=.86*Math.tanh(v*1.13)*env;
 }
 return sound;
}
