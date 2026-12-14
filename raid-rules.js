// Shared rules. Positions and rewards belong to the room, never to a map edit.
export const bosses=[
 {name:'Клоун Бум',move:'Дождь шариков',hp:180,speed:1.35,damage:14,color:'#ec477c',reward:25},
 {name:'Янтарный Гор',move:'Удар по земле',hp:240,speed:1.6,damage:21,color:'#32b989',reward:35},
 {name:'Робот Вольт',move:'Электрический луч',hp:225,speed:1.25,damage:17,color:'#33b9ec',reward:30},
 {name:'Костяной рыцарь',move:'Крест теней',hp:260,speed:1.75,damage:18,color:'#ad85ff',reward:40},
 {name:'Летающая тарелка',move:'Луч с неба',hp:205,speed:2.1,damage:16,color:'#45d2d7',reward:35},
 {name:'Кабан Гром',move:'Разбег',hp:230,speed:1.8,damage:20,color:'#ef8741',reward:35},
 {name:'Ти-Рекс',move:'Грозный рёв',hp:300,speed:1.65,damage:24,color:'#9ccc48',reward:50}
];
export const rackSlots={armstand:[1,1,2,4],veststand:['helmet','vest'],supplytable:['ammo']};
export const rackId=item=>item.type+':'+item.x+','+item.z;
export function raidLayout(world){
 const walls=world.walls||[],base=walls.length?walls:world.floors||[];
 let home=null;
 if(base.length){
  const avg=base.reduce((a,p)=>[a[0]+p.x/base.length,a[1]+p.z/base.length],[0,0]);
  const closest=base.reduce((a,p)=>Math.hypot(p.x-avg[0],p.z-avg[1])<Math.hypot(a.x-avg[0],a.z-avg[1])?p:a);
  home=[closest.x+.5,closest.z+.5];
 }
 return {home,racks:world.furniture.filter(p=>Object.hasOwn(rackSlots,p.type)).map(rackId)};
}
export function validLayout(data){
 const home=Array.isArray(data.home)&&data.home.length===2&&data.home.every(n=>Number.isFinite(n)&&Math.abs(n)<1e5)?data.home:null;
 const racks=Array.isArray(data.racks)?data.racks.slice(0,256).filter(s=>typeof s==='string'&&/^(armstand|veststand|supplytable):-?\d{1,5},-?\d{1,5}$/.test(s)):[];
 return {home,racks};
}
export function supply(game,bag,id,slot,previous,actor,now){
 if(!actor||!actor.racks.includes(id)||!Number.isInteger(slot)||slot<0)return false;
 const [type,pos]=id.split(':'),[x,z]=pos.split(',').map(Number),item=rackSlots[type]?.[slot];
 if(!item||Math.hypot(actor.x-x-.5,actor.z-z-.5)>2.4)return false;
 const stock=game.stock??={};
 const bit=1<<slot;
 if(item==='ammo'){
  if(bag.rounds>=999||now<bag.refill)return false;
  bag.rounds=Math.min(999,bag.rounds+60);bag.refill=now+3000;
  return true;
 }
 if(stock[id]&bit)return false;
 if(typeof item==='number'){
  if(bag.kind===item||bag.kind!==previous)return false;
  bag.kind=item;bag.nextPulse=now;
 }else{
  if(bag[item])return false;
  bag[item]=true;
 }
 stock[id]=(stock[id]||0)|bit;
 return true;
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const circle=(x,z,r)=>[+x.toFixed(2),+z.toFixed(2),r];
function danger(b,target){
 const {x,z,kind}=b,dx=target.x-x,dz=target.z-z,d=Math.hypot(dx,dz)||1;
 const along=(t,s,r)=>circle(x+(dx*t-dz*s)/d,z+(dz*t+dx*s)/d,r);
 const disk=(ox,oz,r)=>circle(target.x+ox,target.z+oz,r);
 switch(kind){
  case 0:return [disk(0,0,1.75),disk(3,1.6,1.5),disk(-3,1.6,1.5)];
  case 1:return [circle(x,z,5.5)];
  case 2:return Array.from({length:9},(_,i)=>along(1+i*1.65,0,1.05));
  case 3:return [disk(0,0,1.6),disk(2.45,0,1.5),disk(-2.45,0,1.5),disk(0,2.45,1.5),disk(0,-2.45,1.5)];
  case 4:return [disk(0,0,2.6)];
  case 5:return Array.from({length:6},(_,i)=>along(Math.min(11,d)*((i+1)/6),0,1.5));
  default:return [along(1.6,0,2.3),along(4,0,2.9),along(6.2,2.65,2.4),along(6.2,-2.65,2.4)];
 }
}
const overlaps=(zones,p)=>zones.some(([x,z,r])=>Math.hypot(p.x-x,p.z-z)<=r+.2);
function spawn(r,game,center,now,players){
 const kind=r.nextKind,profile=bosses[kind];
 r.nextKind=(kind+1)%bosses.length;
 if(r.boss)game.stock={};
 r.shield=100;
 const hp=Math.round(profile.hp*(1+.24*Math.min(6,players-1)));
 const dx=center.x>8?-1:1,dz=center.z>8?-1:1;
 r.boss={kind,id:'boss_'+now,hp,max:hp,x:center.x+dx*12,z:center.z+dz*10,
  yaw:Math.atan2(-dx,-dz),attack:0,next:r.time+4};
 r.until=24;
}
// The leader's simulated clock controls days, not the visitor's device clock.
// Combat ticks use short real intervals. No catch-up damage on reconnect.
export function raidStep(game,actors,now,hour,home,damage){
 const r=game.raid??={time:0,last:now,until:1.5,nextKind:0,shield:100};
 if(!actors.length){r.last=now;return false;}
 if(Number.isFinite(hour)&&hour>=0&&hour<24){
  if(r.hour!==undefined){
   const hours=(hour-r.hour+24)%24;
   if(hours<=2||hours<20&&Math.abs(hour-8)<.2)r.until-=hours;
  }
  r.hour=hour;
 }
 const dt=Math.max(0,Math.min(.5,(now-r.last)/1000));
 r.last=now;r.time+=dt;
 r.home=home?{x:home[0],z:home[1]}:null;
 if(r.until<=1e-6)spawn(r,game,r.home||actors[0],now,actors.length);
 const b=r.boss;
 if(!b||!b.hp)return true;
 const spec=bosses[b.kind];
 if(b.warning){
  if(r.time<b.warning.at)return true;
  const {zones}=b.warning;
  if(b.kind===5)[b.x,b.z]=zones.at(-1);
  b.impact={zones,at:r.time};
  delete b.warning;
  let broken=false;
  if(r.home&&overlaps(zones,r.home)){
   const old=r.shield;
   r.shield=Math.max(0,r.shield-25);broken=!!old&&!r.shield;
  }
  for(const p of actors){
   if(p.bag.protectedUntil>now||p.height>4)continue;
   if(overlaps(zones,p))damage(p.bag,spec.damage+(r.home&&!r.shield?4:0),1,now);
   else if(broken)damage(p.bag,10,1,now);
  }
  b.attack++;b.next=r.time+(b.kind===4?3:4.4);
 }
 const nearest=actors.reduce((a,p)=>distance(b,p)<distance(b,a)?p:a);
 const target=r.home&&r.shield&&b.attack%2===0?r.home:nearest;
 const dist=distance(b,target);
 b.yaw=Math.atan2(target.x-b.x,target.z-b.z);
 const range=[12,5,13,9,15,10,7][b.kind];
 if(r.time>=b.next&&dist<=range){
  b.warning={at:r.time+(b.kind===5?1.8:1.55),zones:danger(b,target)};
 }else if(dist>(target===r.home?3.8:2.6)){
  const travel=Math.min(dist,spec.speed*dt*(dist>28?3:1));
  b.x+=Math.sin(b.yaw)*travel;b.z+=Math.cos(b.yaw)*travel;
 }
 return true;
}
export function rewardRaid(game,actors){
 const b=game.raid?.boss;
 if(!b||b.hp||b.paid)return false;
 b.paid=true;
 for(const p of actors)p.bag.reward=[b.id,bosses[b.kind].reward];
 return true;
}
