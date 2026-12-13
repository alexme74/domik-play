export const FISH=Object.freeze([
 Object.freeze({id:'perch',label:'Окунь',minWeight:120,maxWeight:650}),
 Object.freeze({id:'carp',label:'Карась',minWeight:180,maxWeight:1100}),
 Object.freeze({id:'pike',label:'Щука',minWeight:500,maxWeight:2400})
]);
export function createFishingSession({random=Math.random}={}){
 let phase='idle',elapsed=0,wait=0,catchResult=null;
 const rand=()=>Math.max(0,Math.min(.999999,random()));
 function cast(){if(phase!=='idle')return false;phase='cast';elapsed=0;wait=3+rand()*3;catchResult=null;return true;}
 function cancel(){phase='idle';elapsed=0;catchResult=null;}
 function update(dt){
  if(!Number.isFinite(dt)||dt<=0||['idle','caught','missed'].includes(phase))return;
  elapsed+=Math.min(dt,.1);
  if(phase==='cast'&&elapsed>=.8){phase='waiting';elapsed=0;}
  else if(phase==='waiting'&&elapsed>=wait){phase='bite';elapsed=0;}
  else if(phase==='bite'&&elapsed>=3.5){phase='missed';elapsed=0;}
 }
 function hook(){
  if(phase!=='bite')return null;
  const roll=rand(),fish=FISH[roll<.5?0:roll<.85?1:2];
  catchResult={id:fish.id,weight:Math.round((fish.minWeight+rand()*(fish.maxWeight-fish.minWeight))/10)*10};phase='caught';return {...catchResult};
 }
 return {cast,cancel,update,hook,get phase(){return phase;},get progress(){return phase==='cast'?elapsed/.8:phase==='waiting'?elapsed/wait:phase==='bite'?1-elapsed/3.5:1;}};
}
