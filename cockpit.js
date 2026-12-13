import * as T from './vendor/three.module.js';
import {isBike,isPlane,topSpeed,PAINTS} from './buggy.js?v=cabin1';

// The close-up controls have a separate depth buffer. They stay legible when
// the outdoor camera pitches, banks, or needs a very long far clipping plane.
export function createCockpit(){
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,12);
 const rim=new T.DirectionalLight('#ffefdb',2.2);
 rim.position.set(-3,7,5);
 scene.add(new T.HemisphereLight('#f5fbff','#a1b9d7',1.85),rim);
 cam.position.z=4;
 const cache=new Map();
 function build(type,paint){
  const plane=isPlane(type),bike=isBike(type),wood=type==='woodbuggy';
  const root=new T.Group(),control=new T.Group();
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
   return mesh(parent,new T.ExtrudeGeometry(shape,{depth:d,bevelSize:size,bevelThickness:size,bevelSegments:2,curveSegments:5}),x,y,z,c);
  }
  const bar=(p,x,y,z,r,l,c)=>mesh(p,new T.CylinderGeometry(r,r,l,18),x,y,z,c);
  const button=(p,x,y,z,r,c)=>{const m=bar(p,x,y,z,r,.027,c);m.rotation.x=Math.PI/2;return m;};
  const tube=(p,points,r,c)=>mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...q))),20,r,10,false),0,0,0,c);
  const w=plane?1.39:bike?.68:1.19,h=plane?.365:bike?.295:.28;
  const y=plane?.5:bike?.38:.543;
  if(!bike){
   block(root,0,-.263,-.21,7,1.34,.095,.07,wood?'#8f4c2b':grip);
   block(root,0,.377,-.1,7,.055,.035,.022,trim);
   block(root,0,.22,-.085,7,.24,.024,.027,wood?'#ca8140':'#344e60');
   for(const side of [-1,1]){
    block(root,side*(w*.5+.222),.227,-.044,.271,.145,.024,.04,black);
    for(let n=-1;n<=1;n++)block(root,side*(w*.5+.222),.225+n*.037,-.012,.21,.012,.018,.005,alloy);
   }
  }else{
   mesh(root,new T.SphereGeometry(1,32,14),0,-.19,-.25,trim).scale.set(.47,.41,.25);
   button(root,0,.045,.007,.118,alloy);button(root,0,.045,.035,.087,black);
  }
  block(root,0,y,-.15,w+.15,h+.138,.117,.093,black);
  block(root,0,y,-.028,w+.076,h+.072,.024,.064,bike?trim:edge);
  block(root,0,y,.006,w+.048,h+.043,.029,.047,black);
  const canvas=document.createElement('canvas');canvas.height=196;canvas.width=Math.round(canvas.height*w/h);
  const ctx=canvas.getContext('2d'),tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
  const screen=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,toneMapped:false,transparent:true}));
  screen.position.set(0,y,.045);root.add(screen);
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
  root.visible=false;scene.add(root);
  let signature='';
  function update(car,steer,dt){
   const k=1-Math.exp(-12*dt);
   control.rotation.z+=(-steer*(plane?.38:bike?.085:.94)-control.rotation.z)*k;
   if(bike)control.rotation.y+=(-steer*.33-control.rotation.y)*k;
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
    text(v,x,95,49);text(label,x,137,23,accent);
   }
   ctx.fillStyle='#0e202c';ctx.fillRect(0,0,W,H);
   if(plane){
    dial(117,kmh,60,'км/ч','#70f4cd');
    dial(W-117,height/10,12,'м','#ffc573');
    ctx.save();ctx.translate(W/2,H/2);ctx.beginPath();ctx.arc(0,0,82,0,Math.PI*2);ctx.clip();
    ctx.rotate(-car.bank);ctx.fillStyle='#4aa1d6';ctx.fillRect(-130,-130,260,260);
    ctx.fillStyle='#b97b43';ctx.fillRect(-130,pitch,260,135);
    ctx.fillStyle='white';ctx.fillRect(-110,pitch-2,220,4);
    for(let i=-2;i<=2;i++)ctx.fillRect(-17,pitch+i*17-1,34,2);
    ctx.restore();
    ring(W/2,H/2,83,0,Math.PI*2,'#6c8794',7);
    text('— • —',W/2,H/2,37,'#fff379');
    text('м/с²',W/2-132,129,22,'#98c5d8');text((acc/10).toFixed(1),W/2-132,88,33);
    text(car.lights?'СВЕТ':'✈',W/2+132,98,26,car.lights?'#70f4cd':'#ffe8b2');
   }else{
    const mint=charge<15?'#ff7153':'#78f9bf';
    const index=(dir%8+8)%8;
    const target=car.charging?'ЗАРЯДКА':distance<=4.3?'РЯДОМ':Number.isFinite(distance)?['↑','↗','→','↘','↓','↙','←','↖'][index]+' '+distance+' м':'';
    if(!bike){
     dial(119,kmh,Math.round(topSpeed(type)*3.6),'км/ч','#8df6e5');
     dial(W-119,charge,100,'% ⚡',mint);
     text(target,W/2,35,31,mint);
     text((acc/10).toFixed(1)+' м/с²',W/2,76,30,'#b1daeb');
     text(car.speed<-.05?'R':'D',251,49,39);text(car.lights?'СВЕТ':'',W-260,49,22,mint);
    }else{
     text(kmh,89,77,84);text('км/ч',89,145,28,'#94cde9');
     text('⚡ '+charge+'%',W-124,42,36,mint);text(target,W-124,93,29,mint);
     text((acc/10).toFixed(1)+' м/с²',W-124,144,31,'#c7e7ee');
     if(car.lights)text('☀',187,44,35,'#fef292');
     ctx.fillStyle=mint;ctx.fillRect(20,H-14,(W-40)*charge/100,6);
    }
   }
   tex.needsUpdate=true;
  }
  return {root,update};
 }
 let active=null;
 return function draw(renderer,car,aspect,steer,dt){
  if(!car){if(active)active.root.visible=false;active=null;return;}
  const paint=PAINTS[car.paint]?.[1]||'#f39739';
  const key=car.type+paint;
  if(!cache.has(key))cache.set(key,build(car.type,paint));
  if(active)active.root.visible=false;
  active=cache.get(key);active.root.visible=true;
  const scale=Math.min(1,aspect/1.08);
  active.root.position.y=-1;active.root.scale.setScalar(scale);
  cam.left=-aspect;cam.right=aspect;cam.updateProjectionMatrix();
  active.update(car,steer,dt);
  const auto=renderer.autoClear;
  renderer.autoClear=false;renderer.clearDepth();renderer.render(scene,cam);renderer.autoClear=auto;
 };
}
