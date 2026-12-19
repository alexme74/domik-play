import { canWalk } from './model.js?v=giants1';
import { getWorldTiles, tileOrigin, TILE_SIZE, tileAt } from './map-expansion.js?v=ride2';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const key=tile=>`${tile.cx},${tile.cz}`;
// Move fastest while airborne. Each complete bound advances exactly one
// stride, regardless of how many render frames cross takeoff or landing.
const travel=p=>p-.69*Math.sin(2*Math.PI*p)/(2*Math.PI);

/** Ambient animals are visitors, not placed objects or saved pets. */
export function createWildlifeSimulation({canTraverse=()=>true,random=Math.random}={}){
 let world={floors:[],walls:[],furniture:[]},animals=[],serial=0,tiles=[],floors=new Set();
 const rand=()=>Math.max(0,Math.min(.999999,random()));
 function walkable(x,z){return !floors.has(`${Math.floor(x)},${Math.floor(z)}`)&&canWalk(world,x,z,.16)&&canTraverse(x,z,.16);}
 function freeLine(a,b){const steps=Math.max(1,Math.ceil(distance(a,b)/.10));for(let i=1;i<=steps;i++)if(!walkable(a.x+(b.x-a.x)*i/steps,a.z+(b.z-a.z)*i/steps))return false;return true;}
 function pointIn(tile,near=null){
  const origin=tileOrigin(tile.cx,tile.cz);
  for(let i=0;i<80;i++){
   const p=near&&i<30?{x:near.x+(rand()-.5)*18,z:near.z+(rand()-.5)*18}:{x:origin.x+2+rand()*(TILE_SIZE-4),z:origin.z+2+rand()*(TILE_SIZE-4)};
   if(key(tileAt(p.x,p.z))===key(tile)&&walkable(p.x,p.z))return p;
  }
  return null;
 }
 function populate(focus){
  const wanted=[...tiles].sort((a,b)=>distance(tileOrigin(a.cx,a.cz),focus)-distance(tileOrigin(b.cx,b.cz),focus)).slice(0,6);
  const active=new Set(wanted.map(key));
  const retained=new Map();
  animals=animals.filter(a=>{
   const tile=tileAt(a.x,a.z),id=key(tile),limit=tile.cx===0&&tile.cz===0?8:4,count=retained.get(id)||0;
   if(!active.has(id)||!walkable(a.x,a.z)||count>=limit)return false;
   retained.set(id,count+1);return true;
  });
  for(const tile of wanted){
   const tileKey=key(tile),base=tile.cx===0&&tile.cz===0,count=base?8:4;
   for(let n=animals.filter(a=>key(tileAt(a.x,a.z))===tileKey).length;n<count;n++){
    const p=pointIn(tile,base&&n<4?{x:9,z:9}:null);if(!p)break;
    animals.push({id:`wild-${serial++}`,type:n%2?'squirrel':'rabbit',...p,heading:rand()*Math.PI*2,phase:Math.floor(rand()*10),wait:rand()*2,target:null,speed:0,alert:false});
   }
  }
 }
 function sync(next,focus={x:8,z:8}){world=next;tiles=getWorldTiles(world);floors=new Set(world.floors.map(p=>`${p.x},${p.z}`));populate(focus);}
 let refresh=0;
 function update(dt,{playing,player={x:8,z:8},others=[]}={}){
  if(!playing||!Number.isFinite(dt)||dt<=0)return animals;
  const step=Math.min(dt,.1);refresh-=step;if(refresh<=0){populate(player);refresh=3;}
  for(const a of animals){
   const nearest=others.reduce((near,p)=>!p.building&&distance(a,p)<distance(a,near)?p:near,player);
   const d=distance(a,nearest);a.alert=d<4;
   if(a.alert&&!a.bound&&(a.wait<=0||!a.target||distance(a,a.target)<.25)){
    const away=Math.atan2(a.x-nearest.x,a.z-nearest.z)+(rand()-.5)*.9;
    a.target=null;
    for(const offset of [0,.6,-.6,1.2,-1.2,Math.PI]){
     const p={x:a.x+Math.sin(away+offset)*4,z:a.z+Math.cos(away+offset)*4};
     if(freeLine(a,p)){a.target=p;break;}
    }
    a.wait=.6;
   }
   a.wait-=step;
   if(!a.target&&a.wait<=0){
    const angle=rand()*Math.PI*2,length=1.2+rand()*4,p={x:a.x+Math.sin(angle)*length,z:a.z+Math.cos(angle)*length};
    if(freeLine(a,p))a.target=p;else a.wait=.4+rand();
   }
   a.speed=0;
   let budget=step;
   while(a.target&&budget>1e-7){
    const gap=distance(a,a.target);
    if(gap<1e-7){a.target=null;a.bound=null;a.wait=1+rand()*3;break;}
    if(!a.bound){
     const rabbit=a.type==='rabbit',speed=a.alert?(rabbit?2.9:2.6):(rabbit?.9:1.25);
     const period=a.alert?(rabbit?.438:.345):(rabbit?.594:.409);
     const length=gap/Math.max(1,Math.round(gap/(speed*period)));
     a.bound={length,duration:Math.max(period*.82,length/speed),p:0};
     a.phase=Math.round(a.phase);
    }
    const b=a.bound,dt=Math.min(budget,b.duration*(1-b.p)),p=Math.min(1,b.p+dt/b.duration);
    budget-=dt;
    const amount=Math.min(gap,b.length*(travel(p)-travel(b.p)));
    const next={x:a.x+(a.target.x-a.x)*amount/gap,z:a.z+(a.target.z-a.z)*amount/gap};
    if(!freeLine(a,next)){a.target=null;a.bound=null;a.phase=Math.round(a.phase);a.wait=.3;break;}
    a.heading=Math.atan2(a.target.x-a.x,a.target.z-a.z);
    a.x=next.x;a.z=next.z;a.speed=b.length/b.duration;
    a.phase+=p-b.p;b.p=p;
    if(p>=1-1e-7){
     a.phase=Math.round(a.phase);a.bound=null;
     if(gap-amount<.015){a.target=null;a.wait=1+rand()*3;a.speed=0;}
    }
   }
  }
  return animals;
 }
 function adopt(rows){
  const known=new Map(animals.map(a=>[a.id,a]));
  animals=rows.map(([id,type,x,z,heading,speed,alert,phase])=>{
   serial=Math.max(serial,Number(id.slice(5))+1);
   const old=known.get(id);
   const a=old?.stream&&old.type===type?old:{id,type,x,z,heading,phase,wait:.5,target:null};
   const duration=Math.max(.09,Math.min(.36,a.stream?.age??.18));
   return Object.assign(a,{speed,alert,stream:{x,z,heading,phase,age:0,duration}});
  });
 }
 function follow(dt){
  for(const a of animals)if(a.stream){
   // Distribute each packet over the observed interval. A single clock
   // keeps a replica's feet, body and position on the same part of the arc.
   const {x,z,heading,phase,age,duration}=a.stream;
   const k=Math.min(1,dt/Math.max(.001,duration-age));
   a.stream.age+=dt;
   a.phase+=(phase-a.phase)*k;
   a.x+=(x-a.x)*k;a.z+=(z-a.z)*k;
   a.heading+=Math.atan2(Math.sin(heading-a.heading),Math.cos(heading-a.heading))*k;
  }
 }
 return {sync,update,adopt,follow,walkable,get animals(){return animals;}};
}
