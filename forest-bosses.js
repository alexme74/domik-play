import {loadRig} from './raid-model.js';

function smooth(a,b,x){
 const u=Math.min(1,Math.max(0,(x-a)/(b-a)));
 return u*u*(3-2*u);
}
const sides=[-1,1];
const suffix=s=>s<0?'R':'L';
function stride({rotate,step,lift},speed){
 for(const s of sides){
  const k=suffix(s),knee=.428*Math.max(0,-lift*s);
  rotate('Thigh'+k,-s*speed*step-knee*.54);
  rotate('Shin'+k,knee);
  rotate('Boot'+k,s*speed*step-knee*.46);
 }
}

function gor({rotate,step,lift,pull,hit,wave,flash}){
 stride({rotate,step,lift},.281);
 rotate('Chest',-.224*pull+.096*hit-.069*flash,.109*step,.048*lift);
 rotate('Head',.057*wave+.149*pull-.094*hit,-.101*step,.052*wave);
 rotate('Jaw',.081+.044*wave+.451*pull+.18*hit);
 for(const s of sides){
  const k=suffix(s);
  rotate('Arm'+k,s*step*.136-.084*Math.abs(step)-1.897*pull-.081*hit,-s*.093*pull,s*(.044+.335*pull-.134*hit));
  rotate('Elbow'+k,-.048*wave-.586*pull+.071*hit);
  rotate('Hand'+k,.182*pull,.067*s,-.071*s*pull);
 }
}
function volt({rotate,step,lift,pull,hit,wave,t,flash}){
 stride({rotate,step,lift},.249);
 rotate('Chest',-.033*wave+.073*pull-.144*hit-.08*flash,.103*step+.24*pull+.218*hit);
 rotate('Head',.047*wave+.071*hit,-.105*step-.213*pull-.223*hit);
 rotate('Core',0,0,1.89*t+2.12*pull+2.74*hit);
 rotate('ArmR',.279+.084*wave-.396*pull-.524*hit+.133*step,.126*pull);
 rotate('ElbowR',-.126*step+.208*pull+.276*hit,.064*pull);
 rotate('Cannon',0,0,-2.22*t-3.544*pull-4.794*hit);
 rotate('ArmL',.189*step-.229*pull+.061*wave,0,.178*pull+.221*hit);
 rotate('ElbowL',-.12-.389*pull-.208*hit);
 rotate('HandL',.106*wave,.159*pull);
}
function eclipse({rotate,body,t,wave,pull,hit,flash,lift}){
 body.position.y=.14*wave+.487*pull-.239*hit+.096*flash;
 rotate('Hull',.046*wave+.064*lift,0,.048*Math.cos(t*2.2));
 rotate('Ring',0,t*.681+1.706*pull+2.36*hit);
 rotate('Iris',0,-t*1.52-2.51*pull-3.65*hit);
 rotate('Eye',.049+.034*wave+.198*pull,.091*wave);
 for(let i=0;i<6;i++){
  const a=(i+.5)*Math.PI/3,open=.092*wave+.526*pull+.731*hit;
  rotate('Claw'+i,-Math.cos(a)*open,0,Math.sin(a)*open);
 }
}
function boar({rotate,step,lift,t,wave,pull,hit,flash}){
 rotate('Body',.046*step+.036*pull-.038*hit,.044*wave,.043*lift);
 rotate('Tail',.146*wave,.29*Math.sin(t*3));
 rotate('Head',.046*wave+.273*pull-.163*hit-.079*flash,.069*step,.061*wave);
 rotate('Jaw',.102+.066*wave+.17*pull+.246*hit);
 for(const s of sides)for(const sign of sides){
  const k=(sign>0?'Fore':'Hind')+suffix(s);
  const bend=Math.max(0,-s*sign*lift)*.51*sign;
  rotate(k,-sign*s*step*.26-.5*bend);
  rotate('Knee'+k,bend);
  rotate('Foot'+k,sign*s*step*.26-.5*bend);
 }
}
function rex({rotate,t,step,lift,wave,pull,hit,flash}){
 rotate('Body',.019*wave-.063*pull+.056*hit,.091*step,.032*lift);
 rotate('Tail',-.047*wave,.241*Math.sin(2.14*t)+.157*step);
 rotate('TailTip',.073*wave,.294*Math.sin(2.14*t-.84));
 rotate('Neck',.043*wave-.206*pull+.136*hit-.094*flash,-.052*step,.046*wave);
 rotate('Head',.064+.037*wave-.117*pull-.134*hit,.046*wave-.025*step,.079*pull);
 rotate('Jaw',.19+.049*wave+.392*pull+.446*hit);
 for(const s of sides){
  const k=suffix(s),bend=.425*Math.max(0,-s*lift);
  rotate('Arm'+k,s*.183*step-.361*pull,0,.121*hit*s);
  rotate('Wrist'+k,.133*wave-.191*hit);
  rotate('Thigh'+k,-.218*s*step-.51*bend);
  rotate('Shin'+k,bend);
  rotate('Ankle'+k,-.27*bend);
  rotate('Boot'+k,.218*s*step-.22*bend);
 }
}

