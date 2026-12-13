// The same appliqué is sewn on the model and shown on its wardrobe tile.
const circle=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`;
const white='#fff7dc',ink='#29324b',gold='#ffbd32';
function patch(o){
 const parts=[],p=(color,d)=>parts.push([color,d]),dot=(x,y,r,color)=>p(color,circle(x,y,r));
 const kind=o.mascot||o.motif;
 if(o.mascot){
  const base={panda:'#fffafa',bunny:'#fff6ee',fox:'#ef642d',frog:'#72b83b',bear:'#a96738'}[kind];
  dot(50,53,46,white);dot(50,53,42,kind==='fox'?'#ffc040':'#76d7c9');
  for(const s of [-1,1]){
   if(kind==='bunny'){const x=50+s*17; p(base,`M${x-8} 46q-10 -43 4 -43q14 0 6 43Z`);dot(x,22,5,'#ffa19a');}
   else if(kind==='fox'){
    const x=50+s*26;
    p(base,`M${x-14} 48 L${x+s*7} 14 L${x+15} 48Z`);
   }else dot(50+s*24,34,13,kind==='panda'?ink:base);
  }
  dot(50,57,33,base);
  if(kind==='fox')p(white,'M17 55Q35 48 50 67Q66 49 83 55Q81 84 50 91Q21 84 17 55Z');
  if(kind==='bear')dot(50,70,16,'#ffdaa2');
  for(const s of [-1,1]){
   const x=50+s*15;
   if(kind==='panda')dot(x,55,11,ink);
   if(kind==='frog')dot(x,50,10,white);
   dot(x,54,5,ink);dot(x-1,52,1.8,'#fff');dot(50+s*21,66,4,'#ff9279');
  }
  if(kind!=='frog')dot(50,66,5,ink);
  p(ink,'M40 70Q50 77 60 70Q51 85 40 70');
 }else if(kind==='planet'){
  dot(50,51,32,'#ffbd61');dot(40,36,9,'#ff865a');dot(61,70,6,'#f89552');
  p('#74f4f8','M16 56 Q-21 94 66 52 Q95 36 85 30 Q122 28 66 61 Q-29 109 16 56Z');dot(80,12,5,white);dot(15,28,3,white);
 }else if(kind==='rainbow'){
  for(const [i,c] of ['#ff6261','#ffb23e','#ffec7c','#50be80','#786ac6'].entries()){const r=44-7*i;p(c,`M${50-r} 65a${r} ${r} 0 0 1 ${2*r} 0h-7a${r-7} ${r-7} 0 0 0 ${14-2*r} 0Z`);}
  for(const x of [20,80]){dot(x,64,12,white);dot(x-10,71,8,white);dot(x+10,71,8,white);}
 }else if(kind==='bolt'||o.style==='sport'){
  p(white,'M42 5H86L60 39H84L28 99L39 57H16Z');p(gold,'M46 11H74L48 45H70L39 81L47 51H26Z');
 }else if(kind==='flower'||o.style==='dress'){
  for(let i=0;i<7;i++)dot(50+27*Math.cos(i*6.283/7),50+27*Math.sin(i*6.283/7),16,white);
  dot(50,50,19,gold);
 }else if(kind==='mountain'||o.style==='jacket'){
  dot(50,50,44,white);dot(50,50,39,'#75d4da');dot(65,36,15,'#ffb328');
  p('#177f7b','M15 63 38 27 58 57 68 47 84 66 Q51 108 15 63Z');p(white,'M26 46 38 27 51 46 41 42 37 47 33 43Z');
 }else p(o.accent||gold,'M50 4 65 34 98 39 74 62 79 95 50 79 20 95 26 62 2 39 35 34Z');
 return parts;
}
export function shirtIcon(o){
 const trim=o.accent||white, dress=o.style==='dress',suit=o.style==='overalls';
 const art=patch(o).map(([color,d])=>`<path fill="${color}" d="${d}"/>`).join('');
 return `<svg class="shirt-icon" viewBox="0 0 84 80" aria-hidden="true"><g stroke="#384555" stroke-opacity=".18" stroke-width="1.5" stroke-linejoin="round">
 <path d="M30 9Q42 20 54 9L65 12 80 31 66 41 59 33 ${dress?'L70 70Q42 78 14 70':'L61 69Q42 73 23 69'} L25 33 18 41 4 31 19 12Z" fill="${o.top}"/>
 <path d="M30 9Q42 20 54 9L57 11Q42 31 27 11Z" fill="${trim}"/>
 <path d="M5 31 8 27 21 36 18 41ZM79 31 76 27 63 36 66 41Z" fill="${trim}"/>
 ${suit?`<path d="M27 14H32V32H52V14H57V67H27Z" fill="${o.bottom}"/>`:''}
 <path d="${dress?'M16 64Q42 70 68 64L70 70Q42 78 14 70Z':'M23 62Q42 66 61 62V69Q42 73 23 69Z'}" fill="${trim}"/></g>
 <g transform="translate(26 24) scale(.32)" stroke="none">${art}</g></svg>`;
}
export function createFabric(THREE,torso,skirt){
 if(typeof document==='undefined'||typeof Path2D==='undefined')return ()=>{};
 const make=(mesh,width,height)=>{
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d'),texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=2;
  mesh.material.map=texture;mesh.material.needsUpdate=true;
  const {uv,position}=mesh.geometry.attributes;
  mesh.geometry.computeBoundingBox();const {min,max}=mesh.geometry.boundingBox;
  for(let i=0;i<uv.count;i++)uv.setY(i,(position.getY(i)-min.y)/(max.y-min.y));
  uv.needsUpdate=true;
  return (color)=>{
   mesh.material.color.set('#fff');ctx.fillStyle=color;ctx.fillRect(0,0,width,height);texture.needsUpdate=true;
   return ctx;
  };
 };
 // Both fabric shapes belong to this character and have their own UVs.
 skirt.userData.ownedGeometry=true;torso.userData.ownedGeometry=true;
 const shirt=make(torso,640,256),hem=make(skirt,640,144);
 let previous;
 return o=>{
  if(o.id===previous){torso.material.color.set('#fff');skirt.material.color.set('#fff');return;}
  previous=o.id;
  const ctx=shirt(o.top),trim=o.accent||white;
  const appliqué=(canvas,x,y,size)=>{
   canvas.save();canvas.translate(x-size/2,y-size/2);canvas.scale(size/100,size/100);
   for(const [color,d] of patch(o)){canvas.fillStyle=color;canvas.fill(new Path2D(d));}
   canvas.restore();
  };
  const stripe=(y,h,color)=>{ctx.fillStyle=color;ctx.fillRect(0,y,640,h);};
  if(o.style==='stripes'){
   for(let y=28;y<=230;y+=40)stripe(y,17,trim);
  }else if(o.style==='pajamas'){
   for(let i=0;i<10;i++)for(let j=0;j<4;j++)appliqué(ctx,i*64+(j%2)*31,38+j*58,24);
  }else if(['tee','hoodie','sweater','sport'].includes(o.style)||o.mascot){
   const size=o.mascot?119:104;
   appliqué(ctx,320,111,size);
   for(const x of [0,640])appliqué(ctx,x,136,size*.79);
   stripe(217,9,trim);stripe(232,4,trim);
   if(o.style==='hoodie'){
    ctx.strokeStyle='#ffffffa0';ctx.lineWidth=3;ctx.setLineDash([5,3]);ctx.stroke(new Path2D('M256 211L277 180H363L384 211'));ctx.setLineDash([]);
   }
  }else if(o.style==='jacket'||o.style==='coat'){
   stripe(75,12,trim);stripe(94,4,trim);appliqué(ctx,372,129,52);
  }else if(o.style==='dress'){
   const sk=hem(o.top);
   sk.fillStyle=trim;sk.fillRect(0,0,640,13);sk.fillRect(0,125,640,8);sk.fillStyle=white;sk.fillRect(0,136,640,5);
   for(let i=0;i<14;i++)appliqué(sk,22+i*46,i%2?91:40,35);
   appliqué(ctx,320,111,80);
  }
  if(o.style!=='dress')skirt.material.color.set(o.top);
 };
}
