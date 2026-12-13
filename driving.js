import {drive,followCar,vehicle,parked,seat,offset,isBike,isPlane} from './buggy.js?v=admin1';
import {power} from './electric.js?v=admin1';
import {poseBuggy} from './buggy-visual.js?v=admin1';
import {canWalk} from './model.js?v=admin1';
import {fly,flightControl} from './flight.js?v=admin1';
import {vehicleEffects} from './vehicle-effects.js?v=admin1';

export function createDriving({guest,world,groups,forest,player,park,notice,leave,scene,refresh}){
 const remote=new Map(),parking=new Map();
 const fx=vehicleEffects(scene);
 let trip=null,pilot=null,collisionWorld=null,base=null,stations=[];
 const mesh=id=>groups().find(g=>g.userData.piece.carId===id);
 const kind=car=>isBike(car.type)?'bike':isPlane(car.type)?'plane':'car';
 function road(){
  if(world()!==base||!collisionWorld){
   base=world();
   stations=base.furniture.filter(f=>f.type==='charger');
   collisionWorld={...base,furniture:base.furniture.filter(f=>!f.carId||(!remote.has(f.carId)&&f.carId!==trip?.car.id&&f.carId!==pilot?.car.id))
    .map(f=>parking.has(f.carId)?parked(f,parking.get(f.carId)):f)};
  }
  return collisionWorld;
 }
 function clear(x,z,r){
  if(!canWalk(road(),x,z,r)||!forest.canTraverse(x,z,r))return false;
  for(const {car} of remote.values()){
   if(car===trip?.car||car.altitude>.6)continue;
   if(Math.hypot(x-car.x,z-car.z)<r+(isBike(car.type)?.48:1))return false;
  }
  return true;
 }
 function join(item){
  if(pilot){notice('Дождись возвращения самолёта');return false;}
  const peer=remote.get(item.carId);
  if(peer?.occupied){notice('Оба места заняты');return false;}
  if(peer&&(peer.target.auto||peer.car.altitude||Math.abs(peer.car.speed)>1.2)){notice('Дождись остановки');return false;}
  const car=peer?.car||{...vehicle(item),...parking.get(item.carId)};
  trip={item,car,passenger:!!peer};
  if(!peer)parking.delete(car.id);
  collisionWorld=null;fx.unlock();
  player.yaw=car.yaw+Math.PI;player.firstPitch=0;
  Object.assign(player,seat(car,!!peer),{riding:kind(car),passenger:!!peer});
  refresh();return true;
 }
 function snapshot(){
  const state=world();
  if(pilot&&!guest)return {...state,furniture:state.furniture.map(f=>f.carId===pilot.car.id?parked(f,pilot.destination):f)};
  if(!trip||guest||trip.passenger||trip.car.altitude)return state;
  return {...state,furniture:state.furniture.map(f=>f.carId===trip.car.id?parked(f,trip.car):f)};
 }
 function finish(){
  if(!trip)return;
  const {car,passenger,rejected}=trip,saved=snapshot();
  const g=mesh(car.id);
  if(!passenger&&!rejected&&guest&&!car.altitude){
   parking.set(car.id,{x:car.x,z:car.z,yaw:car.yaw,battery:car.battery});
   if(g)poseBuggy(g,{...car,lights:false},0);
  }else if(g&&!passenger)poseBuggy(g,vehicle(g.userData.piece),0);
  trip=null;collisionWorld=null;player.riding=null;player.passenger=false;
  fx.silence();
  if(!guest&&!passenger&&!rejected)park(saved);
  refresh();
 }
 function eject(){
  const c=trip?.car;
  if(!c||!isPlane(c.type)||c.altitude<5||c.phase!=='flight'){notice('Для прыжка набери высоту 5 м');return false;}
  if(!trip.passenger){
   if(!flightControl(c,world(),clear,notice,true))return false;
   const {arrival,length}=c.route;
   pilot={car:c,destination:{...offset(arrival,0,length),yaw:arrival.yaw+(length===26.5?Math.PI:0)},hangar:length===26.5};
  }
  trip=null;collisionWorld=null;
  player.riding=null;player.passenger=false;
  fx.silence();refresh();return true;
 }
 function autopilot(dt){
  if(!pilot)return;
  const {car,destination,hangar}=pilot,g=mesh(car.id);
  fly(car,world(),dt,0,0,clear,false,()=>{});
  if(g)poseBuggy(g,car,dt);
  if(car.phase!=='taxi')return;
  if(!pilot.parked){
   pilot.parked=true;
   if(guest)parking.set(car.id,destination);else park(snapshot());
   notice(hangar?'Самолёт вернулся в ангар':'Автопилот припарковал самолёт на свободном месте');
   refresh();
  }
  // Give the room a final stationary position before releasing the driver seat.
  pilot.rest=(pilot.rest||0)+dt;
  if(pilot.rest>.7){pilot=null;collisionWorld=null;refresh();}
 }
 function exitSpot(test){
  if(!trip)return null;
  const {car,passenger}=trip;
  if(car.altitude)return null;
  for(const r of [1.35,1.75,2.15,2.95,3.4])for(const s of [1,-1])for(const f of [0,-.6,.6,-1,1]){
   if(isPlane(car.type)&&r<2.95)continue;
   const pos=offset(car,(passenger?-1:1)*r*s,f);
   if(test(pos.x,pos.z))return pos;
  }
  return null;
 }
 function tick(dt,gas,steer,braking,audible=true){
  autopilot(dt);
  let nearest=pilot?.car||null;
  for(const [id,r] of remote){
   const g=mesh(id);
   if(g)poseBuggy(g,followCar(r.car,r.target,dt),dt);
   if(!nearest||Math.hypot(r.car.x-player.x,r.car.z-player.z)<Math.hypot(nearest.x-player.x,nearest.z-player.z))nearest=r.car;
  }
  for(const [id,place] of parking){
   const g=mesh(id);if(g&&!remote.has(id)&&trip?.car.id!==id)poseBuggy(g,{...vehicle(g.userData.piece),...place},0);
  }
  fx.update(audible?(trip?.car||nearest):null,player,dt);
  if(!trip)return;
  const {car,passenger}=trip,oldYaw=trip.lastYaw??car.yaw,previous=car.speed;
  if(!passenger){
   if(isPlane(car.type))fly(car,world(),dt,gas,steer,clear,braking,notice);
   else{
    road();
    const x=car.x,z=car.z,before=car.battery;
    drive(car,gas,steer,dt,clear,braking);
    power(car,stations,dt,Math.hypot(car.x-x,car.z-z));
    if(before<100&&car.battery===100)notice('Аккумулятор заряжен');
    if(before>0&&!car.battery)notice('Батарея разряжена · до зарядки можно доехать на малой скорости');
    if(isBike(car.type))car.bank+=(-steer*Math.min(.22,Math.abs(car.speed)*.025)-car.bank)*Math.min(1,dt*8);
   }
   if(dt>0)car.acceleration+=(Math.max(-25,Math.min(20,(car.speed-previous)/dt))-car.acceleration)*(1-Math.exp(-dt*10));
   const g=mesh(car.id);if(g)poseBuggy(g,car,dt);
  }
  player.yaw+=car.yaw-oldYaw;trip.lastYaw=car.yaw;
  Object.assign(player,seat(car,passenger));
 }
 function riders(players,request,accepted,places=[]){
  const driving=new Set();
  for(const p of players){
   if(!Number.isFinite(p.ride?.x))continue;
   const id=p.ride.id,g=mesh(id);
   if(!g)continue;
   driving.add(id);
   const record=remote.get(id)||{car:{...vehicle(g.userData.piece),...p.ride}};
   record.target=p.ride;
   record.occupied=players.some(v=>v.ride?.id===id&&!Number.isFinite(v.ride.x));
   if(!remote.has(id))collisionWorld=null;
   remote.set(id,record);
  }
  for(const [id] of remote)if(!driving.has(id)){
   const group=mesh(id);
   if(group)poseBuggy(group,vehicle(group.userData.piece),0);
   remote.delete(id);collisionWorld=null;
  }
  for(const [id] of parking)if(!places.some(p=>p.id===id)){
   const g=mesh(id);
   if(g)poseBuggy(g,vehicle(g.userData.piece),0);
   parking.delete(id);collisionWorld=null;
  }
  for(const place of places){
   const g=mesh(place.id);
   if(!g||place.id===pilot?.car.id||place.id===trip?.car.id&&!trip.passenger||driving.has(place.id))continue;
   if(!parking.has(place.id))collisionWorld=null;
   parking.set(place.id,place);
  }
  if(!trip)return;
  if(trip.passenger&&!driving.has(trip.car.id)){leave();notice('Поездка закончилась');}
  else if(request?.id===trip.car.id&&!accepted){
   trip.rejected=true;leave();notice('Это место уже занято');
  }
 }
 function action(name){
  if(name==='sound')return fx.mute();
  if(!trip||trip.passenger)return;
  const c=trip.car;
  if(name==='lights')c.lights=!c.lights;
  if(name==='horn'){fx.unlock();c.horn=crypto.randomUUID();}
  if(name==='flight'&&isPlane(c.type))flightControl(c,world(),clear,notice);
  refresh();
 }
 return {join,finish,exitSpot,tick,riders,snapshot,action,eject,unlock:fx.unlock,silence:fx.silence,
  get autopilot(){return pilot?.car;},
  get car(){return trip?.car;},get passenger(){return !!trip?.passenger;},
  hasDriver:id=>remote.has(id),position:id=>pilot?.car.id===id?pilot.car:remote.get(id)?.car||parking.get(id),
  canWalk:(x,z)=>canWalk(road(),x,z)&&(!pilot||Math.hypot(pilot.destination.x-x,pilot.destination.z-z)>3)&&![...remote.values()].some(({car})=>car.altitude<.6&&Math.hypot(car.x-x,car.z-z)<(isBike(car.type)?.54:1.04)),
  packet(){
   if(!trip&&!pilot)return undefined;
   const {id,x,z,yaw,speed,acceleration,bank,pitch,phase,altitude,horn,lights,battery,charging}=trip?.car||pilot.car;
   return trip?.passenger?{id,role:'passenger'}:{id,role:'driver',x,z,yaw,speed,acceleration,bank,pitch,phase,altitude,horn,lights,battery,charging,auto:!!pilot};
  },
  seatPosition(id,passenger){
   const car=trip?.car.id===id?trip.car:pilot?.car.id===id?pilot.car:remote.get(id)?.car;
   return car&&{...seat(car,passenger),riding:kind(car),passenger};
  }
 };
}
