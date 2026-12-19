import {mountVehicleModel} from './vehicle-models.js?v=fleet1';
import {mountCockpit} from './cockpit.js?v=fleet1';
import {isPlane,carFields,PAINTS,vehicle,cushionHeight} from './buggy.js?v=giants1';
import {poseBuggy} from './buggy-visual.js?v=fleet1';

export function motorModel(g,item,{THREE,box,cylinder,blob,mat}){
 if(mountVehicleModel(g,item)){poseBuggy(g,vehicle(item),0);return g;}
 const color=PAINTS[carFields(item).paint][1],ink='#1f2f3d',iron='#506476',chrome='#c9dce3',cream='#ffefd0';
 const sport=item.type==='sportbike',trail=item.type==='trailbike',plane=isPlane(item.type);
 const B=(x,y,z,w,h,d,c,opt)=>box(g,x,y,z,w,h,d,c,opt);
 const S=(x,y,z,w,h,d,c)=>blob(g,x,y,z,1,c,[w,h,d]);
 const rod=(a,b,r,c)=>{
  const v=new THREE.Vector3(...a),w=new THREE.Vector3(...b);
  const bar=cylinder(g,0,0,0,r,r,v.distanceTo(w),c,10);
  bar.position.lerpVectors(v,w,.5);bar.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),w.sub(v).normalize());return bar;
 };
 const wheels=g.userData.wheels=[];
 const wheel=(x,y,z,r,w)=>{
  const part=new THREE.Group();wheels.push(part);part.position.set(x,y,z);g.add(part);part.userData.radius=r;
  const tire=new THREE.Mesh(new THREE.TorusGeometry(r-w,w,10,28),mat('#243141'));
  tire.rotation.y=Math.PI/2;part.add(tire);tire.castShadow=true;
  cylinder(part,0,0,0,r-w*1.55,r-w*1.55,w*.79,iron,24).rotation.z=Math.PI/2;
  cylinder(part,0,0,0,r*.245,r*.245,w*2.3,chrome,14).rotation.z=Math.PI/2;
  if(!plane)for(const sign of [-1,1]){
   const ring=new THREE.Mesh(new THREE.TorusGeometry(r-w*1.65,.015,6,24),mat(trail?cream:color));
   ring.rotation.y=Math.PI/2;ring.position.x=sign*w*.51;part.add(ring);
   for(let i=0;i<4;i++)box(part,sign*w*.5,0,0,.024,r*1.17,.026,chrome).rotation.x=i*Math.PI/4;
  }
 };
 if(plane){
  // Low-wing two-seater, an open cockpit, swept tail and a working propeller.
  // Open cabin with a footwell below the two seats.
  S(0,.569,0,.697,.234,1.49,color);
  S(0,.775,-.968,.494,.313,.896,cream);
  B(0,.748,.046,1.23,.095,1.18,ink);
  B(0,.916,-.294,1.212,.383,.234,color);
  B(0,.926,.657,1.142,.36,.258,color);
  B(0,.923,.06,.077,.307,.891,ink);
  for(const s of [-1,1]){
   B(s*.314,.909,-.063,.468,.231,.262,ink);
   B(s*.314,cushionHeight(item.type)-.049,-.058,.527,.098,.292,'#ab7248').name='seat-pad';
   B(s*.314,1.215,-.239,.527,.497,.114,'#704234').rotation.x=-.14;
   B(s*.66,.89,.097,.099,.469,1.08,color);
   const wing=S(s*1.37,.68,.178,1.258,.1,.503,cream);wing.rotation.z=.075*s;
   for(const x of [1.73,2.01]){
    const stripe=S(s*x,.706+(x-1.73)*.14,.178,.1,.087,.498,color);
    stripe.rotation.z=s*.075;
   }
   S(s*2.43,.776,.178,.212,.073,.3,color);
   S(s*.48,1.034,-1.415,.602,.069,.258,color);
   B(s*2.55,.82,.2,.09,.068,.09,s>0?'#42edbc':'#fc533b',{emissive:s>0?'#42edbc':'#fc533b'});
   rod([s*.23,.57,.24],[s*.608,.205,.36],.045,iron);wheel(s*.65,.21,.36,.21,.073);
   B(s*.906,.691,.609,.28,.126,.091,cream).name='headlamp';
   B(s*.342,1.195,.537,.573,.351,.027,'#83c9eb',{transparent:true,opacity:.44,depthWrite:false}).rotation.x=-.28;
  }
  S(0,1.208,-1.397,.081,.471,.284,color).rotation.x=-.32;
  S(0,1.343,-1.43,.089,.068,.266,cream);
  wheel(0,.132,-1.27,.132,.047);rod([0,.2,-1.27],[0,.621,-1.08],.047,iron);
  S(0,.867,1.12,.48,.374,.428,color);
  const hub=new THREE.Group();hub.name='propeller';hub.position.set(0,.879,1.582);g.add(hub);
  for(const s of [-1,1])blob(hub,0,s*.377,0,1,ink,[.074,.414,.042]);
  S(0,.879,1.593,.129,.129,.164,cream);
 }else{
  const r=trail?.328:.301,seatColor=trail||sport?ink:'#884936';
  for(const s of [-1,1]){
   wheel(0,r,s*.642,r,sport?.094:trail?.062:.083);
   rod([s*.134,r,.642],[s*.134,.939,.413],.035,trail?'#f5b64f':chrome);
   rod([s*.119,r,-.642],[s*.119,.363,.16],.03,iron);
   rod([s*.119,r,-.642],[s*.126,.654,-.284],.029,color);
   rod([s*.163,.389,-.034],[s*.163,.274,-.32],.028,chrome);
   rod([s*.163,.274,-.32],[s*.168,trail?.581:.33,-.816],.057,iron);
   rod([0,.91,.466],[s*.076,1.01,.431],.024,chrome);
   B(s*.172,.58,.052,.047,.159,.294,color);
   if(!trail&&!sport){
    B(s*.21,.54,-.703,.144,.22,.318,'#894831');
    B(s*.21,.642,-.703,.151,.066,.33,'#b46b39');
    rod([s*.21,1.013,.364],[s*.254,1.16,.418],.012,chrome);
    S(s*.254,1.171,.418,.066,.04,.025,iron);
   }
  }
  B(0,.467,-.038,.309,.29,.407,iron);
  for(let i=0;i<4;i++)B(0,.368+i*.061,.045,.323,.024,.257,chrome);
  S(0,.702,.362,.183,.152,.215,color);
  B(0,cushionHeight(item.type)-.0545,-.164,.264,.109,.816,seatColor).name='seat-pad';
  B(0,.654,-.53,.327,.124,.419,color).rotation.x=.14;
  B(0,.703,-.749,.212,.064,.054,'#ff503c',{emissive:'#a22d1d'});
  if(trail){
   B(0,.757,.689,.222,.054,.475,color).rotation.x=-.12;
   B(0,.894,.54,.308,.287,.088,cream).rotation.x=-.28;
   B(0,.894,.593,.228,.128,.056,cream).name='headlamp';
  }else if(sport){
   S(0,.827,.573,.264,.216,.246,color);
   S(0,.547,.242,.237,.27,.269,color);
   const fairing=S(0,.97,.588,.186,.112,.101,iron);
   fairing.name='sport-fairing';fairing.rotation.x=-.5;
   for(const s of [-1,1])B(s*.115,.85,.79,.133,.071,.065,cream).name='headlamp';
  }else{
   S(0,.88,.532,.166,.166,.121,chrome);
   S(0,.88,.612,.131,.131,.064,cream).name='headlamp';
   S(0,.608,.63,.139,.047,.225,color);
  }
 }
 mountCockpit(g,item.type,color);
 poseBuggy(g,vehicle(item),0);return g;
}
