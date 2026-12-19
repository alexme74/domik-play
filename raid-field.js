// Compact world geometry for the room simulation. Only structures block giants.
// 64 m parcels start at -24 m, as in map-expansion.js. No textures or player data.
const tile=(x,z)=>[Math.floor((x+24)/64),Math.floor((z+24)/64)];
const same=(tiles,x,z)=>tiles.some(([a,b])=>x===a&&z===b);
const limit=(v,a,b)=>Math.max(a,Math.min(b,v));
const empty={tiles:[[0,0]],blocks:[]};
export function raidField(world){
 const tiles=[[0,0],...(world.expansions||[]).map(t=>[t.cx,t.cz])];
 const occupied=new Set(),cells=[];
 for(const p of world.floors||[]){
  occupied.add(p.x+','+p.z);cells.push([p.x,p.z]);
 }
 for(const {x,z,axis} of world.walls||[]){
  if(occupied.has(x+','+z)||occupied.has((x-(axis==='z'?1:0))+','+(z-(axis==='x'?1:0))))continue;
  cells.push([x,z]);
 }
 // Merge contiguous cells. Coarsen only exceptionally fragmented builds
 // rather than drop any house or exceed the room packet budget.
 let blocks=[];
 for(let step=1;step<=64;step*=2){
  const rows=new Map();
  for(const [x,z] of cells){
   const a=Math.floor((x+24)/step)*step-24,b=Math.floor((z+24)/step)*step-24;
   if(!rows.has(b))rows.set(b,new Set());
   rows.get(b).add(a);
  }
  const spans=new Map();blocks=[];
  for(const z of [...rows.keys()].sort((a,b)=>a-b)){
   const xs=[...rows.get(z)].sort((a,b)=>a-b);
   for(let i=0;i<xs.length;){
    const x=xs[i++];let end=x+step;
    while(xs[i]===end){end+=step;i++;}
    const key=x+','+end,last=spans.get(key);
    if(last&&last[3]===z)last[3]+=step;
    else{const block=[x,z,end,z+step];spans.set(key,block);blocks.push(block);}
   }
  }
  if(blocks.length<=320)break;
 }
 let hash=2166136261;
 for(const c of JSON.stringify([tiles,blocks]))hash=Math.imul(hash^c.charCodeAt(0),16777619);
 return {tiles,blocks,key:(hash>>>0).toString(36)};
}
export function validField(field){
 const valid=(a,n,max)=>Array.isArray(a)&&a.length===n&&a.every(v=>Number.isInteger(v)&&Math.abs(v)<=max);
 if(typeof field?.key!=='string'||!/^[0-9a-z]{1,8}$/.test(field.key)||
  !Array.isArray(field.tiles)||field.tiles.length>33||!field.tiles.every(a=>valid(a,2,64))||!same(field.tiles,0,0)||
  !Array.isArray(field.blocks)||field.blocks.length>320||!field.blocks.every(a=>valid(a,4,4300)&&a[2]>a[0]&&a[3]>a[1]))return;
 return {tiles:field.tiles,blocks:field.blocks,key:field.key};
}
export const radius=kind=>[1.45,2.22,1.8,1.63,2.32,2.09,1.96][kind];
export function nearestBlock(field,p){
 let best=null;
 for(const [x1,z1,x2,z2] of field?.blocks||[]){
  const x=limit(p.x,x1,x2),z=limit(p.z,z1,z2),d=(p.x-x)**2+(p.z-z)**2;
  if(!best||d<best.d)best={x,z,d};
 }
 return best;
}
export function legal(field,x,z,r){
 const {tiles,blocks}=field||empty;
 for(const [x1,z1,x2,z2] of blocks){
  if(x>x1-r&&x<x2+r&&z>z1-r&&z<z2+r)return false;
 }
 for(const u of [-r,r])for(const v of [-r,r]){
  if(!same(tiles,...tile(x+u,z+v)))return false;
 }
 return true;
}
export function edge(field,center,kind,actors=[]){
 const {tiles}=field||empty,margin=radius(kind)+.12;
 const reachable=[tile(center.x,center.z)],dirs=[[0,-1],[1,0],[0,1],[-1,0]];
 if(!same(tiles,...reachable[0]))reachable[0]=[0,0];
 for(const [cx,cz] of reachable)for(const [a,b] of dirs){
  if(same(tiles,cx+a,cz+b)&&!same(reachable,cx+a,cz+b))reachable.push([cx+a,cz+b]);
 }
 let best=null,score=Infinity;
 for(const [cx,cz] of reachable)for(let n=0;n<4;n++){
  const [dx,dz]=dirs[(n+kind)%4];
  if(same(tiles,cx+dx,cz+dz))continue;
  // Ignore holes inside the purchased region.
  const interior=reachable.some(([u,v])=>dx?v===cz&&(u-cx)*dx>0:u===cx&&(v-cz)*dz>0);
  for(let i=-28;i<=28;i+=4){
   const x=cx*64+8+dx*(32-margin)+dz*i,z=cz*64+8+dz*(32-margin)-dx*i;
   const d=Math.hypot(center.x-x,center.z-z);
   const cost=d+(d<22?150:0)+n*8+Math.abs(i)*.15+(interior?5000:0);
   if(cost>=score||!legal(field,x,z,margin)||actors.some(p=>Math.hypot(x-p.x,z-p.z)<5))continue;
   score=cost;best={x,z};
  }
 }
 return best;
}
// A charge is swept in small steps. It cannot tunnel through a new wall.
export function approach(b,target,travel,field,actors,straight=false,nearby=[]){
 const r=radius(b.kind);
 const free=(x,z)=>legal(field,x,z,r)&&actors.every(p=>p.height>5||Math.hypot(p.x-x,p.z-z)>=r+(p.vehicle?1.1:.38));
 for(let left=travel;left>1e-6;left-=.28){
  const d=Math.min(.28,left),yaw=Math.atan2(target.x-b.x,target.z-b.z);
  // Bend around a trunk or a rock ahead. Vegetation can redirect a giant,
  // but even tightly clustered trees never form an impassable wall.
  let steer=0,closest=5;
  if(!straight&&b.kind!==4)for(const [x,z,size] of nearby){
   const dx=x-b.x,dz=z-b.z,along=dx*Math.sin(yaw)+dz*Math.cos(yaw);
   const side=dx*Math.cos(yaw)-dz*Math.sin(yaw),space=.62*r+size;
   if(along<=0||along>=closest||Math.abs(side)>=space)continue;
   closest=along;steer=(side<0?1:-1)*Math.min(1.1,Math.atan2(space-Math.abs(side),along)*1.72);
  }
  let moved=false;
  for(const turn of (straight?[0]:[steer,0,.46,-.46,.91,-.91,1.39,-1.39,1.57,-1.57])){
   const x=b.x+d*Math.sin(yaw+turn),z=b.z+d*Math.cos(yaw+turn);
   if(free(x,z)){b.x=x;b.z=z;moved=true;break;}
  }
  if(!moved)break;
 }
}
export const restTime=122000;
export function falls(b,now){
 const u=limit((now-b.fellAt)/1800,0,1);
 return u*u*(2-u);
}
// Clearance is signed so a player caught by a falling body can always walk out.
export function clearance(b,x,z,now){
 const u=b.fellAt===undefined?0:falls(b,now);
 const dx=x-b.x,dz=z-b.z,s=Math.sin(b.yaw),c=Math.cos(b.yaw);
 const along=dx*s+dz*c,side=dx*c-dz*s;
 const long=b.kind===5||b.kind===6;
 const back=long?1.05:.01,front=long?.96:0;
 const length=b.kind===4||b.kind===5?0:4.25*u;
 const width=radius(b.kind)-(long?.32:0);
 return Math.hypot(side,along-limit(along,-back-length,front))-width;
}
