import {isInPond} from './pond.js';

export const BUGGIES=[
 ['woodbuggy','Лесной багги','honey'],['steelbuggy','Железный багги','red'],['neobuggy','Инновационный багги','mint']
].map(([type,label,paint])=>({type,label,paint,category:'transport',footprint:[.86,1.12],activity:'ride',hint:'Два места · максимум 3 машины на весь мир'}));
export const PAINTS={honey:['Янтарь','#f9a629'],red:['Вишня','#ed435b'],mint:['Мята','#12c8b4'],blue:['Лазурь','#328af0'],lilac:['Сирень','#a17bff'],pearl:['Жемчуг','#fff9de']};
export const isBuggy=type=>BUGGIES.some(b=>b.type===type);
export const countBuggies=state=>state.furniture.filter(f=>isBuggy(f.type)).length;
export const MAX_BUGGIES=3;
export function carFields(item){
 const paint=Object.hasOwn(PAINTS,item.paint)?item.paint:BUGGIES.find(b=>b.type===item.type).paint;
 const id=typeof item.carId==='string'&&/^[a-z0-9_-]{1,36}$/.test(item.carId)?item.carId:'car_'+item.x+'_'+item.z;
 const fraction=v=>Number.isFinite(v)&&Math.abs(v)<=.5?v:0;
 return {paint,carId:id,dx:fraction(item.dx),dz:fraction(item.dz),
  yaw:Number.isFinite(item.yaw)?item.yaw%(2*Math.PI):(item.rotation||0)*Math.PI/180};
}
export function vehicle(item){
 const {dx,dz,yaw,carId}=carFields(item);
 return {id:carId,x:item.x+.5+dx,z:item.z+.5+dz,yaw,speed:0};
}
export function parked(item,car){
 const x=Math.floor(car.x),z=Math.floor(car.z);
 return {...item,x,z,dx:car.x-x-.5,dz:car.z-z-.5,yaw:car.yaw,rotation:((Math.round(car.yaw*2/Math.PI)%4+4)%4)*90};
}
export const seat=(car,passenger=false)=>offset(car,passenger?-.347:.347,-.19);
export function offset(car,lateral,forward){
 const c=Math.cos(car.yaw),s=Math.sin(car.yaw);
 return {x:car.x+c*lateral+s*forward,z:car.z-s*lateral+c*forward,facing:car.yaw+Math.PI};
}
export function fits(car,clear){
 // Three pairs of overlapping circles cover the wheels and protect corners in turns.
 for(const forward of [-.67,0,.67])for(const lateral of [-.38,.38]){
  const {x,z}=offset(car,lateral,forward);
  if(isInPond(x,z,.5)||!clear(x,z,.5))return false;
 }
 return true;
}
export function drive(car,gas,steer,dt,clear){
 const clamp=v=>Math.min(1,Math.max(-1,v));
 const target=clamp(gas)*(gas<0?3.6:7.2);
 const acceleration=(!target||target*car.speed<0?10:5.5)*dt;
 car.speed+=Math.max(-acceleration,Math.min(acceleration,target-car.speed));
 const turn=-clamp(steer)*clamp(car.speed/1.65)*1.95*dt;
 const travel=car.speed*dt;
 const steps=Math.max(1,Math.ceil(Math.abs(travel)/.11));
 for(let i=0;i<steps;i++){
  const yaw=car.yaw+turn/steps;
  const next={yaw,x:car.x+Math.sin(yaw)*travel/steps,z:car.z+Math.cos(yaw)*travel/steps};
  if(!fits(next,clear)){car.speed=0;break;}
  Object.assign(car,next);
 }
}
export function followCar(car,target,dt){
 const k=Math.hypot(car.x-target.x,car.z-target.z)>4?1:1-Math.exp(-dt*11);
 car.x+=(target.x-car.x)*k;car.z+=(target.z-car.z)*k;
 car.yaw+=Math.atan2(Math.sin(target.yaw-car.yaw),Math.cos(target.yaw-car.yaw))*k;
 car.speed=target.speed;
 return car;
}
