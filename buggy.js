import {isInPond} from './pond.js';

export const BUGGIES=[
 ['woodbuggy','Лесной багги','honey'],['steelbuggy','Железный багги','red'],['neobuggy','Инновационный багги','mint']
].map(([type,label,paint])=>({type,label,paint,category:'transport',footprint:[.86,1.12],activity:'ride',hint:'Два места · максимум 3 машины на весь мир'}));
export const BIKES=[
 ['trailbike','Эндуро','mint'],['sportbike','Спортбайк','red'],['cruiser','Круизер','lilac']
].map(([type,label,paint])=>({type,label,paint,category:'transport',footprint:[.34,.94],activity:'ride',hint:'Два места · максимум 6 байков на весь мир'}));
export const PLANE={type:'airplane',label:'Самолёт',paint:'honey',category:'transport',footprint:[2.58,1.76],activity:'ride',hint:'Два места · для посадки нужен ангар'};
export const VEHICLES=[...BUGGIES,...BIKES,PLANE];
export const isVehicle=type=>VEHICLES.some(v=>v.type===type);
export const isBike=type=>BIKES.some(v=>v.type===type);
export const isPlane=type=>type==='airplane';
export const topSpeed=type=>({trailbike:16,sportbike:20,cruiser:15,airplane:16})[type]||12.5;
export const chassisY=.043;
export const cushionHeight=type=>isPlane(type)?1.085:isBike(type)?.7515:.6;
export const seatHeight=(car,passenger=false)=>seat(car,passenger).y;
export const PAINTS={honey:['Янтарь','#f9a629'],red:['Вишня','#ed435b'],mint:['Мята','#12c8b4'],blue:['Лазурь','#328af0'],lilac:['Сирень','#a17bff'],pearl:['Жемчуг','#fff9de']};
export const isBuggy=type=>BUGGIES.some(b=>b.type===type);
export const countBuggies=state=>state.furniture.filter(f=>isBuggy(f.type)).length;
export const MAX_BUGGIES=3;
export const countBikes=state=>state.furniture.filter(f=>isBike(f.type)).length;
export const MAX_BIKES=6;
const charge=v=>Number.isFinite(v)?Math.max(0,Math.min(v,100)):100;
export function carFields(item){
 const paint=Object.hasOwn(PAINTS,item.paint)?item.paint:VEHICLES.find(b=>b.type===item.type).paint;
 const id=typeof item.carId==='string'&&/^[a-z0-9_-]{1,36}$/.test(item.carId)?item.carId:'car_'+item.x+'_'+item.z;
 const fraction=v=>Number.isFinite(v)&&Math.abs(v)<=.5?v:0;
 return {paint,carId:id,dx:fraction(item.dx),dz:fraction(item.dz),...(!isPlane(item.type)?{battery:charge(item.battery)}:{}),
  yaw:Number.isFinite(item.yaw)?item.yaw%(2*Math.PI):(item.rotation||0)*Math.PI/180};
}
export function vehicle(item){
 const {dx,dz,yaw,carId}=carFields(item);
 return {id:carId,type:item.type,battery:charge(item.battery),lights:false,bank:0,pitch:0,altitude:0,acceleration:0,x:item.x+.5+dx,z:item.z+.5+dz,yaw,speed:0};
}
export function parked(item,car){
 const x=Math.floor(car.x),z=Math.floor(car.z);
 return {...item,x,z,...(!isPlane(item.type)?{battery:Math.round(charge(car.battery)*1000)/1000}:{}),dx:car.x-x-.5,dz:car.z-z-.5,yaw:car.yaw,rotation:((Math.round(car.yaw*2/Math.PI)%4+4)%4)*90};
}
export function seat(car,passenger=false){
 // Same YXZ transform as the mesh, including banking and climb.
 const x=isBike(car.type)?0:(passenger?-1:1)*(isPlane(car.type)?.314:.347);
 const y=cushionHeight(car.type);
 const z=isBike(car.type)?(passenger?-.433:.046):isPlane(car.type)?.018:-.121;
 const bank=car.bank||0,pitch=car.pitch||0;
 const lateral=x*Math.cos(bank)-y*Math.sin(bank);
 const height=x*Math.sin(bank)+y*Math.cos(bank);
 const spot=offset(car,lateral,z*Math.cos(pitch)-height*Math.sin(pitch));
 return {...spot,y:chassisY+(car.altitude||0)+height*Math.cos(pitch)+z*Math.sin(pitch),seatPitch:pitch,seatBank:bank};
}
export function offset(car,lateral,forward){
 const c=Math.cos(car.yaw),s=Math.sin(car.yaw);
 return {x:car.x+c*lateral+s*forward,z:car.z-s*lateral+c*forward,facing:car.yaw+Math.PI};
}
export function fits(car,clear){
 if(isPlane(car.type)){
  for(const [width,z] of [[2.14,.12],[.42,1.15],[.42,-.62],[.84,-1.29]]){
   for(let i=-Math.ceil(width/.56);i<=Math.ceil(width/.56);i++){
    const p=offset(car,width*i/Math.ceil(width/.56),z);
    if(isInPond(p.x,p.z,.47)||!clear(p.x,p.z,.47))return false;
   }
  }
  return true;
 }
 if(isBike(car.type)){
  for(const z of [-.62,0,.62]){
   const p=offset(car,0,z);
   if(isInPond(p.x,p.z,.336)||!clear(p.x,p.z,.336))return false;
  }
  return true;
 }
 // Three pairs of overlapping circles cover the wheels and protect corners in turns.
 for(const forward of [-.67,0,.67])for(const lateral of [-.38,.38]){
  const {x,z}=offset(car,lateral,forward);
  if(isInPond(x,z,.5)||!clear(x,z,.5))return false;
 }
 return true;
}
// The centre is a neutral zone. Turning needs no mouse button or pointer lock.
export function mouseSteering(clientX,width){
 const axis=width>0?clientX*2/width-1:0;
 return Math.sign(axis)*Math.min(1,Math.max(0,Math.abs(axis)-.1)/.7)||0;
}
export function drive(car,gas,steer,dt,clear,braking=false,brush=false){
 const clamp=v=>Math.min(1,Math.max(-1,v));
 const bike=isBike(car.type),plane=isPlane(car.type);
 const target=braking?0:clamp(gas)*(brush&&!plane ? .84 : 1)*(!plane&&car.battery<=0?1.8:gas<0?(plane?2.5:4.5):topSpeed(car.type));
 const acceleration=(braking?23:!target||target*car.speed<0?13:bike?10:plane?5.2:7.5)*dt;
 car.speed+=Math.max(-acceleration,Math.min(acceleration,target-car.speed));
 const turn=-clamp(steer)*clamp(car.speed/1.65)*(bike?2.57:plane?1.28:2.1)*dt;
 const travel=car.speed*dt;
 const steps=Math.max(1,Math.ceil(Math.abs(travel)/.11));
 for(let i=0;i<steps;i++){
  const yaw=car.yaw+turn/steps;
  const next={type:car.type,yaw,x:car.x+Math.sin(yaw)*travel/steps,z:car.z+Math.cos(yaw)*travel/steps};
  if(!(clear.step?clear.step(car,next):fits(next,clear))){car.speed=0;break;}
  Object.assign(car,next);
 }
}
export function followCar(car,target,dt,sample){
 if(sample){
  car.x=sample.x;car.z=sample.z;car.yaw=sample.facing;
  car.speed=sample.speed;car.altitude=sample.y;car.bank=sample.bank;car.pitch=sample.pitch;
 }else{
  const d=Math.hypot(car.x-target.x,car.z-target.z);
  const k=Math.min(1-Math.exp(-dt*11),25*dt/Math.max(.0001,d));
  car.x+=(target.x-car.x)*k;car.z+=(target.z-car.z)*k;
  car.yaw+=Math.atan2(Math.sin(target.yaw-car.yaw),Math.cos(target.yaw-car.yaw))*k;
  car.speed=target.speed;car.altitude+=((target.altitude||0)-car.altitude)*k;
  car.bank=target.bank||0;car.pitch=target.pitch||0;
 }
 car.lights=!!target.lights;
 car.acceleration=target.acceleration||0;
 if(!target.altitude&&car.altitude<.01)car.altitude=0;
 car.phase=target.phase;car.horn=target.horn;
 if(Number.isFinite(target.battery))car.battery=target.battery;
 car.charging=!!target.charging;
 return car;
}
