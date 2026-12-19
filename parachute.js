import {isWorldPoint} from './map-expansion.js?v=ride2';
import {isInPond} from './pond.js';
import {localPoint} from './airfield.js?v=giants1';

export function safeGround(world,p,clear){
 if(!isWorldPoint(world,p.x,p.z,.4)||isInPond(p.x,p.z,.55)||!clear(p.x,p.z))return false;
 if(world.airfield){
  const q=localPoint(world.airfield,p.x,p.z);
  if(Math.abs(q.x)<4.6&&q.z< -8&&q.z> -17)return false;
 }
 return !world.floors.some(f=>Math.abs(f.x+.5-p.x)<.84&&Math.abs(f.z+.5-p.z)<.84);
}
function landing(world,p,clear){
 if(safeGround(world,p,clear))return {x:p.x,z:p.z};
 for(let r=.6;r<25;r+=.65){
  const n=Math.ceil(7*r);
  for(let i=0;i<n;i++){
   const a=i*2*Math.PI/n,spot={x:p.x+Math.sin(a)*r,z:p.z+Math.cos(a)*r};
   if(safeGround(world,spot,clear))return spot;
  }
 }
}
export function glide(player,chute,world,forward,side,dt,clear,spawn){
 const scale=dt*4.4/Math.max(1,Math.hypot(forward,side));
 const sn=Math.sin(player.yaw),cs=Math.cos(player.yaw);
 const dx=scale*(cs*side-sn*forward)+chute.vx*dt,dz=scale*(-cs*forward-sn*side)+chute.vz*dt;
 chute.vx*=Math.exp(-dt*2.8);chute.vz*=Math.exp(-dt*2.8);
 if(chute.y>5){
  if(isWorldPoint(world,player.x+dx,player.z+dz,.45)){player.x+=dx;player.z+=dz;}
 }else{
  // Steer away from water, walls and tree trunks before touching down.
  if(!chute.target||!safeGround(world,chute.target,clear))chute.target=landing(world,player,clear)||spawn()||chute.stand;
  const goal=chute.target,dist=Math.hypot(goal.x-player.x,goal.z-player.z);
  if(dist>.01){
   const t=Math.min(1,dt*5/dist);
   player.x+=(goal.x-player.x)*t;player.z+=(goal.z-player.z)*t;
   if(dist>chute.y*1.95)return false;
  }else if(chute.y>1&&safeGround(world,{x:player.x+dx,z:player.z+dz},clear)){
   player.x+=dx;player.z+=dz;chute.target={x:player.x,z:player.z};
  }
 }
 player.facing=player.yaw;
 chute.y=Math.max(0,chute.y-dt*(chute.y<1.2?1.5:2.35));
 return chute.y===0;
}

// Sewn panels with alternating colours, scalloped hem and paired suspension lines.
export function makeCanopy(T){
 const group=new T.Group();group.name='parachute';
 const materials=['#ed5848','#fffbdb','#ffa92c'].map(color=>new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.8}));
 const cords=[];
 const point=(i,u,t)=>{
  const theta=(i+u)*Math.PI/6,r=1.78*Math.sin(t*1.48);
  return [Math.cos(theta)*r,2.25+Math.cos(t*1.48)*.97+.1*Math.sin(u*Math.PI)*t,Math.sin(theta)*r*.88];
 };
 const geometry=new T.BufferGeometry(),vertices=[];
 for(let i=0;i<12;i++){
  const start=vertices.length/3;
  for(let h=0;h<7;h++)for(let w=0;w<4;w++){
   const a=point(i,w/4,h/7),b=point(i,(w+1)/4,h/7),c=point(i,(w+1)/4,(h+1)/7),d=point(i,w/4,(h+1)/7);
   vertices.push(...a,...b,...c,...a,...c,...d);
  }
  geometry.addGroup(start,vertices.length/3-start,[0,1,2,1][i%4]);
  const p=point(i,0,1);
  cords.push(...p,Math.sign(p[0])*.23,.04,Math.sign(p[2])*.08);
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
 const fabric=new T.Mesh(geometry,materials);fabric.castShadow=true;group.add(fabric);
 const lines=new T.BufferGeometry();lines.setAttribute('position',new T.Float32BufferAttribute(cords,3));
 group.add(new T.LineSegments(lines,new T.LineBasicMaterial({color:'#453530'})));
 return group;
}
