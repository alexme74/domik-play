import * as THREE from './vendor/three.module.js';
import {HAIR_COLORS,SKIN_TONES,EYE_COLORS} from './appearance.js?v=grove1';
import {strokeBundle} from './strands.js?v=glade2';

const blend=(color,to,t)=>'#'+new THREE.Color(color).lerp(new THREE.Color(to),t).getHexString();
const smooth=THREE.MathUtils.smoothstep;
const eyeProfiles={
 almond:[.035,.021,.06],round:[.032,.027,0],narrow:[.035,.015,.04],lifted:[.034,.020,.22]
};

// The head faces -Z. Use the same face surface for skin, expression and age details.
export function addAvatarFace(body,S,look){
 const female=look.sex==='female',age=look.age;
 const young=1-smooth(age,14,24),mature=smooth(age,34,80),elder=smooth(age,55,80);
 const skin=SKIN_TONES[look.skin][1],original=HAIR_COLORS[look.hairColor][1];
 const silver=smooth(age,36,80);
 const hair=blend(original,'#e6e4e1',.91*silver**1.8);
 const rx=(female?.149:.156)+young*.005,ry=.19-.011*young,rz=.151;
 const jaw=v=>1-(female?.235:.115)*smooth(-v,.15,1)+.037*young*(1-v*v);
 const face=S(body,0,.71,0,1,skin,[rx,ry,rz]);
 face.name='avatar-face';
 face.userData={ownedGeometry:true,ownedMaterial:true,greyFraction:silver};
 face.material=face.material.clone();face.material.vertexColors=true;
 face.geometry=new THREE.SphereGeometry(1,40,32);
 const p=face.geometry.attributes.position,tint=[];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),v=p.getY(i),z=p.getZ(i);
  p.setX(i,x*jaw(v));
  const blush=Math.exp(-((Math.abs(x)-.49)**2/.043+(v+.19)**2/.017))*(z<0?1:0);
  tint.push(1,1-blush*(female?.47:.28),1-blush*.28);
 }
 face.geometry.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
 face.geometry.computeVertexNormals();
 function surface(x,y){
  const v=(y-.71)/ry;
  return -rz*Math.sqrt(Math.max(0,1-(x/(rx*jaw(v)))**2-v*v));
 }
 const features=strokeBundle(body,'face-details'),folds=strokeBundle(body,'age-lines',6);
 const line=(coords,width,tone,finish=.22,bundle=features)=>{
  bundle.stroke(coords.map(([x,y,d=.002])=>[x,y,surface(x,y)-d]),width,tone,finish,10,0);
 };
 const [width,baseHeight,tilt]=eyeProfiles[look.eyeShape];
 const height=baseHeight*(1+.11*young-.12*elder)*(female?1.08:1);
 const browColor=blend(original,'#382530',.4);
 const brows=blend(browColor,'#cac4b8',.58*silver**2);
 const ink=female?'#41252d':'#4b3027';
 const lips=blend(skin,female?'#a8344f':'#752c2b',female?.71:.49);
 const crease=blend(skin,'#321412',mature*.52);
 const eyes=[];
 for(const side of [-1,1]){
  S(body,side*rx,.692,.004,.038,skin,[.55,1+.1*elder,.54]);
  S(body,side*(rx+.008),.694,-.008,.023,blend(skin,'#a54836',.25),[.43,1,.48]);
  if(female){
   S(body,side*(rx+.001),.655,-.018,.010,'#d5a048');
   S(body,side*(rx+.001),.644,-.019,.012,'#fff4dd',[.91,1.18,.87]).name='pearl';
  }
  const x=side*.059,y=.712,eye=new THREE.Group();
  eye.name=side===1?'left-eye':'right-eye';eyes.push(eye);
  eye.position.set(x,y,surface(x,y)-.0015);
  eye.rotation.order='YXZ';eye.rotation.y=-side*.39;eye.rotation.z=tilt*side;
  body.add(eye);
  S(eye,0,0,0,1,'#fffcf4',[width,height,.009]).name='eye-white';
  const r=Math.min(height*.98,.023),w=Math.min(.018,r*1.05);
  S(eye,0,0,-.007,1,'#39282b',[w*1.13,r,.0035]);
  S(eye,0,0,-.009,1,EYE_COLORS[look.eyeColor][1],[w,r*.91,.0036]).name='iris';
  S(eye,0,.001,-.012,1,'#201e2a',[w*.57,r*.69,.0022]);
  S(eye,.006,r*.44,-.014,.0051,'#ffffff');S(eye,-.006,-r*.46,-.014,.0023,'#ffeed9');
  const lashes=strokeBundle(eye,'eyelid',6);
  const lid=Array.from({length:9},(_,i)=>{const a=Math.PI*i/8;return [-side*width*Math.cos(a),height*.95*Math.sin(a),-.006];});
  lashes.stroke(lid,female?.0038:.0025,ink,.84,14,0);
  if(female)for(let k=0;k<3;k++){
   const a=.4+k*.32;
   const u=side*width*Math.cos(a),v=height*Math.sin(a);
   lashes.stroke([[u,v,-.006],[u+side*.005,v+.003,-.009],[u+side*(.012-.002*k),v+.009,-.011]],.0028,ink,.08,5,0);
  }
  lashes.build();
  const browY=.757-mature*.008;
  line([[side*.029,browY-.003],[side*.046,browY+.002],[side*.069,browY+(female?.01:.006)],[side*.092,browY-.001]],female?.0047:.0066,brows,.19);
  if(mature>.01){
   const wrinkle=(pts,r)=>line(pts,r*(.3+.7*mature),crease,.08,folds);
   wrinkle([[side*.038,.685],[side*.056,.678],[side*.081,.684]],.0021);
   for(let n=0;n<(age>59?3:1);n++){
    const v=.706+n*.004;
    wrinkle([[side*.095,v],[side*.104,v-.004+n*.004],[side*.114,v-.012+n*.009]],.0019);
   }
   wrinkle([[side*.025,.661],[side*.042,.644],[side*.049,.624],[side*.05,.616]],.002);
   if(elder>.04)wrinkle([[side*.04,.636],[side*.045,.621],[side*.041,.61]],.00165);
  }
  if(young>.2)for(const [u,v] of [[.048,.683],[.06,.676],[.077,.679],[.088,.67]]){
   S(body,side*u,v,surface(u,v)-.001,.0027,blend(skin,'#714333',young*.65));
  }
 }
 if(age>=47)for(let i=0;i<(age>=62?3:1);i++){
  const y=.775+i*.012;
  line([[-.064,y],[-.037,y+.005],[0,y+.003],[.036,y+.005],[.061,y]],.0017*mature,crease,.05,folds);
 }
 S(body,0,.691,-.144,.017,skin,[.67,1.32,.77]);
 S(body,0,.673,-.155,.018,blend(skin,'#bc745d',.11),[female?.89:1,.68,.92+.14*mature-.18*young]);
 for(const side of [-1,1])S(body,side*.009,.665,-.164,.0038,blend(skin,'#3f1c18',.43),[1,.55,1]);
 const smile=.643-.004*mature;
 line([[-.038,smile],[-.017,.634],[0,.632],[.017,.634],[.038,smile]],female?.0055:.004,lips,.44);
 line([[-.025,.632],[0,.626],[.025,.632]],female?.0048:.003,blend(skin,lips,.74),.26);
 line([[-.034,smile-.002],[0,.631],[.034,smile-.002]],.0021,'#682e32',.24);
 features.build();folds.build();
 const style=addHair(body,S,look.hair,hair,rx,ry,silver);
 let elapsed=0;
 return {style,animate(dt){
  // One-shot editor renders and the first frame after resuming always show open eyes.
  elapsed=dt>.3?0:(elapsed+dt)%4.3;
  const open=1-.96*Math.max(0,1-Math.abs(elapsed-3.2)/.094);
  for(const eye of eyes)eye.scale.y=open;
 }};
}

