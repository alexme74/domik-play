import {attachAnimal} from './animal-rigs.js?v=glade2';
import {buildRack} from './arsenal.js?v=giants1';
import {isBike,isPlane} from './buggy.js?v=giants1';
import {motorModel} from './motors.js?v=giants1';
import {buildField} from './airfield.js?v=giants1';
import {isBuggy} from './buggy.js?v=giants1';
import {buildBuggy} from './buggy-visual.js?v=giants1';
import { FURNITURE_BY_TYPE } from './catalog.js?v=raid1';
import { getDiningLayout } from './dining-table.js';
import { addGadgetVisual } from './gadgets.js?v=tv1';
import {roundedBox} from './avatar-geometry.js?v=grove1';
import {strokeBundle} from './strands.js?v=glade2';

// The entire landscape on the TV is one unlit mesh. It stays legible at night
// without a second render target, texture uploads or a light per screen.
function mountainChannel(T,picture,y,z,wide){
 const vertices=[],colors=[];
 const point=(x,h,color)=>{
  vertices.push(x*.76,h*.445,0);
  colors.push(...new T.Color(color).toArray());
 };
 function band(l,r,b,t,base,top=base){
  point(l,b,base);point(r,b,base);point(r,t,top);
  point(l,b,base);point(r,t,top);point(l,t,top);
 }
 function peak(x,h,half,base,color){
  point(x-half,base,color);point(x+half,base,color);point(x,h,color);
 }
 band(0,1,.32,1,0xffbf87,0x2777d2);
 const gold=0xffebac;
 for(let i=0;i<32;i++){
  point(.725,.69,gold);
  for(const a of [i,i+1])point(.725+Math.cos(a*Math.PI/16)*(wide?.068:.076),.69+.13*Math.sin(a*Math.PI/16),gold);
 }
 for(const [x,h,half] of [[.19,.7,.19],[.46,.61,.28],[.86,.57,.14],[.33,.81,.25]]){
  peak(x,h,half,.32,0x465c9e);
  point(x,h,0x284779);point(x,.32,0x284779);point(x+half,.32,0x284779);
  peak(x,h,half*.22,h-(h-.32)*.22,0xffede0);
 }
 band(0,1,0,.34,0x146398,0x54d9d1);
 for(let i=0;i<8;i++){
  const width=.058-.004*i,x=.725+.015*Math.sin(4*i);
  band(x-width,x+width,.305-i*.032,.316-i*.032,gold);
 }
 for(const [x,h] of [[.045,.59],[.113,.39],[.18,.25],[.86,.28],[.922,.49],[.975,.63]]){
  const w=Math.min(.08*h,x,1-x);
  band(x-.005,x+.005,.12,.22,0x113452);
  for(let i=0;i<3;i++)peak(x,.14+h*(1-i*.23),w*(.66+.17*i),.14+h*(.49-i*.24),0x113452);
 }
 for(const [x,half] of [[.12,.12],[.90,.10]])peak(x,.19,half,0,0x113452);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 // Draw coplanar layers in painting order against the solid TV backing.
 const screen=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,depthWrite:false}));
 screen.renderOrder=1;
 screen.userData.ownedMaterial=true;screen.position.set(-.38,y-.2225,z+.046);picture.add(screen);
}

/** All interactive materials belong to this item, so toggling cannot affect a neighbour. */
export function updateFurnitureVisual(group, on) {
  group.userData.isOn = !!on;
  for (const part of group.userData.toggleParts || []) {
    part.mesh.material.color.set(on ? part.color : part.offColor);
    part.mesh.material.emissive.set(on ? part.emissive : '#000000');
    part.mesh.material.emissiveIntensity = on ? part.intensity : 0;
  }
  for (const part of group.userData.waterParts || []) part.visible = !!on;
  for (const part of group.userData.powerParts || []) part.visible = !!on;
  for (const part of group.userData.offParts || []) part.visible = !on;
  for (const part of group.userData.roomLights || []) part.light.intensity = on ? part.intensity : 0;
}

/** The fan motor has its own switch; the light switch never stops its blades. */
export function updateFurnitureMotion(group, dt) {
  const rotor = group.userData.fanRotor;
  if (rotor && group.userData.piece?.fanOn !== false && Number.isFinite(dt) && dt > 0) {
    rotor.rotation.y = (rotor.rotation.y + Math.min(dt, .25) * 7.5) % (Math.PI * 2);
  }
}

/** Doors have their own state: switching an appliance on never opens it. */
export function updateFurnitureOpen(group, open, dt = Infinity) {
  group.userData.isOpen = !!open;
  const blend = Number.isFinite(dt) ? 1 - Math.exp(-Math.max(0, dt) * 11) : 1;
  for (const door of group.userData.openDoors || []) {
    const target = open ? door.opened : door.closed;
    door.group.rotation[door.axis] += (target - door.group.rotation[door.axis]) * blend;
    if (Math.abs(target - door.group.rotation[door.axis]) < .001) door.group.rotation[door.axis] = target;
  }
}

