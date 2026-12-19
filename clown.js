import {createMotion,smooth,pulse} from './boss-motion.js?v=titan1';
import {loadRig} from './raid-model.js?v=knight1';

export function prepareClown(){
 return loadRig(new URL('./clown-boom.glb?v=titan1',import.meta.url),
  skins=>skins.some(s=>s.material.name==='Soul fire')&&skins.every(s=>s.material.vertexColors&&s.skeleton.getBoneByName('Jaw')));
}

// The three material groups share one articulated skeleton.
export function createClown(asset,{THREE:T}){
 const root=new T.Group(),body=asset.instantiate();
 root.name='Clown Boom';root.add(body);body.updateMatrixWorld(true);
 const joints={},skins=[],skeletons=new Set();
 let eyes;
 body.traverse(node=>{
  if(node.isBone)joints[node.name]=node;
  if(!node.isSkinnedMesh)return;
  node.castShadow=node.receiveShadow=true;
  node.material=node.material.clone();
  node.userData.sharedGeometry=true;node.userData.ownedMaterial=true;
  node.frustumCulled=false;
  node.raycast=()=>{};
  skeletons.add(node.skeleton);
  if(node.material.name==='Soul fire')eyes=node.material;
  else{
   node.material.emissive.setHex(0xff5728);
   node.material.emissiveIntensity=0;
   skins.push(node);
  }
 });
 const turn=(name,x=0,y=0,z=0)=>joints[name].rotation.set(x,y,z,'YXZ');
 const hull=new T.SphereGeometry(1,10,7),hidden=new T.MeshBasicMaterial({visible:false});
 function attach(name,obj,x,y,z){
  const node=joints[name];
  obj.position.set(x,y,z);node.worldToLocal(obj.position);
  node.add(obj);
  return obj;
 }
 function hit(name,x,y,z,w,h,d,angle=0){
  const shape=attach(name,new T.Mesh(hull,hidden),x,y,z);
  shape.name='clown-contact';shape.scale.set(w,h,d);
  shape.rotateZ(angle);shape.userData.sharedGeometry=true;
 }
 hit('Head',0,4.612,.111,.618,.673,.604);
 hit('Chest',0,3.98,.04,.68,.35,.56);
 hit('Chest',0,3.54,0,.7,.55,.44);
 hit('Spine',0,3.05,.02,.46,.51,.4);
 hit('Hips',0,2.47,-.05,.66,.61,.42);
 for(const s of [-1,1]){
  const k=s>0?'L':'R';
  hit('Arm'+k,s*.856,3.514,-.14,.293,.546,.271,s*.527);
  hit('Elbow'+k,s*1.22,2.841,.105,.257,.507,.328,s*.455);
  hit('Hand'+k,s*1.44,2.26,.39,.207,.323,.226);
  hit('Thigh'+k,s*.428,1.793,-.134,.343,.76,.385,s*.17);
  hit('Shin'+k,s*.57,.762,-.053,.228,.59,.241);
  hit('Boot'+k,s*.72,.194,.27,.326,.178,.567);
 }
 const grip=attach('HandL',new T.Group(),1.444,2.274,.474);
 const balloons=new T.Group();
 root.add(balloons);
 const latex=new T.SphereGeometry(1,20,15);
 const stringMaterial=new T.MeshStandardMaterial({color:0xffdfa4,roughness:.56});
 const cord=new T.CylinderGeometry(.009,.009,1,5),tip=new T.CylinderGeometry(.019,.063,.09,8);
 const up=new T.Vector3(0,1,0),end=new T.Vector3();
 const knots=[];
 for(const [x,y,z,color] of [[.515,2.14,.234,0xda1031],[1.314,2.433,-.207,0x241832],[.68,3.088,-.392,0xfa2a27],[1.481,1.749,.427,0xff9324]]){
  const material=new T.MeshStandardMaterial({color,roughness:.22,metalness:.09});
  const ball=new T.Mesh(latex,material),thread=new T.Mesh(cord,stringMaterial),knot=new T.Mesh(tip,material);
  ball.scale.set(.415,.537,.415);ball.castShadow=true;
  for(const part of [ball,thread,knot]){part.userData.sharedGeometry=true;balloons.add(part);}
  knots.push({x,y,z,ball,thread,knot});
 }
 function float(t,weight=0,step=0,bank=0,cast=0){
  grip.getWorldPosition(balloons.position);root.worldToLocal(balloons.position);
  for(const {x,y,z,ball,thread,knot} of knots){
   ball.position.set(x+.124*Math.sin(1.83*t+y)-.264*bank-.128*step,y+.063*Math.cos(2*t+z),z+.1*Math.sin(1.76*t+x)-.28*weight-.45*cast);
   end.copy(ball.position);end.y-=.54;
   knot.position.copy(end);
   thread.position.copy(end).multiplyScalar(.5);thread.scale.y=end.length();
   thread.quaternion.setFromUnitVectors(up,end.normalize());
  }
 }
 const motion=createMotion(T,0,body,turn);
 let releasePoint,last=0;
 function animate(t,moving,charge,flash,impactAge=null,frame){
  last=t;
  const m=motion.track(t,moving,frame);
  const {step,shift,beat,weight,bank,angle}=m;
  // The balloons are airborne for the last 1.22 seconds of the warning.
  const u=impactAge===null?charge:1+impactAge*.65;
  const pull=pulse(0,.102,.216,u),cast=pulse(.1,.213,.739,u);
  const inhale=Math.sin(2.32*t),lurch=weight*Math.sin(angle+.62);
  turn('Hips',0,-step*.095,.061*shift);
  turn('Spine',.026+.144*cast-.145*pull-.087*flash,step*.098+.186*pull,-.087*cast+.063*lurch);
  turn('Chest',.023*inhale-.093*flash,.105*step-.365*cast+.197*pull,-.069*shift);
  turn('Head',.061*Math.sin(t*1.65)-.145*pull-.074*cast,-.083*step+.161*cast+.217*bank,
    .124*Math.cos(t*.89)+.177*pull-.071*lurch);
  turn('Coat',.029-.013*inhale+.133*weight+.038*beat,.109*step,.063*shift);
  turn('ArmL',.254*step+.676*pull-1.327*cast-.044*inhale,-.134*cast,.098+.184*pull);
  turn('ElbowL',-.134-.053*inhale-.528*pull+.066*cast);
  turn('HandL',.061*inhale+.497*cast);
  turn('ArmR',-.334*step-.446*pull+.411*cast,0,-.097-.051*inhale-.386*cast);
  turn('ElbowR',-.268+.092*shift-.163*pull);
  turn('HandR',.192*inhale,-.141*cast);
  motion.walk(m,.168*weight+.079*beat+.201*pull+.058*cast,0,cast);
  motion.ground();
  turn('Jaw',.093+.042*inhale+.238*pull+.127*cast);
  eyes.emissiveIntensity=1.47+3.7*pull+1.14*cast;
  for(const skin of skins)skin.material.emissiveIntensity=flash*.53;
  float(t,weight,step,bank,cast);
 }
 function stumble(u){
  const slip=pulse(.047,.343,.733,u),arms=pulse(.072,.462,.842,u);
  const back=smooth(.272,.792,u),jolt=pulse(.773,.86,.982,u);
  body.rotation.set(-1.547*back+.117*jolt,.096*back,.259*slip-.071*back,'ZXY');
  body.position.set(.29*slip,0,-.27*back);
  turn('Head',.166*back+.294*jolt,.42*back,-.25*slip);
  turn('Jaw',.277*slip+.093*back);
  turn('Chest',-.174*slip,.267*slip);
  turn('Spine',.044*back);turn('Hips',0,-.161*slip);
  turn('Coat',-.282*back-.222*arms);
  for(const s of [-1,1]){
   const k=s===1?'L':'R',kick=pulse(.149+.113*s,.463+.14*s,.828+.144*s,u);
   turn('Arm'+k,-.692*arms+.135*back,.174*slip,s*(.91*arms+.329*back));
   turn('Elbow'+k,-.327*arms+.271*back+.14*jolt);turn('Hand'+k,.438*arms+.118*back);
   turn('Thigh'+k,-.587*kick-.093*back,0,.082*back*s);
   turn('Shin'+k,.536*kick+.217*back);turn('Boot'+k,-.351*kick+.441*back);
  }
 }
 function fall(u,bounce=0){
  if(!releasePoint&&u<.83){
   float(last);releasePoint=balloons.position.clone();
  }
  balloons.visible=u<.83;
  if(balloons.visible){
   balloons.position.copy(releasePoint);
   balloons.position.y+=6.2*u;balloons.position.x+=1.07*u;balloons.rotation.z=-.16*u;
   balloons.scale.setScalar(1-smooth(.519,.83,u));
  }
  eyes.emissiveIntensity=1.47*(1-smooth(.092,.621,u));
  for(const skin of skins)skin.material.emissiveIntensity=0;
  motion.defeat(u,stumble,bounce);
 }
 return {root,animate,fall,hand:()=>grip.getWorldPosition(new T.Vector3()),dispose(){
  for(const s of skeletons)s.dispose();
  hull.dispose();hidden.dispose();
  for(const g of [latex,cord,tip,stringMaterial])g.dispose();
  for(const {ball} of knots)ball.material.dispose();
 }};
}
