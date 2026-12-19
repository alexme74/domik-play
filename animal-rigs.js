import {forestActor,preloadForestModels} from './forest-models.js?v=glade2';

await preloadForestModels(['cat','dog','squirrel','rabbit']);

export function attachAnimal(parent,type,variation=0){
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
 const height=body.position.y;
 const ears=[bones.EarR,bones.EarL],eyes=[bones.EyeR,bones.EyeL];
 const joints=legs.map((leg,i)=>{
  const front=i%2===1;
  leg.userData.frontLeg=front;
  const shin=bones['Shin'+leg.name],paw=bones['Paw'+leg.name];
  const axis=bone=>Math.atan2(-bone.position.z,-bone.position.y);
  const length=bone=>Math.hypot(bone.position.y,bone.position.z);
  const ankle=height+leg.position.y+shin.position.y+paw.position.y;
  return {leg,front,shin,paw,ankle,upper:length(shin),lower:length(paw),hipAngle:axis(shin),kneeAngle:axis(paw)};
 });
 // Solve each two-link leg in its sagittal plane. The paws stay level while
 // the chest drops to a bowl, or the animal folds its legs to lie down.
 function plant({leg,shin,paw,front,ankle,upper,lower,hipAngle,kneeAngle},reach){
  const tilt=body.rotation.x;
  const down=body.position.y+leg.position.y*Math.cos(tilt)-leg.position.z*Math.sin(tilt)-ankle;
  const range=Math.min(upper+lower,Math.max(Math.abs(upper-lower)+.0001,Math.hypot(down,reach)));
  const direction=Math.atan2(-reach,down),side=front?1:-1;
  const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,(a*a+range*range-b*b)/(2*a*range))));
  const hip=direction+side*angle(upper,lower),knee=direction-side*angle(lower,upper);
  leg.rotation.x=hip-hipAngle-tilt;
  shin.rotation.x=knee-kneeAngle-tilt-leg.rotation.x;
  paw.rotation.x=kneeAngle-knee;
 }
 function expression(t,blink,pace){
  const shut=blink?.034:Math.min(1,.038+Math.abs((t%3.7)-2.3)*10);
  for(const eye of eyes)eye.scale.y=shut;
  for(const [i,ear] of ears.entries()){
   const twitch=Math.max(0,Math.sin(t*2+i))**19;
   ear.rotation.z=(i?1:-1)*(dog?.135*pace*Math.sin(t*9):.161*twitch);
   ear.rotation.x=blink?.47:dog?-.12*pace:.04*Math.sin(t*3+i);
  }
 }
 function animatePet(t,walking,action,calling){
  const sleep=action==='sleep',feed=action==='eat'||action==='drink',crouch=action==='toilet'||action==='poop';
  const pace=walking?1:0,phase=t+(dog?1.13:0),stride=t*9;
  expression(phase,sleep,pace);
  body.position.y=height-(sleep?height*.487:feed?.082:crouch?.074:0)+Math.sin(phase*2.5)*.003;
  body.rotation.x=sleep?.059:feed?.364:crouch?-.199:0;
  head.rotation.set(sleep?.719:feed?.734+Math.sin(t*8)*.11:calling?-.143:Math.sin(stride)*.029*pace,
   sleep?-.82:!walking&&!action?Math.sin(phase*1.4)*.16:0,
   sleep?.253:action==='pet'?Math.sin(t*3)*.219:0);
  if(dog){
   jaw.rotation.x=calling?.251:feed?.079*Math.sin(t*8):.027*Math.sin(t*6);
   tongue.scale.setScalar(feed||sleep?.04:1+.068*Math.sin(phase*7));
  }
  tail.rotation.set(sleep?-1.029:0,Math.sin(t*(dog?9:2.5))*(sleep?.028:dog?.442:.186),sleep?1.115:.166*Math.sin(t*3));
  if(brush)brush.rotation.z=.21*Math.sin(t*(dog?8.7:3)-.78);
  for(const [i,{leg,front,shin,paw}] of joints.entries()){
   const step=stride+(dog?(i===0||i===3?0:Math.PI):i*Math.PI/2);
   const fold=front?-1:1;
   if(sleep||feed||crouch){
    const reach=sleep?(front?.119:-.051):feed?(front?.082:-.008):(front?.039:-.068);
    plant(joints[i],reach);continue;
   }
   leg.rotation.x=.37*Math.sin(step)*pace;
   if(action==='scratch'&&front)leg.rotation.x=-.912+Math.sin(t*13+i*1.57)*.366;
   shin.rotation.x=fold*.387*Math.max(0,Math.cos(step))*pace;
   paw.rotation.x=-(body.rotation.x+leg.rotation.x+shin.rotation.x)*.938;
  }
 }
 function animateWild(t,pace,alert){
  const step=t*(rabbit?9:12),hop=Math.max(0,Math.sin(step)),idle=1-pace;
  expression(t,false,pace);
  // Squirrels rear up from the haunches when listening. Hares stay low before a bound.
  const listening=idle*(rabbit?.092+.155*alert:.568+.27*alert+.07*Math.sin(t*1.53));
  body.rotation.x=Math.cos(step)*pace*(rabbit?-.176:-.113)-listening;
  const rear=legs[0].position;
  body.position.y=height+hop*pace*(rabbit?.144:.073)+.004*idle*Math.sin(t*2.6)
   -rear.z*Math.sin(listening)+rear.y*(1-Math.cos(listening))-(rabbit?.042:.087)*idle;
  head.rotation.set(.82*listening-.14*alert+.053*idle*Math.sin(t*4.7),Math.sin(t*.85)*.16*idle*(1-alert),.072*Math.sin(t*2.81)*idle);
  for(const ear of ears)ear.rotation.x-=pace*(rabbit?.526:.167)+.132*alert;
  for(const [i,{leg,front,shin,paw}] of joints.entries()){
   const angle=step+(front?0:2.58)+(rabbit?0:i<2?.32:0);
   if(!front||rabbit)plant(joints[i],front?.036:-.04);
   else{
    leg.rotation.x=1.18+.064*Math.sin(t*4.23);
    shin.rotation.x=-1.384+.075*Math.cos(t*4.23);paw.rotation.x=.62;
   }
   leg.rotation.x=leg.rotation.x*idle+Math.sin(angle)*pace*(rabbit?.766:.568);
   shin.rotation.x=shin.rotation.x*idle+(front?-.43:.624)*Math.max(0,Math.cos(angle))*pace;
   paw.rotation.x=paw.rotation.x*idle-.84*(body.rotation.x+leg.rotation.x+shin.rotation.x)*pace;
  }
  tail.rotation.x=Math.sin(step-.5)*pace*(rabbit?.114:.169)+listening;
  tail.rotation.y=Math.sin(t*2.27)*(rabbit?.054:.22);
  if(brush)brush.rotation.z=.164*Math.sin(t*3.19);
 }
 return {body,head,legs,ears,tail,animatePet,animateWild};
}
