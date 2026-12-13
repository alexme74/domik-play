import {drive,fits,offset} from './buggy.js?v=ride2';
import {fieldPose,localPoint} from './airfield.js?v=ride2';
import {isWorldPoint} from './map-expansion.js?v=ride2';

const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const smooth=t=>t*t*(3-2*t);
const approach=(a,b,step)=>a+clamp(b-a,-step,step);
export function flightControl(car,world,clear,notice){
 const field=world.airfield;
 if(car.phase==='landing'||car.phase==='return')return;
 if(car.altitude>0){
  const base=field?fieldPose(field):car.departure;
  const target=field?offset(base,0,14):base;
  const arrival={x:target.x,z:target.z,yaw:base.yaw+(field?Math.PI:0)};
  const length=field?12:0;
  for(let n=0;n<=length;n++){
   if(!fits({...offset(arrival,0,n),yaw:arrival.yaw,type:car.type},clear)){
    notice('Место посадки занято. Освободи полосу.');return;
   }
  }
  car.route={from:{x:car.x,z:car.z,yaw:car.yaw,h:car.altitude},arrival,length,
   duration:Math.max(2.1,Math.hypot(target.x-car.x,target.z-car.z)/12),time:0};
  car.phase='return';notice(field?'Возвращаемся на полосу':'Возвращаемся к месту взлёта');return;
 }
 if(car.phase==='launch'){car.phase='taxi';return;}
 if(field){
  const loc=localPoint(field,car.x,car.z),base=fieldPose(field);
  if(Math.abs(loc.x)<1.54&&loc.z>=-13.8&&loc.z<=4)car.yaw=base.yaw;
 }
 car.phase='launch';notice('Разгон · самолёт взлетит автоматически');
}
export function fly(car,world,dt,gas,steer,clear,braking,notice){
 if(car.phase==='return'||car.phase==='landing'){
  const r=car.route;r.time+=dt;
  const {arrival,from,duration}=r;
  if(r.time<duration){
   const t=clamp(r.time/duration,0,1);
   car.x=from.x+(arrival.x-from.x)*t;car.z=from.z+(arrival.z-from.z)*t;
   const bearing=Math.atan2(arrival.x-from.x,arrival.z-from.z);
   car.yaw=from.yaw+turn(from.yaw,bearing)*smooth(Math.min(1,4*t))+turn(bearing,arrival.yaw)*smooth(Math.max(0,4*t-3));
   car.speed=Math.hypot(arrival.x-from.x,arrival.z-from.z)/duration;
   car.altitude=from.h+(6.8-from.h)*smooth(t)+Math.sin(Math.PI*t)*2;
   car.bank*=Math.exp(-4*dt);car.pitch=-.09;return;
  }
  car.phase='landing';
  const t=clamp((r.time-duration)/2.6,0,1);
  const point=offset(arrival,0,r.length*t*(2-t));
  car.x=point.x;car.z=point.z;car.yaw=arrival.yaw;
  car.altitude=6.8*(1-smooth(Math.min(1,t*1.5)));car.speed=2*r.length*(1-t)/2.6;
  car.pitch=-.17*Math.sin(Math.min(1,t*1.5)*Math.PI);
  if(t===1){car.phase='taxi';car.pitch=0;car.bank=0;delete car.route;notice('Посадка завершена');}
  return;
 }
 if(!car.altitude){
  if(braking||gas<0)car.phase='taxi';
  const auto=car.phase==='launch';
  if(!car.departure||Math.abs(car.speed)<.1)car.departure={x:car.x,z:car.z,yaw:car.yaw};
  drive(car,auto?1:gas,auto?0:steer,dt,clear,braking);
  if(auto&&!car.speed&&dt){car.phase='taxi';notice('Для взлёта нужен свободный разгон');}
  if(car.speed>=9){
   car.phase='flight';car.altitude=.04;car.pitch=.19;
   notice('В воздухе · поворачивай влево и вправо');
  }
  return;
 }
 car.speed=approach(car.speed,braking?6:11+5*gas,6*dt);
 car.altitude=approach(car.altitude,12,7*dt);car.pitch=.21*clamp((12-car.altitude)/3,0,1);
 let rotate=-steer*1.7;
 const ahead=offset(car,0,car.speed*.72);
 if(!isWorldPoint(world,ahead.x,ahead.z,1.5)){
  const left=offset(car,6,2);
  car.turnBack??=isWorldPoint(world,left.x,left.z,2.5)?1:-1;
  rotate=car.turnBack*2.18;
 }else delete car.turnBack;
 car.yaw+=rotate*dt;
 car.bank=approach(car.bank,-rotate*.146,1.2*dt);
 const point=offset(car,0,car.speed*dt);
 if(isWorldPoint(world,point.x,point.z,1.35)){car.x=point.x;car.z=point.z;}
}
