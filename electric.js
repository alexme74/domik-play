import {applyPiece} from './model.js?v=giants1';
import {isInPond} from './pond.js';

const stands=[[10,-18,180],[34,16,90],[15,33,0],[-17,2,270]];
export function installChargers(world,racing){
 if(!racing||world.trackPower)return world;
 let map={...world,trackPower:true};
 for(const [cx,cz,rotation] of stands){
  for(const n of [0,1,-1,2,-2,3,-3]){
   const x=cx+(rotation%180?0:n),z=cz+(rotation%180?n:0);
   if(isInPond(x+.5,z+.5,.7)||map.floors.some(p=>p.x===x&&p.z===z))continue;
   const next=applyPiece(map,{type:'charger',x,z,rotation});
   if(next!==map){map=next;break;}
  }
 }
 return map;
}

export function power(car,stations,dt,meters){
 let distance=Infinity,bearing=0;
 for(const p of stations){
  const dx=p.x+.5-car.x,dz=p.z+.5-car.z,d=Math.hypot(dx,dz);
  if(d<distance){distance=d;bearing=car.yaw-Math.atan2(dx,dz);}
 }
 car.station=distance;
 car.direction=bearing;
 car.battery=Math.max(0,car.battery-meters/12);
 car.charging=distance<=4.3&&Math.abs(car.speed)<.08&&car.battery<100;
 if(car.charging)car.battery=Math.min(100,car.battery+12.5*dt);
}

export function chargingPost(g,{THREE,box,mat}){
 g.position.y=.015;
 const dark='#153950',mint='#00a98c',gold='#ffbf36',white='#fffcdf';
 const glow={emissive:'#4affb4',emissiveIntensity:1.05};
 const block=(...args)=>box(g,...args);
 block(0,.055,0,.95,.11,.76,'#546978');
 block(0,.14,0,.76,.12,.58,dark);
 block(0,.81,0,.62,1.32,.43,mint);
 block(0,1.28,0,.76,.96,.54,white);
 block(0,1.79,0,.76,.09,.54,'#72ffd6',glow);
 block(0,1.88,0,.82,.12,.62,mint);
 for(const s of [-1,1]){
  block(0,1.34,.27*s,.62,.64,.045,dark);
  const outline=new THREE.Shape();
  outline.moveTo(.04,.25);outline.lineTo(-.17,-.02);outline.lineTo(-.034,-.02);
  outline.lineTo(-.075,-.25);outline.lineTo(.17,.034);outline.lineTo(.04,.034);
  outline.lineTo(.10,.25);
  const bolt=new THREE.Mesh(new THREE.ShapeGeometry(outline),mat(gold,{emissive:'#ff9c20',emissiveIntensity:.65}));
  bolt.position.set(0,1.34,.297*s);bolt.rotation.y=s<0?Math.PI:0;g.add(bolt);
  for(let i=-1;i<=1;i++)block(.14*i,.91,s*.275,.105,.055,.035,'#32f8ae',glow);
 }
 const line=new THREE.CatmullRomCurve3([[.35,1.41,0],[.52,1.22,0],[.49,.37,.05],[.29,.27,.24],[.21,.57,.29],[.26,.72,.28]].map(v=>new THREE.Vector3(...v)));
 const cable=new THREE.Mesh(new THREE.TubeGeometry(line,22,.031,7,false),mat(dark));
 g.add(cable);
 block(.27,.706,.28,.12,.21,.105,gold).rotation.z=-.4;
 return g;
}
