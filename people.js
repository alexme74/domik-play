import * as THREE from './vendor/three.module.js';
import {HAIR_COLORS,SKIN_TONES,EYE_COLORS} from './appearance.js?v=grove1';
import {addHair} from './avatar-face.js?v=lifeart1';
import {forestModel,preloadForestModels} from './forest-models.js?v=lifeart1';

await preloadForestModels(['woman','man','trout']);

const cached=new WeakMap();
function shapes(model){
 if(cached.has(model))return cached.get(model);
 const parts=new Map();
 model.traverse(node=>{
  if(!node.isMesh)return;
  // Meshopt packs positions as integers and stores the decode scale on the child.
  const name=node.parent.name||node.name;
  const raw=node.geometry,source=raw.attributes.position;
  const position=new THREE.BufferAttribute(new Float32Array(source.count*3),3);
  for(let i=0;i<source.count;i++)position.setXYZ(i,source.getX(i),source.getY(i),source.getZ(i));
  position.applyMatrix4(node.matrixWorld);
  const geometry=new THREE.BufferGeometry();
  for(const key of ['normal','color'])if(raw.attributes[key])geometry.setAttribute(key,raw.attributes[key]);
  geometry.setIndex(raw.index);
  geometry.setAttribute('position',position);
  parts.set(name,geometry);
 });
 cached.set(model,parts);
 return parts;
}

// Each player paints a separate shirt. Split the UV seam at the centre of the back.
function shirt(geometry){
 const mesh=geometry.toNonIndexed(),p=mesh.attributes.position;
 const uv=new THREE.BufferAttribute(new Float32Array(p.count*2),2);
 for(let i=0;i<p.count;i+=3){
  const us=[i,i+1,i+2].map(j=>.5-Math.atan2(p.getX(j),-p.getZ(j))/(2*Math.PI));
  const split=Math.max(...us)-Math.min(...us)>.5;
  us.forEach((u,j)=>uv.setXY(i+j,split&&u<.5?Math.min(1,u+1):u,0));
 }
 return mesh.setAttribute('uv',uv);
}

function attach(parts,name,parent,color,roughness=.81){
 const material=new THREE.MeshStandardMaterial({color,roughness,vertexColors:parts.get(name).hasAttribute('color')});
 const mesh=new THREE.Mesh(parts.get(name),material);
 mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;
 mesh.userData={ownedMaterial:true,sharedGeometry:true};
 parent.add(mesh);
 return mesh;
}

export function addTrout(parent){
 const fish=forestModel('trout');
 if(!fish||!shapes(fish).has('Trout'))return false;
 attach(shapes(fish),'Trout',parent,0xffffff,.43);
 return true;
}

const eyeShape={round:[.93,1.22,0],almond:[1,1,.028],narrow:[1,.75,.016],lifted:[1,.96,.158]};
const smooth=THREE.MathUtils.smoothstep;
export function createPerson(look,dress){
 const female=look.sex==='female',model=forestModel(female?'woman':'man');
 if(!model)return null;
 const parts=shapes(model),skin=SKIN_TONES[look.skin][1];
 if(parts.size!==26||!parts.has('Torso'))return null;
 function garment(name,parent,key,side=1){
  const mesh=attach(parts,name,parent,0xffffff);
  mesh.scale.x=side;
  if(key) dress(mesh,key);
  return mesh;
 }
 function face(body,S){
  const age=look.age,grey=smooth(age,36,80),youth=1-smooth(age,14,24);
  const hair=new THREE.Color(HAIR_COLORS[look.hairColor][1]).lerp(new THREE.Color('#e6e4e1'),.91*grey**1.8);
  const head=attach(parts,'Face',body,skin);
  head.name='avatar-face';head.userData.greyFraction=grey;
  attach(parts,'Brows',body,hair.clone().multiplyScalar(.74));
  if(age>34){
   const lines=attach(parts,'Age',body,skin).material;
   lines.transparent=true;lines.depthWrite=false;lines.opacity=.88*smooth(age,34,78);
  }
  if(age<27)attach(parts,'Freckles',body,skin);
  const eyes=[],[width,height,angle]=eyeShape[look.eyeShape];
  for(const side of [-1,1]){
   const eye=new THREE.Group();body.add(eye);
   eye.name=side===-1?'left-eye':'right-eye';
   eye.position.set(side*.0569,.7075,female?-.12569:-.12767);
   eye.rotation.z=side*angle;
   eye.scale.set(width*side,height,1);
   attach(parts,'Lids',eye,0xffffff,.41);
   attach(parts,'Iris',eye,EYE_COLORS[look.eyeColor][1],.27);
   attach(parts,'Pupil',eye,0xffffff,.24);
   eyes.push(eye);
  }
  const style=addHair(body,S,look.hair,'#'+hair.getHexString(),female?.15:.157,.19,grey);
  let clock=0;
  return {style,animate(dt){
   clock+=dt;
   const blink=Math.min(1,.045+Math.abs((clock%4.25)-2.817)*10);
   for(const eye of eyes)eye.scale.y=blink*height*(1+youth*.05);
  }};
 }
 function limbs({arm,rig,side,arms,legs}){
  const prefix=side<0?'left-':'right-';
  const joint=(parent,name,x,y)=>{
   const part=new THREE.Group();parent.add(part);
   part.position.set(x,y,0);part.name=prefix+name;return part;
  };
  const bare=(name,parent)=>{const mesh=attach(parts,name,parent,skin);mesh.scale.x=side;return mesh;};
  const elbow=joint(arm,'elbow',0,-.22);
  const upper=bare('Upper',arm),lower=bare('Forearm',elbow);
  bare('Hand',elbow);
  const sleeve=garment('Sleeve',arm,'top',side),bands=garment('Bands',arm,'accent');
  const cuff=garment('Cuff',elbow,'top'),wrist=garment('Wrist',elbow,'accent');wrist.name=prefix+'cuff';
  const puffSleeve=garment('Puff',arm,'top',side),ribbon=garment('Ribbon',arm,'accent');
  arms.push({arm,elbow,sleeve,cuff,wrist,bands,puffSleeve,ribbon,upper,lower,sleeveScaleY:1});
  const leg=joint(rig,'thigh',side*.1,0),knee=joint(leg,'knee',0,-.23);
  garment('Thigh',leg,'bottom');
  const calf=bare('Calf',knee),trouser=garment('Trouser',knee,'bottom');
  const boot=garment('Boot',knee,'shoes');
  garment('Shoe',knee,'shoes',side);garment('Sole',knee,null,side);
  const lace=garment('Laces',knee,null,side);
  legs.push({leg,knee,trouser,boot,lace,calf});
 }
 return {face,limbs,shirt:()=>shirt(parts.get('Torso')),torso(body){
  const hips=garment('Hips',body,'bottom');hips.name='avatar-hips';
  attach(parts,'Neck',body,skin);
 }};
}
