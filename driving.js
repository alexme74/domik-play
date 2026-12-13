import {drive,followCar,vehicle,parked,seat,offset} from './buggy.js?v=hood1';
import {poseBuggy} from './buggy-visual.js?v=hood1';
import {canWalk} from './model.js';

export function createDriving({guest,world,groups,forest,player,park,notice,leave}){
 const remote=new Map();
 let trip=null;
 const mesh=id=>groups().find(g=>g.userData.piece.carId===id);
 function join(item){
  const peer=remote.get(item.carId);
  if(guest&&!peer){notice('Сначала за руль должен сесть владелец');return false;}
  if(guest&&peer.occupied){notice('Пассажирское место уже занято');return false;}
  const car=guest?peer.car:vehicle(item);
  const clearWorld={...world(),furniture:world().furniture.filter(f=>f!==item)};
  trip={item,car,clearWorld};
  player.yaw=car.yaw+Math.PI;
  player.firstPitch=0;
  Object.assign(player,seat(car,guest));
  return true;
 }
 function snapshot(){
  const base=world();
  if(!trip||guest)return base;
  return {...base,furniture:base.furniture.map(f=>f.carId===trip.car.id?parked(f,trip.car):f)};
 }
 function finish(){
  if(!trip)return;
  const saved=snapshot();
  trip=null;
  if(!guest)park(saved);
 }
 function exitSpot(clear){
  const car=trip.car;
  for(const r of [1.35,1.75,2.15,2.7])for(const s of [1,-1])for(const f of [0,-.6,.6,-1,1]){
   const pos=offset(car,(guest?-1:1)*r*s,f);
   if(clear(pos.x,pos.z))return pos;
  }
  return null;
 }
 function tick(dt,gas,steer){
  for(const [id,r] of remote){
   const g=mesh(id);
   if(g)poseBuggy(g,followCar(r.car,r.target,dt),dt);
  }
  if(!trip)return;
  const {car,clearWorld}=trip,oldYaw=car.yaw;
  if(!guest){
   drive(car,gas,steer,dt,(x,z,r)=>canWalk(clearWorld,x,z,r)&&forest.canTraverse(x,z,r));
   const g=mesh(car.id);if(g)poseBuggy(g,car,dt);
  }
  player.yaw+=car.yaw-oldYaw;
  Object.assign(player,seat(car,guest));
 }
 function riders(players,request,accepted){
  const driving=new Set();
  for(const p of players){
   if(!p.owner||!p.ride||p.ride.id===trip?.car.id&&!guest)continue;
   const id=p.ride.id;
   if(!mesh(id))continue;
   driving.add(id);
   const record=remote.get(id)||{car:{...p.ride}};
   record.target=p.ride;record.occupied=players.some(v=>!v.owner&&v.ride?.id===id);
   remote.set(id,record);
  }
  for(const [id] of remote)if(!driving.has(id)){
   const group=mesh(id);
   if(group)poseBuggy(group,vehicle(group.userData.piece),0);
   remote.delete(id);
  }
  if(!trip)return;
  if(guest&&!driving.has(trip.car.id)){leave();notice('Поездка закончилась');}
  else if(request?.id===trip.car.id&&!accepted){
   // A competing seat request won. Do not park on top of its driver.
   if(!guest)trip=null;
   leave();notice('Это место уже занято');
  }
 }
 return {join,finish,exitSpot,tick,riders,snapshot,
  get car(){return trip?.car;},
  position:id=>remote.get(id)?.car,
  packet:()=>trip?(guest?{id:trip.car.id}:{...trip.car}):undefined,
  seatPosition(id,passenger){
   const car=trip?.car.id===id?trip.car:remote.get(id)?.car;
   return car&&seat(car,passenger);
  }
 };
}
