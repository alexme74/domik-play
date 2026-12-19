import {isInPond} from './pond.js';
import {isWorldPoint} from './map-expansion.js?v=ride2';
import {offset} from './buggy.js?v=giants1';

export const AIRFIELD={type:'airfield',category:'transport',label:'Аэродром',hint:'Ангар и взлётная полоса · 9 × 33 м'};
export function fieldPose(field){
 return {x:field.x+.5,z:field.z+.5,yaw:field.rotation*Math.PI/180};
}
export function localPoint(field,x,z){
 const p=fieldPose(field),s=Math.sin(p.yaw),c=Math.cos(p.yaw);
 return {x:(x-p.x)*c-(z-p.z)*s,z:(z-p.z)*c+(x-p.x)*s};
}
export function onField(field,x,z,margin=0){
 if(!field)return false;
 const p=localPoint(field,x,z);
 return Math.abs(p.x)<=4.5+margin&&Math.abs(p.z)<=16.5+margin;
}
export function fieldClear(state,field,ignoreVehicles=false){
 if(!field||!Number.isInteger(field.x)||!Number.isInteger(field.z)||![0,90,180,270].includes(field.rotation))return false;
 const pose=fieldPose(field);
 // Check across the entire rectangle, including holes between map tiles.
 for(let u=-4;u<=4;u++)for(let v=-16;v<=16;v++){
  const p=offset(pose,u,v);
  if(!isWorldPoint(state,p.x,p.z,.5)||isInPond(p.x,p.z,.75))return false;
 }
 const overlaps=p=>onField(field,p.x+.5,p.z+.5,.49);
 if(state.floors.some(overlaps)||state.furniture.some(p=>!(ignoreVehicles&&p.carId)&&overlaps(p))||
  state.walls.some(p=>onField(field,p.x,p.z,1))||state.nature?.some(p=>onField(field,p.x+.5,p.z+.5,1.1)))return false;
 return !(state.paths?.some(overlaps)||state.trails?.some(t=>t.points?.some(p=>onField(field,p.x,p.z,1.5))));
}
export function initializeField(state){
 const field=state.airfield;
 const legacy=field?.x===-5&&field.z===3&&field.rotation===180;
 if(Object.hasOwn(state,'airfield')&&!legacy)return state;
 // Stay on the initial tile even in worlds that bought extra land.
 for(const [x,z] of [[-11,22],[-11,23],[-10,22],[-18,22],[-19,3],[34,3],[34,20],[-14,-6],[-10,23]]){
  const next={type:'airfield',x,z,rotation:180};
  if(fieldClear(state,next))return {...state,airfield:next};
 }
 if(legacy)return state;
 for(const x of [-18,34,-14,-10,-9,-8,-7,-6,-5])for(const z of [22,19,15,11,7,3,-3]){
  const field={type:'airfield',x,z,rotation:180};
  if(fieldClear(state,field))return {...state,airfield:field};
 }
 for(const z of [-8,-14,25,31])for(const x of [7,0,16]){
  const field={type:'airfield',x,z,rotation:90};
  if(fieldClear(state,field))return {...state,airfield:field};
 }
 return {...state,airfield:null};
}
export function hangarWalls(field){
 if(!field)return [];
 const pose=fieldPose(field);
 return [[-4,-16,4,-16],[-4,-16,-4,-9],[4,-16,4,-9]].map(([a,b,c,d])=>[offset(pose,a,b),offset(pose,c,d)]);
}
export function runwayStart(field){
 const pose=fieldPose(field),p=offset(pose,0,-6);
 return {type:'airplane',x:Math.floor(p.x),z:Math.floor(p.z),rotation:field.rotation};
}
export function buildField(item,{THREE,parent,box,cylinder,mat,racing}){
 const group=new THREE.Group(),pose=fieldPose(item);
 group.position.set(pose.x,0,pose.z);group.rotation.y=pose.yaw;
 group.userData={kind:'airfield',piece:item};parent.add(group);
 const asphalt='#555f70',ivory='#fff4ce',gold='#ffb133',blue='#307980';
 const B=(x,y,z,w,h,d,color,host=group,extra)=>box(host,x,y,z,w,h,d,color,extra);
 const lamp={emissive:'#ffd576',emissiveIntensity:1.65};
 const paint=(x,z,w,d,col=ivory)=>B(x,.046,z,w,.008,d,col);
 B(0,.008,0,8.7,.052,32.9,'#a8aa9a');
 B(0,.027,0,7.9,.03,32.7,asphalt);
 for(let z=-6;z<14;z+=3)paint(0,z,.14,1.65);
 for(const s of [-1,1]){
  paint(3.55*s,3,.115,26);
  paint(s*3.43,-12.35,.1,6.2,gold);
  for(let z=-8;z<=16;z+=4){
   if(!racing||z>4||z< -8)B(s*3.99,.12,z,.14,.17,.21,gold,group,lamp);
  }
  for(const z of [-7.65,14.85])for(let i=0;i<4;i++)paint(s*(.46+i*.77),z,.42,1.65);
 }
 // Open hangar with a curved corrugated roof and a cutaway when the pilot walks inside.
 const shell=new THREE.Group();shell.name='hangar';group.add(shell);
 for(const s of [-1,1]){
  B(s*4,1.54,-12.5,.16,3,7,blue,shell);
  B(s*4, .43,-12.5,.21,.72,7,ivory,shell);
  for(const z of [-15.9,-13.65,-11.35,-9.08])B(s*4,1.6,z,.29,3.17,.21,ivory,shell);
  for(const z of [-14.75,-12.5,-10.25])B(s*4,2.14,z,.19,.8,1.78,'#92dcea',shell);
  B(s*3.77,2.91,-8.92,.41,.16,.19,gold,shell,lamp);
 }
 B(0,1.6,-16,8,3.2,.16,blue,shell);
 for(let i=0;i<14;i++){
  const a=(i-6.5)*Math.PI/14;
  const x=4.26*Math.sin(a),y=3.1+1.48*Math.cos(a);
  const w=Math.hypot(4.26*Math.cos(a),1.48*Math.sin(a))*Math.PI/14+.04;
  for(const [z,d,c] of [[-12.5,7.68,i%2?'#287a80':'#378a91'],[-8.62,.22,ivory]]){
   B(x,y,z,w,.15,d,c,shell).rotation.z=-Math.atan2(1.48*Math.sin(a),4.26*Math.cos(a));
  }
  B(x,3.08+(y-3.08)/2,-16,w*Math.cos(a)+.12,y-3.03,.12,blue,shell);
 }
 B(0,3.18,-8.77,8.28,.36,.25,ivory,shell);
 B(0,3.64,-8.61,2.2,1.03,.12,'#e77733',shell);
 // Airplane silhouette on the hangar sign.
 for(const [y,w,h] of [[3.65,.13,.8],[3.77,1.43,.13],[3.36,.54,.1]])B(0,y,-8.53,w,h,.08,ivory,shell);
 const pole=cylinder(group,4.25,1.84,-6,.035,.052,3.7,ivory);
 const sock=new THREE.Group();sock.name='windsock';sock.position.copy(pole.position);sock.position.y=3.65;group.add(sock);
 for(let i=0;i<5;i++){
  const cone=cylinder(sock,.13+i*.26,-.06-i*.06,0,.22-.025*i,.24-.025*i,.27,i%2?ivory:'#fb5436',12);
  cone.rotation.z=-1.8;
 }
 return group;
}
