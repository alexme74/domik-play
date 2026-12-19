import * as T from './vendor/three.module.js';
import {isBike,isPlane,topSpeed} from './buggy.js?v=giants1';

// The dashboard is part of the chassis. Merge rigid pieces by moving part so
// an entire steering wheel or handlebar takes one draw call.
function batch(parent,parts){
 if(!parts.length)return;
 const points=[],normals=[],colors=[];
 for(const m of parts){
  m.updateMatrix();
  const mesh=m.geometry.index?m.geometry.toNonIndexed():m.geometry;
  mesh.applyMatrix4(m.matrix);
  const {position,normal}=mesh.attributes;
  for(let i=0;i<position.count;i++){
   points.push(position.getX(i),position.getY(i),position.getZ(i));
   normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
   colors.push(m.material.color.r,m.material.color.g,m.material.color.b);
  }
  m.removeFromParent();mesh.dispose();if(mesh!==m.geometry)m.geometry.dispose();
 }
 const geo=new T.BufferGeometry();
 for(const [key,data] of [['position',points],['normal',normals],['color',colors]])geo.setAttribute(key,new T.Float32BufferAttribute(data,3));
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:.12}));
 mesh.userData.ownedMaterial=true;
 parent.add(mesh);
}
export function mountCockpit(chassis,type,paint,authored=null){
  const plane=isPlane(type),bike=isBike(type),wood=type==='woodbuggy';
  const root=authored||new T.Group(),control=authored?.getObjectByName('steering')||new T.Group();
  const w=authored?(plane?1.34:bike?.822:1.162):(plane?1.39:bike?.68:1.19);
  const h=authored?(plane?.401:bike?.342:.328):(plane?.365:bike?.295:.28);
  const y=authored?(plane?.594:bike?.596:.648):(plane?.5:bike?.51:.543);
  // Keep the lightweight procedural dashboard for offline fallback.
  if(!authored){
   const scale=plane?.39:bike?.375:.45;
   root.name='cockpit';control.name='steering';
   root.position.set(plane?.278:bike?0:.298,plane?1.232:bike?.994:.814,plane?.5:bike?.47:.444);
   root.rotation.set(bike?-.57:-.425,Math.PI,0,'YXZ');
   root.scale.setScalar(scale);
   chassis.add(root);
   const black='#162334',grip='#243549',alloy='#a8bdc6',edge=wood?'#fcbb64':'#bed9de';
   const trim=paint,materials=new Map();
   const surface=c=>{
    if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,metalness:c===alloy?.43:.08,roughness:.54}));
    return materials.get(c);
   };
   function mesh(parent,geo,x,y,z,c){
    const m=new T.Mesh(geo,surface(c));m.position.set(x,y,z);parent.add(m);return m;
   }
   function block(parent,x,y,z,w,h,d,r,c){
    const shape=new T.Shape(),a=w/2,b=h/2;
    shape.moveTo(-a+r,-b);shape.lineTo(a-r,-b);shape.quadraticCurveTo(a,-b,a,-b+r);
    shape.lineTo(a,b-r);shape.quadraticCurveTo(a,b,a-r,b);shape.lineTo(-a+r,b);
    shape.quadraticCurveTo(-a,b,-a,b-r);shape.lineTo(-a,-b+r);shape.quadraticCurveTo(-a,-b,-a+r,-b);
    const size=Math.min(.008,d*.2,r*.32);
    return mesh(parent,new T.ExtrudeGeometry(shape,{depth:d,bevelSize:size,bevelThickness:size,bevelSegments:1,curveSegments:3}),x,y,z,c);
   }
   const bar=(p,x,y,z,r,l,c)=>mesh(p,new T.CylinderGeometry(r,r,l,18),x,y,z,c);
   const button=(p,x,y,z,r,c)=>{const m=bar(p,x,y,z,r,.027,c);m.rotation.x=Math.PI/2;return m;};
   const tube=(p,points,r,c)=>mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...q))),20,r,10,false),0,0,0,c);
   if(!bike){
    const center=root.position.x/scale,width=(plane?1.24:1.32)/scale;
    block(root,center,.12,-.17,width,.55,.095,.09,wood?'#8f4c2b':grip);
    block(root,center,.35,-.08,width,.05,.035,.022,trim);
    block(root,center,.19,-.07,width,.24,.024,.027,wood?'#ca8140':'#344e60');
    for(const side of [1]){
     block(root,side*(w*.5+.222),.227,-.044,.271,.145,.024,.04,black);
     for(let n=-1;n<=1;n++)block(root,side*(w*.5+.222),.225+n*.037,-.012,.21,.012,.018,.005,alloy);
    }
   }else{
    mesh(root,new T.SphereGeometry(1,32,14),0,-.19,-.25,trim).scale.set(.47,.41,.25);
    for(const s of [-1,1])tube(root,[[s*.105,.005,-.17],[s*.119,.18,-.135],[s*.145,.36,-.095]],.032,grip);
    button(root,0,.045,.007,.118,alloy);button(root,0,.045,.035,.087,black);
   }
   block(root,0,y,-.15,w+.15,h+.138,.117,.093,black);
   block(root,0,y,-.028,w+.076,h+.072,.024,.064,bike?trim:edge);
   block(root,0,y,.006,w+.048,h+.043,.029,.047,black);
   root.add(control);
   if(bike){
    control.position.set(0,.195,.14);
    for(const s of [-1,1]){
     tube(control,[[s*.03,-.055,0],[s*.347,-.055,0],[s*.57,.118,0],[s*.93,.118,0]],.034,alloy);
     bar(control,s*.8,.118,.018,.068,.343,black).rotation.z=Math.PI/2;
     for(let n=0;n<8;n++)bar(control,s*(.703+.031*n),.118,.018,.071,.012,grip).rotation.z=Math.PI/2;
     bar(control,s*.989,.118,.018,.057,.033,alloy).rotation.z=Math.PI/2;
     block(control,s*.565,.103,.012,.161,.168,.103,.048,grip);
     block(control,s*.565,.132,.128,.088,.042,.008,.015,s>0?'#ef594e':trim);
     button(control,s*.565,.057,.138,.02,'#ffe787');
     tube(control,[[s*.59,.148,-.04],[s*.68,.237,-.055],[s*.855,.235,-.033],[s*.95,.219,0]],.014,edge);
     block(control,s*.197,-.055,.018,.086,.142,.04,.023,grip);
     button(control,s*.197,-.053,.068,.021,alloy);
    }
   }else if(plane){
    control.position.set(0,.099,.27);
    bar(root,0,-.07,.14,.062,.46,alloy);
    for(const s of [-1,1]){
     tube(control,[[s*.005,0,0],[s*.206,-.023,0],[s*.36,-.015,0],[s*.412,.047,0],[s*.42,.214,.018]],.047,black);
     block(control,s*.42,.135,.015,.111,.238,.086,.046,grip);
     block(control,s*.42,.23,.096,.071,.042,.023,.016,s===1?'#f85b3e':'#ffc658');
     block(control,s*.266,-.02,.038,.13,.018,.014,.009,edge);
    }
    block(control,0,0,0,.283,.144,.119,.044,grip);
    block(control,0,.013,.135,.169,.024,.019,.01,trim);
   }else{
    control.position.set(0,.078,.26);
    mesh(control,new T.TorusGeometry(.381,.049,14,72),0,0,0,wood?'#723819':black);
    for(const s of [-1,1]){
     block(control,s*.217,.008,-.036,.289,.094,.067,.03,wood?edge:alloy).rotation.z=s*.135;
     block(control,s*.273,.021,.035,.103,.068,.028,.016,grip).rotation.z=s*.135;
     for(const n of [-1,1])button(control,s*(.275+n*.021),.021,.071,.012,n>0?trim:edge);
     const arc=mesh(control,new T.TorusGeometry(.381,.052,12,16,.79),0,0,0,grip);
     arc.rotation.z=(s>0?0:Math.PI)-.39;
    }
    block(control,0,-.208,-.031,.083,.31,.047,.026,alloy);
    button(control,0,0,.049,.145,black);button(control,0,0,.081,.116,grip);
    button(control,0,0,.099,.068,trim);
    block(control,0,.383,0,.045,.093,.054,.012,'#ffce56');
   }
   batch(root,root.children.filter(m=>m.isMesh));
   batch(control,[...control.children]);
   for(const material of materials.values())material.dispose();
  }
  const canvas=globalThis.document?.createElement?.('canvas')||{getContext:()=>null};canvas.height=196;canvas.width=Math.round(canvas.height*w/h);
  const ctx=canvas.getContext?.('2d'),tex=ctx?new T.CanvasTexture(canvas):new T.Texture();
  tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;
  const screen=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:ctx?tex:null,color:ctx?'#ffffff':'#152b42',toneMapped:false}));
  screen.name='instrument-screen';screen.userData.ownedMaterial=true;screen.userData.ownedTexture=true;
  screen.position.set(0,y,authored?.041:.045);root.add(screen);
  let signature='';
  function update(car,steer,dt){
   const k=1-Math.exp(-12*dt);
   control.rotation.z+=(-steer*(plane?.38:bike?.085:.94)-control.rotation.z)*k;
   if(bike)control.rotation.y+=(-steer*.33-control.rotation.y)*k;
   if(!ctx)return;
   const angle=Math.round(car.bank*70),pitch=Math.round(car.pitch*70);
   const kmh=Math.round(Math.abs(car.speed)*3.6),height=Math.round(car.altitude*10);
   const charge=Math.ceil(car.battery),acc=Math.round(car.acceleration*10);
   const distance=Math.ceil(car.station),dir=Math.round(car.direction*4/Math.PI);
   const key=[kmh,height,angle,pitch,charge,acc,car.charging,car.lights,car.speed<-.05,dir,distance].join();
   if(signature===key)return;
   signature=key;
   const W=canvas.width,H=canvas.height;
   const text=(value,x,y,size,color='#fff6d5')=>{
    ctx.fillStyle=color;ctx.font='900 '+size+'px Nunito, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(value,x,y);
   };
   const ring=(x,y,r,a,b,col,width)=>{
    ctx.strokeStyle=col;ctx.lineWidth=width;ctx.beginPath();ctx.arc(x,y,r,a,b);ctx.stroke();
   };
   function dial(x,v,max,label,accent){
    ring(x,98,86,0,Math.PI*2,'#63848c',5);
    ring(x,98,74,2.42,7.0,'#38515e',8);
    if(v>0)ring(x,98,74,2.42,2.42+Math.min(1,v/max)*4.58,accent,8);
    for(let i=0;i<=10;i++)ring(x,98,63,2.42+i*.458,2.45+i*.458,'#ddf6eb',8);
    text(v,x,91,61);text(label,x,140,26,accent);
   }
   ctx.fillStyle='#0e202c';ctx.fillRect(0,0,W,H);
   if(plane){
    dial(101,kmh,60,'км/ч','#70f4cd');
    dial(W-101,height/10,12,'м','#ffc573');
    ctx.save();ctx.translate(W/2,H/2);ctx.beginPath();ctx.arc(0,0,82,0,Math.PI*2);ctx.clip();
    ctx.rotate(-car.bank);ctx.fillStyle='#4aa1d6';ctx.fillRect(-130,-130,260,260);
    ctx.fillStyle='#b97b43';ctx.fillRect(-130,pitch,260,135);
    ctx.fillStyle='white';ctx.fillRect(-110,pitch-2,220,4);
    for(let i=-2;i<=2;i++)ctx.fillRect(-17,pitch+i*17-1,34,2);
    ctx.restore();
    ring(W/2,H/2,83,0,Math.PI*2,'#6c8794',7);
    text('— • —',W/2,H/2,37,'#fff379');
    text((acc/10).toFixed(1)+' м/с²',W/2-141,170,19,'#98c5d8');
    text(car.lights?'СВЕТ':'✈',W/2+138,33,23,car.lights?'#70f4cd':'#ffe8b2');
   }else{
    const mint=charge<15?'#ff7153':'#78f9bf';
    const index=(dir%8+8)%8;
    const target=car.charging?'ЗАРЯДКА':distance<=4.3?'РЯДОМ':Number.isFinite(distance)?['↑','↗','→','↘','↓','↙','←','↖'][index]+' '+distance+' м':'';
    const accent=wood?'#ffbf63':type==='cruiser'?'#e9bbff':type==='sportbike'||type==='steelbuggy'?'#ff825f':'#5aeeff';
    const ratio=Math.min(1,kmh/(topSpeed(type)*3.6));
    for(let i=0;i<30;i++){
     ctx.fillStyle=i/30<ratio?(i>24?'#ff7258':accent):'#365162';
     ctx.fillRect(13+i*(W-26)/30,12,(W-26)/30-4,11);
    }
    const reverse=car.speed<-.05;
    const motion=(acc/10).toFixed(1)+' м/с²';
    if(!bike){
     const x=W/2;
     ctx.fillStyle='#203747';ctx.fillRect(x-114,38,3,137);ctx.fillRect(x+111,38,3,137);
     text(kmh,x,97,108);text('км/ч',x,164,31,accent);
     text(motion,114,144,33,'#bcdcef');
     text(reverse?'R':'D',car.lights?72:114,77,62,reverse?'#ffaf4c':accent);
     if(car.lights)text('СВЕТ',158,77,26,accent);
     text(charge+'%',W-114,79,62,mint);text(target||'⚡',W-114,145,32,mint);
    }else{
     text(kmh,106,94,98);text('км/ч',105,164,30,accent);
     text(charge+'%',W-125,55,46,mint);text(target,W-125,106,32,mint);
     text(motion,W-125,151,33,'#c7e7ee');
     if(car.lights)text('☀',207,57,33,'#fef292');
     if(reverse)text('R',207,111,29,'#ffaf4c');
    }
    ctx.fillStyle=mint;ctx.fillRect(13,H-10,(W-26)*charge/100,6);
   }
   tex.needsUpdate=true;
  }
  chassis.userData.updateCockpit=update;
  return root;
}
