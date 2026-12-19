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
 const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
 let phase=0,last=0,gait=0;
 function glow(power,flash){
  magic.emissiveIntensity=power;
  for(const m of armor)m.emissiveIntensity=.75*flash;
 }
 function animate(t,moving,charge,flash,impactAge=null){
  const dt=Math.min(.1,Math.max(0,t-last));last=t;
  gait+=((moving?1:0)-gait)*(1-Math.exp(-dt*11));
  phase+=dt*4.18;
  const step=Math.sin(phase)*gait,shift=Math.cos(phase)*gait;
  // Wind-up and recovery use room time so the sword lands with the damage.
  const u=impactAge===null?charge:1+impactAge*.65;
  const strike=smooth(.796,1,u),pull=smooth(0,.65,u)-strike;
  const slam=strike*(1-smooth(1.064,1.452,u)),breath=Math.sin(t*1.767);
  body.position.y=.013+.039*step*step-.039*gait-.026*slam;
  rotate('Hips',0,-.069*step,.027*shift);
  rotate('Spine',.014*breath-.086*pull+.124*slam-.088*flash,.102*step-.151*pull+.209*slam);
  rotate('Chest',-.031*pull+.049*slam,-.172*pull+.116*slam,-.06*slam+.061*pull);
  rotate('Head',.07+.078*pull-.062*flash,.211*pull-.206*slam-.069*step,.057*Math.cos(t*1.07));
  rotate('Jaw',.047+.034*breath+.31*pull+.088*slam);
  rotate('Cape',.018+.074*gait+.061*Math.sin(2*t)-.122*slam,.071*Math.cos(t*2.45),-.077*step);
  for(const s of [-1,1]){
   const k=s<0?'R':'L',knee=Math.max(0,-shift*s)*.47;
   rotate('Thigh'+k,-s*step*.266-.53*knee);
   rotate('Shin'+k,knee);
   rotate('Boot'+k,s*step*.25-.53*knee);
  }
  rotate('ArmL',.132*step-.116*pull-.104*slam,.146*slam,.023+.079*pull);
  rotate('ElbowL',-.074*breath-.17*pull,.117*pull);
  rotate('Shield',.042*breath+.147*pull,-.177*slam+.069*step,.066*pull);
  rotate('ArmR',-.159*step-.749*pull+.01*slam,-.071*pull,-.029-.353*pull);
  rotate('ElbowR',.033*breath-.419*pull-.106*slam,-.059*pull);
  rotate('HandR',.097*step+.52*pull+1.944*slam,.069*breath,.038-.038*pull-.28*slam);
  glow(.94+.18*breath+pull*2.22+slam*3.12,flash);
 }
 function fall(u,bounce){
  // Reconstruct the final posture even for guests joining after the battle.
  body.rotation.x=-Math.PI*.5*u;
  body.position.y=.734*u*u*u+.63*u*(1-u)+bounce;
  rotate('Hips');rotate('Spine');rotate('Chest');
  rotate('Head',.091*u,.429*u);rotate('Jaw',.131*u);
  rotate('Cape',-.294*u-.114*Math.sin(u*Math.PI));
  for(const s of [-1,1]){
   const k=s<0?'R':'L';
   rotate('Arm'+k,.953*u,0,s*.392*u);
   rotate('Elbow'+k,.394*u);rotate('Hand'+k,-1.052*u);
   rotate('Thigh'+k,.022*u,0,s*.077*u);
   rotate('Shin'+k,.311*u);rotate('Boot'+k,.231*u);
  }
  rotate('Shield',-.315*u,.275*u,.107*u);
  rotate('Sword',-.247*u,-.548*u,1.191*u);
  glow(1-smooth(.1,.673,u),0);
 }
 return {root,animate,fall,dispose(){
  for(const skeleton of skeletons)skeleton.dispose();
  hull.dispose();hidden.dispose();
 }};
}
