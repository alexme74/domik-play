// Shared by the catalogue, the 3D wall panels and validation of imported maps.
export const coverings=[
 ['sage','Шалфей','#92bb91'],['apricot','Абрикос','#ffa574'],['aqua','Лагуна','#55b8bd'],
 ['ocean','Океан','#5071ad'],['lemon','Ваниль','#ffe38b'],['rose','Пион','#e98ba5'],
 ['lilac','Лаванда','#b6a3de'],['snow','Молоко','#fff9ea'],['clay','Глина','#ba674c'],
 ['daisy','Ромашки','#83bca8',1],['stars','Звёзды','#44548b',1],['grove','Ёлочки','#dcf0ce',1],
 ['candy','Полоски','#fff2da',1],['clouds','Облака','#96d8f5',1],['plaid','Клетка','#ffebce',1],
 ['bare','Снять отделку','#ded9ca']
].map(([id,label,color,paper])=>({id,label,color,paper:!!paper}));
const lookup=new Map(coverings.map(p=>[p.id,p]));
export const validCoating=id=>id!=='bare'&&lookup.has(id);
export const isSwatch=id=>lookup.has(id);
export function pattern(id){
 const c=document.createElement('canvas');c.width=c.height=256;
 const ctx=c.getContext('2d');
 const dot=(x,y,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();};
 ctx.fillStyle=lookup.get(id).color;ctx.fillRect(0,0,256,256);
 for(let i=0;i<4;i++){
  const x=i*64;
  if(id==='plaid'){
   ctx.fillStyle='#ed86547a';ctx.fillRect(x,0,28,256);ctx.fillRect(0,x,256,28);
   ctx.fillStyle='#ba593f80';ctx.fillRect(x+44,0,3,256);ctx.fillRect(0,x+44,256,3);
  }
  if(id==='candy'){ctx.fillStyle=i%2?'#feacaa':'#fbd284';ctx.fillRect(x,0,31,256);}
  if(id==='bare'){ctx.fillStyle='#9b9587';ctx.fillRect(0,x,256,3);ctx.fillRect(i%2?181:65,x,3,64);}
 }
 for(let j=0;j<4;j++)for(let i=-1;i<3;i++){
  const x=64+i*128+(j%2)*64,y=j*64+32;
  if(id==='daisy'){
   for(let n=0;n<7;n++)dot(x+16*Math.cos(n*.898),y+16*Math.sin(n*.898),9,'#fffbed');
   dot(x,y,10,'#ffbd43');dot(x+49,y-9,4,'#ffefa0');
  }else if(id==='stars'){
   ctx.fillStyle='#ffe184';ctx.beginPath();
   for(let k=0;k<10;k++){const a=k*Math.PI/5,r=k%2?10:23;ctx.lineTo(x+Math.sin(a)*r,y-Math.cos(a)*r);}ctx.fill();
   dot(x-43,y+8,4,'#fff');dot(x+47,y-8,2,'#fff');
  }else if(id==='grove'){
   ctx.fillStyle='#af7955';ctx.fillRect(x-4,y+10,8,18);
   ctx.fillStyle=j%2?'#519f83':'#2e7a6e';
   for(const h of [-9,3,15]){ctx.beginPath();ctx.moveTo(x-20,y+h+5);ctx.lineTo(x,y+h-21);ctx.lineTo(x+20,y+h+5);ctx.fill();}
  }else if(id==='clouds'){
   dot(x+19,y,14,'#fff');dot(x-17,y,14,'#fff');dot(x,y-7,19,'#fff');ctx.fillRect(x-17,y,36,14);
  }
 }
 return c;
}
export function createCoverings(THREE){
 const materials=new Map();
 function surface(id){
  if(materials.has(id))return materials.get(id);
  const swatch=lookup.get(id);
  const mat=new THREE.MeshStandardMaterial({color:swatch.paper?'#ffffff':swatch.color,roughness:.86});
  if(swatch.paper){
   const map=new THREE.CanvasTexture(pattern(id));map.wrapS=map.wrapT=THREE.RepeatWrapping;
   map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;mat.map=map;
  }
  materials.set(id,mat);return mat;
 }
 // Use the actual wall segments as a mask. Preserve openings and align repeat coordinates.
 return (group,wall,sections)=>{
  for(const side of [1,-1]){
   const id=wall[side===1?'front':'back'];if(!validCoating(id))continue;
   for(const panel of sections){
    const {x,y}=panel.position,{x:w,y:h,z:d}=panel.scale;
    const geom=new THREE.PlaneGeometry(w,h);
    const {uv,position}=geom.attributes;
    for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)+side*x+.5,position.getY(i)+y);
    const face=new THREE.Mesh(geom,surface(id));
    face.position.set(x,y,side*(d/2+.0018));face.rotation.y=side===1?0:Math.PI;
    face.receiveShadow=true;group.add(face);
   }
  }
 };
}
