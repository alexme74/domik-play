export const NATURE = [
 {type:'pine',label:'Ель',category:'nature',footprint:[.18,.18]},
 {type:'birch',label:'Берёза',category:'nature',footprint:[.18,.18]},
 {type:'bush',label:'Куст',category:'nature',footprint:[.35,.35]},
 {type:'flowerbush',label:'Цветущий куст',category:'nature',footprint:[.35,.35]},
 {type:'rock',label:'Валун',category:'nature',footprint:[.40,.32]},
 {type:'rockpile',label:'Россыпь камней',category:'nature',footprint:[.44,.40]},
 {type:'mossrock',label:'Камень со мхом',category:'nature',footprint:[.41,.34]},
 {type:'mushroom',label:'Белый гриб',category:'nature',footprint:[.20,.18]},
 {type:'flyagaric',label:'Мухомор',category:'nature',footprint:[.20,.18]},
];
export const NATURE_BY_TYPE = Object.fromEntries(NATURE.map(item=>[item.type,item]));

/** The same geometry is used for planted greenery and the placement preview. */
export function addNatureVisual(item,{THREE,parent,box,blob,cylinder,mat}) {
 const g=new THREE.Group();
 g.position.set(item.x+.5,0,item.z+.5);
 g.rotation.y=(item.rotation||0)*Math.PI/180;
 g.scale.setScalar(item.scale||1);
 g.userData={kind:'nature',piece:item};parent.add(g);
 const B=(x,y,z,w,h,d,c)=>box(g,x,y,z,w,h,d,c);
 const C=(x,y,z,r1,r2,h,c,n=8)=>cylinder(g,x,y,z,r1,r2,h,c,n);
 const S=(x,y,z,s,c,scale)=>blob(g,x,y,z,s,c,scale);
 const branch=(from,to,r,color)=>{
  const start=new THREE.Vector3(...from),end=new THREE.Vector3(...to),delta=end.clone().sub(start);
  const m=C(0,0,0,r*.68,r,delta.length(),color,6);
  m.position.copy(start.add(end).multiplyScalar(.5));
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return m;
 };
 if(item.type==='pine'){
  C(0,1.21,0,.1,.18,2.42,'#70583e',8);
  for(const [y,r,h,c] of [[1.5,1.12,1.65,'#416b50'],[2.16,.87,1.55,'#547b54'],[2.81,.6,1.4,'#638559']]){
   const crown=new THREE.Mesh(new THREE.ConeGeometry(r,h,8),mat(c));
   crown.position.y=y;crown.rotation.y=.16;crown.castShadow=true;crown.receiveShadow=true;g.add(crown);
  }
  for(const [x,z] of [[.16,.03],[-.12,.1],[-.02,-.15]]){
   branch([0,.16,0],[x*1.8,.035,z*1.8],.07,'#70583e');
  }
 }else if(item.type==='birch'){
  C(0,1.3,0,.085,.155,2.6,'#e6e5cc',9);
  for(const [y,z,width] of [[.4,.13,.17],[.75,-.105,.1],[1.05,.108,.14],[1.4,-.09,.12],[1.78,.085,.1],[2.1,-.08,.09]]){
   B(.025,y,z,width,.045,.015,'#677166');
  }
  branch([0,1.45,0],[.57,2.4,.22],.065,'#d9dcc5');
  branch([0,1.8,0],[-.48,2.65,-.19],.055,'#d9dcc5');
  S(-.17,2.75,-.08,1,'#779461',[.98,1.05,.86]);
  S(.53,2.4,.23,.7,'#638559',[.96,1.07,.95]);
  S(-.58,2.45,.2,.66,'#87a66b',[.92,1.1,.91]);
  S(.17,3.19,-.1,.57,'#8eac72',[.95,.96,.88]);
 }else if(item.type==='mushroom'||item.type==='flyagaric'){
  const fly=item.type==='flyagaric';
  const mushroom=(x,z,scale)=>{
   const stem=new THREE.Group();stem.position.set(x,0,z);stem.scale.setScalar(scale);g.add(stem);
   cylinder(stem,0,.135,0,fly?.027:.045,fly?.047:.065,.27,'#e8dec0',10);
   blob(stem,0,.035,0,.058,'#d9cbaa',[1,.65,1]);
   cylinder(stem,0,.265,0,.173,.163,.018,fly?'#efe5cb':'#d8cba6',20);
   const cap=new THREE.Mesh(new THREE.SphereGeometry(.175,20,10,0,Math.PI*2,0,Math.PI/2),mat(fly?'#c95740':'#98663e'));
   cap.position.y=.27;cap.scale.y=fly?.48:.60;cap.castShadow=true;cap.receiveShadow=true;stem.add(cap);
   if(fly){
    cylinder(stem,0,.18,0,.055,.035,.025,'#f1e5c9',12);
    for(const [dx,dz,r] of [[0,0,.021],[-.075,-.035,.018],[.065,-.055,.017],[-.045,.09,.016],[.09,.05,.021],[-.12,.035,.013],[.005,-.12,.013]]){
     const y=.27+Math.sqrt(Math.max(0,1-(dx*dx+dz*dz)/(.175*.175)))*.084;
     blob(stem,dx,y+.003,dz,r,'#f6edda',[1,.22,1]);
    }
   }else{
    for(const [dx,dz] of [[-.06,.055],[.08,-.025],[.005,-.095]]){
     const y=.27+Math.sqrt(1-(dx*dx+dz*dz)/(.175*.175))*.105;
     blob(stem,dx,y,dz,.022,'#ad8053',[1,.15,.6]);
    }
   }
  };
  mushroom(-.055,-.025,1);mushroom(.19,.11,.57);
  for(const [x,z,tilt] of [[-.15,.12,-.2],[.11,-.13,.24],[.25,.17,-.3]]){
   const blade=B(x,.045,z,.014,.09,.014,'#77905a');blade.rotation.z=tilt;
  }
 }else if(['rock','rockpile','mossrock'].includes(item.type)){
  const rock=S(-.02,.25,0,.42,'#929a91',[1,.68,.82]);rock.rotation.set(.13,.24,-.14);
  S(.21,.13,.12,.22,'#b0b5a8',[1,.62,.9]);
  if(item.type==='rockpile'){
   S(-.28,.12,.23,.22,'#7a8983',[.8,.7,1]);S(.22,.16,-.23,.25,'#9ca695',[1,.8,.8]);S(-.18,.1,-.27,.18,'#c2c3ad',[1.1,.6,.9]);
  }
  if(item.type==='mossrock'){
   S(-.10,.45,.05,.24,'#6a8055',[1,.12,.8]);S(.14,.30,.19,.17,'#7e9663',[1,.17,.8]);S(-.30,.22,.10,.15,'#59774f',[.4,.16,1]);
  }
 }else{
  const flower=item.type==='flowerbush';
  C(0,.23,0,.045,.075,.46,'#775f44',6);
  S(0,.43,0,.44,flower?'#63875b':'#547b54',[1.05,1,.99]);
  S(-.25,.3,.13,.3,'#779461',[1.04,.93,1]);
  S(.24,.34,-.14,.32,'#6a915e',[1,.93,1.05]);
  S(.1,.48,.2,.27,'#86a76d',[1,.92,.96]);
  if(flower){
   for(const [x,y,z,c] of [[-.24,.53,.29,'#edb6ac'],[.2,.64,.27,'#f1c6b6'],[.28,.52,-.29,'#efd99e'],[-.24,.64,-.13,'#edb6ac'],[.02,.82,.04,'#f1c6b6'],[-.4,.36,.1,'#efd99e'],[.36,.37,.16,'#edb6ac']]){
    for(let k=0;k<5;k++){const a=k*Math.PI*2/5;S(x+Math.cos(a)*.045,y+Math.sin(a)*.04,z,.043,c,[1,1,.55]);}
    S(x,y,z+.025,.027,'#e3b65c',[1,1,.65]);
   }
  }
 }
 return g;
}