// Joint-local picking is independent of the number of rendered triangles.
// The coordinates below describe each volume in the exported bind pose.
function contacts(kind,add){
 if(kind===1){
  add('Hips',0,1.694,-.321,1.047,.831,.87);
  add('Chest',0,2.621,-.046,1.341,.956,.949);
  add('Chest',0,3.529,0,1.933,1.036,1.079);
  add('Head',0,4.536,.907,1.053,1.019,.928);
  add('Jaw',0,3.975,1.522,.676,.495,.526);
 }else if(kind===2){
  add('Hips',0,2.08,0,.768,.479,.491);
  add('Chest',0,3.367,0,1.384,.845,.851);
  add('Core',0,3.216,.959,.638,.638,.274);
  add('Head',0,4.533,.061,.791,.601,.674);
  add('Cannon',-1.953,2.477,.911,.661,.679,1.052);
  add('HandL',2.014,1.412,.841,.44,.377,.411);
 }else if(kind===4){
  add('Hull',0,2.929,0,3.03,.663,3.03);
  add('Eye',0,3.635,0,1.317,.942,1.317);
  add('Iris',0,1.981,0,.89,.588,.89);
  for(let i=0;i<6;i++){
   const a=(i+.5)*Math.PI/3;
   add('Claw'+i,2*Math.sin(a),1.917,2*Math.cos(a),.322,.756,.322);
  }
  return;
 }else if(kind===5){
  add('Body',0,2.318,0,1.423,1.297,2.519);
  add('Head',0,2.49,1.95,1.365,1.108,1.17);
  add('Head',0,2.156,3.113,.829,.593,.748);
  add('Jaw',0,1.681,2.854,.887,.299,.641);
 }else{
  add('Body',0,2.264,-.331,1.219,1.13,1.879);
  add('Neck',0,3.282,1.078,.908,1.125,.846);
  add('Head',0,4.534,1.849,1.21,.982,1.122);
  add('Head',0,4.405,3.103,.879,.613,1.067);
  add('Jaw',0,3.657,2.69,.795,.373,1.286);
  add('Tail',0,2.241,-2.276,.649,.661,1.199);
  add('TailTip',.36,2.087,-4.312,.357,.346,1.225);
 }
 for(const s of sides){
  const k=suffix(s);
  if(kind===1){
   add('Arm'+k,1.896*s,3.265,.012,.826,1.139,.761);
   add('Elbow'+k,2.209*s,1.766,.677,.656,.821,.712);
   add('Hand'+k,2.152*s,.759,1.249,.61,.539,.56);
   add('Thigh'+k,.791*s,1.35,-.207,.572,.734,.564);
   add('Shin'+k,.94*s,.702,-.237,.406,.462,.415);
   add('Boot'+k,.987*s,.256,.082,.486,.246,.643);
  }else if(kind===2){
   add('Arm'+k,1.683*s,3.663,.047,.708,.604,.671);
   add('Arm'+k,1.847*s,2.913,.01,.351,.593,.37);
   if(s>0)add('ElbowL',2.007,2.156,.461,.472,.62,.539);
   add('Thigh'+k,.697*s,1.572,.042,.394,.562,.396);
   add('Shin'+k,.731*s,.792,.101,.438,.662,.542);
   add('Boot'+k,.731*s,.228,.182,.507,.219,.789);
  }else if(kind===5){
   for(const sign of sides){
    const leg=(sign>0?'Fore':'Hind')+k,z=sign>0?1.132:-1.623;
    add(leg,.944*s,1.916,z,.583,.952,.639);
    add('Knee'+leg,.944*s,.689,z,.348,.532,.359);
    add('Foot'+leg,.944*s,.204,z+.09,.332,.203,.413);
   }
  }else{
   add('Thigh'+k,.942*s,2.141,-.18,.663,.992,.916);
   add('Shin'+k,1.023*s,1.381,.132,.436,.475,.661);
   add('Ankle'+k,1.075*s,.616,-.236,.265,.428,.407);
   add('Boot'+k,1.042*s,.238,.443,.51,.206,.644);
   add('Arm'+k,1.045*s,2.737,1.181,.239,.418,.281);
   add('Wrist'+k,1.268*s,2.382,1.682,.167,.182,.471);
  }
 }
}

