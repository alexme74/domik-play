import {drive,followCar,vehicle,parked,seat,offset,isBike,isPlane} from './buggy.js?v=sync1';
import {power} from './electric.js?v=sync1';
import {poseBuggy} from './buggy-visual.js?v=sync1';
import {canWalk} from './model.js?v=sync1';
import {fly,flightControl} from './flight.js?v=sync1';
import {vehicleEffects} from './vehicle-effects.js?v=sync1';

import {motionTrack} from './motion-stream.js?v=sync1';
import {impact} from './crash.js?v=cabin1';

export function createDriving({bail,guest,world,groups,forest,player,park,notice,leave,scene,refresh}){
 const remote=new Map(),parking=new Map();
 const fx=vehicleEffects(scene);
 const bursts=new Set();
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
  car.paint=item.paint;
  trip={item,car,passenger:!!peer};
  if(!peer)parking.delete(car.id);
  collisionWorld=null;fx.unlock();
  player.yaw=car.yaw+Math.PI;player.firstPitch=0;
  Object.assign(player,seat(car,!!peer),{riding:kind(car),passenger:!!peer});
  refresh();return true;
 }
 function snapshot(){
  const state=world();
  if(pilot?.crash)return !guest&&pilot.parked?{...state,furniture:state.furniture.filter(f=>f.carId!==pilot.car.id)}:state;
  if(pilot&&!guest)return {...state,furniture:state.furniture.map(f=>f.carId===pilot.car.id?parked(f,pilot.destination):f)};
  if(!trip||guest||trip.passenger)return state;
  if(trip.car.route?.destination)return {...state,furniture:state.furniture.map(f=>f.carId===trip.car.id?parked(f,trip.car.route.destination):f)};
  if(trip.car.altitude)return state;
  return {...state,furniture:state.furniture.map(f=>f.carId===trip.car.id?parked(f,trip.car):f)};
 }
 // A driving autosave only updates parked coordinates and charge. Reuse
 // the guest's meshes and their playback buffers when the scenery is identical.
 function syncVehicles(next){
  const before=world();
  if(next.furniture.length!==before.furniture.length)return false;
  const layout=w=>JSON.stringify({...w,furniture:w.furniture.map(p=>p.carId?[p.carId,p.type,p.paint]:p)});
  if(layout(before)!==layout(next))return false;
  for(const item of next.furniture){
   if(!item.carId)continue;
   const g=mesh(item.carId);if(!g)continue;
   g.userData.piece=item;
   if(!remote.has(item.carId)&&trip?.car.id!==item.carId&&pilot?.car.id!==item.carId)
    poseBuggy(g,vehicle(item),0);
  }
  return true;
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
  const emergency=trip?.passenger&&['falling','crashed'].includes(c.phase);
  if(!c||!isPlane(c.type)||!emergency&&(c.altitude<5||c.phase!=='flight')){notice('Для прыжка набери высоту 5 м');return false;}
  if(!trip.passenger){
   const trees=world().airfield?[]:forest.trees?.()||[];
   if(!flightControl(c,world(),clear,notice,true,trees))return false;
   pilot={car:c,destination:c.route.destination||c.route.target,crash:c.phase==='falling'};
  }
  trip=null;collisionWorld=null;
  player.riding=null;player.passenger=false;
  fx.silence();refresh();return true;
 }
 function autopilot(dt){
  if(!pilot)return;
  const {car,destination,crash}=pilot,g=mesh(car.id);
  fly(car,world(),dt,0,0,clear,false,()=>{});
  if(car.phase==='crashed'){
   if(g)g.visible=false;
   if(!pilot.parked){
    pilot.parked=true;
    bursts.add(impact(scene,car.x,car.z));
    notice(guest?'Самолёт разбился · он вернётся на стоянку':'Самолёт упал в лесу и взорвался');
    refresh();
   }
  }else{
   if(g)poseBuggy(g,car,dt);
   if(car.phase!=='taxi')return;
  }
  if(!pilot.parked){
   pilot.parked=true;
   if(guest)parking.set(car.id,destination);else park(snapshot());
   notice('Самолёт вернулся в ангар');
   refresh();
  }
  // Give the room a final stationary position before releasing the driver seat.
  pilot.rest=(pilot.rest||0)+dt;
  if(pilot.rest>(crash?1.6:.7)){
   const next=crash&&!guest?snapshot():null;
   pilot=null;collisionWorld=null;
   if(next)park(next);
   if(crash&&guest&&g){poseBuggy(g,vehicle(g.userData.piece),0);g.visible=true;}
   refresh();
  }
 }
 function exitSpot(test){
  if(!trip)return null;
  const {car,passenger}=trip;
  if(car.altitude||car.route)return null;
  for(const r of [1.35,1.75,2.15,2.95,3.4])for(const s of [1,-1])for(const f of [0,-.6,.6,-1,1]){
   if(isPlane(car.type)&&r<2.95)continue;
   const pos=offset(car,(passenger?-1:1)*r*s,f);
   if(test(pos.x,pos.z))return pos;
  }
  return null;
 }
 function tick(dt,gas,steer,braking,audible=true){
  for(const update of bursts)if(!update(dt))bursts.delete(update);
  autopilot(dt);
  let nearest=pilot?.car||null;
  for(const [id,r] of remote){
   const g=mesh(id);
   followCar(r.car,r.target,dt,r.track.sample(dt));
   if(r.car.phase==='crashed'&&r.car.altitude<.5){
    if(!r.burst)bursts.add(impact(scene,r.target.x,r.target.z));
    r.burst=true;if(g)g.visible=false;
   }else if(g){r.burst=false;g.visible=true;poseBuggy(g,r.car,dt);}
   if(!nearest||Math.hypot(r.car.x-player.x,r.car.z-player.z)<Math.hypot(nearest.x-player.x,nearest.z-player.z))nearest=r.car;
  }
  for(const [id,place] of parking){
   const g=mesh(id);if(g&&!remote.has(id)&&trip?.car.id!==id)poseBuggy(g,{...vehicle(g.userData.piece),...place},0);
  }
  fx.update(audible?(trip?.car||nearest):null,player,dt);
  if(!trip)return;
  const {car,passenger}=trip,oldYaw=trip.lastYaw??car.yaw,previous=car.speed;
  if(passenger&&['falling','crashed'].includes(car.phase)){(bail||eject)();return;}
  if(!passenger){
   if(trip.emergency&&car.altitude>=5){trip.emergency=false;(bail||eject)();return;}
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
   const record=remote.get(id)||{track:motionTrack(true),car:{...vehicle(g.userData.piece),...p.ride}};
   record.track.push(p);
   record.target=p.ride;
   record.occupied=players.some(v=>v.ride?.id===id&&!Number.isFinite(v.ride.x));
   if(!remote.has(id))collisionWorld=null;
   remote.set(id,record);
  }
  for(const [id] of remote)if(!driving.has(id)){
   const group=mesh(id);
   if(group){group.visible=true;poseBuggy(group,vehicle(group.userData.piece),0);}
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
  if(name==='flight'&&isPlane(c.type)&&!c.route){
   if(!world().airfield&&c.altitude){
    if(c.altitude>=5)return (bail||eject)();
    trip.emergency=true;notice('Набираем высоту для парашюта');
   }else{
    flightControl(c,world(),clear,notice);
    if(!world().airfield&&c.phase==='launch')notice('Ангара нет · при посадке самолёт разобьётся');
   }
  }
  refresh();
 }
 return {join,finish,syncVehicles,exitSpot,tick,riders,snapshot,action,eject,unlock:fx.unlock,silence:fx.silence,
  get noHangar(){return !world().airfield;},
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
