import * as THREE from './vendor/three.module.js';

// One player uses many small pieces. Reuse geometry while keeping wardrobe
// materials separate from the cached materials used by the landscape.
const sphere=new THREE.SphereGeometry(1,20,14),shapes=new Map();
function cached(key,build){if(!shapes.has(key))shapes.set(key,build());return shapes.get(key);}

export function roundedBox(w,h,d,roundness=.28){
 return cached(`box:${w}:${h}:${d}:${roundness}`,()=>{
  const geometry=new THREE.BoxGeometry(1,1,1,5,5,5),position=geometry.attributes.position,normal=geometry.attributes.normal;
  const r=Math.min(w,h,d)*roundness,inner=new THREE.Vector3(w/2-r,h/2-r,d/2-r),n=new THREE.Vector3();
  for(let i=0;i<position.count;i++){
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
   const round=a=>Math.sign(a)*Math.max(0,Math.abs(a)-.10001);
   n.set(round(x),round(y),round(z)).normalize();
   position.setXYZ(i,Math.sign(x)*inner.x+n.x*r,Math.sign(y)*inner.y+n.y*r,Math.sign(z)*inner.z+n.z*r);
   normal.setXYZ(i,n.x,n.y,n.z);
  }
  return geometry;
 });
}

export function softenedCylinder(top,bottom,height,segments=24){
 return cached(`cylinder:${top}:${bottom}:${height}:${segments}`,()=>{
  const bevel=Math.min(top,bottom,height/2)*.20,points=[new THREE.Vector2(0,-height/2)];
  for(let i=0;i<=4;i++){const angle=-Math.PI/2+i*Math.PI/8;points.push(new THREE.Vector2(bottom-bevel+Math.cos(angle)*bevel,-height/2+bevel+Math.sin(angle)*bevel));}
  for(let i=0;i<=4;i++){const angle=i*Math.PI/8;points.push(new THREE.Vector2(top-bevel+Math.cos(angle)*bevel,height/2-bevel+Math.sin(angle)*bevel));}
  points.push(new THREE.Vector2(0,height/2));
  return new THREE.LatheGeometry(points,Math.max(20,segments));
 });
}

export function createSmoothAvatarPrimitives(){
 const materials=new Map();
 function add(parent,geometry,x,y,z,color){
  if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.84}));
  const mesh=new THREE.Mesh(geometry,materials.get(color));mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
 }
 return {
  box:(p,x,y,z,w,h,d,c)=>add(p,roundedBox(w,h,d),x,y,z,c),
  cylinder:(p,x,y,z,r1,r2,h,c,n=24)=>add(p,softenedCylinder(r1,r2,h,n),x,y,z,c),
  blob:(p,x,y,z,r,c,scale=[1,1,1])=>{const mesh=add(p,sphere,x,y,z,c);mesh.scale.set(r*scale[0],r*scale[1],r*scale[2]);return mesh;}
 };
}
