import {offset,fits} from './buggy.js?v=giants1';
import {fieldPose} from './airfield.js?v=giants1';
import {isWorldPoint} from './map-expansion.js?v=ride2';
import {isInPond} from './pond.js';

const tau=2*Math.PI,clamp=t=>Math.max(0,Math.min(1,t)),smooth=t=>clamp(t)**2*(3-2*clamp(t));
const towards=(v,target,step)=>v+Math.max(-step,Math.min(step,target-v));
const angle=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
const sweep=(a,b,k)=>{const n=(k*(b-a)%tau+tau)%tau;return n>tau-1e-6?0:n;};
const radius=8.4;

// Two constant-radius turns joined by their common tangent. Distance, not
// elapsed percentage, drives the path so heading and forward speed agree.
function arc(origin,center,k,distance){
 const yaw=origin.yaw+k*distance/radius;
 return {...offset({...center,yaw},-k*radius,0),yaw,curve:k};
}
function plan(start,end,world){
 let best;
 for(const a of [-1,1])for(const b of [-1,1]){
  const c=offset(start,a*radius,0),d=offset(end,b*radius,0);
  const dx=d.x-c.x,dz=d.z-c.z,span=Math.hypot(dx,dz),gap=(b-a)*radius;
  if(span<Math.abs(gap)||span<.0001)continue;
  const yaw=Math.atan2(dx,dz)-Math.asin(gap/span);
  const first=radius*sweep(start.yaw,yaw,a),last=radius*sweep(yaw,end.yaw,b);
  const straight=Math.sqrt(span*span-gap*gap),length=first+straight+last;
  const join=arc(start,c,a,first);
  function at(s){
   if(s<first)return arc(start,c,a,s);
   if(s<first+straight)return {...offset(join,0,s-first),yaw,curve:0};
   return arc(end,d,b,s-length);
  }
  let score=length;
  for(let s=0;s<length;s+=2){
   const p=at(s);
   if(!isWorldPoint(world,p.x,p.z,0))score+=4;
  }
  if(!best||score<best.score)best={at,length,score};
 }
 return best;
}

// Taxi to one side of the centreline before making a slow half-turn.
// This leaves the nose pointing out of the hangar for the next departure.
const turnStart=45.5,parkingRadius=.56,taxiEnd=turnStart+Math.PI*parkingRadius;
function runwayPose(arrival,s){
 const t=clamp((s-31)/10);
 let right=-2*parkingRadius*smooth(t),forward=s;
 let yaw=arrival.yaw+Math.atan(-1.2*parkingRadius*t*(1-t));
 if(s>=turnStart){
  const a=Math.min(Math.PI,(s-turnStart)/parkingRadius);
  right=-parkingRadius*(1+Math.cos(a));forward=turnStart+parkingRadius*Math.sin(a);yaw=arrival.yaw+a;
 }
 return {...offset(arrival,right,forward),yaw};
}

export function approachHangar(car,world,clear,notice){
 const field=world.airfield,base=fieldPose(field);
 const arrival={...offset(base,0,33),yaw:base.yaw+Math.PI};
 for(let n=19;n<=taxiEnd+.1;n+=n<turnStart?.25:.1){
  if(!fits({...runwayPose(arrival,n),type:car.type},clear)){
   notice('Полоса или ангар заняты. Освободи место для посадки.');return false;
  }
 }
 const start={x:car.x,z:car.z,yaw:car.yaw};
 const route=plan(start,arrival,world);
 car.route={...route,arrival,field,distance:0,h:car.altitude,destination:runwayPose(arrival,taxiEnd)};
 car.phase='return';
 notice('Заходим на посадку · затем в ангар');
 return true;
}

function position(car,p){
 car.x=p.x;car.z=p.z;car.yaw+=angle(car.yaw,p.yaw);
}
export function land(car,dt,notice){
 const r=car.route;
 const remaining=r.length-r.distance;
 const speed=remaining<0?9:Math.min(11,9+remaining*.12);
 if(car.phase!=='rollout')car.speed=towards(car.speed,speed,dt*4.5);
 r.distance+=car.speed*dt;
 const along=r.distance-r.length;
 if(along<0){
  const p=r.at(r.distance);
  position(car,p);
  const desired=-p.curve*.4*clamp(-along/4);
  car.bank=towards(car.bank,desired,dt*1.25);
  car.pitch=towards(car.pitch,-.04,dt*.55);
  car.altitude=r.h+(10-r.h)*smooth(r.distance/r.length);
  return;
 }
 car.phase='landing';
 car.bank=towards(car.bank,0,dt*1.3);
 const t=clamp(along/28);
 car.altitude=10*(1-smooth(t));
 car.pitch=-.04-.14*Math.sin(t*Math.PI)+.11*smooth((t-.78)/.22)-.11*smooth((along-28)/3);
 if(along>=28){
  car.phase='rollout';
  // Braking to taxi speed, then a final stop inside the open hangar.
  const left=Math.max(0,taxiEnd-along);
  car.speed=Math.min(9,Math.sqrt(5*left),Math.max(.92,9-(along-28)*.49));
 }
 position(car,runwayPose(r.arrival,along));
 if(along>=taxiEnd-.01){
  position(car,r.destination);
  Object.assign(car,{phase:'taxi',altitude:0,speed:0,pitch:0,bank:0});
  delete car.route;
  notice('Самолёт в ангаре');
 }
}

export function fallInForest(car,world,trees=[]){
 const routeStart={x:car.x,z:car.z,yaw:car.yaw};
 const ahead=offset(car,0,15);
 let target=null,score=Infinity;
 const safe=(x,z)=>isWorldPoint(world,x,z,1.3)&&!isInPond(x,z,1)&&
  !world.floors?.some(p=>Math.hypot(p.x+.5-x,p.z+.5-z)<4);
 function consider(p){
  const d=Math.hypot(car.x-p.x,car.z-p.z);
  const cost=Math.hypot(ahead.x-p.x,ahead.z-p.z)+Math.max(0,9-d)*3;
  if(cost<score&&safe(p.x,p.z)){score=cost;target={x:p.x,z:p.z};}
 }
 for(const p of trees)consider(p);
 for(const p of world.nature||[])if(['birch','pine'].includes(p.type))consider({x:p.x+.5,z:p.z+.5});
 if(!target)for(let i=0;i<24;i++)consider(offset({...car,yaw:car.yaw+i*tau/24},0,13));
 target??=routeStart;
 const distance=Math.hypot(car.x-target.x,car.z-target.z);
 const duration=Math.max(2.2,distance/10);
 const nose=offset(car,0,Math.min(9,distance*.52));
 car.route={from:routeStart,nose,target,duration,time:0,h:car.altitude};
 car.phase='falling';car.lights=false;
 return true;
}
export function fall(car,dt){
 const r=car.route;
 r.time+=dt;
 const t=clamp(r.time/r.duration),u=1-t;
 const x=u*u*r.from.x+2*u*t*r.nose.x+t*t*r.target.x;
 const z=u*u*r.from.z+2*u*t*r.nose.z+t*t*r.target.z;
 const dx=x-car.x,dz=z-car.z;
 if(dt>0&&Math.hypot(dx,dz)>1e-6){
  car.speed=Math.hypot(dx,dz)/dt;
  position(car,{x,z,yaw:Math.atan2(dx,dz)});
 }
 car.altitude=r.h*(1-t*t);
 car.pitch=towards(car.pitch,-1.05*t,dt*1.4);
 car.bank=towards(car.bank,.68*Math.sin(t*3.7),dt*1.8);
 if(t===1){car.phase='crashed';car.speed=0;delete car.route;}
}