import {chargingPost} from './electric.js?v=giants1';
export function addFurnitureVisual(item, ctx) {
  if(item.type==='airfield')return buildField(item,ctx);
  const {THREE,parent,blob,cylinder} = ctx;
  const padded=['chair','sofa','bed','petbed'].includes(item.type);
  const box=(p,x,y,z,w,h,d,c,extra)=>{
    const m=ctx.box(p,x,y,z,w,h,d,c,extra);
    // Connected tables keep straight joining edges. Thin seams use plain boxes.
    if(item.type!=='diningtable'&&Math.min(w,h,d)>=.035&&m.isMesh){
      m.geometry=roundedBox(w,h,d,padded?.39:.16);
      m.scale.setScalar(1);m.userData.sharedGeometry=true;
    }
    return m;
  };
  const g = new THREE.Group();
  const meta = FURNITURE_BY_TYPE[item.type];
  g.position.set(item.x + .5,.13,item.z + .5);
  g.rotation.y = (item.rotation || 0) * Math.PI / 180;
  g.userData = {kind:'furniture',piece:item,toggleParts:[],waterParts:[],powerParts:[],offParts:[],openDoors:[]};
  parent.add(g);
  if(meta?.category==='arsenal')return buildRack(g,item.type,{...ctx,box});
  if(item.type==='charger')return chargingPost(g,{...ctx,box});
  if(isBike(item.type)||isPlane(item.type))return motorModel(g,item,{...ctx,box});
  if(isBuggy(item.type))return buildBuggy(g,item,{...ctx,box});
  const cream='#f5ecda', oak='#c79b68', walnut='#775d48', ink='#263c3d', metal='#aebfc1', white='#f2f4e9';
  const B=(x,y,z,w,h,d,c,extra)=>box(g,x,y,z,w,h,d,c,extra);
  const C=(x,y,z,r1,r2,h,c,n=12)=>cylinder(g,x,y,z,r1,r2,h,c,n);
  const S=(x,y,z,s,c,scale)=>blob(g,x,y,z,s,c,scale);
  const lit=(mesh,color,intensity=.7,offColor='#243d40')=>{
    mesh.material=mesh.material.clone();
    mesh.userData.ownedMaterial=true;
    g.userData.toggleParts.push({mesh,color,offColor,emissive:color,intensity});
    return mesh;
  };
  const frontDisk=(x,y,z,r,c,depth=.025)=>{const m=C(x,y,z,r,r,depth,c,20);m.rotation.x=Math.PI/2;return m;};
  const feet=(x=.28,z=.23,y=.075,h=.15)=>{for(const a of [-x,x])for(const b of [-z,z])B(a,y,b,.065,h,.065,walnut);};
  const handle=(x,y,z,w=.16)=>B(x,y,z,w,.035,.04,metal);
  const faucet=(x,y,z)=>{
    const arc=strokeBundle(g,'arched-faucet',10);
    arc.stroke([[x,y,z],[x,y+.184,z],[x,y+.241,z+.062],[x,y+.227,z+.129],[x,y+.19,z+.14]],.022,metal,.94,16);
    arc.build();C(x,y+.015,z,.044,.05,.03,metal,16);
    for(const s of [-1,1])C(x+s*.099,y+.033,z,.032,.036,.055,s<0?'#d98875':'#83bac9',16);
  };
  const water=(x,y,z,h=.18,r=.012)=>{const m=C(x,y,z,r,r,h,'#80d7e1',8);m.material=m.material.clone();m.material.transparent=true;m.material.opacity=.65;m.material.emissive.set('#275963');m.userData.ownedMaterial=true;g.userData.waterParts.push(m);return m;};
  const cabinet=(width=.8,height=.72,depth=.58)=>{B(0,height/2+.06,0,width,height,depth,cream);B(0,height+.095,0,width+.045,.075,depth+.045,oak);B(0,.045,0,width-.10,.09,depth-.08,walnut);};
  const hinge=(name,x,y,z,axis='y',opened=-1.65)=>{
    const door=new THREE.Group();door.name=name;door.position.set(x,y,z);g.add(door);
    g.userData.openDoors.push({group:door,axis,closed:0,opened});return door;
  };
  const doorBox=(door,x,y,z,w,h,d,color,extra)=>box(door,x,y,z,w,h,d,color,extra);
  const shell=(width,height,depth,color,bottom=.04)=>{
    const t=.045,cy=bottom+height/2;
    for(const x of [-(width-t)/2,(width-t)/2])B(x,cy,0,t,height,depth,color);
    B(0,cy,-(depth-t)/2,width-t,height,t,color);
    B(0,bottom+t/2,0,width,t,depth,color);B(0,bottom+height-t/2,0,width,t,depth,color);
  };
  const named=(mesh,name)=>{mesh.name=name;return mesh;};
  const television=(y=.97,z=-.13,game=false,retro=false)=>{
    B(0,y,z,.84,.53,.065,ink);lit(B(0,y,z+.038,.76,.445,.012,'#78b4bd'),game?'#619e9e':'#7fbdc4',.38);
    const picture=new THREE.Group();g.add(picture);g.userData.powerParts.push(picture);
    const pb=(x,dy,w,h,c)=>box(picture,x,y+dy,z+.046,w,h,.009,c);
    if(retro){
      pb(0,0,.74,.43,'#172b52');pb(0,-.17,.74,.055,'#c49b66');
      for(const [x,dy] of [[-.28,-.04],[-.22,-.04],[.12,.06],[.18,.06],[.24,.06]])pb(x,dy,.055,.055,'#f2c56a');
      pb(-.06,-.095,.055,.09,'#ec7454');pb(-.06,-.02,.055,.055,'#f7d798');pb(-.015,-.125,.035,.03,'#5d80a7');
      for(const x of [-.3,-.26,-.22])pb(x,.165,.025,.035,'#f7ecab');
    }else if(!game){
      if(ctx.television)ctx.television.mount(g,picture,y,z);
      else mountainChannel(THREE,picture,y,z,!!ctx.tvLayout);
    }else{
      pb(0,-.135,.75,.15,'#5e9565');
      const mountain=box(picture,-.12,y-.035,z+.055,.28,.28,.01,'#7cb18a');mountain.rotation.z=Math.PI/4;
      const sun=cylinder(picture,.24,y+.12,z+.057,.052,.052,.012,'#ffe2a0',16);sun.rotation.x=Math.PI/2;
      pb(.04,-.09,.035,.09,'#e9a177');pb(.04,-.025,.052,.045,'#ffe1a4');pb(-.29,.17,.1,.018,'#fff0bd');
    }
    B(0,y-.31,z,.055,.12,.055,ink);B(0,y-.37,z+.015,.29,.035,.16,ink);
    lit(B(.34,y-.236,z+.04,.018,.012,.012,'#8ae3b2'),'#8ae3b2',1);
  };
  const controller=(x,y,z,retro=false)=>{
    const body=B(x,y,z,.17,.04,.09,retro?'#d7d6c8':'#eaece3');
    if(!retro){S(x-.055,y-.005,z+.035,.042,'#eaece3',[.8,.45,1]);S(x+.055,y-.005,z+.035,.042,'#eaece3',[.8,.45,1]);}
    B(x-.043,y+.027,z,.042,.012,.012,ink);B(x-.043,y+.028,z,.012,.012,.042,ink);
    C(x+.045,y+.026,z-.015,.012,.012,.012,'#db6e69',8);C(x+.064,y+.026,z+.01,.012,.012,.012,'#73ac94',8);return body;
  };

  switch(item.type){
    case 'sofa':{
      B(0,.25,0,.84,.32,.67,'#287578');B(0,.55,-.27,.87,.50,.17,'#4ba5a2');
      for(const x of [-.37,.37])B(x,.39,0,.15,.42,.73,'#45a29b');
      for(const s of [-1,1]){
       B(s*.153,meta.seatHeight-.086,.04,.306,.172,.49,'#79c6b6').name='seat-pad';
       const cushion=B(s*.169,.625,-.123,.267,.269,.135,s<0?'#ffcb64':'#f59277');
       cushion.rotation.x=-.17;cushion.rotation.z=-s*.13;
       S(s*.169,.624,-.053,.024,'#fff2d2',[1,1,.39]);
      }
      B(0,.178,.336,.765,.012,.012,'#eac38d');feet(.29,.23,.07,.14);break;
    }
    case 'table':
      C(0,.63,0,.41,.41,.075,'#d1a772',32);feet(.23,.23,.30,.60);
      C(.08,.72,0,.08,.06,.12,'#eee3c9');S(.08,.84,0,.09,'#6f9468',[1,1.5,1]);B(-.16,.68,.07,.18,.025,.24,'#be7965');break;
    case 'diningtable':{
      const layout=item.diningLayout||ctx.diningLayout||getDiningLayout({furniture:[],walls:[]},item);
      const {edges,minX,maxX,minZ,maxZ}=layout,cx=(minX+maxX)/2,cz=(minZ+maxZ)/2,w=maxX-minX,d=maxZ-minZ;
      const top=B(cx,.78,cz,w,.07,d,'#d1aa78');top.name='dining-top';
      for(const [sideX,x] of [['left',minX+.09],['right',maxX-.09]])for(const [sideZ,z] of [['back',minZ+.09],['front',maxZ-.09]]){
        if(!edges[sideX]&&!edges[sideZ]){const leg=B(x,.37,z,.065,.74,.065,walnut);leg.name='dining-leg';}
      }
      for(const [side,z] of [['back',minZ+.09],['front',maxZ-.09]])if(!edges[side])B(cx,.69,z,w-.12,.11,.045,oak);
      for(const [side,x] of [['left',minX+.09],['right',maxX-.09]])if(!edges[side])B(x,.69,cz,.045,.11,d-.16,oak);
      for(const z of [-.105,.105])B(cx,.816,z,w-.03,.003,.006,'#b68b5c');
      B(0,.822,cz,.14,.008,d-.02,'#eee4ce');
      for(const x of [-.23,.23]){
        B(x,.823,.035,.36,.008,.28,'#94ad97');
        C(x,.837,.035,.11,.102,.018,cream,24);C(x,.848,.035,.081,.081,.006,white,24);
        B(x-.14,.837,.04,.012,.012,.14,metal);B(x-.14,.84,-.01,.033,.012,.035,metal);
        for(const tine of [-.012,0,.012])B(x-.14+tine,.84,-.036,.006,.012,.035,metal);
        B(x+.14,.837,.04,.015,.012,.15,metal);B(x+.143,.84,-.005,.024,.012,.07,metal);
        const mug=C(x,.876,-.19,.04,.037,.10,'#e9d2aa',16);C(x,.928,-.19,.032,.032,.004,'#725542',16);
        const mugHandle=new THREE.Mesh(new THREE.TorusGeometry(.027,.009,6,12),mug.material);
        mugHandle.position.set(x+.045,.88,-.19);g.add(mugHandle);
      }
      C(0,.881,-.075,.035,.05,.11,'#b87964',16);C(0,.98,-.075,.007,.007,.13,'#6f8c60',6);
      S(.025,1.005,-.075,.034,'#8da77a',[1,.45,.6]);
      for(let i=0;i<5;i++){const a=i*Math.PI*2/5;S(Math.cos(a)*.027,1.045,-.075+Math.sin(a)*.027,.024,'#edcf8d',[1,.55,1]);}
      S(0,1.05,-.075,.016,'#bb9062');break;
    }
    case 'bed':
      B(0,.18,0,.80,.25,.90,'#bd986e');B(0,.36,0,.76,.16,.86,'#f5ebd8');B(0,meta.seatHeight-.055,.12,.78,.11,.57,'#749690').name='mattress';
      B(0,.46,-.28,.52,.14,.20,'#fff3dc');B(0,.55,-.43,.83,.65,.07,'#be986c');
      B(0,.675,-.386,.71,.295,.070,'#ade0ca');
      for(const x of [-.22,0,.22])S(x,.676,-.347,.021,'#f9f3d1',[1,1,.44]);
      B(0,.531,.305,.758,.025,.147,'#ebae43');
      for(const x of [-.30,-.15,0,.15,.30])B(x,.546,.303,.054,.006,.054,'#fff2ca').rotation.y=.785;
      B(0,.526,-.099,.762,.025,.08,'#fef6e4');feet(.31,.34,.06,.12);break;
    case 'plant':
      C(0,.17,0,.19,.13,.34,'#cb8663');C(0,.34,0,.17,.17,.025,'#5d5740');C(0,.62,0,.025,.025,.60,'#57764b');
      C(0,.31,0,.203,.192,.063,'#eb9d65',28);C(0,.214,0,.174,.169,.025,'#ffe3b2',28);
      for(let i=0;i<11;i++){
       const a=i*2.399,leaf=S(Math.cos(a)*.112,.493+i*.044,Math.sin(a)*.112,.17,['#418466','#82b562','#548e49'][i%3],[.47,1,.195]);
       leaf.rotation.order='YXZ';leaf.rotation.y=Math.PI/2-a;leaf.rotation.x=1.11-.072*i;
      }break;
    case 'chair':
      feet(.22,.22,.15,.30);B(0,.34,0,.57,.18,.55,'#d9a168');B(0,.65,-.24,.60,.53,.13,'#d9a168');B(0,meta.seatHeight-.06,.02,.45,.12,.42,'#68b8a4').name='seat-pad';
      for(const x of [-.28,.28]){B(x,.54,0,.08,.10,.58,oak);B(x,.42,.22,.06,.24,.06,oak);}
      B(0,.70,-.155,.43,.28,.065,'#68b8a4');
      for(const x of [-.104,.104])S(x,.702,-.119,.019,'#fff3cf',[1,1,.43]);break;
    case 'wardrobe':{
      shell(.84,1.44,.50,oak);B(0,.79,-.22,.73,1.32,.012,'#87694d');
      B(0,.32,0,.75,.035,.43,oak);B(0,1.31,0,.75,.035,.43,oak);
      const rail=C(0,1.22,0,.014,.014,.68,metal);rail.rotation.z=Math.PI/2;
      for(const [i,color] of ['#749c90','#d48870','#dfbd76','#7c8eaa','#a68ca2'].entries()){
        const x=-.26+i*.13;
        named(B(x,.91,.035,.075,.46,.21,color),'wardrobe-clothes');
        B(x,1.12,.035,.11,.10,.25,color);B(x,1.205,0,.008,.06,.008,metal);
        named(B(x,.91,.148,.012,.39,.008,'#f0ddbb'),'wardrobe-clothes');
      }
      for(const [x,c] of [[-.20,'#a9bca0'],[.18,'#d9aa83']])for(let i=0;i<3;i++)B(x,.12+i*.055,.015,.27,.045,.33,c);
      for(const side of [-1,1]){
        const door=hinge(side<0?'wardrobe-left-door':'wardrobe-right-door',side*.4,0,.26,'y',side*1.65);
        doorBox(door,-side*.195,.79,0,.38,1.33,.035,'#dab98b');doorBox(door,-side*.195,.79,.025,.31,1.22,.012,'#d3ae7b');
        doorBox(door,-side*.195,.805,.039,.264,1.15,.018,'#f5d29c');
        doorBox(door,-side*.34,.79,.047,.025,.16,.035,walnut);
        blob(door,-side*.34,.79,.083,.034,'#e5a742',[1,1,.86]);
      }
      B(0,1.50,0,.87,.065,.54,walnut);feet(.33,.18,.04,.08);break;
    }
    case 'bookshelf':
      B(0,.74,-.19,.82,1.42,.05,'#a27c55');for(const x of [-.39,.39])B(x,.74,0,.06,1.42,.43,oak);
      for(const y of [.08,.44,.80,1.16,1.45])B(0,y,0,.84,.06,.44,oak);
      for(let row=0;row<3;row++)for(let i=0;i<6;i++){const colors=['#719991','#d68d6a','#dfc98f','#8e9aab','#ac6f64','#8ca770'];const h=.19+(i%3)*.035;B(-.29+i*.105,.11+row*.36+h/2,.015,.075,h,.28,colors[(i+row)%colors.length]);B(-.29+i*.105,.15+row*.36,.159,.058,.012,.008,cream);}
      B(-.18,1.22,.015,.25,.06,.28,'#ac6f64');C(.20,1.28,0,.08,.05,.18,'#e8c59b');S(.20,1.40,0,.09,'#82a477',[1,.9,1]);break;
    case 'lamp':
      C(0,.04,0,.19,.21,.08,walnut,20);C(0,.65,0,.022,.03,1.22,'#9d8a69');
      lit(C(0,1.27,0,.14,.25,.34,'#f2dba8',16),'#ffe2a1',.65,'#c5b89a');C(0,1.45,0,.045,.045,.025,walnut);break;
    case 'ceilingfan':{
      // The mounting cap meets the 2.33 m ceiling (the furniture origin is .13 m).
      C(0,2.17,0,.11,.085,.06,'#e8e1cf',24);C(0,2.055,0,.025,.025,.20,metal,16);
      C(0,1.935,0,.105,.095,.09,cream,24);
      const rotor=new THREE.Group();rotor.name='ceiling-fan-rotor';rotor.position.y=1.94;g.add(rotor);
      for(let i=0;i<4;i++){
        const blade=new THREE.Group();blade.name='ceiling-fan-blade';blade.rotation.y=i*Math.PI/2;rotor.add(blade);
        box(blade,.15,0,0,.16,.022,.055,metal);
        const paddle=box(blade,.325,0,.018,.28,.025,.12,oak);paddle.rotation.x=.12;paddle.rotation.y=-.08;
        box(blade,.326,.014,.02,.23,.004,.008,'#dec298');
      }
      g.userData.fanRotor=rotor;
      C(0,1.88,0,.12,.135,.055,walnut,24);
      lit(S(0,1.835,0,.135,'#ffe2a1',[1,.48,1]),'#ffe2a1',.9,'#d3c7a7');
      if(ctx.active===true){
        const light=new THREE.PointLight('#ffd697',2.7,7,2);light.name='ceiling-fan-light';light.position.set(0,1.77,0);g.add(light);
        g.userData.roomLights=[{light,intensity:2.7}];
      }
      break;
    }
    case 'robotvacuum':{
      C(0,.065,0,.235,.235,.09,'#42524f',40);
      C(0,.107,0,.232,.238,.075,white,40);C(0,.151,0,.213,.224,.017,'#e5eadf',40);
      C(0,.163,-.075,.066,.068,.036,'#ebeee6',24);C(0,.185,-.075,.057,.057,.009,ink,24);
      C(0,.192,-.075,.048,.052,.009,white,24);
      for(const x of [-.13,.13])B(x,.081,.194,.047,.027,.012,'#233b3a');
      const button=C(0,.169,.07,.021,.021,.009,metal,20);button.name='vacuum-power-button';
      lit(B(0,.171,.115,.047,.008,.013,'#83cfad'),'#83cfad',.7,'#65766f');
      B(0,.163,-.005,.15,.004,.005,'#c4ccc1');
      const brushes=[];
      for(const side of [-1,1]){
        const brush=new THREE.Group();brush.name='vacuum-side-brush';brush.position.set(side*.175,.029,.14);g.add(brush);
        cylinder(brush,0,0,0,.027,.027,.012,ink,12);
        for(let i=0;i<3;i++){
          const arm=new THREE.Group();arm.rotation.y=i*Math.PI*2/3;brush.add(arm);
          for(const offset of [-.009,0,.009])box(arm,.048,0,offset,.095,.007,.004,'#8a998a');
        }
        brushes.push(brush);
      }
      g.userData.vacuumParts={brushes};break;
    }
    case 'iphone':
    case 'headphones':
    case 'tvremote':
    case 'tablet':
      g.position.y=.13+(Number.isFinite(ctx.supportHeight)?ctx.supportHeight:0);
      addGadgetVisual(item.type,{THREE,parent:g,box,blob,cylinder});break;
    case 'fridge':{
      shell(.64,1.44,.63,white);B(0,.04,0,.53,.08,.51,ink);B(0,.77,-.28,.54,1.31,.015,'#d3e1d5');
      for(const y of [.32,.66,1.01])B(0,y,.015,.53,.025,.51,'#b8cfd0');
      for(const [x,z] of [[-.15,.08],[-.04,.10],[.11,.045]]){named(S(x,.39,z,.065,x<0?'#de8869':'#97b16d'),'fridge-food');C(x,.453,z,.006,.006,.022,walnut,6);}
      named(B(-.16,.79,.045,.105,.22,.13,'#eee9d3'),'fridge-milk');B(-.16,.92,.045,.075,.04,.12,white);B(-.16,.79,.113,.08,.10,.006,'#91b7b6');
      for(const [x,color,name] of [[0,'#c94b3e','cola'],[.15,'#509951','sprite']]){
        named(C(x,.77,.06,.048,.048,.18,color,16),`fridge-${name}`);
        C(x,.866,.06,.046,.046,.012,metal,16);B(x,.77,.108,.055,.035,.004,white);
      }
      B(-.10,1.04,.06,.29,.025,.26,white);
      named(S(-.10,1.085,.06,.12,'#965c42',[1,.28,.8]),'fridge-steak');
      for(const x of [-.16,-.10,-.04])B(x,1.12,.06,.012,.006,.13,'#593c2e');
      for(const z of [-.07,.02])named(S(.14,1.075,z,.09,'#c88061',[1.15,.35,.35]),'fridge-sausages');
      named(S(-.13,.14,.10,.10,'#d49b57',[1.35,.45,.65]),'fridge-hotdog');S(-.13,.175,.10,.09,'#a9573e',[1.4,.3,.3]);
      const salami=named(C(.14,.15,.10,.055,.055,.18,'#ac5e59',12),'fridge-sausage');salami.rotation.z=Math.PI/2;
      lit(B(0,1.425,.19,.15,.025,.06,'#e3f1c3'),'#e3f1c3',.7,'#c5d9c4');
      const door=hinge('fridge-door',-.295,0,.335);
      box(door,.295,.77,0,.60,1.40,.055,'#adddd0');box(door,.295,1.065,.033,.57,.014,.01,'#689d97');
      for(const [x,y,tint] of [[.104,.903,'#f18470'],[.219,.841,'#ffcf52'],[.152,.742,'#4e97a8']]){
       blob(door,x,y,.041,.041,tint,[1,1,.45]);blob(door,x-.008,y+.013,.059,.007,'#fffce1');
      }
      box(door,.52,.91,.047,.035,.22,.04,metal);box(door,.52,1.22,.047,.035,.17,.04,metal);box(door,.17,1.29,.04,.12,.13,.014,'#e9c77c');
      for(const y of [.40,.75]){doorBox(door,.295,y,-.065,.48,.075,.085,white);for(const x of [.17,.39]){cylinder(door,x,y+.10,-.065,.034,.034,.16,x<.3?'#b9d5a1':'#e6b47a',10);}}
      lit(doorBox(door,.425,1.43,.034,.15,.045,.012,'#b9e8cf'),'#b9e8cf',.7);break;
    }
    case 'stove':{
      shell(.79,.80,.66,white);B(0,.86,0,.81,.05,.69,ink);B(0,.44,-.29,.68,.63,.025,ink);B(0,.755,.32,.70,.15,.04,white);
      for(const y of [.24,.48]){B(0,y,0,.61,.018,.53,metal);for(const x of [-.24,-.12,0,.12,.24])B(x,y+.012,0,.008,.008,.50,ink);}
      named(B(0,.28,.015,.43,.045,.32,'#bb8057'),'oven-tray');lit(B(0,.69,.06,.53,.018,.035,'#e7a25d'),'#b97542',.65,'#4e5552');
      const door=hinge('oven-door',0,.13,.338,'x',1.48);
      doorBox(door,0,.265,0,.68,.53,.035,metal);
      lit(doorBox(door,0,.265,.025,.55,.37,.015,'#e7a25d'),'#b97542',.55,'#243a3b');doorBox(door,0,.49,.045,.54,.035,.04,metal);
      for(const x of [-.20,.20])for(const z of [-.18,.18]){C(x,.895,z,.125,.125,.018,'#4f5e5c',20);lit(C(x,.906,z,.078,.078,.009,'#de8257',20),'#e88451',.6,'#6d7773');}
      for(const x of [-.26,-.087,.087,.26])frontDisk(x,.77,.345,.035,ink);break;
    }
    case 'sink':{
      shell(.82,.74,.64,cream,.06);B(0,.835,0,.865,.075,.685,oak);B(0,.045,0,.72,.09,.56,walnut);
      B(0,.825,0,.61,.012,.43,metal);B(0,.835,.015,.48,.012,.30,'#617d80');
      for(const x of [-.29,.29])B(x,.855,0,.05,.06,.43,metal);for(const z of [-.195,.195])B(0,.855,z,.61,.06,.04,metal);
      faucet(0,.87,-.21);water(0,.94,-.07,.16);C(0,.52,-.13,.035,.035,.44,metal);B(.09,.31,-.13,.18,.06,.06,metal);
      named(B(-.23,.24,.08,.13,.28,.11,'#94b7a1'),'sink-supplies');B(-.23,.40,.08,.06,.04,.08,white);B(.21,.15,.07,.18,.10,.23,'#d6c99e');
      for(const side of [-1,1]){
        const door=hinge(side<0?'sink-left-door':'sink-right-door',side*.38,0,.333,'y',side*1.65);
        doorBox(door,-side*.185,.42,0,.365,.65,.035,cream);doorBox(door,-side*.27,.63,.03,.12,.035,.04,metal);
      }break;
    }
    case 'microwave':{
      cabinet(.75,.58,.55);shell(.73,.43,.51,white,.645);B(-.075,.86,-.22,.49,.33,.025,ink);B(.276,.86,.255,.15,.40,.035,white);
      named(C(-.075,.72,.015,.17,.17,.015,cream,24),'microwave-plate');named(S(-.075,.77,.015,.11,'#d4a273',[1,.38,.7]),'microwave-food');
      const door=hinge('microwave-door',-.335,0,.265);
      doorBox(door,.26,.87,0,.52,.34,.035,ink);lit(doorBox(door,.26,.87,.023,.41,.23,.009,'#d8bc84'),'#bba36b',.35,'#304646');doorBox(door,.49,.87,.045,.028,.20,.04,metal);
      lit(B(.278,.965,.267,.105,.05,.015,'#9bdbb8'),'#9bdbb8',.7);for(const y of [.86,.78])frontDisk(.28,y,.272,.026,metal);
      for(const x of [-.23,.23])B(x,.66,0,.07,.05,.35,ink);break;
    }
    case 'washer':{
      shell(.72,.80,.65,white);B(0,.85,0,.75,.06,.69,cream);B(0,.74,.317,.64,.19,.035,white);B(0,.085,.317,.64,.09,.035,white);
      for(const x of [-.30,.30])B(x,.40,.317,.075,.56,.035,white);
      frontDisk(0,.40,.21,.225,ink,.12);frontDisk(0,.40,.277,.195,metal,.012);frontDisk(0,.40,.287,.17,'#4b686b',.008);
      for(const [x,y,c] of [[-.07,.38,'#d7d6b4'],[.06,.32,'#a1bab2'],[.055,.43,'#b7c6d4']])named(S(x,y,.303,.075,c,[1,.7,.40]),'washer-laundry');
      const door=hinge('washer-door',-.232,.40,.343);
      const ringMaterial=new THREE.MeshStandardMaterial({color:metal,roughness:.4});
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.216,.027,8,32),ringMaterial);ring.userData.ownedMaterial=true;ring.position.x=.232;door.add(ring);
      const glass=cylinder(door,.232,0,.012,.188,.188,.012,'#8db9bf',28);glass.rotation.x=Math.PI/2;glass.material=glass.material.clone();glass.userData.ownedMaterial=true;glass.material.transparent=true;glass.material.opacity=.38;
      doorBox(door,.428,0,.03,.042,.12,.035,white);
      B(-.20,.73,.334,.22,.075,.02,metal);frontDisk(.17,.73,.345,.045,metal);lit(B(.02,.73,.34,.095,.045,.02,'#8ecdb3'),'#8ecdb3',.6);break;
    }
    case 'dishwasher':{
      shell(.72,.80,.65,'#cbd7d4');B(0,.85,0,.75,.06,.69,cream);B(0,.45,-.29,.61,.67,.025,'#6c8480');
      for(const y of [.21,.47]){B(0,y,.015,.59,.018,.51,metal);for(const z of [-.19,-.06,.07,.20])B(0,y+.04,z,.56,.012,.012,metal);}
      for(const x of [-.20,-.10,0,.10,.20]){
        const plate=C(x,.34,.035,.102,.102,.018,cream,20);plate.rotation.z=Math.PI/2;plate.name='dishwasher-dishes';
        C(x,.55,.035,.038,.032,.13,x<0?'#a9c3ba':'#ddbd91',12);
      }
      const door=hinge('dishwasher-door',0,.10,.335,'x',1.50);
      doorBox(door,0,.34,0,.65,.65,.035,'#e8ede1');doorBox(door,0,.655,.01,.66,.09,.025,metal);doorBox(door,0,.54,.04,.44,.035,.04,metal);
      lit(doorBox(door,.16,.655,.03,.12,.035,.012,'#9bd8b7'),'#9bd8b7',.8);for(const x of [-.24,-.17,-.10])doorBox(door,x,.655,.029,.018,.018,.009,ink);break;
    }
    case 'toilet':
      B(0,.60,-.25,.48,.58,.22,white);B(0,.91,-.25,.51,.05,.25,cream);B(.13,.945,-.25,.09,.025,.055,metal);
      S(0,.234,.06,.23,white,[.78,1,1]);S(0,.385,.06,.27,white,[.88,.49,1]);
      const seat=C(0,meta.seatHeight-.026,.082,.244,.225,.052,cream,32);
      seat.scale.z=1.1;seat.name='seat-pad';
      S(0,.552,.084,.179,'#aac8ca',[.82,.05,1]);
      const flush=S(0,.556,.084,.165,'#7ad4df',[.8,.08,1]);g.userData.waterParts.push(flush);B(0,.08,.035,.33,.14,.37,white);break;
    case 'basin':
      B(0,.37,-.08,.24,.70,.25,white);B(0,.78,0,.70,.15,.56,white);B(0,.865,.02,.48,.014,.33,'#6c8a8b');
      for(const x of [-.31,.31])B(x,.87,0,.08,.08,.57,white);B(0,.87,.255,.61,.08,.06,white);B(0,.87,-.255,.61,.08,.06,white);
      faucet(0,.90,-.23);water(0,.975,-.09,.22);B(0,.04,-.08,.36,.08,.34,white);break;
    case 'shower':{
      B(0,.08,0,.86,.16,.86,white);B(0,.17,0,.70,.035,.70,'#d4ddd1');C(.22,.193,.22,.045,.045,.015,metal);
      B(0,.99,-.405,.83,1.68,.025,'#a0ced0',{transparent:true,opacity:.28,roughness:.16});B(-.405,.99,0,.025,1.68,.83,'#a0ced0',{transparent:true,opacity:.25,roughness:.16});
      B(.405,.99,0,.025,1.68,.83,'#a0ced0',{transparent:true,opacity:.20,roughness:.16});
      for(const x of [-.42,.42])B(x,.99,-.42,.035,1.74,.035,metal);B(-.42,.99,.42,.035,1.74,.035,metal);B(0,1.86,-.42,.86,.035,.035,metal);B(-.42,1.86,0,.035,.035,.86,metal);
      B(.42,.99,.42,.035,1.74,.035,metal);B(.42,1.86,0,.035,.035,.86,metal);B(0,1.86,.42,.86,.035,.035,metal);
      const door=hinge('shower-door',-.395,0,.42,'y',-1.50);
      doorBox(door,.395,.99,0,.77,1.66,.018,'#a0ced0',{transparent:true,opacity:.20,roughness:.16});
      for(const x of [0,.79])doorBox(door,x,.99,0,.025,1.68,.025,metal);
      for(const y of [.15,1.83])doorBox(door,.395,y,0,.79,.025,.025,metal);
      doorBox(door,.70,.99,.035,.022,.21,.035,metal);
      C(0,1.10,-.36,.025,.025,1.30,metal);B(0,1.76,-.23,.045,.045,.28,metal);C(0,1.73,-.10,.13,.13,.035,metal,20);
      for(const x of [-.065,0,.065])for(const z of [-.15,-.08,-.01])water(x,.97,z,1.43,.005);frontDisk(.15,.99,-.36,.04,metal);break;
    }
    case 'bathtub':
      B(0,.27,0,.89,.45,.81,white);B(0,.51,0,.73,.025,.62,'#acc6c4');
      for(const x of [-.405,.405])B(x,.52,0,.09,.08,.85,cream);for(const z of [-.38,.38])B(0,.52,z,.82,.08,.09,cream);
      const bathwater=B(0,.55,0,.71,.015,.59,'#8bd7d8',{transparent:true,opacity:.75,roughness:.14});g.userData.waterParts.push(bathwater);
      faucet(0,.56,-.34);water(0,.635,-.20,.22);B(.28,.59,.30,.16,.035,.12,'#b9cdb0');break;
    case 'tv':
      if(ctx.tvLayout){
        const first=ctx.tvLayout.main;
        B(first?.018:-.018,.215,0,.96,.39,.48,walnut);
        B(first?.018:-.018,.424,0,.966,.04,.5,oak);
        B(0,.233,.249,.86,.255,.03,'#e4c89c');handle(0,.292,.279,.145);
        if(first){
          const start=g.children.length;
          television(.94,-.10);
          const panel=new THREE.Group();panel.name='joined-tv';
          panel.add(...g.children.slice(start));
          panel.position.set(.5,-.635,0);panel.scale.set(2.19,1.96,1);g.add(panel);
        }
        break;
      }
      cabinet(.84,.42,.49);television(.94,-.10);B(-.24,.27,.257,.27,.16,.025,'#acbdac');B(.21,.27,.257,.31,.16,.025,'#d5b17d');handle(.21,.30,.285,.10);break;
    case 'console':
    case 'retroconsole':{
      const retro=item.type==='retroconsole';cabinet(.84,.45,.56);television(.97,-.16,true,retro);
      if(retro){B(-.13,.60,.13,.31,.10,.21,'#cdcec3');B(-.13,.655,.10,.15,.05,.10,'#7a827e');B(-.13,.69,.08,.14,.045,.05,'#4e665d');B(-.13,.66,.205,.18,.012,.015,ink);lit(B(-.25,.60,.242,.015,.015,.01,'#df8877'),'#df8877',.7);controller(.24,.58,.20,true);}
      else{B(-.29,.73,.04,.13,.35,.25,'#ecefe4');B(-.29,.73,.172,.045,.30,.014,ink);lit(B(-.25,.87,.175,.012,.035,.012,'#8ec4dc'),'#8ec4dc',1);controller(.08,.58,.20);controller(.30,.58,.20);}
      B(0,.26,.295,.67,.20,.02,'#ac8860');B(0,.26,.309,.015,.20,.01,walnut);break;
    }
    case 'computer':
      B(0,.73,0,.86,.075,.63,oak);feet(.36,.23,.36,.72);B(-.08,1.08,-.15,.59,.38,.045,ink);
      lit(B(-.08,1.08,-.12,.53,.32,.01,'#8ec2c4'),'#8ec2c4',.35);B(-.08,.84,-.15,.045,.17,.045,ink);B(-.08,.78,-.12,.23,.025,.14,ink);
      B(-.09,.79,.15,.44,.03,.17,cream);for(let row=0;row<3;row++)for(let i=0;i<8;i++)B(-.27+i*.052,.809,.095+row*.045,.035,.008,.025,'#a9b9b1');S(.29,.80,.15,.045,cream,[.75,.45,1.3]);
      B(.29,1.00,-.15,.18,.45,.27,ink);lit(B(.29,1.12,-.008,.10,.04,.015,'#cdaa76'),'#cdaa76',.8);frontDisk(.29,.93,-.006,.043,'#465e5c');break;
    case 'speakers':
      for(const x of [-.29,.29]){B(x,.42,0,.26,.80,.45,walnut);B(x,.44,.232,.23,.73,.025,ink);frontDisk(x,.34,.26,.088,'#526462',.02);frontDisk(x,.64,.26,.046,'#9fa992',.02);frontDisk(x,.34,.28,.033,ink,.008);}
      B(0,.25,0,.29,.43,.40,'#455652');B(0,.25,.213,.25,.36,.015,ink);lit(B(0,.35,.225,.18,.055,.01,'#a0ddbb'),'#a0ddbb',.9);
      frontDisk(-.05,.19,.229,.026,metal);frontDisk(.05,.19,.229,.026,metal);break;
    case 'cat':
    case 'dog':{
      const pet=attachAnimal(g,item.type);
      if(pet){g.userData.petParts=pet;break;}
      const cat=item.type==='cat',fur=cat?'#df8c4d':'#d99c58',darkFur=cat?'#ae5635':'#884429',pale='#fff0d4';
      // A single smooth sphere is reused by all of this animal's soft volumes.
      // The fur colours follow the anatomy instead of adding faceted polygons.
      const petSphere=new THREE.SphereGeometry(1,24,16);
      const smooth=(parent,x,y,z,r,color,scale=[1,1,1])=>{
        const m=blob(parent,x,y,z,r,color,scale);m.geometry=petSphere;m.scale.set(r*scale[0],r*scale[1],r*scale[2]);return m;
      };
      const segment=(parent,a,b,ra,rb,color)=>{
        const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);
        const m=cylinder(parent,0,0,0,rb,ra,delta.length(),color,16);
        m.position.copy(start.add(end).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return m;
      };
      const curve=(parent,points,r,color,taper=1)=>{
        const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
        const geometry=new THREE.TubeGeometry(path,24,r,10,false),position=geometry.attributes.position;
        for(let i=0;i<=24;i++){const center=path.getPointAt(i/24),factor=1-(1-taper)*i/24;for(let j=0;j<=10;j++){const k=i*11+j;position.setXYZ(k,center.x+(position.getX(k)-center.x)*factor,center.y+(position.getY(k)-center.y)*factor,center.z+(position.getZ(k)-center.z)*factor);}}
        geometry.computeVertexNormals();const m=cylinder(parent,0,0,0,r,r,.01,color,6);m.geometry.dispose();m.geometry=geometry;return m;
      };
      const body=smooth(g,0,cat?.34:.39,-.055,cat?.19:.215,fur,cat?[.72,.84,1.45]:[.80,.94,1.40]);body.name='pet-ribcage';
      smooth(g,0,cat?.32:.35,-.20,cat?.132:.155,fur,[1,1.12,.90]);
      smooth(g,0,cat?.36:.42,.12,cat?.123:.155,fur,[.98,1.12,.90]);
      smooth(g,0,cat?.29:.34,.14,cat?.10:.13,pale,[.82,1.10,.75]);
      smooth(g,0,cat?.41:.48,.18,cat?.09:.12,fur,[.85,1.22,.9]);
      smooth(g,0,cat?.235:.265,-.025,cat?.13:.15,pale,[.73,.49,1.42]).name='pet-belly';
      for(const side of [-1,1]){
        smooth(g,side*(cat?.089:.11),cat?.34:.38,-.18,cat?.083:.105,fur,[.70,1.23,1.05]).name='pet-haunch';
        smooth(g,side*(cat?.076:.095),cat?.36:.42,.115,cat?.065:.09,fur,[.71,1.18,.88]).name='pet-shoulder';
      }
      if(cat){
        for(const side of [-1,1])for(const z of [-.19,-.075,.035])curve(g,[[side*.025,.493,z-.025],[side*.105,.466,z],[side*.137,.397,z+.032]],.009,darkFur,.6).name='fur-marking';
      }else{
        smooth(g,-.12,.435,-.13,.14,darkFur,[.42,.76,1.04]).name='fur-marking';
        smooth(g,.10,.50,-.15,.13,'#936d4b',[.69,.30,1.13]).name='fur-marking';
      }
      const legs=[];
      for(const x of cat?[-.10,.10]:[-.125,.125])for(const z of [-.19,.16]){
        const front=z>0,leg=new THREE.Group(),height=cat?.30:.35;leg.position.set(x,height,z);leg.name=front?'front-leg':'hind-leg';leg.userData.frontLeg=front;leg.userData.side=Math.sign(x);g.add(leg);
        const joint=[0,cat?-.13:-.16,front?.012:.045],ankle=[0,-height+.075,front?.012:-.006];
        smooth(leg,0,-.025,front?-.015:0,cat?.055:.071,fur,front?[.8,1.15,.85]:[1,1.35,1.13]);
        segment(leg,[0,0,0],joint,cat?.037:.049,cat?.026:.033,fur);
        smooth(leg,...joint,cat?.029:.039,fur,[1,1.12,1]);segment(leg,joint,ankle,cat?.025:.033,cat?.022:.028,front?pale:fur);
        const paw=smooth(leg,0,-height+.041,.035,cat?.046:.055,pale,[.82,.55,1.25]);paw.name='pet-paw';
        for(const toe of [-1,0,1]){const t=smooth(leg,toe*(cat?.020:.025),-height+.035,cat?.073:.080,cat?.017:.020,pale,[.75,.66,1]);t.name='pet-toe';}
        for(const toe of [-.5,.5])curve(leg,[[toe*(cat?.023:.028),-height+.049,.082],[toe*(cat?.023:.028),-height+.033,.089]],.0025,'#b19b80');
        legs.push(leg);
      }
      const head=new THREE.Group();head.name='pet-head';head.position.set(0,cat?.49:.56,cat?.24:.22);g.add(head);
      head.scale.setScalar(cat?1.14:1.085);
      const eyes=[],ears=[];
      function eyePart(side,x,y,z,r,c,scale,name){
        const m=smooth(head,side*x,y,z,r,c,scale);
        if(name)m.name=name;
        eyes.push({mesh:m,y,sy:m.scale.y});
        return m;
      }
      const tufts=strokeBundle(head,'cheek-fur');
      for(const s of [-1,1]){
       for(let k=0;k<4;k++){
        const h=-.009-k*.016;
        tufts.stroke([[s*.082,h,.042],[s*.119,h-.009,.068],[s*(.154-.007*k),h-.021,.059]],.013,k<2?fur:pale,.06,6);
       }
       if(cat){
        for(let i=0;i<2;i++)tufts.stroke([[s*.112,.039-i*.025,.067],[s*.102,.022-i*.025,.089],[s*.087,.012-i*.025,.104]],.007,darkFur,.06,7);
       }else{
        tufts.stroke([[s*.008,.138,.01],[s*.02,.111,.095],[s*.005,.06,.137],[0,-.018,.15]],.017,pale,.58,12);
       }
      }
      tufts.build();
      smooth(head,0,0,0,cat?.132:.145,fur,cat?[1,.94,.92]:[.95,1.02,1.03]);
      for(const side of [-1,1])smooth(head,side*(cat?.079:.088),-.031,.066,cat?.064:.075,fur,[.85,.86,.82]);
      if(cat){
        const outline=new THREE.Shape();outline.moveTo(-.056,0);outline.quadraticCurveTo(-.046,.065,0,.145);outline.quadraticCurveTo(.028,.130,.057,.005);outline.quadraticCurveTo(0,-.012,-.056,0);
        for(const side of [-1,1]){
          const ear=cylinder(head,side*.085,.075,-.032,.01,.01,.01,fur,6);ear.geometry.dispose();ear.geometry=new THREE.ExtrudeGeometry(outline,{depth:.035,bevelEnabled:true,bevelThickness:.009,bevelSize:.008,bevelSegments:4,steps:1,curveSegments:10});ear.rotation.z=-side*.17;ear.name='pet-ear';
          const inner=cylinder(head,side*.085,.087,.015,.01,.01,.01,'#bc9589',6);inner.geometry.dispose();inner.geometry=new THREE.ShapeGeometry(outline,10);inner.scale.set(.66,.70,1);inner.rotation.z=-side*.17;
          ears.push([ear,inner]);
          eyePart(side,.058,.024,.112,.034,'#52352e',[1,.82,.43]);
          eyePart(side,.058,.024,.123,.028,'#75c9a2',[1,.88,.37],'pet-eye');
          eyePart(side,.058,.024,.131,.017,'#233439',[.71,1.22,.48]);
          eyePart(side,.058-side*.006,.034,.14,.0075,'#fffefa');
          curve(head,[[side*.02,.077,.106],[side*.033,.107,.088],[side*.045,.12,.06]],.007,darkFur,.5);
        }
        smooth(head,0,-.073,.096,.042,pale,[.95,.55,.72]);
        for(const side of [-1,1]){
          smooth(head,side*.033,-.042,.116,.045,pale,[1,.75,.70]);
          for(const [i,y] of [-.033,-.049,-.065].entries())curve(head,[[side*.055,y,.14],[side*.116,y+.003*(1-i),.155],[side*.19,y+.02*(1-i),.155]],.0022,'#e2d9c5',.35).name='cat-whisker';
          for(const [x,y] of [[.036,-.04],[.052,-.05],[.041,-.061]])smooth(head,side*x,y,.144,.0035,'#826e56');
        }
        smooth(head,0,-.030,.152,.018,'#956b65',[1.1,.7,.55]).name='pet-nose';
        curve(head,[[0,-.038,.154],[0,-.057,.145],[-.022,-.067,.139]],.0035,'#796558');curve(head,[[0,-.057,.145],[.022,-.067,.139]],.0035,'#796558');
      }else{
        for(const side of [-1,1]){
          const ear=smooth(head,side*.128,-.026,-.028,.102,darkFur,[.52,1.50,.69]);ear.rotation.z=side*.17;ear.name='pet-ear';
          const fold=smooth(head,side*.139,-.061,.021,.065,'#8f6650',[.50,1.32,.28]);fold.rotation.z=side*.17;
          ears.push([ear,fold]);
          eyePart(side,.061,.031,.126,.031,'#42302c',[1,.96,.49]);
          eyePart(side,.061,.031,.137,.024,'#915939',[1,1,.48],'pet-eye');
          eyePart(side,.061,.031,.144,.017,'#251d24',[1,1,.5]);
          eyePart(side,.061-side*.006,.042,.153,.008,'#ffffff');
          smooth(head,side*.061,.070,.113,.036,'#d3a77c',[1,.39,.48]);
          smooth(head,side*.046,-.051,.155,.064,pale,[.94,.65,1.12]);
          for(const [x,y] of [[.042,-.05],[.056,-.065],[.032,-.069]])smooth(head,side*x,y,.210,.0036,'#8e7b64');
        }
        smooth(head,0,-.087,.156,.063,pale,[1.15,.44,1.13]);
        smooth(head,0,-.031,.218,.032,'#2c302d',[1.17,.73,.65]).name='pet-nose';
        for(const side of [-1,1])smooth(head,side*.018,-.026,.237,.008,'#172322',[1,.65,.50]);
        curve(head,[[-.064,-.081,.192],[-.033,-.092,.209],[0,-.095,.212],[.033,-.092,.209],[.064,-.081,.192]],.004,'#796251');
      }
      const tongue=cat?null:smooth(head,0,-.109,.212,.029,'#f37e81',[.91,1.09,.31]);
      if(tongue)tongue.name='dog-tongue';
      const collar=C(0,cat?.399:.45,.182,.01,.01,.01,cat?'#22aca6':'#e95043');collar.geometry.dispose();collar.geometry=new THREE.TorusGeometry(cat?.104:.131,.017,10,32);collar.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(0,.82,.57).normalize());collar.name='pet-collar';
      smooth(g,0,cat?.321:.358,cat?.274:.301,.031,'#ffbd45',[.91,1,.45]).name='name-tag';
      const tail=new THREE.Group();tail.name='pet-tail';tail.position.set(0,cat?.36:.40,-.29);g.add(tail);
      if(cat){
        curve(tail,[[0,0,0],[0,.07,-.10],[.015,.23,-.12],[.025,.36,-.07],[.055,.39,-.035]],.030,fur,.52).name='pet-tail-curve';
        curve(tail,[[.025,.36,-.07],[.038,.387,-.05],[.055,.39,-.035]],.018,darkFur,.7);
      }else{
        curve(tail,[[0,0,0],[0,.065,-.10],[.015,.17,-.145],[.035,.25,-.12]],.046,fur,.35).name='pet-tail-curve';
        curve(tail,[[.020,.19,-.143],[.027,.225,-.134],[.035,.25,-.12]],.021,pale,.55);
      }
      for(const pair of ears)for(const part of pair)part.userData.restAngle=part.rotation.z;
      g.userData.petParts={head,tail,legs,body,eyes,ears,tongue,chestHeight:body.scale.y};
      for(const part of [head,tail,...legs]){part.userData.basePosition=part.position.clone();part.userData.baseRotation=part.rotation.clone();}
      break;
    }
    case 'foodbowl':
    case 'waterbowl':{
      const food=item.type==='foodbowl', color=food?'#d8956a':'#7aadae';
      const bowl=C(0,.065,0,.25,.285,.13,color,24);C(0,.136,0,.224,.224,.012,food?'#8b6049':'#4e7277',24);
      const rim=new THREE.Mesh(new THREE.TorusGeometry(.237,.025,6,24),bowl.material);rim.rotation.x=Math.PI/2;rim.position.y=.14;g.add(rim);
      // A little paw on the front makes even an empty bowl recognisable.
      S(0,.075,.270,.035,cream,[1,.75,.25]);for(const x of [-.043,0,.043])S(x,.108,.254,.015,cream,[.8,1,.4]);
      const contents=new THREE.Group();g.add(contents);g.userData[food?'powerParts':'waterParts'].push(contents);
      if(food){
        cylinder(contents,0,.148,0,.20,.20,.018,'#a77546',20);
        for(let i=0;i<18;i++){const a=i*2.39996,r=.045+Math.sqrt(i/18)*.14;blob(contents,Math.cos(a)*r,.171+(i%3)*.006,Math.sin(a)*r,.027,i%2?'#bb8c53':'#8f633e',[1,.65,.85]);}
      }else{
        const surface=cylinder(contents,0,.149,0,.211,.211,.014,'#93dce0',24);surface.material=surface.material.clone();surface.material.roughness=.16;surface.material.metalness=.18;surface.userData.ownedMaterial=true;
        box(contents,-.055,.160,.065,.10,.006,.018,'#d6f1e7');box(contents,.065,.160,-.045,.045,.006,.012,'#d6f1e7');
      }
      break;
    }
    case 'litterbox':{
      B(0,.045,0,.70,.09,.60,'#8aa8a1');B(0,.097,0,.58,.028,.48,'#ddc9a5');
      for(const x of [-.32,.32])B(x,.13,0,.06,.19,.61,'#aac3b7');
      B(0,.13,-.275,.65,.19,.055,'#aac3b7');B(0,.085,.275,.65,.095,.055,'#aac3b7');
      for(let i=0;i<15;i++){const x=((i*7)%13)/13*.49-.245,z=((i*3)%11)/11*.37-.185;S(x,.118,z,.014,i%2?'#bdab8b':'#f0e0bf',[1,.4,1]);}
      const dirt=new THREE.Group();g.add(dirt);g.userData.offParts.push(dirt);
      for(const [x,z,s] of [[-.12,.04,.065],[-.07,.04,.055],[-.035,.035,.045],[.12,-.09,.05]])blob(dirt,x,.15,z,s,'#765b42',[1,.6,.8]);
      const scoop=new THREE.Group();scoop.position.set(.255,.19,-.22);scoop.rotation.z=-.25;g.add(scoop);
      box(scoop,0,.08,0,.025,.23,.025,'#ddac75');box(scoop,0,-.045,0,.11,.06,.035,'#ddac75');break;
    }
    case 'scratchingpost':
      B(0,.055,0,.65,.11,.58,'#9d8370');B(0,.117,0,.61,.025,.54,'#c4b39c');C(0,.52,0,.115,.115,.80,'#c3a173',16);
      for(let i=0;i<14;i++)C(0,.145+i*.054,0,.118,.118,.018,i%2?'#dec396':'#d4b886',16);
      C(0,.95,0,.16,.16,.07,'#a78e79',16);B(.12,.91,0,.25,.035,.035,'#8d735f');C(.235,.78,0,.008,.008,.25,'#e9d3af',6);S(.235,.63,0,.072,'#ce8d70');break;
    case 'catwalk':{
      B(0,.055,0,.84,.11,.81,'#b79d80');B(0,.116,0,.80,.025,.77,'#d3c1a3');
      // Staggered, overlapping steps form a continuous little climbing route.
      for(const [x,y,z,w,d] of [[.23,.25,.22,.35,.36],[-.17,.56,.17,.46,.38],[.16,.94,-.08,.46,.43],[-.14,1.30,-.17,.47,.40]]){
        C(x,y/2,z,.065,.065,y,'#c6aa7f',12);B(x,y,z,w,.065,d,'#d7bc95');B(x,y+.04,z,w-.025,.025,d-.025,'#a6b8a0');
      }
      B(-.17,.325,.17,.41,.40,.34,'#a28d74');B(-.17,.33,.346,.25,.27,.018,'#555e50');
      B(-.17,.21,.362,.25,.035,.055,'#cfb68f');B(-.14,1.36,-.35,.46,.13,.045,'#b3c3aa');
      for(const x of [-.35,.07])B(x,1.36,-.17,.045,.13,.36,'#b3c3aa');
      C(.32,.76,-.14,.008,.008,.28,cream,6);S(.32,.60,-.14,.064,'#cb8d6c');break;
    }
    case 'petbed':{
      S(0,.10,0,.40,'#a97962',[1,.24,.87]);S(0,.145,.015,.345,'#e5c6a0',[1,.20,.84]);
      for(let i=0;i<9;i++){const a=-Math.PI*.10+i*Math.PI*1.20/8;S(Math.cos(a)*.31,.21,-Math.sin(a)*.27,.115,'#bb8d74',[1,.8,1]);}
      const pillow=B(.03,.19,.045,.38,.075,.30,'#bdd0b2');pillow.rotation.y=.12;B(.03,.23,.045,.05,.008,.28,'#dce2c2');break;
    }
    case 'pettoy':{
      S(-.12,.10,.08,.10,'#83aaa3');S(-.12,.105,.08,.102,'#e3c48d',[.35,1.01,1.01]);
      const bone=new THREE.Group();bone.position.set(.15,.055,-.10);bone.rotation.y=-.45;g.add(bone);
      box(bone,0,0,0,.22,.055,.07,cream);for(const x of [-.115,.115])for(const z of [-.035,.035])blob(bone,x,0,z,.045,cream,[1,.7,1]);
      S(-.16,.042,-.16,.055,'#a2958e',[.7,.7,1.4]);S(-.16,.065,-.108,.025,'#c5b2a2');B(-.16,.044,-.255,.012,.012,.10,'#bc9b7b');break;
    }
  }
  updateFurnitureVisual(g,item.on ?? meta?.defaultOn ?? false);
  updateFurnitureOpen(g,item.open ?? false);
  return g;
}
