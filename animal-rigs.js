import {forestModel,forestActor,preloadForestModels} from './forest-models.js?v=glade2';

await preloadForestModels(['cat','dog','squirrel','rabbit']);

const tau=Math.PI*2;
const unit=x=>Math.min(1,Math.max(0,x));
const ease=x=>unit(x)**2*(3-2*unit(x));
const mix=(a,b,t)=>a+(b-a)*t;
const bell=(p,center,width)=>ease(1-Math.abs(p-center)/width);

// Add a flexible neck to the shared bind pose before cloning. The collar
// turns with the neck, while the shoulders stay anchored to the torso.
function rigNeck(source){
 if(!source||source.getObjectByName('Neck'))return;
 const body=source.getObjectByName('Body'),head=source.getObjectByName('Head');
 if(!body||head?.parent!==body)return;
 const neck=body.clone(false);
 neck.name='Neck';neck.position.set(0,.012,.17);
 body.add(neck);neck.add(head);head.position.sub(neck.position);
 const point=head.position.clone(),done=new Set();
 source.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||done.has(mesh.skeleton))return;
  const {bones,boneInverses}=mesh.skeleton,index=bones.indexOf(body);
  if(index<0)return;
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes;
  const inv=boneInverses[index];
  for(let i=0;i<position.count;i++){
   point.fromBufferAttribute(position,i).applyMatrix4(inv);
   if(point.z<.068)continue;
   const share=ease((.91*point.y+.414*(point.z-.17)-.014)/.049)*ease((point.z-.068)/.045);
   if(!share)continue;
   // Preserve a maximum of four influences per vertex on mobile.
   let slot=-1,empty=-1;
   for(let j=0;j<4;j++){
    if(!skinWeight.getComponent(i,j))empty=j;
    else if(skinIndex.getComponent(i,j)===index)slot=j;
   }
   if(slot<0)continue;
   if(share===1||empty<0){
    if(share>=.5)skinIndex.setComponent(i,slot,bones.length);
   }else{
    const w=skinWeight.getComponent(i,slot);
    skinWeight.setComponent(i,slot,w*(1-share));skinIndex.setComponent(i,empty,bones.length);
    skinWeight.setComponent(i,empty,w*share);
   }
  }
  const offset=inv.clone().makeTranslation(0,-.012,-.17);
  bones.push(neck);boneInverses.push(offset.multiply(inv));
  mesh.skeleton.boneMatrices=new Float32Array(bones.length*16);
  done.add(mesh.skeleton);
 });
 source.updateMatrixWorld(true);
}

