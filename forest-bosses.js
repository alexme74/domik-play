import {loadRig} from './raid-model.js';
import {createMotion,smooth,pulse,sides,suffix} from './boss-motion.js?v=titan1';

function gor(m){
 const {rotate,step,shift,beat,wave,u,flash,bank,weight}=m;
 // Transfer weight between two supporting knuckles, raise both hands,
 // then let the shoulders follow the fists into the ground.
 const rise=smooth(.026,.598,u)-smooth(.756,1,u),slam=pulse(.758,1,1.444,u);
 const crouch=pulse(0,.21,.461,u),jolt=pulse(1,1.067,1.26,u);
 rotate('Hips',0,-.073*step,.031*shift);
 rotate('Chest',.04*wave+.102*crouch-.344*rise+.156*slam-.051*flash,
  .137*step+.078*rise,.057*shift-.066*bank);
 rotate('Head',.058*wave+.172*rise-.161*slam-.106*jolt,-.101*step+.165*bank,.052*wave);
 rotate('Jaw',.071+.046*wave+.484*rise+.167*slam);
 for(const s of sides){
  const k=suffix(s),swing=weight*Math.max(0,-shift*s);
  const pull=smooth(.081+(s+1)*.053,.60+(s+1)*.035,u)-smooth(.763,1,u);
  rotate('Arm'+k,.009*weight+s*.145*step-.246*swing-1.95*pull-.155*slam,-s*.096*pull,s*(.045+.294*pull-.072*slam));
  rotate('Elbow'+k,-.054*wave-.323*swing-.577*pull+.055*slam);
  rotate('Hand'+k,.148*pull+.281*swing-.166*slam+.111*jolt,.057*s,-.071*s*pull);
 }
 m.walk(m,.079*weight+.028*beat+.129*crouch+.117*slam+.046*jolt);
}

function volt(m){
 const {rotate,t,step,shift,beat,weight,wave,bank,u,flash}=m;
 const aim=smooth(.031,.464,u)-smooth(1.218,1.461,u),lock=smooth(.4,.59,u)-smooth(1.23,1.46,u);
 const recoil=pulse(.991,1.051,1.25,u),spin=smooth(0,1.37,u);
 const servo=Math.round(step*4)/4;
 rotate('Hips',0,-.047*step,.014*shift);
 rotate('Chest',-.028*wave-.041*aim-.158*recoil-.067*flash,.089*step+.231*lock,.024*shift-.033*bank);
 rotate('Head',.033*wave+.124*aim+.095*recoil,-.093*servo-.212*lock+.22*bank);
 rotate('Core',0,0,1.89*t+Math.PI*2*spin);
 rotate('ArmR',.302+.093*wave-.664*aim+.124*step+.175*recoil,.072*lock);
 rotate('ElbowR',-.107*step+.392*lock-.192*recoil);
 rotate('Cannon',.144*aim+.113*recoil,-.159*lock,-2.22*t-Math.PI*4*spin);
 rotate('ArmL',.176*step-.457*aim+.052*wave,0,.217*aim+.103*recoil);
 rotate('ElbowL',-.12-.411*aim-.279*recoil);
 rotate('HandL',.081*wave,.132*aim);
 m.walk(m,.132*weight+.037*beat+.082*aim+.111*recoil,0,aim);
}

function eclipse(m){
 const {rotate,body,t,wave,u,flash,bank,weight}=m;
 const draw=pulse(.02,.726,1.027,u),beam=pulse(.81,1.019,1.46,u);
 const fire=smooth(.049,1.444,u);
 body.position.y=.174*wave+.691*draw-.343*beam+.105*flash;
 body.position.x=.232*Math.sin(t*1.433)*weight;
 rotate('Hull',.04*wave+.136*weight-.083*draw+.081*beam,0,.041*Math.cos(t*2.2)-.217*bank);
 rotate('Ring',0,t*.712+Math.PI*2*fire);
 rotate('Iris',0,-t*1.37-Math.PI*4*fire);
 rotate('Eye',.063+.052*wave+.227*draw,.254*Math.sin(t*.97)*(1-draw));
 for(let i=0;i<6;i++){
  const a=(i+.5)*Math.PI/3;
  const open=.064*Math.sin(t*2.2+i)+.722*pulse(.095+i*.054,.78,1.44,u)+.217*beam;
  rotate('Claw'+i,-Math.cos(a)*open,0,Math.sin(a)*open);
 }
}

function boar(m){
 const {rotate,t,step,shift,beat,wave,u,run,weight,flash,bank}=m;
 const paw=pulse(.072,.226,.387,u)+pulse(.377,.55,.695,u);
 const brace=smooth(.041,.59,u)-smooth(.974,1.269,u);
 const lift=pulse(.863,1.102,1.469,u);
 const pitch=.049*step+.104*brace-.096*lift+.087*beat*run;
 rotate('Body',pitch,.044*step,.031*shift-.081*bank);
 rotate('Tail',.18*wave+.229*run,.314*Math.sin(t*3.75)+.18*step);
 rotate('Head',.071*wave+.283*brace-.278*lift-.086*flash-.047*beat,.115*shift+.143*bank,.105*wave*brace);
 rotate('Jaw',.089+.046*wave+.13*paw+.28*lift);
 m.walk(m,.174*weight+.052*beat+.202*brace+.034*paw,pitch,0,paw);
}

