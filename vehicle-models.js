import * as T from './vendor/three.module.js';
import {VEHICLES,carFields,PAINTS,isPlane,isBike} from './buggy.js?v=giants1';
import {preloadForestModels,forestActor} from './forest-models.js?v=glade2';
import {mountCockpit} from './cockpit.js?v=fleet1';

await preloadForestModels(VEHICLES.map(({type})=>type));

// Blender exports the pivots in chassis coordinates. Preserve their local
// transforms, including the quantization transforms on the nested primitives.
export function mountVehicleModel(group,item){
 const {type}=item,model=forestActor(type);
 if(!model)return false;
 const bike=isBike(type),plane=isPlane(type);
 const paint=PAINTS[carFields(item).paint][1],parts=new Map();
 model.traverse(m=>{
  if(m.name)parts.set(m.name,m);
  if(!m.isMesh)return;
  m.userData.sharedGeometry=true;
  m.castShadow=true;
  if(m.material.name==='Lamp')m.name='headlamp';
  if(m.material.name==='Paint'){
   m.material=m.material.clone();m.userData.ownedMaterial=true;
   m.material.color.set(paint);
  }
 });
 const cockpit=parts.get('cockpit'),control=parts.get('steering');
 const axles=[...parts.values()].filter(m=>/^Wheel\d$/.test(m.name));
 if(!cockpit||!control||axles.length!==(plane?3:bike?2:4))return false;
 group.add(...model.children.slice());
 const front=[];
 group.userData.wheels=axles.map(axle=>{
  // Steering precedes tyre spin. The two rotations cannot share an Euler.
  const spin=new T.Group();spin.userData.radius=axle.position.y;
  spin.add(...axle.children.slice());axle.add(spin);
  if(!plane&&axle.position.z>0)front.push(axle);
  return spin;
 });
 mountCockpit(group,type,paint,cockpit);
 const dashboard=group.userData.updateCockpit;
 const prop=parts.get('propeller');
 const blades=[];
 prop?.traverse(m=>{
  if(!m.isMesh)return;
  m.material=m.material.clone();m.userData.ownedMaterial=true;
  m.material.transparent=true;blades.push(m.material);
 });
 group.userData.updateCockpit=(car,steer,dt)=>{
  dashboard(car,steer,dt);
  const k=1-Math.exp(-12*dt);
  for(const axle of front)axle.rotation.y+=(-steer*(bike?.25:.38)-axle.rotation.y)*k;
  if(plane){
   const turn=T.MathUtils.clamp((car.bank||0)*.6-steer*.14,-.34,.34);
   parts.get('FlapL').rotation.x=turn;
   parts.get('FlapR').rotation.x=-turn;
   parts.get('Rudder').rotation.y=steer*.32;
   // Fade spinning blades so they don't strobe in the pilot's field of view.
   const opacity=1-.91*T.MathUtils.smoothstep(Math.abs(car.speed||0),.25,6);
   for(const material of blades)material.opacity=opacity;
  }
 };
 return true;
}