export function addHair(body,S,style,color,rx,ry,silver){
 const base=new THREE.Group(),crown=new THREE.Group(),lengths=new THREE.Group();
 base.name='hair-'+style;crown.name='hair-crown';lengths.name='hair-lengths';
 body.add(base,crown,lengths);
 if(style==='bald')return ()=>{};
 const close=style==='buzz',thick=close?.005:.016;
 // Both triangles of the last row are needed along the open hairline.
 const cap=new THREE.PlaneGeometry(1,1,128,24),pos=cap.attributes.position,colors=[];
 const root=new THREE.Color(color),grey=new THREE.Color('#f0ece7');
 for(let i=0;i<pos.count;i++){
  const a=(i%129)/128*Math.PI*2,front=Math.max(0,-Math.sin(a));
  const edge=1.769+.531*Math.sin(a)-.173*front**2+.031*Math.cos(a*5)+.017*Math.cos(a*17);
  const t=Math.floor(i/129)/24*edge;
  pos.setXYZ(i,-(rx+thick)*Math.cos(a)*Math.sin(t),(ry+thick)*Math.cos(t),(.15+thick)*Math.sin(a)*Math.sin(t));
  const greyAmount=Math.pow(Math.abs(Math.cos(a)),6)*silver*.63;
  const strand=root.clone().lerp(grey,greyAmount).multiplyScalar(.892+.097*Math.cos(a*51+t*3)+.088*Math.cos(a*23+t*2));
  colors.push(strand.r,strand.g,strand.b);
 }
 cap.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));cap.computeVertexNormals();
 const scalp=new THREE.Mesh(cap,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.83}));
 scalp.name='hairline';scalp.userData={ownedGeometry:true,ownedMaterial:true};
 scalp.position.y=.71;scalp.castShadow=true;base.add(scalp);
 if(close)return ()=>{};
 const deep=blend(color,'#24151c',.23),light=blend(color,'#ffdab2',.046);
 const tone=i=>i%3===0?deep:i%3===1?color:light;
 const fringe=strokeBundle(crown,'swept-locks',22,true),locks=strokeBundle(lengths,'soft-locks',22,true);
 const tied=['ponytail','bun','braid'].includes(style);
 const flowing=['long','bob','waves'].includes(style);
 for(const s of [-1,1]){
  const temple=blend(color,'#eeeae3',.68*silver);
  S(base,s*(rx-.009),.768,.009,.052,color,[.47,1.16,1.6]);
  const tip=flowing||tied?.644:.709;
  locks.stroke([[s*.111,.823,-.054],[s*.149,.777,-.047],[s*.153,.725,-.039],[s*.148,tip,-.046]],.022,temple,.19);
  if(silver>.04)locks.stroke([[s*.138,.814,-.048],[s*.16,.775,-.039],[s*.16,tip,-.047]],.008,blend(color,'#fff',silver*.83),.12);
 }
 if(style==='curls'){
  for(let row=0;row<3;row++){
   const count=[14,10,6][row],radius=[.142,.113,.059][row];
   for(let i=0;i<count;i++){
    const a=i*2*Math.PI/count+row*.35;
    S(crown,radius*Math.cos(a),.811+row*.051+Math.sin(i*3.5)*.009,radius*Math.sin(a),.056,tone(i),[1,1.06,1]);
   }
  }
  for(let i=0;i<9;i++)S(lengths,.15*Math.cos(i*.394),.72,.15*Math.sin(i*.394),.049,tone(i),[1,1.35,1]);
 }else if(flowing||tied||style==='swept'){
  for(const s of [-1,1])for(let i=0;i<4;i++){
   const z=i*.035;
   fringe.stroke([[.039,.88,-.061+z],[s*.051,.893,-.079+z],[s*.117,.854,-.096+z],[s*.149,.798,-.065+z],[s*.151,.72,-.038+z]],.035,tone(i),.12,20);
  }
  for(let i=0;i<7;i++){
   const t=i/6;
   fringe.stroke([[.083,.843+t*.037,-.061+t*.027],[.041,.842+t*.044,-.116+t*.043],[-.031,.814+t*.064,-.137+t*.038],[-.103,.792+t*.061,-.108+t*.022],[-.149,.733+t*.082,-.053+t*.036]],.016+.008*Math.sin(t*Math.PI),tone(i),.027,20);
  }
 }else{
  for(let i=-5;i<=5;i++){
   const x=i*.025;
   fringe.stroke([[x*.951,.874,.032],[x,.898-Math.abs(i)*.009,-.048],[x*.967-.018,.878-.052*Math.abs(i/5),-.103],[x-.029,.831-Math.abs(i)*.004,-.129+Math.abs(x)*.343],[x-.037,.794+.014*Math.sin(i*2),-.149+Math.abs(x-.022)*.489]],.027,tone(i+6),.031,17);
  }
 }
 if(flowing){
  const waves=style==='waves',bob=style==='bob';
  for(let i=-10;i<=10;i++){
   const a=i*.185,x=.155*Math.sin(a),z=.152*Math.cos(a);
   const bottom=(bob?.523:waves?.351:.32)+.018*Math.cos(i*2)+.009*Math.abs(i);
   const curve=[[x*.78,.845,z*.82],[x,.746,z],[x*1.04,.641,z+.012]];
   if(waves){
    curve.push([x*1.12,.565,z+.036],[x,.50,z+.066],[x*1.14,(.50+bottom)/2,z+.069],[x*.96,bottom,z+.03]);
   }else curve.push([x*1.09,bottom+.064,z+.053],[x*.92,bottom,z+.042]);
   locks.stroke(curve,.039,tone(i+10),.078,22,.105);
  }
  for(const s of [-1,1]){
   const tips=waves?[[s*.156,.58,-.09],[s*.19,.519,-.137],[s*.149,.448,-.157],[s*.133,.398,-.144]]:[[s*.167,.61,-.065],[s*.147,.54,-.093]];
   locks.stroke([[s*.117,.826,-.075],[s*.15,.742,-.09],[s*.167,.664,-.085],...tips],.025,blend(color,'#efeae5',silver*.43),.05,17);
  }
 }
 if(tied){
  if(style==='braid'){
   for(let i=0;i<3;i++){
    const pts=[];
    for(let j=0;j<=22;j++){
     const t=j/22,a=t*5*Math.PI+i*2*Math.PI/3;
     pts.push([.046*Math.sin(a)*(1-.51*t),.722-.404*t,.162+.081*Math.sin(t*1.85)+.024*Math.cos(a)]);
    }
    locks.stroke(pts,.035,tone(i),.45,36);
   }
   for(const s of [-1,1])S(lengths,s*.04,.322,.25,.036,'#e86d84',[1.24,.8,.51]).rotation.z=s*.31;
   S(lengths,0,.322,.255,.024,'#ffcc75');
   locks.stroke([[0,.325,.24],[.013,.277,.222],[-.014,.226,.238]],.037,color,.12);
  }else if(style==='ponytail'){
   S(lengths,0,.789,.162,.066,'#e67a84',[1,.93,.55]);
   for(let i=-2;i<=2;i++)locks.stroke([[0,.78,.156],[i*.026,.769,.216],[i*.023,.662,.242],[i*.024,.524,.21],[i*.015,.456,.245]],.042,tone(i+2),.09,18);
  }else{
   S(crown,0,.912,.076,.091,color,[1,.96,1]);
   S(crown,0,.865,.074,.091,'#dd7c7e',[1,.21,1]);
   S(lengths,0,.686,.169,.071,color).name='tied-hair';
  }
 }
 fringe.build();locks.build();
 const lowBun=lengths.getObjectByName('tied-hair');
 return (hat,lying,pack)=>{
  crown.visible=!hat;
  lengths.visible=!lying||!tied;
  if(lowBun)lowBun.visible=hat;
  lengths.scale.z=lying?.76:pack&&(flowing||tied)?1.32:1;
 };
}
