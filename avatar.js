import {arcadeModel} from './arcade-models.js?v=ray1';
import * as THREE from './vendor/three.module.js';
import {DEFAULT_OUTFIT,getOutfit} from './wardrobe.js?v=grove1';
import {makeHoodie} from './hoodie.js?v=hood1';
import {createFabric} from './tailor.js?v=hood1';
import {GADGETS,addGadgetVisual} from './gadgets.js?v=tv1';
import {createSmoothAvatarPrimitives} from './avatar-geometry.js?v=grove1';
import {normalizeAppearance,SKIN_TONES} from './appearance.js?v=grove1';
import {createStride} from './stride.js?v=glade2';
import {createPerson,addTrout} from './people.js?v=glade2';
import {addAvatarFace} from './avatar-face.js?v=glade2';

import {makeCanopy} from './parachute.js?v=giants1';
import {equipment,canFireFrom} from './arcade-rules.js?v=giants1';
export const AVATAR_EYE_HEIGHT=Object.freeze({stand:1.32,sit:.78,lie:.30});

export function createAvatar({scene,appearance}){
 const {box,blob,cylinder}=createSmoothAvatarPrimitives();
 const avatar=new THREE.Group();avatar.name='player';scene.add(avatar);avatar.visible=false;
 const rig=new THREE.Group();rig.name='avatar-rig';avatar.add(rig);
 let canopy,opening=0;
 const body=new THREE.Group();body.name='avatar-body';rig.add(body);
 const palette={top:[],bottom:[],shoes:[],hat:[],accent:[]};
 // Cached helper materials belong to the world. Clothing needs its own materials.
 function dress(mesh,key){mesh.material=mesh.material.clone();mesh.userData.ownedMaterial=true;palette[key].push(mesh);return mesh;}
 const B=(p,x,y,z,w,h,d,c,key)=>{const m=box(p,x,y,z,w,h,d,c);return key?dress(m,key):m;};
 const C=(p,x,y,z,r1,r2,h,c,key,n=12)=>{const m=cylinder(p,x,y,z,r1,r2,h,c,n);return key?dress(m,key):m;};
 const S=(p,x,y,z,r,c,scale,key)=>{const m=blob(p,x,y,z,r,c,scale);return key?dress(m,key):m;};
 const look=normalizeAppearance(appearance),skin=SKIN_TONES[look.skin][1];
 const female=look.sex==='female',youth=1-THREE.MathUtils.smoothstep(look.age,14,21),seniority=THREE.MathUtils.smoothstep(look.age,52,80);
 const heightScale=(1-youth*.093-seniority*.058)*(female?.964:1);
 body.scale.x=female?.9:1;
 avatar.userData.appearance=look;
 const person=createPerson(look,(mesh,key)=>palette[key].push(mesh));
 if(person){avatar.userData.blenderModel=look.sex;body.scale.set(female?.765:.84,1,.878);}
 const torsoProfile=female?
 [[0,-.008],[.145,-.008],[.18,.004],[.181,.04],[.174,.075],[.166,.11],[.16,.17],[.174,.25],[.194,.329],[.19,.365],[.163,.397],[.112,.432],[.074,.445]]:
 [[0,-.008],[.145,-.008],[.174,.004],[.177,.04],[.169,.075],[.178,.11],[.185,.17],[.204,.27],[.213,.34],[.205,.38],[.178,.409],[.12,.44],[.079,.445]];
 const torso=dress(new THREE.Mesh(person?.shirt()??new THREE.LatheGeometry(torsoProfile.map(([r,y])=>new THREE.Vector2(r,y)),32),new THREE.MeshStandardMaterial({color:'#db9950',roughness:.92})),'top');
 torso.name='tailored-torso';torso.scale.z=person?1:.69;torso.material.vertexColors=!!person;torso.castShadow=true;torso.receiveShadow=true;body.add(torso);
 if(person)person.torso(body);
 else{
  for(const side of [-1,1]){
   const shoulder=S(body,side*(female?.144:.152),.354,.005,female?.088:.095,'#db9950',[1.16,.75,1.04],'top');
   shoulder.rotation.z=-side*.26;
  }
  S(body,0,-.015,0,.17,'#3c5c56',[1,.45,.7],'bottom').name='avatar-hips';
  C(body,0,.49,0,female?.054:.06,female?.067:.074,.15,skin);
 }
 const headPartsStart=body.children.length;
 const face=person?person.face(body,S):addAvatarFace(body,S,look);
 const hats={cap:new THREE.Group(),beanie:new THREE.Group(),wide:new THREE.Group()};
 for(const [name,hat] of Object.entries(hats)){hat.name='hat-'+name;body.add(hat);}
 S(hats.cap,0,.865,.005,.18,'#648375',[1,.56,1],'hat');S(hats.cap,0,.84,-.15,.13,'#648375',[1.05,.10,.85],'hat');S(hats.cap,0,.966,.005,.018,'#648375',[1,.55,1],'hat');
 S(hats.beanie,0,.88,.005,.18,'#648375',[1,.75,1],'hat');C(hats.beanie,0,.85,0,.182,.182,.065,'#648375','hat');S(hats.beanie,0,1.02,0,.055,'#eee1bf');
 C(hats.wide,0,.88,.005,.14,.17,.15,'#648375','hat');C(hats.wide,0,.82,0,.28,.28,.035,'#648375','hat',20);
 const head=new THREE.Group();head.name='avatar-head';head.position.y=.49;
 const puff=hats.beanie.children.at(-1);
 const animalHats={};
 for(const name of ['fox','panda','bunny','frog','bear']){
  const group=new THREE.Group();animalHats[name]=group;group.name=name+'-ears';hats.beanie.add(group);
  for(const side of [-1,1]){
   if(name==='fox'){
    const ear=C(group,side*.124,.981,0,.007,.075,.145,'#ed5e26',null,12);ear.rotation.z=-side*.23;ear.scale.z=.66;
    const inside=C(group,side*.124,.981,-.021,.002,.052,.102,'#fff0cb',null,12);inside.rotation.z=-side*.23;inside.scale.z=.52;
   }else if(name==='bunny'){
    for(const [z,w,h,col] of [[0,.052,.145,'#b79af6'],[-.028,.03,.108,'#ffd1ca']]){
     const ear=S(group,side*.09,1.058,z,1,col,[w,h,.034]);ear.rotation.z=-side*.25;
    }
   }else if(name==='frog'){
    S(group,side*.093,.985,-.045,.062,'#a6d841');S(group,side*.093,.993,-.081,.041,'#fffce4');S(group,side*.093,.996,-.107,.023,'#1a3e49');
   }else{
    S(group,side*.137,.974,0,.069,name==='panda'?'#243146':'#aa5935',[1,1,.6]);
    S(group,side*.137,.974,-.031,.039,name==='panda'?'#536378':'#fcc098',[1,1,.5]);
   }
  }
 }
 head.scale.set(1.13+youth*.078,1.04+youth*.063,1.05+youth*.062);
 head.scale.x/=body.scale.x;
 if(person){head.scale.set((.638+.057*youth)/body.scale.x,.647+.059*youth,(.681+.041*youth)/body.scale.z);head.position.y=.484;}
 for(const part of body.children.slice(headPartsStart)){head.add(part);part.position.y-=.49;}body.add(head);
 const backpack=new THREE.Group();backpack.name='backpack';body.add(backpack);
 if(person)person.backpack(backpack);
 else{
  B(backpack,0,.21,.19,.29,.35,.15,'#587b69');B(backpack,0,.16,.275,.22,.19,.045,'#4e705e');B(backpack,0,.23,.301,.18,.012,.008,'#d2b17c');
  for(const x of [-.115,.115])B(backpack,x,.3,-.14,.045,.28,.025,'#c27d3a');
 }
 const {hood,fit:fitHood}=makeHoodie(body,dress,torsoProfile);
 const coat=C(body,0,-.04,0,.192,.222,.3,'#db9950','top',32);coat.scale.z=.72;coat.name='coat-hem';const coatScaleY=coat.scale.y;
 // Shape the pleats in the garment itself so that they follow sitting and resting poses.
 const tiers=[[0,-.17],[.289,-.17],[.289,-.156],[.269,-.105],[.237,-.024],[.19,.101],[.182,.17]];
 const fabricShape=new THREE.LatheGeometry(tiers.map(p=>new THREE.Vector2(...p)),72);
 const coords=fabricShape.attributes.position;
 for(let i=0;i<coords.count;i++){
  const angle=Math.atan2(coords.getX(i),coords.getZ(i)),drop=THREE.MathUtils.clamp((.17-coords.getY(i))/.34,0,1);
  const pleat=1+.068*Math.cos(12*angle)*drop**1.42;
  coords.setXYZ(i,coords.getX(i)*pleat,coords.getY(i),coords.getZ(i)*pleat*.88);
 }
 fabricShape.computeVertexNormals();
 const skirt=dress(new THREE.Mesh(fabricShape,new THREE.MeshStandardMaterial({roughness:.9})),'top');
 skirt.name='dress-skirt';skirt.position.y=-.075;skirt.castShadow=skirt.receiveShadow=true;body.add(skirt);
 const fabric=createFabric(THREE,torso,skirt);
 const sash=new THREE.Group();body.add(sash);const belt=C(sash,0,.088,0,.19,.197,.047,'#fff0cc','accent');belt.scale.z=.8;
 for(const side of [-1,1])S(sash,side*.039,.09,-.156,.04,'#fff0cc',[1.25,.91,.61],'accent');
 S(sash,0,.09,-.167,.022,'#ffe3af');
 const zipCurve=new THREE.CatmullRomCurve3(torsoProfile.slice(3,-1).map(([r,y])=>new THREE.Vector3(0,y,-r*.69-.003)));
 const zipper=new THREE.Mesh(new THREE.TubeGeometry(zipCurve,32,.0045,8,false),new THREE.MeshStandardMaterial({color:'#eee6d5'}));body.add(zipper);
 const collar=new THREE.Group();collar.name='shirt-collar';body.add(collar);
 for(const side of [-1,1]){const flap=B(collar,side*.057,.421,-.072,.066,.078,.025,'#db9950','top');flap.rotation.z=side*.35;flap.rotation.x=-.15;}
 const neckRib=C(body,0,.441,0,.082,.095,.035,'#db9950','top');neckRib.name='knit-neckline';neckRib.scale.z=.87;
 const hem=C(body,0,.014,0,.177,.178,.024,'#db9950','top');hem.name='shirt-hem';hem.scale.z=.69;
 const lapels=new THREE.Group();body.add(lapels);B(lapels,0,.34,-.14,.14,.20,.017,'#eee6d5');
 for(const side of [-1,1]){const l=B(lapels,side*.07,.3,-.155,.06,.21,.015,'#db9950','top');l.rotation.z=-side*.36;const bow=B(lapels,side*.035,.40,-.16,.065,.035,.035,'#a16659','accent');bow.rotation.z=side*.2;}
 const straps=new THREE.Group();body.add(straps);B(straps,0,.10,-.14,.29,.24,.035,'#3c5c56','bottom');for(const x of [-.115,.115])B(straps,x,.32,-.145,.055,.29,.025,'#3c5c56','bottom');
 const trim=new THREE.Group();body.add(trim);
 for(const side of [-1,1])S(trim,side*.165,.201,-.074,.012,'#eee6d5',[.98,13,.88],'accent');
 const pajamaDetails=new THREE.Group();body.add(pajamaDetails);for(const y of [.12,.22,.32])S(pajamaDetails,0,y,-.139,.012,'#f4e6c8');B(pajamaDetails,.10,.27,-.14,.09,.085,.018,'#eee6d5','accent');
 const scarf=new THREE.Group();body.add(scarf);C(scarf,0,.48,0,.115,.115,.075,'#c78c66','accent');B(scarf,.10,.33,-.15,.09,.30,.05,'#c78c66','accent');
 const seams=[],folds=[];
 for(const side of [-1,1]){
  for(const [x,y,w,h] of [[side*.11,.13,.075,.008],[side*.145,.095,.008,.075]]){
   const seam=B(body,x,y,-Math.sqrt(.169**2-x*x)*.69-.005,w,h,.008,'#b98a58');seam.material=seam.material.clone();seam.userData.ownedMaterial=true;seams.push(seam);
  }
  for(const [x,y,length,tilt] of [[side*.125,.085,.072,side*.20],[side*.148,.156,.052,-side*.23],[side*.18,.307,.045,side*.36]]){
   const fold=S(body,x,y,-.104,.02,'#db9950',[length/.04,.16,.23],'top');fold.rotation.z=tilt;folds.push(fold);
  }
 }
 const arms=[],legs=[];
 const shoulders=new THREE.Group();
 shoulders.matrixAutoUpdate=false;body.add(shoulders);
 for(const side of [-1,1]){
  const arm=new THREE.Group();arm.name=side<0?'left-arm':'right-arm';arm.position.set(side*(female?.217:.226),.345,0);shoulders.add(arm);
  if(female)arm.scale.set(.91,1,.91);
  if(person)arm.position.x-=side*.012;
  if(person){person.limbs({arm,rig,side,arms,legs});continue;}
  S(arm,0,-.006,0,.078,'#db9950',[1,.94,1],'top');
  S(arm,0,-.095,0,.066,skin,[1,1.75,.97]);const sleeve=C(arm,0,-.095,0,.077,.068,.20,'#db9950','top');
  const elbow=new THREE.Group();elbow.name=side<0?'left-elbow':'right-elbow';elbow.position.y=-.22;arm.add(elbow);S(elbow,0,0,0,.054,skin,[1,1,.95]);C(elbow,0,-.085,0,.056,.043,.18,skin);const cuff=C(elbow,0,-.075,0,.065,.055,.17,'#db9950','top');
  const wrist=C(elbow,0,-.15,0,.06,.052,.043,'#db9950','accent');wrist.name=side<0?'left-cuff':'right-cuff';
  const bands=new THREE.Group();arm.add(bands);
  for(const [height,thickness] of [[-.12,.022],[-.09,.009]])C(bands,0,height,0,.076,.075,thickness,'#ffe7bf','accent');
  S(elbow,0,-.205,0,.052,skin,[.8,1,.7]);
  for(let finger=0;finger<4;finger++){const x=(finger-1.5)*.018;S(elbow,x,-.259+(finger===0||finger===3?.006:0),-.005,.009,skin,[1,2.8,.9]);}
  const thumb=S(elbow,side*.043,-.22,-.02,.027,skin,[.6,1,.65]);thumb.rotation.z=side*.4;
  const joint=S(elbow,0,.011,0,.066,'#db9950',[1,1.09,1],'top');
  const puffSleeve=S(arm,0,-.042,0,.093,'#db9950',[1,1.18,1],'top');
  const ribbon=C(arm,0,-.124,0,.079,.073,.02,'#fff0cc','accent');
  arms.push({arm,elbow,sleeve,cuff,wrist,joint,bands,puffSleeve,ribbon,sleeveScaleY:sleeve.scale.y});
  const leg=new THREE.Group();leg.name=side<0?'left-thigh':'right-thigh';leg.position.set(side*.10,0,0);rig.add(leg);const thigh=C(leg,0,-.115,0,.084,.071,.23,'#3c5c56','bottom');thigh.scale.z=1.12;
  const knee=new THREE.Group();knee.name=side<0?'left-knee':'right-knee';knee.position.y=-.23;leg.add(knee);S(knee,0,0,-.005,.066,skin,[.95,1,1.1]);C(knee,0,-.11,0,.064,.052,.22,skin);const trouser=C(knee,0,-.105,0,.074,.064,.22,'#3c5c56','bottom');trouser.scale.z=1.12;
  const boot=C(knee,0,-.185,-.012,.08,.079,.11,'#e9d9bd','shoes');
  S(knee,0,-.265,-.055,.10,'#e9d9bd',[.9,.6,1.45],'shoes');
  S(knee,0,-.311,-.054,.1,'#736449',[.81,.216,1.34]);
  S(knee,0,-.28,-.121,.064,'#e9d9bd',[1.25,.55,1.05],'shoes');
  const lace=new THREE.Group();knee.add(lace);
  S(lace,0,-.303,-.06,.1,'#fff3d9',[.89,.236,1.42]);
  for(const z of [-.128,-.107,-.086]){
   const knot=B(lace,0,-.215,z,.096,.011,.012,'#fff6df');
   knot.rotation.y=side*(z===-.107?-.14:.14);
  }
  for(const z of [-.04,-.008]){const line=B(lace,side*.09,-.262,z,.01,.052,.015,'#fff6df','accent');line.rotation.x=.48;}
  legs.push({leg,knee,trouser,boot,lace});
 }
 const stride=person?createStride({legs,arms,body,rig,head,heightScale,seniority}):null;
 const held=new THREE.Group();held.name='held-item';held.position.set(.005,-.225,-.025);arms[1].elbow.add(held);
 const helmet=new THREE.Group(),vest=new THREE.Group(),prize=new THREE.Group();
 head.add(helmet);body.add(vest);held.add(prize);
 helmet.name='reward-helmet';vest.name='reward-vest';prize.name='arcade-prize';
 // Rotate each collectible about the centre of its coloured body.
 prize.position.z=-.05;
 helmet.visible=vest.visible=prize.visible=false;
 let gear={kind:0},gearBuilt=false;
 function setGear(next={}){
  const kind=equipment[next?.kind-1]?next.kind:0;
  if(kind===gear.kind&&!!next?.vest===!!gear.vest&&!!next?.helmet===!!gear.helmet)return;
  if(!gearBuilt){
   gearBuilt=true;
   S(helmet,0,.367,0,.202,'#92935b',[1,.82,1.04]);
   C(helmet,0,.353,0,.205,.214,.044,'#555d37',null,24);
   S(helmet,0,.366,-.133,.144,'#747a48',[1.29,.11,.88]);
   S(helmet,0,.424,-.185,.047,'#d7c788',[1,1,.4]);
   S(vest,0,.21,0,.23,'#777d48',[1,.86,.81]);
   for(const side of [-1,1]){
    B(vest,side*.133,.355,-.09,.083,.157,.14,'#5a633b');
    B(vest,side*.093,.182,-.172,.139,.136,.052,'#9c995e');
    B(vest,side*.093,.218,-.204,.105,.023,.012,'#d0bf7a');
   }
   B(vest,0,.071,-.137,.345,.057,.06,'#464e32');
   B(vest,0,.216,.15,.36,.275,.092,'#656b3f');
   B(vest,0,.214,.201,.28,.167,.025,'#919359');
   for(const x of [-1,1]){
    B(vest,x*.132,.335,.122,.072,.183,.091,'#7e8250');
    B(vest,x*.054,.217,.222,.125,.033,.019,'#c0b675').rotation.z=x*.42;
   }
   B(vest,0,.10,.191,.35,.043,.018,'#474c33');
   for(let kind=1;kind<=equipment.length;kind++)prize.add(arcadeModel(kind));
  }
  gear={kind,vest:!!next?.vest,helmet:!!next?.helmet};
  prize.quaternion.identity();
  vest.visible=gear.vest;helmet.visible=gear.helmet;
  prize.visible=!!kind;prize.children.forEach((item,i)=>item.visible=i+1===kind);
  updateAccessories(getOutfit(avatar.userData.outfit,look.sex));
  setHeldItem(heldItem);
 }
 const heldItems={};
 for(const type of ['apple','sandwich','milk','carrot','hotdog','steak','sausage','sausages','cola','sprite','book','fishingrod','fish',...GADGETS.map(item=>item.id)]){heldItems[type]=new THREE.Group();heldItems[type].name='held-'+type;heldItems[type].visible=false;held.add(heldItems[type]);}
 S(heldItems.apple,0,-.015,-.025,.078,'#c9644e',[1,1.05,1]);C(heldItems.apple,0,.062,-.025,.009,.009,.04,'#70543e');S(heldItems.apple,.023,.065,-.025,.025,'#7c9c60',[1,.3,.6]);
 for(const [y,c,h] of [[-.045,'#d7a66c',.035],[-.022,'#87a46e',.012],[-.01,'#e5be71',.015],[.018,'#e9ca94',.035]])B(heldItems.sandwich,0,y,-.035,.16,h,.13,c);
 B(heldItems.milk,0,0,-.025,.095,.17,.085,'#ece8d7');B(heldItems.milk,0,.015,-.07,.085,.065,.009,'#85b0bd');B(heldItems.milk,0,.10,-.025,.09,.035,.07,'#85b0bd');
 const carrot=C(heldItems.carrot,0,-.035,0,.04,.009,.17,'#dd8c48');carrot.rotation.z=-.35;for(const x of [-.02,0,.02]){const leaf=B(heldItems.carrot,x,.075,0,.018,.08,.025,'#78a064');leaf.rotation.z=-x*10;}
 const foodStroke=(parent,points,radius,color)=>{
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,24,radius,6,false),new THREE.MeshStandardMaterial({color,roughness:.65}));
  mesh.castShadow=true;parent.add(mesh);return mesh;
 };
 const fishingrod=heldItems.fishingrod;
 foodStroke(fishingrod,[[0,.075,.12],[0,0,0],[0,-.20,-.32],[0,-.43,-.67],[0,-.69,-1.05],[0,-.78,-1.20]],.009,'#536560');
 foodStroke(fishingrod,[[0,.075,.12],[0,0,0],[0,-.07,-.11]],.022,'#b99563');
 const reel=C(fishingrod,.037,-.05,-.07,.047,.047,.043,'#627b78',null,24);reel.rotation.z=Math.PI/2;
 const spool=C(fishingrod,.062,-.05,-.07,.028,.028,.010,'#d0cab5',null,24);spool.rotation.z=Math.PI/2;
 foodStroke(fishingrod,[[.065,-.05,-.07],[.095,-.05,-.07],[.095,-.095,-.07]],.006,'#c4b797');
 S(fishingrod,.095,-.105,-.07,.014,'#354b43',[1,1.4,1]);
 for(const [y,z] of [[-.22,-.35],[-.43,-.67],[-.63,-.97],[-.78,-1.20]]){
  const guide=new THREE.Mesh(new THREE.TorusGeometry(.017,.003,5,12),new THREE.MeshStandardMaterial({color:'#b8c8bd',metalness:.6,roughness:.35}));guide.position.set(0,y+.014,z-.005);guide.rotation.x=-.58;fishingrod.add(guide);
 }
 const rodTip=new THREE.Object3D();rodTip.name='fishing-rod-tip';rodTip.position.set(0,-.766,-1.205);fishingrod.add(rodTip);
 const caughtFish=heldItems.fish;
 if(!addTrout(caughtFish)){
 S(caughtFish,0,-.07,-.025,.095,'#7faaa3',[.48,1.25,.70]);S(caughtFish,0,-.065,-.066,.065,'#d0d7b4',[.57,1.20,.29]);
 for(const side of [-1,1]){
  const tail=S(caughtFish,side*.027,-.19,-.025,.040,'#6e958e',[.95,1.15,.35]);tail.rotation.z=-side*.55;
  S(caughtFish,side*.041,-.025,-.041,.011,'#e6dcad',[.4,1,1]);S(caughtFish,side*.045,-.025,-.044,.006,'#253c39',[.4,1,1]);
  const fin=S(caughtFish,side*.046,-.08,-.015,.035,'#7f9f8c',[.20,1,.70]);fin.rotation.z=side*.55;
 }
 const dorsal=S(caughtFish,0,-.08,.037,.045,'#567c73',[.18,1.25,.55]);dorsal.rotation.x=-.2;
 }
 const hotdog=heldItems.hotdog;
 for(const x of [-.037,.037]){
  S(hotdog,x,-.008,-.035,.05,'#c99151',[.72,.75,2.45]);S(hotdog,x,.01,-.035,.046,'#edc580',[.78,.68,2.5]);
  for(const z of [-.10,-.04,.02]){const sesame=B(hotdog,x,.042,z,.013,.004,.005,'#f7e0a7');sesame.rotation.y=x<0?.4:-.3;}
 }
 const hotdogSausage=C(hotdog,0,.027,-.035,.028,.028,.215,'#bb654b');hotdogSausage.rotation.x=Math.PI/2;
 for(const z of [-.142,.072])S(hotdog,0,.027,z,.028,'#bb654b',[1,1,.8]);
 for(const [offset,color] of [[-.009,'#bb3f33'],[.009,'#e8bd49']])foodStroke(hotdog,Array.from({length:8},(_,i)=>[offset+(i%2?.010:-.010),.054,-.125+i*.026]),.0045,color);
 const steak=heldItems.steak;
 C(steak,0,-.025,-.035,.145,.135,.014,'#eee3cd',null,24);C(steak,0,-.016,-.035,.13,.13,.005,'#f6efdf',null,24);
 S(steak,0,.008,-.035,.106,'#c3956d',[1.2,.25,.82]);S(steak,-.008,.019,-.03,.10,'#8e5941',[1.19,.26,.81]);S(steak,.065,.022,-.08,.055,'#9c6447',[.85,.42,.92]);
 for(const z of [-.08,-.04,0]){const mark=B(steak,-.01,.043,z,.145,.005,.009,'#594333');mark.rotation.y=-.35;}
 for(const [x,z] of [[-.068,-.062],[-.015,-.092],[.045,-.024]])S(steak,x,.046,z,.012,'#ba8860',[1,.2,.5]);
 const sausage=heldItems.sausage;
 const salami=C(sausage,-.02,.012,-.018,.055,.055,.14,'#a95b49',null,16);salami.rotation.x=Math.PI/2;
 S(sausage,-.02,.012,.054,.053,'#9d5645',[1,1,.45]);
 const cutSalami=C(sausage,-.02,.012,-.091,.051,.051,.008,'#d08d7c',null,16);cutSalami.rotation.x=Math.PI/2;
 for(const [x,y] of [[-.042,.026],[-.004,.042],[-.027,-.012],[.009,.004],[-.047,-.008]])S(sausage,x,y,-.097,.007,'#f0ceac',[1,.7,.3]);
 for(const [x,z] of [[.054,-.075],[.075,-.040]]){
  C(sausage,x,-.025,z,.044,.044,.009,'#a95b49',null,16);C(sausage,x,-.019,z,.039,.039,.004,'#d08d7c',null,16);
  for(const [dx,dz] of [[-.013,-.01],[.013,.013],[.009,-.02]])S(sausage,x+dx,-.015,z+dz,.005,'#f0ceac',[1,.3,1]);
 }
 const sausages=heldItems.sausages;
 for(const x of [-.036,.036]){
  const link=C(sausages,x,0,-.03,.026,.026,.16,'#bd7855');link.rotation.x=Math.PI/2;
  for(const z of [-.11,.05]){S(sausages,x,0,z,.026,'#bd7855',[1,1,.85]);const tie=C(sausages,x,0,z+(z<0?-.024:.024),.010,.007,.012,'#a86548');tie.rotation.x=Math.PI/2;}
  for(const z of [-.075,-.02,.035]){const sear=B(sausages,x,.025,z,.030,.003,.004,'#925b40');sear.rotation.y=.35;}
 }
 for(const [type,color] of [['cola','#bc483a'],['sprite','#499166']]){
  const drink=heldItems[type];C(drink,0,.02,-.025,.047,.047,.155,color,null,24);
  for(const y of [-.060,.100])C(drink,0,y,-.025,.047,.047,.008,'#c3ccc4',null,24);
  C(drink,0,.105,-.025,.042,.042,.003,'#dce1d7',null,24);
  S(drink,0,.108,-.045,.012,'#5c6861',[.8,.1,1.15]);
  const tab=new THREE.Mesh(new THREE.TorusGeometry(.010,.0025,6,12),new THREE.MeshStandardMaterial({color:'#a8b5af',metalness:.6,roughness:.35}));tab.position.set(0,.111,-.019);tab.rotation.x=Math.PI/2;drink.add(tab);
  if(type==='cola'){
   foodStroke(drink,[[-.035,-.017,-.058],[-.020,-.010,-.068],[0,-.007,-.074],[.020,.001,-.068],[.035,.014,-.058]],.007,'#f4e9d7');
   foodStroke(drink,[[-.030,.041,-.062],[-.010,.051,-.073],[.010,.041,-.073],[.030,.048,-.062]],.004,'#f4e9d7');
  }else{
   const stripe=B(drink,0,.024,-.073,.065,.018,.005,'#f5ecce');stripe.rotation.z=-.23;
   S(drink,.008,.061,-.071,.022,'#ead47b',[1.2,.75,.25]);S(drink,-.015,-.019,-.073,.018,'#b9cc74',[1.05,.85,.25]);
   for(const angle of [0,Math.PI/3,-Math.PI/3]){const pulp=B(drink,.008,.061,-.078,.031,.002,.002,'#fff1b5');pulp.rotation.z=angle;}
  }
 }
 B(heldItems.book,0,-.015,-.035,.22,.27,.055,'#8a667a');B(heldItems.book,.006,-.015,-.067,.19,.24,.015,'#f1e5c9');B(heldItems.book,0,.025,-.079,.12,.012,.006,'#c9b184');B(heldItems.book,0,-.005,-.079,.14,.008,.006,'#b9aa8c');heldItems.book.rotation.x=-.15;
 for(const {id} of GADGETS){
  const gadget=addGadgetVisual(id,{THREE,parent:heldItems[id],box,blob,cylinder});
  gadget.rotation.x=id==='headphones'?Math.PI/2:-.70;
  gadget.position.set(0,id==='tablet'?.01:0,id==='headphones'?-.02:-.045);
 }
 const ring=new THREE.Mesh(new THREE.RingGeometry(.24,.28,32),new THREE.MeshBasicMaterial({color:'#f5d999',transparent:true,opacity:.65,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.025;avatar.add(ring);
 ring.name='player-marker';
 let pose=null,heldItem=null,gesture=null,lastJumpHeight=0,landingTime=0;
 const gestureTypes=new Set(['eat','drink','reach','pet','play','read','fish','wave','five','heart']);
 function clearGesture(){gesture=null;avatar.userData.gesture=null;}
 function playGesture(type,duration=1.5){
  if(!gestureTypes.has(type))return false;
  gesture={type,elapsed:0,duration:THREE.MathUtils.clamp(Number.isFinite(duration)?duration:1.5,.25,10)};
  avatar.userData.gesture=type;return true;
 }
 function updateAccessories(outfit){
  const hasHat=pose!=='lie'&&!!outfit.hat;
  for(const [style,hat] of Object.entries(hats))hat.visible=!gear.helmet&&hasHat&&outfit.hatStyle===style;
  face.style(hasHat||!!gear.helmet,pose==='lie',!pose&&!!outfit.backpack);
  backpack.visible=!pose&&!gear.vest&&!!outfit.backpack;
  fitHood(backpack.visible,pose==='lie');
 }
 function setOutfit(id){
  const outfit=getOutfit(id,look.sex);avatar.userData.outfit=outfit.id;
  for(const key of Object.keys(palette))for(const mesh of palette[key])mesh.material.color.set(outfit[key]||outfit.accent||'#f3dfb7');
  for(const seam of seams)seam.material.color.set(outfit.top).multiplyScalar(.74);
  for(const fold of folds){
   fold.material.color.set(outfit.top).multiplyScalar(.93);
   fold.visible=!person&&!['dress','hoodie'].includes(outfit.style);
  }
  updateAccessories(outfit);
  hood.visible=outfit.style==='hoodie';coat.visible=outfit.style==='coat';skirt.visible=outfit.style==='dress';
  fabric(outfit);sash.visible=skirt.visible;
  for(const [name,group] of Object.entries(animalHats))group.visible=outfit.mascot===name;
  puff.visible=!outfit.mascot;
  zipper.visible=['jacket','coat'].includes(outfit.style)&&!outfit.mascot;lapels.visible=outfit.style==='suit';straps.visible=outfit.style==='overalls';trim.visible=outfit.style==='sport';pajamaDetails.visible=outfit.style==='pajamas';scarf.visible=!!outfit.scarf;
  for(const m of seams)m.visible=zipper.visible;
  for(const a of arms)a.bands.visible=['sport','hoodie','tee','stripes','jacket','sweater'].includes(outfit.style);
  collar.visible=['jacket','coat','suit','pajamas'].includes(outfit.style);neckRib.visible=!collar.visible&&!hood.visible;
  if(outfit.scarf)scarf.traverse(part=>{if(part.isMesh)part.material.color.set(outfit.scarf);});
  const shortSleeves=['tee','sport','dress','overalls'].includes(outfit.style);
  for(const a of arms){
   a.puffSleeve.visible=a.ribbon.visible=skirt.visible;
   a.cuff.visible=a.wrist.visible=!shortSleeves;
   if(person)a.upper.visible=a.lower.visible=a.sleeve.visible=shortSleeves;else a.joint.visible=!shortSleeves;
   a.sleeve.scale.y=a.sleeveScaleY*(shortSleeves?.69:1);
  }
  for(const l of legs){l.trouser.visible=!outfit.shorts;if(person)l.shorts.visible=l.calf.visible=!!outfit.shorts;l.boot.visible=outfit.shoeStyle==='boots';l.lace.visible=outfit.shoeStyle==='sneakers';}
  return outfit.id;
 }
 function setPose(next){
  pose=['sit','lie'].includes(next)?next:null;avatar.userData.pose=pose;ring.visible=!pose;
  if(pose){lastJumpHeight=0;landingTime=0;}
  updateAccessories(getOutfit(avatar.userData.outfit,look.sex));
 }
 function setHeldItem(type){heldItem=Object.hasOwn(heldItems,type)?type:null;for(const [name,item] of Object.entries(heldItems))item.visible=name===heldItem;avatar.userData.heldItem=heldItem;}
 // Both hands use the same local coordinates on the upper body, so the
 // contact points stay together during a walk or a turn in the passenger seat.
 const carryRotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2);
 function reach(part,x,down,forward){
  const side=x-part.arm.position.x,flat=Math.hypot(side,forward);
  const upper=person?.263:.22,lower=.205;
  const bend=Math.acos(THREE.MathUtils.clamp((flat*flat+down*down-upper*upper-lower*lower)/(2*upper*lower),-1,1));
  const lift=Math.atan2(flat,down)-Math.atan2(lower*Math.sin(bend),upper+lower*Math.cos(bend));
  part.arm.rotation.set(lift,Math.atan2(-side,forward),0,'YXZ');
  part.elbow.rotation.x=bend;
 }
 function carry(player,riding){
  const passenger=riding&&player.passenger;
  const lift=!riding&&player.arcadeDirection;
  const slope=lift?THREE.MathUtils.clamp(player.arcadeDirection[1],-.65,.57):0;
  const offset=Number.isFinite(player.aim)?player.aim-player.facing:0;
  const turn=Math.atan2(Math.sin(offset),Math.cos(offset));
  if(passenger){
   const bike=riding==='bike';
   const swivel=bike?(turn<0?-1:1)*Math.max(.88,Math.abs(turn)):turn;
   body.rotation.y=THREE.MathUtils.clamp(swivel,-1.35,1.35);
   head.rotation.y=THREE.MathUtils.clamp(turn-body.rotation.y,-.58,.58);
  }
  if(gear.kind===1){
   const aim=riding&&!passenger?THREE.MathUtils.clamp(turn,-.86,.38):0;
   arms[1].arm.rotation.set(riding?1.31:lift?1.62+slope*.92+.1*seniority:.98,lift?.18:aim,riding?.12:.035,'YXZ');
   arms[1].elbow.rotation.x=riding?.39:.58;
  }else{
   const drop=riding?.048:lift?-.118-.24*slope-.018*seniority:.105;
   reach(arms[1],lift?.067:.041,drop,.254);
   reach(arms[0],lift?(female?.034:.028):.004,drop-(female?.017:.03)-.08*slope,lift?.33:.365);
   held.quaternion.copy(arms[1].arm.quaternion).multiply(arms[1].elbow.quaternion).invert().multiply(carryRotation);
  }
 }
 const localForward=new THREE.Vector3(0,-1,0),localDirection=new THREE.Vector3(),inverse=new THREE.Matrix4();
 function prizePivot(out){
  if(!gear.kind||!held.visible||!prize.visible)return false;
  prize.getWorldPosition(out);
  return true;
 }
 function pointPrize(direction){
  held.updateWorldMatrix(true,false);
  localDirection.copy(direction).transformDirection(inverse.copy(held.matrixWorld).invert());
  prize.quaternion.setFromUnitVectors(localForward,localDirection);
 }
 function arcadeRay(){
  if(!gear.kind||!held.visible||!prize.visible)return null;
  const tip=prize.children[gear.kind-1].userData.tip;
  prize.updateWorldMatrix(true,false);
  const ray=new THREE.Ray();
  ray.origin.set(0,tip,0).applyMatrix4(prize.matrixWorld);
  ray.direction.copy(localForward).transformDirection(prize.matrixWorld);
  return ray;
 }
 function update(player,dt,moving,floorY=0){
  dt=Number.isFinite(dt)?Math.max(0,dt):0;
  const jumpHeight=!pose&&Number.isFinite(player.jumpHeight)?Math.max(0,player.jumpHeight):0;
  const jumpVelocity=Number.isFinite(player.jumpVelocity)?player.jumpVelocity:0;
  const airborne=jumpHeight>.001;
  if(!pose&&lastJumpHeight>.001&&!airborne)landingTime=.18;
  landingTime=Math.max(0,landingTime-dt);lastJumpHeight=jumpHeight;
  if(gesture){gesture.elapsed+=dt;if(gesture.elapsed>=gesture.duration)clearGesture();}
  avatar.position.set(player.x,floorY+(pose==='sit'&&player.riding?0:.015)+jumpHeight,player.z);
  const riding=pose==='sit'&&player.riding;
  // Vehicle facing is opposite the avatar's local forward axis.
  avatar.rotation.order='YXZ';
  avatar.rotation.x=riding?player.seatPitch||0:0;
  avatar.rotation.z=riding?-(player.seatBank||0):0;
  ring.position.y=.025-jumpHeight;
  const gliding=!!player.canopy;
  ring.visible=!pose&&!gliding;
  if(gliding&&!canopy){canopy=makeCanopy(THREE);avatar.add(canopy);}
  if(canopy){
   opening=gliding?Math.min(1,opening+dt*2.5):0;
   canopy.visible=gliding;canopy.position.y=heightScale*1.03;
   canopy.scale.set(opening,Math.sqrt(opening),opening);
  }
  const target=player.facing??player.yaw??0,delta=Math.atan2(Math.sin(target-avatar.rotation.y),Math.cos(target-avatar.rotation.y));avatar.rotation.y=pose?target:avatar.rotation.y+delta*Math.min(1,dt*13);
  face.animate(dt);
  const swing=moving&&!pose?Math.sin(player.bob)*(.59+.04*youth-.095*seniority):0;
  // The lowest point of the hips is .0915 units below the pivot. The top
  // of the seat, independent of floor height, is the origin of the pose.
  rig.scale.setScalar(heightScale*(pose==='lie'?.59:1));
  rig.position.set(0,pose==='lie'?.119*heightScale-.015:pose==='sit'?.096*heightScale-(riding?0:.015):.57*heightScale,pose==='lie'?-.227:0);
  rig.rotation.set(pose==='lie'?Math.PI/2:0,0,0);
  body.position.y=moving&&!pose?Math.abs(Math.sin(player.bob))*.018:Math.sin((player.bob||0)*.5)*.002;body.rotation.x=pose==='sit'?.045:moving&&!pose?.035:0;
  body.rotation.y=moving&&!pose?Math.sin(player.bob)*.035:0;body.rotation.z=moving&&!pose?Math.sin(player.bob)*.025:0;
  if(!pose)body.rotation.x-=.105*seniority;
  head.rotation.set(pose?0:.068*seniority,0,0);held.rotation.set(0,0,0);
  // Fabric folds over the bent legs instead of cutting through the cushion.
  skirt.rotation.x=pose==='sit'?Math.PI/2:0;skirt.position.set(0,pose==='sit'?.10:-.075,pose==='sit'?-.10:0);
  skirt.scale.set(pose==='sit'?.8:1,1,pose==='sit'?.32:pose==='lie'?.62:1);
  coat.scale.y=coatScaleY*(pose==='sit'?.5:1);coat.position.y=pose==='sit'?.06:-.04;
  for(let i=0;i<2;i++){
   arms[i].elbow.rotation.set(0,0,0);
   if(person)arms[i].hand.rotation.y=0;
   legs[i].leg.rotation.set(0,0,0,'XYZ');
   legs[i].knee.rotation.set(0,0,0,'XYZ');
   legs[i].leg.rotation.x=pose==='sit'?Math.PI/2:pose==='lie'?1.45:(i===0?swing:-swing);
   legs[i].knee.rotation.x=pose==='sit'?-Math.PI/2:pose==='lie'?-1.85:Math.max(0,(i===0?-swing:swing))*.3;
   arms[i].arm.rotation.set(pose==='sit'?.55:pose==='lie'?1.05:(i===0?-swing:swing)*.7,0,(i===0?-1:1)*(pose==='lie'?.12:.035),'XYZ');arms[i].elbow.rotation.x=pose==='sit'?.6:pose==='lie'?1.1:.1;
   if(pose==='sit'&&player.riding){
    const side=i===0?-1:1;
    if(player.riding==='bike'){
     body.rotation.x=player.passenger?-.03:-.16;head.rotation.x=player.passenger?0:.1;
     // Clear the engine on short rigs without scaling the motorcycle.
     legs[i].leg.rotation.set(1.55,-side*(.99+(1-heightScale)*1.14),0,'YXZ');
     legs[i].knee.rotation.set(-1.55,side*(.88+(1-heightScale)*1.14),0);
    }
    if(!player.passenger){
     // Solve shoulder and elbow angles for the grip, relative to the cushion.
     const bike=player.riding==='bike',plane=player.riding==='plane';
     const forward=(bike?.318:plane?.353:.399)/heightScale+.345*Math.sin(body.rotation.x);
     const down=.345*Math.cos(body.rotation.x)+.096-(bike?.255:plane?.293:.32)/heightScale;
     const upper=person?.263:.22,lower=.205,reach=Math.min(upper+lower,Math.hypot(forward,down));
     const elbow=Math.acos(THREE.MathUtils.clamp((reach*reach-upper*upper-lower*lower)/(2*upper*lower),-1,1));
     arms[i].arm.rotation.x=Math.atan2(forward,down)-Math.atan2(lower*Math.sin(elbow),upper+lower*Math.cos(elbow))-body.rotation.x;
     arms[i].arm.rotation.z=side*(bike?.08:-.24);
     arms[i].elbow.rotation.x=elbow;
    }
   }else legs[i].leg.rotation.z=0;
   if(airborne){legs[i].leg.rotation.x=.16;legs[i].knee.rotation.x=jumpVelocity>0?-.62:-.30;arms[i].arm.rotation.z=(i===0?-1:1)*.18;}
   else if(landingTime&&!pose){const soften=Math.sin(landingTime/.18*Math.PI);legs[i].leg.rotation.x+=.16*soften;legs[i].knee.rotation.x-=.32*soften;}
  }
  if(landingTime&&!pose)rig.position.y-=Math.sin(landingTime/.18*Math.PI)*.035;
  stride?.({player,dt,moving,pose,airborne,jumpHeight,jumpVelocity,turn:delta,gliding,landingTime,aiming:!!gear.kind,heldItem});
  if(gliding)for(let i=0;i<2;i++){
   arms[i].arm.rotation.set(.15,0,(i===0?-1:1)*2.65);arms[i].elbow.rotation.x=.48;
   legs[i].leg.rotation.x=.46+i*.12;legs[i].knee.rotation.x=-.71;
  }
  const carrying=pose!=='lie'&&!gliding&&!gesture&&heldItem!=='fishingrod'&&canFireFrom(gear.kind,riding,player.passenger);
  held.visible=pose!=='lie'&&!gliding&&(!riding||carrying);
  prize.visible=carrying;
  if(heldItem)heldItems[heldItem].visible=!carrying&&!riding;
  if(carrying){
   carry(player,riding);
   if(player.arcadeDirection)pointPrize(localDirection.fromArray(player.arcadeDirection));
   else prize.quaternion.identity();
  }
  else if(heldItem&&held.visible){
   arms[1].arm.rotation.x=.48;
   arms[1].elbow.rotation.x=heldItem==='book'||heldItem==='tablet'?1.15:.85;
  }
  if(gesture&&pose!=='lie'){
   const t=gesture.elapsed,fade=Math.min(1,t/.18,(gesture.duration-t)/.22),weight=THREE.MathUtils.smoothstep(fade,0,1);
   const blend=(current,target)=>THREE.MathUtils.lerp(current,target,weight);
   const arm=(i,x,y,z,elbow)=>{const part=arms[i];part.arm.rotation.x=blend(part.arm.rotation.x,x);part.arm.rotation.y=blend(part.arm.rotation.y,y);part.arm.rotation.z=blend(part.arm.rotation.z,z);part.elbow.rotation.x=blend(part.elbow.rotation.x,elbow);};
   if(gesture.type==='wave'){
    if(person){
     arm(1,.17,.04,1.44+.06*Math.sin(t*5),.37);
     arms[1].elbow.rotation.z=(1.58+.426*Math.sin(t*10))*weight;
     arms[1].hand.rotation.y=1.193*weight;
     body.rotation.y-=.148*weight;
    }else arm(1,.28,0,2.25+.32*Math.sin(t*12),.55);
    head.rotation.z=.10*weight;
   }else if(gesture.type==='five'){
    arm(1,1.93,.22,.12,.36);
    body.rotation.y=.16*weight;
   }else if(gesture.type==='heart'){
    for(let i=0;i<2;i++)arm(i,.85,i===0?-.85:.85,(i===0?-1:1)*.13,1.4);
   }else if(gesture.type==='eat'){
    const bite=Math.sin(t*9)*.045;arm(1,1.80+bite,.75,-.12,1.35);
    head.rotation.x=-.12*weight;head.rotation.z=Math.sin(t*9)*.025*weight;held.rotation.x=-.35*weight;
   }else if(gesture.type==='drink'){
    arm(1,1.95,.70,-.10,1.20);head.rotation.x=(.15+Math.sin(t*4)*.025)*weight;held.rotation.x=-.72*weight;
   }else if(gesture.type==='reach'){
    arm(1,1.32,.16,-.05,.20);body.rotation.y=blend(body.rotation.y,-.08);head.rotation.x=-.07*weight;
   }else if(gesture.type==='pet'){
    const stroke=Math.sin(t*7);arm(1,.42+stroke*.10,.15,-.05,.24+stroke*.12);
    body.rotation.x=blend(body.rotation.x,pose==='sit'?-.22:-.48);head.rotation.x=-.14*weight;
    if(!pose&&!airborne){rig.position.y-=.035*weight;for(const leg of legs){leg.leg.rotation.x-=.10*weight;leg.knee.rotation.x+=.20*weight;}}
   }else if(gesture.type==='play'){
    for(let i=0;i<2;i++){const tap=Math.sin(t*12+i*Math.PI);arm(i,.70+tap*.025,i===0?-.36:.36,i===0?.10:-.10,1.03+tap*.07);}
    head.rotation.x=-.12*weight;body.rotation.z=blend(body.rotation.z,Math.sin(t*2)*.02);
   }else if(gesture.type==='read'){
    arm(0,.82,-.32,.10,1.28);arm(1,.82,.32,-.10,1.28);
    head.rotation.x=(-.20+Math.sin(t*1.8)*.02)*weight;held.rotation.y=Math.sin(t*1.4)*.025*weight;
   }else if(gesture.type==='fish'){
    const reel=Math.sin(t*6);arm(1,.80+Math.sin(t*1.8)*.018,.16,-.08,.55);arm(0,.91,-.64,.12,1.07+reel*.10);
    head.rotation.x=(-.08+Math.sin(t*1.3)*.018)*weight;body.rotation.y=blend(body.rotation.y,-.05);held.rotation.x=Math.sin(t*2)*.018*weight;
   }
  }
 }
 setOutfit(DEFAULT_OUTFIT);setPose(null);setHeldItem(null);clearGesture();
 // Small trim, fingers and facial details still receive light but need
 // not cast separate, unstable shadows only a couple of texels wide.
 avatar.traverse(mesh=>{
  if(!mesh.isMesh||!mesh.castShadow)return;
  if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
  if(mesh.geometry.boundingSphere.radius*mesh.scale.length()/Math.sqrt(3)<.045)mesh.castShadow=false;
 });
 // In first person draw the same animated hands and prop as other players see.
 let armsOnly=false,passengerView=false;
 // Keep the actual seated forearms in the camera frame, even when looking
 // back. The same prop and pivot drive the spark and the visible motion.
 const seatFrame=new THREE.Matrix4().makeScale(body.scale.x*heightScale,heightScale,heightScale);
 seatFrame.setPosition(.03*heightScale,-.53*heightScale,-.055*heightScale);
 function setView(playing,first,riding,passengerCamera=null){
  const seatView=passengerCamera&&(riding==='car'||riding==='bike');
  const showArms=!!(playing&&first&&(!riding||seatView)&&prize.visible&&held.visible&&gear.kind);
  if(showArms&&seatView){
   body.updateWorldMatrix(true,false);
   shoulders.matrix.copy(body.matrixWorld).invert().multiply(passengerCamera.matrixWorld).multiply(seatFrame);
   shoulders.matrixWorldNeedsUpdate=true;
   passengerView=true;
  }else if(passengerView){
   shoulders.matrix.identity();shoulders.matrixWorldNeedsUpdate=true;passengerView=false;
  }
  avatar.visible=playing&&(!first||showArms);
  if(showArms===armsOnly)return;
  armsOnly=showArms;
  avatar.traverse(node=>{if(node.isMesh)node.layers.mask=armsOnly?0:1;});
  if(armsOnly&&person)for(const {cuff} of arms)cuff.layers.mask=1;
  if(armsOnly)for(const {elbow} of arms)elbow.traverse(node=>{if(node.isMesh)node.layers.mask=1;});
 }
 const handPosition=new THREE.Vector3(),rodTipPosition=new THREE.Vector3();
 // The leash uses the left hand; food and books stay in the right hand.
 function getHandPosition(){avatar.updateWorldMatrix(true,true);return arms[0].elbow.localToWorld(handPosition.set(0,-.205,0));}
 function getRodTipPosition(){avatar.updateWorldMatrix(true,true);return rodTip.getWorldPosition(rodTipPosition);}
 const eyeHeight={stand:heightScale*(AVATAR_EYE_HEIGHT.stand+youth*.038),sit:heightScale*(AVATAR_EYE_HEIGHT.sit+youth*.038),lie:AVATAR_EYE_HEIGHT.lie};
 if(person)eyeHeight.stand=heightScale*(.676+head.position.y+.2175*head.scale.y)+.015;
 return {group:avatar,eyeHeight,heightScale,update,setView,setOutfit,setPose,setGear,setHeldItem,getHandPosition,getRodTipPosition,prizePivot,pointPrize,arcadeRay,playGesture,clearGesture,get gesture(){return gesture?.type||null;}};
}
