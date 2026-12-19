import {mountVehicleModel} from './vehicle-models.js?v=fleet1';
import {mountCockpit} from './cockpit.js?v=fleet1';
import {PAINTS,vehicle,carFields,cushionHeight,chassisY} from './buggy.js?v=giants1';

// Front is local +Z. Keep the sides open so both occupants are visible.
export function buildBuggy(g,item,{THREE,box,blob,cylinder,mat}){
 if(mountVehicleModel(g,item)){poseBuggy(g,vehicle(item),0);return g;}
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
 function bend(points,r,c){
  const path=new THREE.CatmullRomCurve3(points.map(v=>new THREE.Vector3(...v)));
  const bar=new THREE.Mesh(new THREE.TubeGeometry(path,points.length*3,r,8,false),mat(c));
  bar.castShadow=true;g.add(bar);return bar;
 }
 // Longitudinal sections with rounded shoulders and a tapered nose.
 function hull(sections,color){
  const pos=[],index=[],n=20;
  for(const [i,[z,y,w,h]] of sections.entries()){
   for(let j=0;j<n;j++){
    const a=j*2*Math.PI/n,profile=u=>Math.sign(u)*Math.abs(u)**.59;
    pos.push(w*profile(Math.cos(a)),y+h*profile(Math.sin(a)),z);
    if(i){
     const b=i*n+j,c=i*n+(j+1)%n;
     index.push(b-n,c-n,b,c-n,c,b);
    }
   }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(index);geo.computeVertexNormals();
  const part=new THREE.Mesh(geo,mat(color));part.castShadow=part.receiveShadow=true;g.add(part);
 }
 const wheels=[];g.userData.wheels=wheels;
 beam(0,.258,0,1.33,.126,1.9,frame);
 beam(0,.327,.13,1.37,.058,1.65,wood?edge:paint);
 hull([[.315,.57,.01,.01],[.389,.622,.61,.202],[.54,.64,.676,.219],[.78,.63,.658,.195],[.98,.604,.574,.149],[1.074,.58,.365,.105],[1.088,.58,.01,.01]],wood?'#b46a3d':paint);
 hull([[-1.012,.644,.01,.01],[-.991,.649,.537,.177],[-.85,.652,.68,.25],[-.636,.65,.656,.258],[-.535,.632,.57,.188],[-.52,.62,.01,.01]],paint);
 bend([[-.72,.46,.884],[-.56,.452,1.026],[0,.47,1.114],[.56,.452,1.026],[.72,.46,.884]],.048,frame);
 bend([[-.73,.446,-.845],[-.52,.443,-1.028],[.52,.443,-1.028],[.73,.446,-.845]],.047,frame);
 beam(0,.588,1.072,.57,.144,.039,black);
 for(const y of [.544,.59,.636])beam(0,y,1.094,.496,.014,.012,edge);
 for(const side of [-1,1]){
  const x=side*.347;
  // Bucket seats with bolsters and contrast headrests.
  beam(x,.422,-.2,.53,.134,.38,frame);
  beam(x,cushionHeight(item.type)-.065,-.207,.6,.13,.38,leather).name='seat-pad';
  beam(x,.805,-.416,.59,.58,.14,leather).rotation.x=-.12;
  beam(x,1.1,-.49,.37,.18,.16,wood?edge:paint);
  for(const s of [-1,1])beam(x+s*.264,.79,-.401,.067,.53,.15,wood?edge:paint).rotation.x=-.12;
  bend([[side*.594,.732,-.608],[side*.675,.461,-.303],[side*.69,.436,.175],[side*.603,.684,.527]],.072,paint);
  bend([[side*.613,.85,-.633],[side*.682,1.56,-.478],[side*.652,1.776,-.315],[side*.64,1.82,.034],[side*.638,1.762,.32],[side*.655,1.491,.47],[side*.662,.824,.621]],.037,frame).name='windshield-pillar';
  tube([side*.585,.75,-.896],[side*.67,1.559,-.46],.033,edge);
  tube([side*.652,.985,.579],[side*.789,1.074,.47],.023,frame);
  blob(g,side*.795,1.086,.473,1,edge,[.113,.066,.047]);
  const lamp=cylinder(g,side*.448,.666,1.012,.105,.105,.098,frame,16);lamp.rotation.x=Math.PI/2;
  const lens=cylinder(g,side*.448,.666,1.067,.081,.081,.021,glow,16);
  lens.rotation.x=Math.PI/2;lens.name='headlamp';
  beam(side*.486,.682,-.983,.25,.1,.06,'#fa5052',{emissive:'#f5352c',emissiveIntensity:.32});
  for(const end of [-1,1]){
   const z=end*.716;
   const wheel=new THREE.Group();g.add(wheel);wheel.position.set(side*.753,.316,z);wheels.push(wheel);
   cylinder(wheel,0,0,0,.286,.286,.245,black,24).rotation.z=Math.PI/2;
   const tread=ring(wheel,0,0,0,.227,.09,'#26323c');tread.rotation.y=Math.PI/2;
   const rim=ring(wheel,side*.128,0,0,.177,.036,neo?glow:edge);rim.rotation.y=Math.PI/2;
   cylinder(wheel,side*.131,0,0,.137,.137,.042,frame,16).rotation.z=Math.PI/2;
   for(let i=0;i<3;i++)box(wheel,side*.158,0,0,.028,.318,.046,paint).rotation.x=i*Math.PI/3;
   cylinder(wheel,side*.179,0,0,.063,.063,.043,edge,10).rotation.z=Math.PI/2;
   const cover=new THREE.Mesh(new THREE.CylinderGeometry(.393,.393,.366,18,1,true,-1.09,2.18),mat(wood?'#b77241':paint,{side:THREE.DoubleSide}));
   cover.rotation.set(-Math.PI/2,0,-Math.PI/2,'XZY');
   cover.position.set(side*.729,.316,z);cover.castShadow=true;g.add(cover);
   bend([-.33,-.225,0,.225,.33].map(d=>[side*.902,.313+Math.sqrt(.396**2-d*d),z+d]),.019,edge);
  }
 }
 bend([[-.648,1.766,.315],[-.49,1.802,.321],[0,1.819,.323],[.49,1.802,.321],[.648,1.766,.315]],.04,frame).name='windshield-header';
 bend([[-.66,.824,.617],[0,.854,.626],[.66,.824,.617]],.034,frame).name='windshield-sill';
 tube([-.65,1.776,-.315],[.65,1.776,-.315],.046,frame);
 tube([-.626,1.78,-.275],[.626,1.814,.125],.022,edge);
 tube([.626,1.78,-.275],[-.626,1.814,.125],.022,edge);
 mountCockpit(g,item.type,paint);
 if(wood){
  for(let i=-2;i<=2;i++)beam(i*.235,.826,.713,.207,.036,.481,i%2?'#e6ac68':'#d49354').rotation.x=.12;
  for(let i=0;i<3;i++)beam(0,.594+i*.119,-.988,1.29,.109,.051,edge);
  for(const x of [-.4,.4])beam(x,.843,.735,.055,.04,.579,paint).rotation.x=.12;
 }else if(neo){
  beam(0,.674,1.087,1.21,.043,.04,glow,{emissive:glow,emissiveIntensity:.08}).name='headlamp';
  for(const s of [-1,1])beam(s*.715,.54,0,.027,.043,.9,glow);
  blob(g,0,1.819,-.12,1,paint,[.725,.052,.476]);
  beam(0,1.826,.291,1.23,.023,.044,glow);
 }else{
  for(const x of [-.19,.19])beam(x,.799,.736,.116,.024,.605,edge).rotation.x=.12;
  for(const x of [-.38,0,.38])cylinder(g,x,1.862,.285,.091,.091,.117,glow,14).rotation.x=Math.PI/2;
  const spare=ring(g,0,.853,-1.025,.215,.084,black);
  spare.rotation.x=-.1;
 }
 poseBuggy(g,vehicle(item),0);return g;
}
export function poseBuggy(group,car,dt){
 group.position.set(car.x,chassisY+(car.altitude||0),car.z);
 group.rotation.set(-(car.pitch||0),car.yaw,car.bank||0,'YXZ');
 group.userData.updateCockpit?.(car,car.steer||0,dt);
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