function rex(m){
 const {rotate,t,step,shift,beat,wave,weight,flash,u,bank}=m;
 const rear=pulse(.012,.645,.991,u),roar=pulse(.676,.981,1.46,u);
 const snap=pulse(1.102,1.236,1.45,u),rattle=Math.sin(47*t)*roar;
 const pitch=.017*wave+.036*beat-.124*rear+.113*roar;
 rotate('Body',pitch,.096*step,.043*shift-.058*bank);
 rotate('Tail',-.056*wave-.129*rear,.127*Math.sin(t*2.14)+.237*step-.286*bank);
 rotate('TailTip',.098*wave,.187*Math.sin(t*2.14-.84)+.294*shift-.136*bank);
 rotate('Neck',.038*wave-.307*rear+.142*roar-.094*flash,-.076*step+.188*bank,.039*wave);
 rotate('Head',.064+.037*wave-.123*rear-.215*roar+.023*rattle,.047*wave-.078*step+.102*snap,.064*rear);
 rotate('Jaw',.102+.064*wave+.136*rear+.691*roar-.209*snap+.038*rattle);
 for(const s of sides){
  const k=suffix(s);
  rotate('Arm'+k,s*.183*step-.361*rear+.104*roar,0,.156*roar*s);
  rotate('Wrist'+k,.143*wave-.249*roar-.101*s*shift);
 }
 m.walk(m,.128*weight+.064*beat+.132*roar,pitch);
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

function collapse(kind,body,rotate,t){
 // The first impact is followed by secondary movement of the loose joints.
 const stagger=pulse(0,.191,.46,t),settle=smooth(.69,1,t);
 if(kind===4){
  const pitch=pulse(.123,.53,.761,t),rim=pulse(.525,.657,.805,t);
  const spin=1-(1-t)**2;
  body.position.set(.52*Math.sin(t*5.1),.19*stagger-1.337*smooth(.254,.716,t),-.313*spin);
  rotate('Hull',-.22*pitch+.171*settle,-2.486*spin,.337*pitch-.129*rim+.084*settle);
  rotate('Ring',0,6.381*spin);
  rotate('Iris',0,-8.611*spin);
  rotate('Eye',.288*t,.371*spin);
  for(let i=0;i<6;i++){
   const a=(i+.5)*Math.PI/3;
   const open=(.65+.176*Math.sin(i*3.1))*smooth(.119+i*.032,.718,t);
   rotate('Claw'+i,-Math.cos(a)*open,0,Math.sin(a)*open);
  }
  return;
 }
 if(kind===1){
  // Knees buckle under the gorilla, one fist catches it, then it rolls back.
  const drop=pulse(.031,.328,.709,t),back=smooth(.339,.768,t);
  const recoil=pulse(.728,.818,.975,t);
  body.rotation.set(-1.566*back+.101*recoil,-.084*back,-.153*drop-.063*back,'ZXY');
  body.position.z=-.12*drop-.272*back;
  rotate('Chest',.316*drop-.081*back+.087*recoil,.212*drop);
  rotate('Head',.27*drop+.29*recoil,.36*settle);
  rotate('Jaw',.408*stagger+.143*back);
  for(const s of sides){
   const k=suffix(s),fling=pulse(.312,.596,.895+s*.04,t);
   rotate('Arm'+k,.176*drop-.68*fling+.204*back,0,s*(.12*drop+.66*back+.279*fling));
   rotate('Elbow'+k,-.279*fling+.255*back-.181*recoil);
   rotate('Hand'+k,.22*drop,.32*settle*s);
   rotate('Thigh'+k,-.64*drop-.267*back+.13*s*settle);
   rotate('Shin'+k,1.07*drop+.446*back);
   rotate('Boot'+k,-.371*drop+.19*settle);
  }
 }else if(kind===2){
  // Volt's powered knee locks. The heavy cannon drops before the torso.
  const jam=smooth(.077,.271,t),knee=pulse(.139,.446,.842,t);
  const fall=smooth(.481,.842,t),shock=pulse(.801,.872,1,t);
  body.rotation.set(-1.362*fall+.087*shock,.392*fall,.217*knee+.541*fall,'YXZ');
  body.position.x=.206*knee+.39*fall;
  rotate('Chest',.153*knee-.062*fall,.125*jam);
  rotate('Head',.46*jam-.417*fall+.162*shock,.21*jam);
  rotate('Core',0,0,2.12*jam);
  rotate('Cannon',.462*jam-.535*fall,0,-3.36*jam);
  rotate('ArmR',.881*jam-.966*fall,.358*fall,-.36*jam+.26*fall);
  rotate('ElbowR',.431*jam-.226*fall);
  rotate('ArmL',-.676*knee-.514*fall,-.621*fall,.343*fall);
  rotate('ElbowL',-.36*knee-.722*fall);
  rotate('HandL',.253*shock,.308*fall);
  for(const s of sides){
   const k=suffix(s),fold=s<0?.992:.406;
   rotate('Thigh'+k,-fold*knee-.136*fall,0,.157*s*fall);
   rotate('Shin'+k,fold*knee*1.81+.232*fall);
   rotate('Boot'+k,-.676*fold*knee+.126*fall);
  }
 }else if(kind===5){
  // Front legs fold, momentum pitches the snout down and rolls Thunder.
  const pitch=pulse(.028,.352,.698,t),roll=smooth(.23,.67,t);
  const rock=pulse(.623,.738,.978,t);
  body.rotation.set(.233*pitch,-.18*roll,-1.565*roll+.114*rock,'ZXY');
  body.position.set(-2.13*Math.sin(1.57*roll),0,.62*smooth(0,.72,t));
  rotate('Head',.147*pitch-.122*rock,.181*settle,-.157*roll);
  rotate('Tail',.239*Math.sin(t*16)*(1-t),-.351*roll);
  rotate('Jaw',.213*stagger+.096*roll);
  for(const s of sides)for(const segment of ['Fore','Hind']){
   const k=segment+suffix(s),front=segment==='Fore';
   const tuck=front?pitch:pulse(.21,.496,.84,t);
   rotate(k,(front?-.871:.467)*tuck+(front?-.31:.35)*roll,0,s*.121*roll);
   rotate('Knee'+k,(front?1.472:-.846)*tuck+(front?.483:-.401)*roll);
   rotate('Foot'+k,(front?-.65:.25)*tuck+.127*roll);
  }
 }else{
  // The neck goes limp, the body tips sideways, the tail follows last.
  const buckle=pulse(.084,.384,.764,t),roll=smooth(.278,.764,t),whip=pulse(.409,.723,.993,t);
  body.rotation.set(.087*buckle-.273*roll,0,1.539*roll-.082*pulse(.754,.84,.991,t),'ZXY');
  body.position.x=2.282*Math.sin(1.57*roll);
  rotate('Neck',.337*buckle-.093*roll,-.181*roll,.084*stagger);
  rotate('Head',.274*buckle+.136*roll,.241*roll);
  rotate('Jaw',.557*stagger+.216*whip+.082*settle);
  rotate('Tail',-.227*buckle,.37*whip+.116*roll);
  rotate('TailTip',-.214*settle,-.42*whip+.197*settle);
  for(const s of sides){
   const k=suffix(s);
   rotate('Thigh'+k,-(.478+s*.263)*buckle+(-.147+s*.224)*roll);
   rotate('Shin'+k,.78*buckle+.397*roll);
   rotate('Ankle'+k,-.334*buckle);
   rotate('Boot'+k,.265*roll);
   rotate('Arm'+k,-.39*stagger+.248*roll,0,-s*.26*roll);
   rotate('Wrist'+k,.247*whip);
  }
 }
}

const profiles={
 1:['amber-gor',gor],2:['volt',volt],4:['eclipse',eclipse],
 5:['thunder',boar],6:['rex',rex]
};

export function forestModels(){
 return Object.entries(profiles).map(([id,[file,pose]])=>{
  const kind=Number(id);
  return [kind,{
   prepare:()=>loadRig(new URL('./'+file+'.glb?v=forest1',import.meta.url),skins=>
    skins.some(o=>o.material.name==='Soul fire')&&skins.every(o=>o.material.vertexColors)),
   create:(asset,ctx)=>createForestBoss(asset,ctx,kind,pose)
  }];
 });
}

function createForestBoss(asset,{THREE:T},kind,pose){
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
 const motion=createMotion(T,kind,body,rotate);
 const muzzle=kind===2?bones.Cannon.worldToLocal(new T.Vector3(-1.953,2.467,1.92)):null;
 const aperture=kind===4?bones.Iris.worldToLocal(new T.Vector3(0,1.54,0)):null;
 function glow(power,flash){
  light.emissiveIntensity=power;
  for(const m of materials)m.emissiveIntensity=.632*flash;
 }
 function animate(t,moving,charge,flash,impactAge=null,frame){
  const u=impactAge===null?charge:1+impactAge*.65;
  const m=motion.track(t,moving,frame);
  pose({...m,body,rotate,flash,u,walk:motion.walk});
  if(kind!==4)motion.ground();
  glow(1.102+.224*m.wave+2.133*pulse(0,.63,1,u)+3.412*pulse(.81,1,1.46,u),flash);
 }
 function fall(u,bounce=0){
  motion.defeat(u,t=>collapse(kind,body,rotate,t),bounce);
  const flicker=kind===2||kind===4?.51+.49*Math.cos(u*63):1;
  glow((1-smooth(.189,.793,u))*flicker,0);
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
 return {root,animate,fall,dispose,muzzle:muzzle?()=>bones.Cannon.localToWorld(muzzle.clone()):aperture?()=>bones.Iris.localToWorld(aperture.clone()):undefined};
}
