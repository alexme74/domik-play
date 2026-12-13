import * as THREE from './vendor/three.module.js';

export const reach=26;
const center=new THREE.Vector3();
const query=new THREE.Raycaster();
const visible=hit=>{
 for(let m=hit.object;m;m=m.parent){
  if(!m.visible||m.name==='player-marker')return false;
 }
 return hit.object.isMesh;
};

// Cutaway walls still block a spark even when the camera lowers their meshes.
export function roomLimit(ray,walls,range=reach){
 const o=ray.origin,d=ray.direction;
 if(d.y<0)range=Math.min(range,Math.max(0,-o.y/d.y));
 for(const w of walls){
  if(w.type==='door')continue;
  const along=w.axis==='x',normal=along?d.z:d.x;
  if(Math.abs(normal)<1e-6)continue;
  const t=(along?w.z-o.z:w.x-o.x)/normal;
  if(t<0||t>=range||o.y+t*d.y>2.35)continue;
  const u=along?o.x+d.x*t-w.x:o.z+d.z*t-w.z;
  if(u>=-.05&&u<=1.05)range=t;
 }
 return range;
}

// Test only the meshes crossed by the ray. Ignore decorative markers, hidden
// clothing and the user's own vehicle. An empty line has no implicit target.
export function trace(ray,candidates,walls=[],range=reach){
 query.ray.copy(ray);
 query.near=0;query.far=roomLimit(ray,walls,range);
 let target=null;
 for(const candidate of candidates){
  const {group,radius}=candidate;
  if(!group.visible)continue;
  center.copy(group.position);center.y+=candidate.lift||0;
  if(ray.distanceSqToPoint(center)>radius*radius)continue;
  group.updateWorldMatrix(true,true);
  const hit=query.intersectObject(group,true).find(visible);
  if(hit&&hit.distance<query.far){target=candidate;query.far=hit.distance;}
 }
 return {target,end:ray.at(query.far,new THREE.Vector3())};
}
export function trail(origin,end){
 return [...origin.toArray(),...end.toArray()].map(n=>Math.round(n*1000)/1000);
}
