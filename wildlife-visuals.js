import {attachAnimal} from './animal-rigs.js?v=paws1';
import {strokeBundle} from './strands.js?v=glade2';

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const finite=(value,fallback=0)=>Number.isFinite(value)?value:fallback;

/** Small woodland animals. Their outer group belongs to navigation, never animation. */
export function addWildlifeVisual(type,{THREE,parent,variation=0}){
  if(type!=='rabbit'&&type!=='squirrel')throw new Error(`Unknown wildlife: ${type}`);
  const rabbit=type==='rabbit',group=new THREE.Group(),rig=new THREE.Group();
  group.name=`wild-${type}`;group.userData.wildlifeType=type;group.add(rig);rig.name='wildlife-rig';
  parent?.add(group);
  const shade=Math.abs(Math.floor(finite(variation)))%3;
  const actor=attachAnimal(rig,type,shade);
  if(actor){group.userData.wildlifeParts={rig,...actor};return group;}
  const fur=(rabbit?['#b59a80','#cebaa7','#9e938b']:['#cf6833','#ae502c','#e0883f'])[shade];
  const pale=rabbit?'#fff2d8':'#ffe1b0',dark=rabbit?'#654b46':'#763522',pink='#d68983';
  const materials=new Map(),sphere=new THREE.SphereGeometry(1,20,14),small=new THREE.SphereGeometry(1,10,7);
  const material=(color,gloss=false)=>{
    const key=color+(gloss?'gloss':'');
    if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color,roughness:gloss?.26:.96,metalness:0}));
    return materials.get(key);
  };
  const mesh=(parent,geometry,color,x,y,z,scale=[1,1,1],name='',gloss=false)=>{
    const result=new THREE.Mesh(geometry,material(color,gloss));
    result.position.set(x,y,z);result.scale.set(...scale);result.name=name;
    result.castShadow=true;result.receiveShadow=true;parent.add(result);return result;
  };
  const soft=(parent,x,y,z,sx,sy,sz,color,name='',gloss=false)=>mesh(parent,Math.max(sx,sy,sz)<.04?small:sphere,color,x,y,z,[sx,sy,sz],name,gloss);
  const pivot=(name,x,y,z)=>{const p=new THREE.Group();p.name=name;p.position.set(x,y,z);rig.add(p);return p;};
  const body=soft(rig,0,rabbit?.29:.255,-.035,rabbit?.17:.12,rabbit?.195:.148,rabbit?.29:.225,fur,'wildlife-body');
  soft(rig,0,rabbit?.20:.195,.045,rabbit?.137:.10,rabbit?.115:.095,rabbit?.23:.18,pale,'wildlife-belly');
  soft(rig,0,rabbit?.34:.30,.125,rabbit?.13:.105,rabbit?.15:.13,rabbit?.14:.13,fur,'wildlife-chest');
  const head=pivot('wildlife-head',0,rabbit?.445:.365,rabbit?.235:.185);
  head.scale.setScalar(rabbit?1.085:1.115);
  const whiskers=strokeBundle(head,'wildlife-whiskers',5);
  for(const s of [-1,1])for(let i=-1;i<=1;i++){
    const w=rabbit?.032:.026,z=rabbit?.169:.126;
    whiskers.stroke([[s*w,-.038,z],[s*w*2.6,-.036+i*.013,z+.006],[s*w*4.7,-.037+i*.032,z+.009]],.0021,pale,.08,6);
  }
  whiskers.build();
  soft(head,0,0,0,rabbit?.118:.092,rabbit?.13:.102,rabbit?.15:.112,fur,'wildlife-skull');
  soft(head,0,-.035,rabbit?.10:.077,rabbit?.079:.060,rabbit?.067:.049,rabbit?.085:.061,fur,'wildlife-muzzle');
  soft(head,0,rabbit?-.067:-.055,rabbit?.11:.085,rabbit?.060:.045,.025,rabbit?.065:.047,pale,'wildlife-chin');
  for(const side of [-1,1]){
    soft(head,side*(rabbit?.096:.073),.022,rabbit?.064:.058,rabbit?.025:.020,rabbit?.028:.022,rabbit?.018:.014,dark,'wildlife-eye-rim');
    soft(head,side*(rabbit?.105:.080),.023,rabbit?.072:.063,rabbit?.022:.018,rabbit?.025:.02,rabbit?.019:.015,'#2a2124','wildlife-eye',true);
    soft(head,side*(rabbit?.114:.089),.032,rabbit?.087:.075,.006,.006,.005,'#fffefa','wildlife-eye-glint',true);
    soft(head,side*(rabbit?.034:.025),-.039,rabbit?.159:.118,rabbit?.030:.022,.022,.022,pale,'wildlife-whisker-pad');
  }
  const nose=soft(head,0,-.023,rabbit?.183:.139,rabbit?.016:.012,.012,.010,rabbit?pink:dark,'wildlife-nose',true);
  const ears=[];
  for(const side of [-1,1]){
    const ear=new THREE.Group();ear.position.set(side*(rabbit?.056:.064),rabbit?.084:.071,rabbit?-.035:-.020);
    ear.rotation.z=-side*(rabbit?.16:.10);ear.rotation.x=rabbit?-.13:-.05;ear.name='wildlife-ear';head.add(ear);
    soft(ear,0,rabbit?.145:.045,0,rabbit?.040:.036,rabbit?.179:.065,rabbit?.025:.022,fur,'wildlife-outer-ear');
    soft(ear,0,rabbit?.149:.045,.021,rabbit?.023:.021,rabbit?.141:.043,.006,rabbit?pink:'#b68d77','wildlife-inner-ear');
    soft(ear,0,rabbit?.296:.098,-.002,rabbit?.025:.019,rabbit?.039:.026,rabbit?.020:.014,dark,'wildlife-ear-tip');
    if(!rabbit){
      const tuft=strokeBundle(ear,'squirrel-ear-tuft',6);
      for(const x of [-.01,.005,.015])tuft.stroke([[x,.083,0],[x,.119,-.008],[x+side*.012,.144-Math.abs(x),-.025]],.009,dark,.04,6);
      tuft.build();
    }
    ears.push(ear);
  }
  const legs=[];
  for(const side of [-1,1])for(const front of [false,true]){
    const height=rabbit?(front?.255:.235):(front?.226:.19);
    const leg=pivot(front?'wildlife-front-leg':'wildlife-hind-leg',side*(rabbit?.115:.085),height,front?(rabbit?.145:.105):(rabbit?-.18:-.14));
    leg.userData.frontLeg=front;leg.userData.side=side;
    if(front){
      const upper=soft(leg,0,-.065,-.008,rabbit?.035:.027,rabbit?.089:.073,.033,fur,'wildlife-upper-leg');upper.rotation.x=.15;
      soft(leg,0,-height+.076,.010,rabbit?.026:.022,rabbit?.063:.052,rabbit?.030:.025,fur,'wildlife-lower-leg');
    }else{
      soft(leg,side*.005,-.013,-.010,rabbit?.102:.075,rabbit?.142:.106,rabbit?.12:.085,fur,'wildlife-haunch');
      soft(leg,0,-height+.082,.018,rabbit?.039:.027,.068,rabbit?.048:.035,fur,'wildlife-hock');
    }
    soft(leg,0,-height+.027,front?.033:.059,rabbit?(front?.037:.046):.030,.026,rabbit?(front?.064:.105):(front?.049:.068),pale,'wildlife-paw');
    for(const toe of [-1,1])soft(leg,toe*(rabbit?.014:.011),-height+.022,front?(rabbit?.087:.072):(rabbit?.149:.118),.004,.005,.012,dark,'wildlife-claw');
    legs.push(leg);
  }
  const tail=pivot('wildlife-tail',0,rabbit?.285:.265,rabbit?-.31:-.205);
  if(rabbit){
    soft(tail,0,.015,-.022,.068,.076,.070,pale,'wildlife-tail-fur');
    soft(tail,0,.04,-.018,.053,.046,.045,fur,'wildlife-tail-top');
  }else{
    // A tapered, curved volume gives the squirrel its bushy S-shaped silhouette.
    const path=new THREE.CatmullRomCurve3([[0,0,0],[0,.095,-.12],[0,.28,-.19],[0,.46,-.16],[0,.56,-.065],[0,.52,.035]].map(p=>new THREE.Vector3(...p)));
    const tubular=28,radial=12,geometry=new THREE.TubeGeometry(path,tubular,1,radial,false),positions=geometry.attributes.position;
    for(let i=0;i<=tubular;i++){
      const t=i/tubular,center=path.getPointAt(t),radius=.030+Math.pow(Math.sin(t*Math.PI),.75)*.105;
      for(let j=0;j<=radial;j++){
        const k=i*(radial+1)+j;
        positions.setXYZ(k,center.x+(positions.getX(k)-center.x)*radius*.86,center.y+(positions.getY(k)-center.y)*radius,center.z+(positions.getZ(k)-center.z)*radius);
      }
    }
    geometry.computeVertexNormals();mesh(tail,geometry,fur,0,0,0,[1,1,1],'wildlife-tail-fur');
    const plume=strokeBundle(tail,'tail-plume');
    for(const s of [-1,1])for(let i=0;i<4;i++){
      const x=s*(.03+i*.02);
      plume.stroke([[0,.056,-.097],[x*.6,.2,-.248],[x,.359,-.298+i*.011],[x,.541,-.206+i*.008],[x*.61,.61,-.053],[0,.53,.043]],.025,i%2?fur:'#f2ad67',.11,19);
    }
    plume.build();
    soft(tail,0,.529,.018,.028,.035,.031,dark,'wildlife-tail-tip');
  }
  group.userData.wildlifeParts={rig,body,head,legs,tail,ears,nose};
  for(const part of [rig,body,head,...legs,tail,...ears]){
    part.userData.basePosition=part.position.clone();part.userData.baseRotation=part.rotation.clone();part.userData.baseScale=part.scale.clone();
  }
  return group;
}

