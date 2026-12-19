import {arcadeModel} from './arcade-models.js?v=ray1';
import {rackSlots} from './raid-rules.js?v=giants1';

export function buildRack(g,type,{THREE,box,blob,cylinder}){
 const wood='#925531',light='#e7b271',dark='#254550',trim='#ffce59',green='#74824a';
 const slots=g.userData.slots=[];
 const slot=()=>{const root=new THREE.Group();g.add(root);slots.push(root);return root;};
 const B=(x,y,z,w,h,d,c)=>box(g,x,y,z,w,h,d,c);
 if(type==='supplytable'){
  for(const s of [-1,1])for(const t of [-1,1])B(.34*s,.32,.22*t,.09,.64,.09,wood);
  B(0,.21,0,.77,.06,.5,light);B(0,.6,0,.81,.12,.5,wood);B(0,.705,0,.91,.095,.61,light);
  for(const [x,y,z] of [[-.19,.37,0],[.19,.37,0],[-.2,.88,.05],[.18,.88,-.125]]){
   B(x,y,z,.335,.225,.255,dark);B(x,y+.08,z,.35,.07,.27,green);
   for(const s of [-1,1])B(x+s*.118,y,z,.028,.23,.262,trim);
   B(x,y-.024,z+.132,.105,.045,.015,trim);
  }
  for(const s of [0,1,2]){const x=.08+s*.08;cylinder(g,x,.829,.175,.028,.028,.15,trim,10);blob(g,x,.91,.175,.028,wood,[1,1.25,1]);}
  return g;
 }
 for(const s of [-1,1]){
  B(.417*s,.76,-.096,.085,1.5,.124,wood);
  B(.37*s,.06,0,.155,.12,.455,dark);
  for(const y of [.2,1.43])B(.418*s,y,-.091,.094,.082,.148,trim);
 }
 B(0,.77,-.112,.805,1.33,.08,dark);
 for(let i=0;i<6;i++)B(0,.252+i*.217,-.06,.79,.186,.034,'#3e6262');
 B(0,1.55,-.085,.966,.113,.258,light);B(0,.145,0,.948,.1,.427,light);
 if(type==='armstand'){
  const basis=new THREE.Matrix4().makeBasis(new THREE.Vector3(0,0,1),new THREE.Vector3(-1,0,0),new THREE.Vector3(0,-1,0));
  rackSlots[type].forEach((kind,i)=>{
   const holder=slot(),item=arcadeModel(kind);
   const x=[-.22,.16,0,0][i],y=[1.30,1.30,.91,.52][i];
   item.setRotationFromMatrix(basis);
   item.position.set(x+item.geometry.boundingBox.getCenter(new THREE.Vector3()).y,y,.052);holder.add(item);
   for(const s of [-1,1])B(x+s*(i<2?.08:.212),y-.07,.026,.034,.042,.162,trim);
  });
 }else{
  const helmet=slot(),vest=slot();
  B(0,1.086,.046,.616,.06,.3,light);
  blob(helmet,0,1.236,.044,.191,green,[1.17,.96,1.04]);
  cylinder(helmet,0,1.182,.066,.22,.24,.067,'#4f603a',24);
  box(helmet,0,1.255,.218,.112,.064,.036,trim);
  box(vest,0,.617,0,.531,.524,.166,green);
  for(const s of [-1,1]){
   box(vest,s*.18,.89,.022,.105,.213,.116,'#566842');
   box(vest,s*.133,.538,.107,.206,.15,.084,'#45573a');
   box(vest,s*.133,.599,.12,.218,.047,.088,'#a2aa68');
  }
  box(vest,0,.757,.094,.212,.058,.045,trim);
 }
 return g;
}