function collapse(kind,body,rotate,u,bounce){
 const angle=u*Math.PI/2;
 if(kind===4){
  body.position.y=-1.026*u+bounce;
  rotate('Hull',.111*u,0,.133*u);
  rotate('Ring',0,3.81*u);
  rotate('Iris',0,-4.6*u);
  rotate('Eye',.174*u,.281*u);
  for(let i=0;i<6;i++){
   const a=(i+.5)*Math.PI/3;
   rotate('Claw'+i,-.781*Math.cos(a)*u,0,.781*Math.sin(a)*u);
  }
 }else if(kind===5||kind===6){
  const rex=kind===6;
  body.rotation.set(rex?-.29*u:0,0,angle,'ZXY');
  body.position.set((rex?2.284:2.175)*Math.sin(angle),(rex?1.688:1.897)*u**3+(rex?.93:.604)*Math.sin(Math.PI*u)+bounce,0);
  rotate('Tail',0,.205*u);
  rotate('Head',.12*u,.129*u,0);
  rotate('Jaw',.077*u);
  if(rex){
   rotate('TailTip',-.185*u,.11*u);
   rotate('Neck',.079*u,-.192*u);
   for(const s of sides){
    const k=suffix(s);
    rotate('Thigh'+k,(-.132+.211*s)*u);
    rotate('Shin'+k,.477*u);
    rotate('Boot'+k,.316*u);
    rotate('Arm'+k,.272*u,0,-s*.32*u);
   }
  }else{
   for(const s of sides)for(const leg of ['Fore','Hind']){
    const k=leg+suffix(s);
    rotate(k,(leg==='Fore'?-.32:.29)*u,0,-.091*s*u);
    rotate('Knee'+k,(leg==='Fore'?.326:-.394)*u);
   }
  }
 }else{
  body.rotation.x=-angle;
  body.position.y=(kind===1?1.284:1.251)*u**3+.89*u*(1-u)+bounce;
  rotate('Head',.141*u,.274*u);
  if(kind===1)rotate('Jaw',.14*u);
  for(const s of sides){
   const k=suffix(s);
   rotate('Arm'+k,(kind===1?.288:.129)*u,0,s*.469*u);
   rotate('Elbow'+k,(kind===1?.301:.449)*u);
   rotate('Thigh'+k,.05*u,0,.16*u*s);
   rotate('Shin'+k,.242*u);
   rotate('Boot'+k,.17*u);
  }
 }
}

const profiles={
 1:['amber-gor',gor,3.72],2:['volt',volt,4.19],4:['eclipse',eclipse,3.66],
 5:['thunder',boar,5.56],6:['rex',rex,3.76]
};

export function forestModels(){
 return Object.entries(profiles).map(([id,[file,pose,speed]])=>{
  const kind=Number(id);
  return [kind,{
   prepare:()=>loadRig(new URL('./'+file+'.glb?v=forest1',import.meta.url),skins=>
    skins.some(o=>o.material.name==='Soul fire')&&skins.every(o=>o.material.vertexColors)),
   create:(asset,ctx)=>createForestBoss(asset,ctx,kind,pose,speed)
  }];
 });
}