/** speed is metres/second; alert is a boolean or a value from zero to one. */
export function updateWildlifeVisual(group,{time=0,speed=0,alert=0,phase,dt}={}){
  const parts=group.userData.wildlifeParts;if(!parts)return;
  const rabbit=group.userData.wildlifeType==='rabbit',t=finite(time),attention=alert===true?1:clamp(finite(alert),0,1);
  const active=finite(speed)>0?1:0;
  const blend=dt===undefined?1:1-Math.exp(-Math.max(0,finite(dt))*(active?26:11));
  const pace=parts.activity=(parts.activity||0)*(1-blend)+active*blend;
  // A standalone preview starts at push-off. The world supplies the
  // continuous phase from navigation, including its preparation time.
  const cycle=finite(phase,.23+t*(rabbit?2.4:3.1));
  if(parts.animateWild){parts.animateWild(t,finite(speed),attention,cycle,pace);return;}
  const {rig,body,head,legs,tail,ears}=parts;
  parts.nose.position.y=-.023+Math.sin(t*16)*(rabbit?.0035:.002)*(1-pace);
  for(const part of [rig,body,head,...legs,tail,...ears]){
    part.position.copy(part.userData.basePosition);part.rotation.copy(part.userData.baseRotation);part.scale.copy(part.userData.baseScale);
  }
  const gait=cycle*2*Math.PI,u=clamp((cycle%1-.23)/.54,0,1),lift=4*u*(1-u);
  rig.position.y+=lift*pace*(rabbit?.175:.115);
  rig.rotation.x+=Math.cos(gait)*pace*(rabbit?.12:.07);
  body.scale.y*=1+Math.sin(t*2.4)*.012*(1-pace);
  head.rotation.x-=attention*.11;
  head.rotation.y+=Math.sin(t*.85)*.10*(1-pace)*(1-attention);
  for(const leg of legs){
    const phase=leg.userData.frontLeg?0:Math.PI*.80;
    leg.rotation.x+=Math.sin(gait+phase)*pace*(rabbit?.58:.50);
  }
  tail.rotation.x+=Math.sin(gait-.5)*pace*(rabbit?.08:.16);
  tail.rotation.y+=Math.sin(t*(rabbit?1.4:2.3))*(rabbit?.045:.12);
  for(const [index,ear] of ears.entries()){
    ear.rotation.x-=attention*.13;ear.rotation.z+=Math.sin(t*1.9+index*2)*.035*(1-pace);
  }
}

/** Geometry and material instances are shared within one animal, so dispose once. */
export function disposeWildlifeVisual(group){
  const geometries=new Set(),materials=new Set();
  group.traverse(part=>{if(part.isSkinnedMesh)part.skeleton.dispose();if(part.geometry&&!part.userData.sharedGeometry)geometries.add(part.geometry);if(part.material)for(const mat of Array.isArray(part.material)?part.material:[part.material])materials.add(mat);});
  for(const geometry of geometries)geometry.dispose();for(const material of materials)material.dispose();
  group.removeFromParent();
}
