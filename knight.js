import {createMotion,smooth,pulse} from './boss-motion.js?v=titan1';
import {loadRig} from './raid-model.js?v=knight1';

const joints=['Hips','Spine','Chest','Cape','Head','Jaw','Sword','Shield',
 ...['R','L'].flatMap(k=>['Arm','Elbow','Hand','Thigh','Shin','Boot'].map(part=>part+k))];

export function prepareKnight(){
 return loadRig(new URL('./bone-knight.glb?v=knight1',import.meta.url),
  skins=>skins.some(s=>s.material.name==='Soul fire')&&skins.every(s=>
   s.material.vertexColors&&joints.every(name=>s.skeleton.getBoneByName(name))));
}

export function createKnight(asset,{THREE:T}){
 const root=new T.Group(),body=asset.instantiate(),bones={},armor=[],skeletons=new Set();
 root.name='Bone Knight';root.add(body);body.updateMatrixWorld(true);
 let magic;
 body.traverse(o=>{
  if(o.isBone)bones[o.name]=o;
  if(!o.isSkinnedMesh)return;
  o.castShadow=o.receiveShadow=true;
  o.frustumCulled=false;
  o.userData.sharedGeometry=true;
  o.userData.ownedMaterial=true;
  o.material=o.material.clone();
  skeletons.add(o.skeleton);
  // The strike extends outside the rest pose. Ray tests use joint volumes below.
  o.raycast=()=>{};
  if(o.material.name==='Soul fire')magic=o.material;
  else{armor.push(o.material);o.material.emissive.setHex(0xff582e);}
 });
 // This rig has parallel rest axes, with the front of the character along +Z.
 const rotate=(name,x=0,y=0,z=0)=>bones[name].rotation.set(x,y,z,'YXZ');
 const hull=new T.SphereGeometry(1,10,8),hidden=new T.MeshBasicMaterial({visible:false});
 function contact(name,x,y,z,w,h,d,tilt=0){
  const hit=new T.Mesh(hull,hidden),joint=bones[name];
  joint.worldToLocal(hit.position.set(x,y,z));
  hit.scale.set(w,h,d);hit.rotation.z=tilt;hit.userData.sharedGeometry=true;
  joint.add(hit);
 }
 contact('Head',0,4.39,.17,.713,.796,.644);
 contact('Chest',0,3.15,.02,1.13,.62,.675);
 contact('Spine',0,2.581,.03,.78,.686,.518);
 contact('Hips',0,1.899,0,.827,.403,.48);
 contact('Shield',1.764,2.21,1.463,.854,1.159,.238);
 for(const s of [-1,1]){
  const k=s<0?'R':'L';
  contact('Arm'+k,s*1.264,3.286,.048,.661,.629,.645);
  contact('Arm'+k,s*1.472,2.74,.097,.246,.469,.231,.213*s);
  contact('Elbow'+k,s*1.64,2.287,.525,.27,.282,.527);
  contact('Hand'+k,s*1.746,2.156,1.036,.226,.269,.183);
  contact('Thigh'+k,s*.567,1.455,.104,.341,.589,.349);
  contact('Shin'+k,s*.672,.733,.111,.307,.621,.379);
  contact('Boot'+k,s*.72,.212,.27,.35,.204,.592);
 }
 const motion=createMotion(T,3,body,rotate);
 function glow(power,flash){
  magic.emissiveIntensity=power;
  for(const m of armor)m.emissiveIntensity=.75*flash;
 }
 function animate(t,moving,charge,flash,impactAge=null,frame){
  const m=motion.track(t,moving,frame);
  const {step,shift,beat,weight,bank}=m;
  const u=impactAge===null?charge:1+impactAge*.65;
  // Raise the shield first, wind the sword behind it, then drive the
  // point into the ground as the cross of shadows activates.
  const guard=pulse(0,.298,.829,u);
  const swing=smooth(.743,1,u),pull=smooth(.172,.697,u)-swing;
  const slam=swing*(1-smooth(1.08,1.455,u)),recoil=pulse(1,1.072,1.234,u);
  const breath=Math.sin(t*1.767);
  rotate('Hips',0,-.082*step,.031*shift);
  rotate('Spine',.014*breath-.086*pull+.124*slam-.088*flash,.103*step-.204*pull+.209*slam);
  rotate('Chest',-.031*pull+.049*slam-.082*recoil,-.172*pull+.116*slam,-.06*slam+.061*pull);
  rotate('Head',.07+.078*pull-.062*flash,.257*pull-.206*slam-.069*step+.202*bank,.046*Math.cos(t*1.07));
  rotate('Jaw',.047+.034*breath+.31*pull+.088*slam);
  rotate('Cape',.018+.171*weight+.061*Math.sin(2*t)-.122*slam+.17*recoil,.071*Math.cos(t*2.45),-.11*step+.117*bank);
  rotate('ArmL',.117*step-.235*guard-.116*pull-.104*slam,.146*slam-.18*guard,.023+.079*pull);
  rotate('ElbowL',-.074*breath-.17*pull-.223*guard,.117*pull);
  rotate('Shield',.042*breath+.147*pull+.334*guard,-.177*slam+.069*step,.066*pull);
  rotate('ArmR',-.192*step-.797*pull+.01*slam,-.071*pull,-.029-.353*pull);
  rotate('ElbowR',.033*breath-.453*pull-.106*slam,-.059*pull);
  rotate('HandR',.121*step+.52*pull+1.944*slam-.132*recoil,.069*breath,.038-.038*pull-.28*slam);
  motion.walk(m,.137*weight+.041*beat+.081*guard+.079*slam,0,slam);
  motion.ground();
  glow(.94+.18*breath+pull*2.22+slam*3.12,flash);
 }
 function kneel(u){
  const sink=pulse(.018,.361,.881,u),slump=pulse(.207,.493,.783,u);
  const fall=smooth(.462,.866,u),release=smooth(.171,.689,u);
  body.rotation.x=-Math.PI*.5*fall;
  body.position.x=-.192*sink;
  rotate('Hips',-.164*sink,0,-.113*sink);
  rotate('Spine',.345*slump);rotate('Chest',.077*slump,-.213*sink);
  rotate('Head',.091*fall+.369*sink,.429*fall);rotate('Jaw',.131*fall);
  rotate('Cape',-.294*fall-.245*sink);
  for(const s of [-1,1]){
   const k=s<0?'R':'L',knee=s<0?.811:1.232;
   rotate('Arm'+k,.953*fall-.128*slump,0,s*(.392*fall+.18*sink));
   rotate('Elbow'+k,.394*fall+.461*slump);rotate('Hand'+k,-1.052*fall);
   rotate('Thigh'+k,.022*fall-knee*sink,0,s*.077*fall);
   rotate('Shin'+k,.311*fall+1.62*sink);
   rotate('Boot'+k,.231*fall+(knee-1.62)*sink);
  }
  rotate('Shield',-.315*fall+.382*slump,.275*release,.107*fall+.161*sink);
  rotate('Sword',-.247*fall+.312*sink,-.548*release,1.191*release);
 }
 function fall(u,bounce=0){
  motion.defeat(u,kneel,bounce);
  glow(1-smooth(.1,.673,u),0);
 }
 return {root,animate,fall,dispose(){
  for(const skeleton of skeletons)skeleton.dispose();
  hull.dispose();hidden.dispose();
 }};
}