function createForestBoss(asset,{THREE:T},kind,pose,speed){
 const root=new T.Group(),body=asset.instantiate(),bones={},materials=[],skeletons=new Set();
 root.name=profiles[kind][0];root.add(body);body.updateMatrixWorld(true);
 let light;
 body.traverse(o=>{
  if(o.isBone)bones[o.name]=o;
  if(!o.isSkinnedMesh)return;
  o.castShadow=o.receiveShadow=true;
  o.frustumCulled=false;
  o.userData.sharedGeometry=true;o.userData.ownedMaterial=true;
  o.material=o.material.clone();skeletons.add(o.skeleton);
  o.raycast=()=>{};
  if(o.material.name==='Soul fire')light=o.material;
  else{o.material.emissive.setHex(0xff5e35);materials.push(o.material);}
 });
 const hull=new T.SphereGeometry(1,10,7),hidden=new T.MeshBasicMaterial({visible:false});
 contacts(kind,(name,x,y,z,w,h,d)=>{
  const hit=new T.Mesh(hull,hidden),joint=bones[name];
  joint.worldToLocal(hit.position.set(x,y,z));
  hit.userData.sharedGeometry=true;hit.scale.set(w,h,d);joint.add(hit);
 });
 const rotate=(name,x=0,y=0,z=0)=>bones[name].rotation.set(x,y,z,'YXZ');
 const all=Object.values(bones);
 // Measure the soles in the actor's own coordinates. A tilted ankle or
 // sloping back should not make every foot leave the ground together.
 const soles=[];
 function sole(name,x,y,z){
  const joint=bones[name],path=[];
  for(let n=joint;n!==body;n=n.parent)path.push(n);
  soles.push({path,point:joint.worldToLocal(new T.Vector3(x,y,z))});
 }
 for(const s of sides){
  const k=suffix(s);
  if(kind===1)sole('Boot'+k,s*.982,.024,-.095);
  if(kind===2)sole('Boot'+k,s*.732,.026,.179);
  if(kind===5){
   sole('FootFore'+k,s*.944,.024,1.27);
   sole('FootHind'+k,s*.944,.024,-1.485);
  }
  if(kind===6){
   sole('Boot'+k,s*1.036,.028,.21);
   sole('Boot'+k,s*1.036,.028,1.287);
  }
 }
 const temp=new T.Vector3();
 function plant(){
  let low=Infinity;
  for(const {path,point} of soles){
   temp.copy(point);
   for(const bone of path)temp.applyQuaternion(bone.quaternion).add(bone.position);
   low=Math.min(low,temp.y);
  }
  body.position.y=.021-low;
 }
 const muzzle=kind===2?bones.Cannon.worldToLocal(new T.Vector3(-1.953,2.467,1.92)):null;
 let gait=0,phase=0,last=0;
 function glow(power,flash){
  light.emissiveIntensity=power;
  for(const m of materials)m.emissiveIntensity=.632*flash;
 }
 function animate(t,moving,charge,flash,impactAge=null){
  const dt=Math.min(.1,Math.max(0,t-last));last=t;
  // The server's attack moment is the common reference for every client.
  const u=impactAge===null?charge:1+impactAge*.65;
  const strike=smooth(kind===6?.61:.812,1,u);
  const pull=smooth(0,.601,u)-strike,hit=strike*(1-smooth(1.076,1.455,u));
  gait+=((moving?1:0)-gait)*(1-Math.exp(-dt*11));
  phase+=dt*speed*(kind===5?1+1.56*hit:1);
  const wave=Math.sin(t*1.991);
  pose({body,rotate,t,pull,hit,flash,wave,step:Math.sin(phase)*gait,lift:Math.cos(phase)*gait});
  if(soles.length)plant();
  glow(1.102+.224*wave+2.133*pull+3.412*hit,flash);
 }
 function fall(u,bounce){
  for(const o of all)o.quaternion.identity();
  collapse(kind,body,rotate,u,bounce);
  glow(1-smooth(.189,.729,u),0);
 }
 function dispose(){
  for(const s of skeletons)s.dispose();
  hidden.dispose();hull.dispose();
 }
 // Keep the snout behind the server's stopping distance, including when
 // Thunder charges a first-person player. Hit volumes inherit this transform.
 if(kind===5){
  root.scale.set(.811,.811,.743);
  root.position.z=-.767;
 }else if(kind===6){
  root.scale.set(.92,.92,.869);
  root.position.z=-1.098;
 }
 return {root,animate,fall,dispose,muzzle:muzzle?()=>bones.Cannon.localToWorld(muzzle.clone()):undefined};
}
