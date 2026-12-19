import {supports} from './boss-contacts.js?v=titan1';

export const smooth=(lo,hi,x)=>{
 const t=Math.min(1,Math.max(0,(x-lo)/(hi-lo)));
 return t*t*(3-2*t);
};
export const pulse=(lo,peak,end,t)=>smooth(lo,peak,t)-smooth(peak,end,t);
export const sides=[-1,1];
export const suffix=s=>s<0?'R':'L';

// Measure the bind pose in the actor frame before applying in-game scales.
export function createMotion(T,kind,body,rotate){
 const root=body.parent,joints=[],meshes=[],legs=[];
 const world=new T.Vector3(),inverse=new T.Matrix4();
 body.traverse(o=>{
  if(o.isSkinnedMesh)meshes.push(o);
  if(o.isBone)joints.push({bone:o,rest:o.quaternion.clone(),from:new T.Quaternion()});
 });
 const pelvis=body.getObjectByName(kind===4?'Hull':kind===5||kind===6?'Body':'Hips');
 const rest=pelvis.quaternion.clone().invert(),tilt=new T.Quaternion();
 const length=[2.17,1.54,1.51,1.73,1,2.19,2.46][kind];
 const pace=[1.35,1.6,1.25,1.75,2.1,1.8,1.65][kind];
 const duty=[.557,.64,.619,.584,0,.577,.621][kind];
 const high=[.345,.192,.229,.206,0,.246,.348][kind];
 const scaleZ=kind===5?.743:kind===6?.869:1;
 const at=name=>body.worldToLocal(body.getObjectByName(name).getWorldPosition(new T.Vector3()));
 const axis=v=>Math.atan2(-v.z,-v.y),span=v=>Math.hypot(v.y,v.z);
 for(const s of sides){
  if(kind===4)break;
  for(const segment of kind===5?['Fore','Hind']:['']){
   const k=segment+suffix(s);
   const thigh=(segment?'':'Thigh')+k,knee=(segment?'Knee':'Shin')+k,foot=(segment?'Foot':'Boot')+k;
   const ankle=kind===6?'Ankle'+k:null;
   const hip=at(thigh),elbow=at(knee),end=at(foot),hock=ankle?at(ankle):end;
   const upper=elbow.clone().sub(hip),lower=hock.clone().sub(elbow);
   legs.push({thigh,knee,ankle,foot,hip,end,tip:end.clone().sub(hock),s,front:segment==='Fore',
    top:span(upper),bottom:span(lower),a:axis(upper),b:axis(lower),direction:segment==='Hind'?-1:1});
  }
 }
 let phase=0,weight=0,last,bank=0,speed=0;
 function track(t,moving,frame){
  const dt=frame?.dt??Math.max(0,Math.min(.1,t-(last??t)));
  last=t;
  const distance=frame?.travel??(moving?pace*dt:0);
  const velocity=dt>0?Math.min(24,distance/dt):0;
  const damp=(from,to,rate)=>to+(from-to)*Math.exp(-dt*rate);
  speed=damp(speed,velocity,12);
  bank=damp(bank,Math.max(-1,Math.min(1,frame?.turn||0)),8);
  weight=damp(weight,smooth(.04,.69,speed),14);
  const run=smooth(1.36,2.7,speed/pace);
  const stride=length*(1+.32*run);
  // Do not play a dozen steps for a correction after a missed packet.
  phase=(phase+Math.min(distance/(scaleZ*stride),dt*(kind===5?3.52:2.42)))%1;
  const angle=2*Math.PI*(phase-duty*.5);
  return {t,phase,weight,stride,bank,run,angle,step:weight*Math.sin(angle),shift:weight*Math.cos(angle),
   beat:weight*Math.cos(angle*2),wave:Math.sin(t*1.991)};
 }

 // A fixed support interval slides each foot backwards by precisely the
 // distance the root advances. During swing, bend the knee and roll the toe.
 function walk(m,dip,pitch=0,charge=0,scrape=0){
  const {phase,weight,run,stride,shift}=m;
  const stance=duty-(kind===5?.24:.149)*run;
  tilt.copy(pelvis.quaternion).multiply(rest);
  const sway=[.111,.132,.106,.086,0,.045,.134][kind];
  body.position.x=sway*shift;
  body.position.y=-dip;
  for(const l of legs){
   const offset=(l.s<0?0:kind===5?.5-.38*run:.5)+(l.front?.48-.083*run:0);
   const p=(phase+2-offset)%1,grounded=p<stance;
   const u=grounded?p/stance:(p-stance)/(1-stance);
   const swing=grounded?0:Math.sin(Math.PI*u)*weight;
   const extra=l.front&&l.s<0?scrape:0;
   const roll=.416*swing*Math.cos(Math.PI*u)+.16*extra;
   const strideZ=weight*.5*stride*stance*(grounded?1-2*u:2*smooth(0,1,u)-1);
   const lift=(high+.094*run)*swing+.184*extra;
   const base=world.copy(l.hip).sub(pelvis.position).applyQuaternion(tilt).add(pelvis.position);
   const hockAngle=l.ankle?.47*swing:0;
   const down=base.y-dip-l.end.y-lift+l.tip.y*Math.cos(hockAngle)-l.tip.z*Math.sin(hockAngle);
   const reach=l.end.z-base.z+strideZ-l.tip.z*Math.cos(hockAngle)-l.tip.y*Math.sin(hockAngle)
    +extra*.267+charge*l.s*.172;
   const {top:a,bottom:b}=l;
   const r=Math.max(Math.abs(a-b)+.001,Math.min(a+b,Math.hypot(down,reach)));
   const angle=(x,y)=>Math.acos(Math.max(-1,Math.min(1,(x*x+r*r-y*y)/(2*x*r))));
   const dir=Math.atan2(-reach,down),upper=dir-l.direction*angle(a,b)-l.a,lower=dir+l.direction*angle(b,a)-l.b;
   rotate(l.thigh,upper-pitch);
   rotate(l.knee,lower-upper);
   if(l.ankle)rotate(l.ankle,hockAngle-lower);
   rotate(l.foot,roll-(l.ankle?hockAngle:lower));
  }
 }
 // Only evaluate the skin vertices that can support this pose, in local
 // space. This accounts for moving armor, hooves, claws and the sword.
 function ground(lift=0){
  const probes=supports[kind];
  if(!probes?.length)return;
  root.updateWorldMatrix(true,false);
  body.updateMatrixWorld(true);
  inverse.copy(root.matrixWorld).invert();
  let low=Infinity;
  for(let i=0;i<probes.length;i+=2){
   const mesh=meshes[probes[i]];
   mesh.getVertexPosition(probes[i+1],world);
   world.applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);
   low=Math.min(low,world.y);
  }
  body.position.y+=lift+.013-low;
 }
 const origin=new T.Vector3(),rotation=new T.Quaternion();
 let started=false;
 function defeat(u,pose,air=0){
  if(!started){
   started=true;
   origin.copy(body.position);rotation.copy(body.quaternion);
   for(const j of joints)j.from.copy(j.bone.quaternion);
  }
  body.position.set(0,0,0);body.rotation.set(0,0,0,'ZXY');
  for(const j of joints)j.bone.quaternion.copy(j.rest);
  pose(u);
  const remaining=1-smooth(0,.194,u);
  if(remaining){
   body.position.lerp(origin,remaining);
   body.quaternion.slerp(rotation,remaining);
   for(const j of joints)j.bone.quaternion.slerp(j.from,remaining);
  }
  if(kind===4){
   const y=body.position.y;
   ground(air);
   body.position.y=Math.max(y,body.position.y);
  }else ground(air);
 }
 return {track,walk,ground,defeat};
}
