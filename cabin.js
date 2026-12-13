import * as THREE from './vendor/three.module.js';

// One repeating surface per finish. No downloads and no mesh per plank or brick.
export function createFinishes(){
 const finishes=new Map(),panels=new Map();
 let seed=217;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 function paint(kind){
  const canvas=document.createElement('canvas');
  const wood=kind==='wood'||kind==='oak',roof=kind==='roof',brick=kind==='brick';
  const ctx=canvas.getContext('2d'),w=canvas.width=512,h=canvas.height=wood||roof?512:256;
  const colors=wood?(kind==='oak'?['#e4bb85','#dfb77e','#ebc591','#e1b682']:['#b77c54','#c78a5d','#b97850','#bc8058']):
   roof?['#ca604b','#d87155','#e58361','#d76b52']:brick?['#d08570','#c6765d','#cf7967','#d58970']:
   ['#ccd1c5','#d8d9cc','#d8d7ce','#c9d1c6'];
  ctx.fillStyle=wood?'#a07350':roof?'#964834':brick?'#eeb9a2':'#a0afa7';ctx.fillRect(0,0,w,h);
  const rows=wood?8:roof?5:brick?6:2,across=wood?1:roof?4:brick?3:2;
  const ph=h/rows,pw=w/across;
  for(let row=0;row<rows;row++)for(let col=-1;col<across;col++){
   const x=(col+(row%2)*.5)*pw,y=row*ph;
   ctx.save();ctx.translate(x,y);
   ctx.fillStyle=colors[Math.floor(random()*colors.length)];
   ctx.beginPath();
   if(ctx.roundRect)ctx.roundRect(1,1,pw-2,ph-2,wood?2:roof?[2,2,18,18]:5);
   else ctx.rect(1,1,pw-2,ph-2);
   ctx.fill();ctx.clip();
   const wash=ctx.createLinearGradient(0,0,0,ph);
   wash.addColorStop(0,roof?'#85312554':'#fff5b965');wash.addColorStop(.1,'#fff5cf11');
   wash.addColorStop(.87,'#ffffff00');wash.addColorStop(1,'#511d0e38');
   ctx.fillStyle=wash;ctx.fillRect(0,0,pw,ph);
   if(wood){
    for(let j=0;j<11;j++){
     ctx.lineWidth=.8+random()*1.7;
     ctx.strokeStyle=j%3?'#8a462214':'#fff1bf54';
     const u=random()*pw-80,v=random()*ph;
     ctx.beginPath();ctx.moveTo(u,v);ctx.bezierCurveTo(u+60,v+9,u+144,v-10,u+201,v);ctx.stroke();
    }
    if(random()>.56){
     ctx.fillStyle='#9f54222b';ctx.beginPath();ctx.ellipse(random()*pw,ph*.48,9,2.6,0,0,Math.PI*2);ctx.fill();
    }
   }
   ctx.restore();
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=4;
  texture.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({map:texture,roughness:.87});
 }
 function finish(mesh,kind){
  if(!finishes.has(kind))finishes.set(kind,paint(kind));
  mesh.material=finishes.get(kind);return mesh;
 }
 function panel(mesh,kind,plane='wall'){
  const {x,y}=mesh.position,{x:w,y:h,z:d}=mesh.scale;
  const key=[kind,plane,w,h,d,plane==='wall'?x:0,plane==='wall'?y:0].join(':');
  if(!panels.has(key)){
   const geometry=new THREE.BoxGeometry(1,1,1),{position,uv}=geometry.attributes;
   for(let i=0;i<uv.count;i++){
    const u=position.getX(i)*w,v=position.getY(i)*h;
    if(plane==='roof')uv.setXY(i,u+.5,(.5-position.getZ(i))*d);
    else uv.setXY(i,u+x+.5,(v+y)*(kind==='wood'?.52:1));
   }
   panels.set(key,geometry);
  }
  mesh.geometry=panels.get(key);mesh.userData.sharedGeometry=true;
  return finish(mesh,kind);
 }
 return {finish,panel};
}
