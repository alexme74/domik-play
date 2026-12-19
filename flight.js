import {drive,offset} from './buggy.js?v=giants1';
import {fieldPose,localPoint} from './airfield.js?v=giants1';
import {isWorldPoint} from './map-expansion.js?v=ride2';

import {approachHangar,land,fallInForest,fall} from './autoland.js?v=giants1';

const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const approach=(a,b,step)=>a+clamp(b-a,-step,step);
export function flightControl(car,world,clear,notice,autopilot=false,trees=[]){
 const field=world.airfield;
 if(car.route||car.phase==='crashed')return false;
 if(car.altitude>0){
  if(!field)return fallInForest(car,world,trees);
  const planned=approachHangar(car,world,clear,autopilot?()=>{}:notice);
  if(!planned&&autopilot)return fallInForest(car,world,trees);
  return planned;
 }
 if(car.phase==='launch'){car.phase='taxi';return;}
 if(field){
  const loc=localPoint(field,car.x,car.z),base=fieldPose(field);
  if(Math.abs(loc.x)<1.54&&loc.z>=-13.8&&loc.z<=4)car.yaw=base.yaw;
 }
 car.phase='launch';notice('Разгон · самолёт взлетит автоматически');
}
export function fly(car,world,dt,gas,steer,clear,braking,notice){
 if(car.phase==='crashed')return;
 if(car.phase==='falling')return fall(car,dt);
 if(car.route)return land(car,dt,notice);
 if(!car.altitude){
  if(braking||gas<0)car.phase='taxi';
  const auto=car.phase==='launch';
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