export function attachAnimal(parent,type,variation=0){
 if(type==='cat'||type==='dog')rigNeck(forestModel(type));
 const actor=forestActor(type);
 if(!actor)return null;
 const dog=type==='dog',cat=type==='cat',rabbit=type==='rabbit',pet=cat||dog;
 const bones={};
 actor.traverse(part=>{
  if(part.isBone)bones[part.name]=part;
  if(!part.isSkinnedMesh)return;
  part.castShadow=true;part.receiveShadow=true;
  part.material=part.material.clone();part.userData={sharedGeometry:true,ownedMaterial:true};
  if(!pet&&part.material.name==='Coat'){
   const colors=rabbit?[0xffffff,0xffedda,0xd6e6ff]:[0xffffff,0xe5cebd,0xffeecb];
   part.material.color.set(colors[variation]);
  }
 });
 const {Body:body,Head:head,Tail:tail,Brush:brush,Jaw:jaw,Tongue:tongue}=bones;
 const legs=[bones.HindR,bones.ForeR,bones.HindL,bones.ForeL];
 if(!body||!head||!tail||legs.some(leg=>!leg))return null;
 parent.add(actor);actor.name='blender-'+type;
 const height=body.position.y,neck=bones.Neck;
 const ears=[bones.EarR,bones.EarL],eyes=[bones.EyeR,bones.EyeL];
 const joints=legs.map((leg,i)=>{
  const front=i%2===1;
  leg.userData.frontLeg=front;
  const shin=bones['Shin'+leg.name],paw=bones['Paw'+leg.name];
  const axis=bone=>Math.atan2(-bone.position.z,-bone.position.y);
  const length=bone=>Math.hypot(bone.position.y,bone.position.z);
  const ankle=height+leg.position.y+shin.position.y+paw.position.y;
  return {leg,front,rest:shin.position.z+paw.position.z,shin,paw,ankle,upper:length(shin),lower:length(paw),hipAngle:axis(shin),kneeAngle:axis(paw)};
 });
 // Reach is relative to the hip along local +Z. Solve in the ground frame,
 // then undo the chest pitch. Front elbows and hind knees bend opposite ways.
 function plant({leg,shin,paw,front,ankle,upper,lower,hipAngle,kneeAngle},reach,lift=0,toe=0){
  const tilt=body.rotation.x;
  const down=body.position.y+leg.position.y*Math.cos(tilt)-leg.position.z*Math.sin(tilt)-ankle-lift;
  const range=Math.min(upper+lower,Math.max(Math.abs(upper-lower)+.0001,Math.hypot(down,reach)));
  const direction=Math.atan2(-reach,down),side=front?1:-1;
  const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,(a*a+range*range-b*b)/(2*a*range))));
  const hip=direction+side*angle(upper,lower),knee=direction-side*angle(lower,upper);
  leg.rotation.x=hip-hipAngle-tilt;
  shin.rotation.x=knee-kneeAngle-tilt-leg.rotation.x;
  paw.rotation.x=kneeAngle-knee+toe;
 }
 function expression(t,sleep,stride,pace){
  const shut=mix(Math.min(1,.038+Math.abs((t%3.7)-2.3)*10),.034,sleep);
  for(const eye of eyes)eye.scale.set(1,shut,.14+.86*shut);
  for(let i=0;i<ears.length;i++){
   const ear=ears[i],twitch=Math.max(0,Math.sin(t*2+i))**19;
   ear.rotation.z=(i?1:-1)*(dog?.155*pace*Math.sin(stride*2-.72+i*.21):.161*twitch*(1-sleep));
   ear.rotation.x=.36*sleep+(dog?pace*(.12*Math.sin(stride*2-1.38)-.12):.04*Math.sin(t*3+i));
  }
 }

 // These accumulators belong to this skeleton only. A placement preview
 // supplies no frame, so it can also reset the rig to a static pose.
 let phase=0,speed=0,weight=0,trot=0,gallop=0,seat=0,lie=0,still=0;
 let bend=0,squat=0,bank=0,joy=0;
 function animatePet(t,walking,action,calling,frame){
  const dt=frame?.dt??0,instant=!frame||dt>=.5;
  const distance=frame?.distance??0;
  const follow=(from,to,rate)=>instant?to:mix(from,to,1-Math.exp(-dt*rate));
  const velocity=!walking?0:instant?(dog?.78:.66):dt>0?Math.min(distance/dt,6.4):0;
  speed=follow(speed,velocity,frame?.remote?8:17);
  const resting=action==='idle'||action==='leash';
  still=resting&&!walking?still+dt:0;
  const remaining=frame?.wait??10;
  const sleeping=action==='sleep';
  const sitting=action==='sit'||action==='pet'||(resting&&still>(action==='leash'?1.65:.32));
  const awake=action==='leash'?1:ease((remaining-.04)/.44);
  const change=(from,to,seconds)=>{
   if(instant)return to;
   const delta=dt/seconds;
   return Math.min(from+delta,Math.max(from-delta,to));
  };
  // Lower the hips first, then fold the elbows. Reverse when waking up.
  seat=change(seat,(sitting||sleeping)?awake:0,walking?.22:.44);
  lie=change(lie,sleeping?ease((seat-.27)/.58)*ease((remaining-.35)/.6):0,walking?.18:.49);
  const down=ease(lie),sit=ease(seat)*(1-down);
  bend=follow(bend,Number(action==='eat'||action==='drink'),8);
  squat=follow(squat,Number(action==='toilet'||action==='poop'),9);
  joy=follow(joy,Number(action==='pet'||action==='play'),8);
  bank=follow(bank,Math.min(1,Math.max(-1,frame?.turn||0)),9);
  weight=follow(weight,ease(speed/.46),18);
  const move=weight*(1-Math.max(sit,down,bend,squat));
  trot=follow(trot,ease((speed-.86)/.85),12);
  gallop=follow(gallop,ease((speed-2.28)/1.34),10);
  const walkLength=dog?.456:.401,runLength=dog?.902:.81;
  const length=Math.max(mix(walkLength,runLength,trot),speed/3.28);
  const support=Math.min(mix(.607,.316,trot),.282/length);
  if(instant)phase=walking?(t*velocity/length)%1:0;
  else if(walking)phase=(phase+distance/length)%1;
  const stride=tau*(phase-support*.5),sway=Math.cos(stride);
  const breath=mix(Math.sin((t+(dog?1.13:0))*3),Math.sin(t*1.81),down);
  const play=action==='play'?joy*(.5+.5*Math.sin(t*5)):0;
  const bounce=Math.cos(2*stride);
  const dip=move*((dog?.034:.031)+(.006+.014*trot)*bounce-.01*trot);
  const pitch=-(dog?.48:.453)*sit-.135*down+.365*bend-.209*squat+.195*play+
   move*(.024*sway+.112*gallop*Math.sin(stride-.6));
  body.rotation.set(pitch,.043*move*Math.sin(stride),-.063*move*bank);
  body.position.x=move*sway*(dog?.012:.016)*(1-.6*trot);
  body.position.z=-(dog?.05:.04)*sit;
  body.position.y=height-dip-(dog?.09:.087)*sit-(dog?.181:.163)*down-
    .082*bend-.074*squat-.037*play+.003*breath;
  expression(t+(dog?1.13:0),down,stride,move);
  neck.rotation.x=1.55*down+.443*bend+.066*move+.054*trot-.088*sit;
  head.rotation.set(-neck.rotation.x-.77*pitch+.254*down+bend*(1+.098*Math.sin(t*8))-.11*Number(calling)
    +.017*breath+.032*bounce*move-.082*joy,
    (.146*Math.sin(t*1.25)*(1-move)*(1-down)+.292*down+.27*bank)*(1-bend),
    down*.152+joy*Math.sin(t*3)*.217-.066*bank);
  if(dog){
   jaw.rotation.x=.115*down+(1-down)*(calling?.23:.042+.048*trot+.04*Math.sin(t*6+stride*.15));
   tongue.scale.setScalar(1-.97*Math.max(bend,down)+.085*(1-down)*Math.sin(t*7));
  }
  const wag=dog?(.164+.17*move+.286*joy):(.15+.073*joy);
  const swing=t*(dog?8.3:2.6);
  // Turn the tail across the ground as the hips settle, with a delayed tip.
  tail.rotation.set((cat?-.34:-.17)*move+.07*move*bounce-
   (cat?1.26:.498)*sit-(cat?1.64:1.047)*down,
   (1-down)*Math.sin(swing)*wag+(cat?1.34:.41)*sit+(cat?1.42:.89)*down,
   .11*Math.sin(swing-.64)*(1-sit-down),'YXZ');
  if(brush){
   brush.rotation.x=-(cat?.207:.317)*(sit+down);
   brush.rotation.y=(cat?.253:.128)*Math.sin(swing-1.05)*(1-down)+.48*(sit+down);
   brush.rotation.z=.127*Math.sin(swing-.78)*(1-down);
  }
  for(let i=0;i<joints.length;i++){
   const joint=joints[i],{front,leg,shin,paw,rest}=joint;
   // Four contacts in a walk, diagonal pairs at a trot. During a
   // sprint the trailing pair catches up and pushes off in sequence.
   const side=i<2?0:1;
   const offset=side*mix(.5,.088,gallop)+(front?mix(mix(dog?.192:.237,.5,trot),.435,gallop):0);
   const p=(phase+2-offset)%1;
   const planted=p<support,u=planted?p/support:(p-support)/(1-support);
   const swing=planted?0:Math.sin(Math.PI*u);
   const extent=.5*length*support;
   const advance=planted?1-2*u:2*ease(u)-1;
   const arc=move*swing;
   const toe=arc*((front?.38:.49)+.25*trot)*Math.cos(u*Math.PI*.85);
   let reach=rest*(1-move)+move*extent*advance+arc*(front?-.016:.022);
   reach=mix(reach,(front?.038:.092),sit);
   reach=mix(reach,front?(dog?.152:.121):.078,down);
   reach=mix(reach,front?.082:-.008,bend);
   reach=mix(reach,front?.039:-.068,squat);
   plant(joint,reach,arc*((front?.067:.057)+.046*trot),toe);
   if(action==='scratch'&&front){
    leg.rotation.x=-.94+Math.sin(t*13+i*1.57)*.36;shin.rotation.x=.26;paw.rotation.x=.31;
   }
  }
 }
 function animateWild(t,speed,alert,phase,activity){
  const p=phase%1,rush=ease((speed-1.18)/1.54);
  const moving=activity,idle=1-moving;
  const listening=idle*(rabbit?.092+.135*alert:.578+.27*alert+.058*Math.sin(t*1.53));
  // A short loading phase and two separate contacts bracket free flight.
  const u=unit((p-.23)/.54);
  const fly=4*u*(1-u);
  const recoil=bell(p,.114,.112)+.78*bell(p,.889,.11);
  const jump=fly*(rabbit?.143+.126*rush:.093+.077*rush)*moving;
  const extension=Math.sin(tau*(p-.48))*moving;
  const pitch=(rabbit?.207:.154)*extension;
  const rear=legs[0].position;
  body.rotation.x=pitch-listening;
  body.position.y=height+jump-(rabbit?.041:.034)*recoil*moving
   -.022*moving+.003*idle*Math.sin(t*2.6)
   -rear.z*Math.sin(listening)+rear.y*(1-Math.cos(listening))-(rabbit?.042:.087)*idle;
  head.rotation.set(-.68*pitch+.82*listening-.115*alert+.053*idle*Math.sin(t*4.7),
    Math.sin(t*.85)*.16*idle*(1-alert),.068*Math.sin(t*2.81)*idle);
  expression(t,false,p*tau,moving);
  for(let i=0;i<2;i++)ears[i].rotation.x-=moving*(rabbit?.57:.151)*bell(p,.58+i*.027,.41)+.11*alert;
  for(let i=0;i<joints.length;i++){
   const j=joints[i],{leg,front,shin,paw}=j;
   const q=p+(rabbit?0:(i<2?1:-1)*.022);
   const tucked=front?bell(q,.425,.317):bell(q,.755,.19);
   const trail=front?bell(q,.727,.24):bell(q,.35,.27);
   const stride=front?.116*trail-.04*tucked:.099*tucked-.135*trail;
   const reach=mix(front?.038:-.034,j.rest*.46+stride,moving);
   // The hind paws push from the ground until launch. Extend the
   // forepaws for first contact, then gather the rear pair underneath.
   const release=front?ease((.77-q)/.16):ease((q-.23)/.105);
   const lift=jump+moving*release*(tucked*(front?.098:.073)+.045*trail);
   plant(j,reach,lift,moving*release*(front?.61*tucked-.15*trail:.39*trail));
   if(front&&!rabbit){
    leg.rotation.x=mix(leg.rotation.x,1.18+.064*Math.sin(t*4.23),idle);
    shin.rotation.x=mix(shin.rotation.x,-1.384+.075*Math.cos(t*4.23),idle);
    paw.rotation.x=mix(paw.rotation.x,.62,idle);
   }
  }
  tail.rotation.x=listening+moving*(rabbit?.18*extension:-.39-.273*Math.sin(tau*(p-.19)));
  tail.rotation.y=Math.sin(t*2.27)*(rabbit?.054:.21);
  if(brush){
   brush.rotation.x=.234*moving*Math.sin(tau*(p-.38));
   brush.rotation.z=.17*Math.sin(t*3.19);
  }
 }
 return {body,head,legs,ears,tail,animatePet,animateWild};
}
