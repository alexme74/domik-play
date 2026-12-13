import {PAINTS,vehicle,carFields,cushionHeight,chassisY} from './buggy.js?v=cabin1';

// Front is local +Z. Keep the sides open so both occupants are visible.
export function buildBuggy(g,item,{THREE,box,blob,cylinder,mat}){
 const wood=item.type==='woodbuggy',neo=item.type==='neobuggy';
 const paint=PAINTS[carFields(item).paint][1],frame=wood?'#824827':neo?'#354369':'#445768';
 const edge=wood?'#edbc79':neo?'#e7fcff':'#c4ced1',leather=wood?'#a65832':'#24394d';
 const black='#1d2834',glow=neo?'#71ffe6':'#ffeca6';
 const beam=(x,y,z,w,h,d,c,extra)=>box(g,x,y,z,w,h,d,c,extra);
 const tube=(from,to,r,c)=>{
  const start=new THREE.Vector3(...from),end=new THREE.Vector3(...to);
  const bar=cylinder(g,0,0,0,r,r,start.distanceTo(end),c,10);
  bar.position.lerpVectors(start,end,.5);
  bar.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(start).normalize());
  return bar;
 };
 const ring=(p,x,y,z,r,w,col)=>{
  const m=new THREE.Mesh(new THREE.TorusGeometry(r,w,8,24),mat(col));
  m.position.set(x,y,z);m.castShadow=true;p.add(m);return m;
 };
 const wheels=[];g.userData.wheels=wheels;
 beam(0,.258,0,1.33,.126,1.9,frame);
 beam(0,.327,.13,1.37,.058,1.65,wood?edge:paint);
 beam(0,.63,.73,1.32,.32,.63,wood?'#b46a3d':paint).rotation.x=.12;
 beam(0,.48,1.049,1.47,.115,.12,frame);
 beam(0,.61,1.04,.64,.16,.05,black);
 for(const y of [.56,.62,.68])beam(0,y,1.07,.56,.023,.025,edge);
 beam(0,.66,-.767,1.34,.48,.4,paint);
 beam(0,.43,-1,1.5,.12,.13,frame);
 for(const side of [-1,1]){
  const x=side*.347;
  // Bucket seats with bolsters and contrast headrests.
  beam(x,.422,-.2,.53,.134,.38,frame);
  beam(x,cushionHeight(item.type)-.065,-.207,.6,.13,.38,leather).name='seat-pad';
  beam(x,.805,-.416,.59,.58,.14,leather).rotation.x=-.12;
  beam(x,1.1,-.49,.37,.18,.16,wood?edge:paint);
  for(const s of [-1,1])beam(x+s*.264,.79,-.401,.067,.53,.15,wood?edge:paint).rotation.x=-.12;
  beam(side*.662,.53,-.09,.095,.24,1.46,paint);
  tube([side*.65,.61,-.7],[side*.65,1.9,-.36],.044,frame);
  tube([side*.65,1.9,-.36],[side*.65,1.9,-.14],.045,frame);
  tube([side*.65,1.9,-.14],[side*.65,.72,-.67],.033,edge);
  tube([side*.64,.68,.52],[side*.64,.91,.45],.032,frame);
  beam(side*.704,.916,.465,.17,.108,.074,edge);
  beam(side*.49,.656,1.046,.26,.145,.082,glow,{emissive:glow,emissiveIntensity:.035}).name='headlamp';
  beam(side*.5,.682,-.983,.25,.1,.06,'#fa5052',{emissive:'#f5352c',emissiveIntensity:.32});
  for(const end of [-1,1]){
   const z=end*.716;
   const wheel=new THREE.Group();g.add(wheel);wheel.position.set(side*.753,.316,z);wheels.push(wheel);
   cylinder(wheel,0,0,0,.286,.286,.245,black,24).rotation.z=Math.PI/2;
   const tread=ring(wheel,0,0,0,.227,.09,'#26323c');tread.rotation.y=Math.PI/2;
   const rim=ring(wheel,side*.128,0,0,.177,.036,neo?glow:edge);rim.rotation.y=Math.PI/2;
   cylinder(wheel,side*.131,0,0,.137,.137,.042,frame,16).rotation.z=Math.PI/2;
   for(let i=0;i<3;i++)box(wheel,side*.158,0,0,.028,.318,.046,paint).rotation.x=i*Math.PI/3;
   cylinder(wheel,side*.179,0,0,.063,.063,.043,edge,10).rotation.z=Math.PI/2;
   if(!neo)beam(side*.748,.684,z,.353,.079,.687,wood?'#b77241':paint);
   else blob(g,side*.724,.633,z,1,paint,[.184,.119,.388]);
  }
 }
 tube([-.65,1.9,-.36],[.65,1.9,-.36],.05,frame);
 beam(0,.773,.412,1.29,.168,.115,frame);
 beam(-.11,.816,.344,.29,.096,.045,neo?glow:edge);
 tube([.347,.713,.434],[.347,.924,.284],.04,black);
 const wheel=ring(g,.347,.92,.288,.156,.022,black);wheel.rotation.x=.38;
 beam(.347,.92,.286,.287,.037,.033,edge);
 if(wood){
  for(let i=-2;i<=2;i++)beam(i*.235,.808,.731,.227,.053,.568,i%2?'#e6ac68':'#d49354').rotation.x=.12;
  for(let i=0;i<3;i++)beam(0,.594+i*.119,-.988,1.29,.109,.051,edge);
  for(const x of [-.4,.4])beam(x,.843,.735,.055,.04,.579,paint).rotation.x=.12;
 }else if(neo){
  beam(0,.674,1.087,1.21,.043,.04,glow,{emissive:glow,emissiveIntensity:.08}).name='headlamp';
  for(const s of [-1,1])beam(s*.715,.54,0,.027,.043,.9,glow);
  beam(0,1.91,-.34,1.44,.087,.46,paint);
  beam(0,1.899,-.1,1.37,.045,.05,glow);
 }else{
  for(const x of [-.19,.19])beam(x,.799,.736,.116,.024,.605,edge).rotation.x=.12;
  for(const x of [-.38,0,.38])cylinder(g,x,1.934,-.331,.091,.091,.117,glow,14).rotation.x=Math.PI/2;
  const spare=ring(g,0,.853,-1.025,.215,.084,black);
  spare.rotation.x=-.1;
 }
 poseBuggy(g,vehicle(item),0);return g;
}
export function poseBuggy(group,car,dt){
 group.position.set(car.x,chassisY+(car.altitude||0),car.z);
 group.rotation.set(-(car.pitch||0),car.yaw,car.bank||0,'YXZ');
 for(const wheel of group.userData.wheels)wheel.rotation.x+=dt*car.speed/(wheel.userData.radius||.316);
 const prop=group.getObjectByName('propeller');
 if(prop&&dt)prop.rotation.z+=dt*(12+Math.abs(car.speed)*3);
 if(group.userData.lightState!==!!car.lights){
  group.userData.lightState=!!car.lights;
  group.traverse(m=>{
   if(m.name!=='headlamp')return;
   if(!m.userData.ownedMaterial){m.material=m.material.clone();m.userData.ownedMaterial=true;}
   m.material.emissive.set('#ffe999');m.material.emissiveIntensity=car.lights?2.1:.04;
  });
 }
}
