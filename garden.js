// The effects use the panorama's 3:1 coordinate system. The background itself
// is never stretched. Only the visible part of the scene gets a drawing buffer.
export function addGarden(menu){
 const doc=menu.ownerDocument;
 if(!doc.defaultView)return;
 const view=doc.defaultView,canvas=doc.createElement('canvas');
 canvas.className='garden';canvas.setAttribute('aria-hidden','true');
 const ctx=canvas.getContext('2d');
 if(!ctx)return;
 const toggle=doc.createElement('button');
 toggle.type='button';toggle.className='garden-switch';
 toggle.setAttribute('aria-label','Ночное освещение заставки');
 toggle.setAttribute('aria-pressed','false');toggle.title='Вечер на поляне';
 toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/></svg><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 14.2A9 9 0 0 1 9.8 3.1a9 9 0 1 0 11 11.1Z"/><path d="M17 3v5m-2.5-2.5h5"/></svg>';
 menu.append(canvas,toggle);
 const reduced=view.matchMedia('(prefers-reduced-motion: reduce)');
 const spots=[[998,711,85],[1144,797,59]];
 const twoPi=2*Math.PI;
 let width=0,height=0,scale=1,left=0,px=1,frame=0,last=0,t=0,night=false,dusk=0,run=false;
 let pointer=null,flight=-3,wind=0,visitor=null;
 const particles=[];
 const glow=doc.createElement('canvas');glow.width=glow.height=96;
 const g=glow.getContext('2d'),grad=g.createRadialGradient(48,48,0,48,48,48);
 grad.addColorStop(0,'#ffffcd');grad.addColorStop(.19,'#ffe491bb');grad.addColorStop(.48,'#ffb83355');grad.addColorStop(1,'#ffab2300');
 g.fillStyle=grad;g.fillRect(0,0,96,96);
 function halo(x,y,r,alpha){
  ctx.globalAlpha=alpha;ctx.drawImage(glow,x-r,y-r,2*r,2*r);ctx.globalAlpha=1;
 }
 function oval(x,y,rx,ry,color,a=0){
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,a,0,twoPi);ctx.fillStyle=color;ctx.fill();
 }
 function star(x,y,r,color){
  ctx.fillStyle=color;ctx.beginPath();
  for(let i=0;i<8;i++){const a=i*Math.PI/4,s=i%2?r*.27:r;ctx.lineTo(x+Math.cos(a)*s,y+Math.sin(a)*s*1.21);}
  ctx.closePath();ctx.fill();
 }
 function butterfly(x,y,s,i){
  const flap=.14+.86*Math.abs(Math.sin(12*t+i*3.3));
  ctx.save();ctx.translate(x,y);ctx.rotate(.36*Math.cos(t*3+i));ctx.scale(s,s);
  for(const side of [-1,1]){
   ctx.save();ctx.scale(flap*side,1);
   oval(7,-4,6.5,11,'#753b25',.76);
   oval(6,5,5,6,'#8c4424',-.43);
   oval(6,-3,5,8.9,i%2?'#ff9336':'#ffcf36',.76);
   oval(5,5,4,4.4,i%2?'#ffcb46':'#fff199');
   oval(10,-7,1.8,2.7,'#fff8c6',.6);
   ctx.restore();
  }
  oval(0,1,1.45,6,'#503326');ctx.restore();
 }
 function aeroplane(x,y){
  // Profile of the amber trainer, including the revolving propeller.
  ctx.save();ctx.translate(x,y);ctx.rotate(-.07+.095*Math.cos(t*1.82));
  for(let k=1;k<23;k++){
   ctx.globalAlpha=(1-k/23)*.7;
   oval(-42-k*9,Math.sin(k*.24-t*2)*6,4+k*.43,2+k*.24,'white');
  }
  ctx.globalAlpha=1;
  oval(-34,-7,5,13,'#de582d',-.38);
  oval(-34,-7,5.2,2,'#ffecb2',-.32);
  oval(-11,-7,6,19,'#c85120',-.61);
  oval(11,-7,12,9,'#183c53');oval(13,-9,8,5,'#84ddf6');
  oval(0,1,41,9,'#f29a20');oval(1,-1,38,6,'#ffcd52');
  oval(4,4,36,2.2,'#fffae1');oval(9,3,4,4,'#db4431');
  oval(-3,10,7,21,'#e4811c',.99);oval(-3,8,7,21,'#ffe388',.99);
  oval(39,.4,4,7,'#d24b2d');
  oval(43,.5,3,19,'#ffffff66');oval(43,.5,1.3,2+16*Math.abs(Math.cos(t*27)),'#fffdec');
  oval(45,.5,3,3,'#a94325');oval(21,12,4,4,'#243243');oval(21,12,2,2,'#ddd9ba');
  ctx.restore();
 }
 function draw(){
  ctx.setTransform(px,0,0,px,0,0);ctx.clearRect(0,0,width,height);
  ctx.translate(left,Math.min(0,(height-scale*1000)*.6));ctx.scale(scale,scale);
  const span=width/scale,origin=-left/scale;
  if(dusk>.001){
   for(let i=0;i<76;i++){
    const x=origin+((Math.abs(Math.cos(i*8.64))*7989.43)%1000)/1000*span,y=6+((i*137.81)%297);
    if(y>216&&x>764&&x<1423)continue;
    ctx.globalAlpha=dusk*(.6+.38*Math.sin(t*1.7+i*1.3));
    star(x,y,i%7===2?5:2,'#fffde2');
   }
   ctx.globalAlpha=1;
   ctx.globalCompositeOperation='lighter';
   for(const [x,y,r] of [[1244,388,71],[1094,551,64],[1380,553,56],[866,568,49],[1244,566,52],[1275,507,43],[1310,543,34]]){
    halo(x,y,r,dusk*(.7+.07*Math.sin(3*t+x)));
   }
   ctx.globalAlpha=dusk*.54;
   for(const [x,y,s] of [[1244,388,.95],[1097,552,1],[1383,554,.74],[866,567,.59],[1243,566,.67]]){
    ctx.save();
    if(y===388){ctx.beginPath();ctx.arc(x,y,28,0,twoPi);ctx.clip();}
    for(const i of [-1,1])for(const j of [-1,1]){
     ctx.fillStyle='#ffb336';ctx.fillRect(x+s*(i*13-9),y+s*(j*15-11),s*18,s*22);
    }
    ctx.restore();
   }
   ctx.globalAlpha=1;
   halo(1245,657,142,dusk*.22);
   ctx.globalCompositeOperation='source-over';
  }
  for(let i=0;i<9;i++){
   const u=(t*.32+i/9)%1;
   ctx.globalAlpha=(1-u)*.27;
   oval(1035+u*(46+wind*25)+Math.sin(t*1.7+u*8)*u*16,246-u*116,9+u*17,7+u*16,'#fffde8');
  }
  ctx.globalAlpha=1;
  if(dusk<1){
   ctx.globalAlpha=1-dusk;
   for(let i=0;i<4;i++){
    const a=i*2.7+t*(.57+i*.053);
    let x=[738,1440,919,1520][i]+Math.sin(a)*94,y=[462,374,624,674][i]+Math.cos(a*1.7)*52+Math.sin(t*3.5+i)*9;
    if(pointer&&i===2){
     const q=Math.max(0,1-(t-pointer.at)/3);
     x+=(pointer.x+36*Math.cos(t*2.9)-x)*q;
     y+=(pointer.y-35+Math.sin(t*3.2)*12-y)*q;
    }
    butterfly(x,y,.84+.21*Math.cos(i),i);
   }
   const fraction=(t-flight)%25/11;
   if(fraction<1)aeroplane(origin-53+fraction*(span+346),174+31*Math.sin(t*1.46)-fraction*80);
   ctx.globalAlpha=1;
  }
  for(let i=0;i<40;i++){
   const a=i*61+t*.73,x=origin+span*((i*.6180339)%1)+Math.cos(a)*48+wind*21,y=415+i*57%521+Math.sin(a+i)*47;
   const alpha=(.57+.41*Math.cos(t*2.7+i*5.1));
   if(dusk>.01)halo(x,y,18,dusk*alpha);
   ctx.globalAlpha=alpha;oval(x,y,1.8+dusk,1.8+dusk,'#ffffb7');ctx.globalAlpha=1;
  }
  for(let i=particles.length-1;i>=0;i--){
   const p=particles[i],u=(t-p.at)/1.38;
   if(u>=1){particles.splice(i,1);continue;}
   ctx.save();ctx.translate(p.x+p.dx*u,p.y-p.dy*u+32*u*u);ctx.globalAlpha=1-u*u;
   if(p.heart){
    const s=(.6+Math.sin(u*Math.PI)*.56);ctx.scale(s,s);
    ctx.beginPath();ctx.moveTo(0,11);ctx.bezierCurveTo(-29,-7,-10,-21,0,-10);ctx.bezierCurveTo(10,-21,29,-7,0,11);
    ctx.lineWidth=2;ctx.strokeStyle='#fff6df';ctx.stroke();ctx.fillStyle='#ff5264';ctx.fill();
   }else star(0,0,3+7*(1-u),i%2?'#fff8c5':'#ffcd43');
   ctx.restore();
  }
 }
 function tick(now){
  frame=0;
  if(!run)return;
  if(last&&now-last<32){frame=view.requestAnimationFrame(tick);return;}
  const dt=last?Math.min(.069,(now-last)/1000):0;last=now;t+=dt;
  wind+=((pointer?(pointer.x-1120)/700:0)-wind)*dt*3;
  dusk+=Math.sign(+night-dusk)*Math.min(Math.abs(+night-dusk),dt*1.4);
  draw();frame=view.requestAnimationFrame(tick);
 }
 function sync(){
  run=false;view.cancelAnimationFrame(frame);frame=last=0;
  if(menu.hidden||doc.hidden||menu.classList.contains('editing-character'))return;
  const rect=canvas.getBoundingClientRect();width=rect.width;height=rect.height;
  if(!width||!height)return;
  px=Math.min(view.devicePixelRatio||1,1.65,1900/width);
  canvas.width=Math.round(width*px);canvas.height=Math.round(height*px);
  left=parseFloat(view.getComputedStyle(canvas).left)||0;
  scale=Math.max(width/3,height)/1000;
  dusk=+night;draw();
  run=!reduced.matches;
  if(run)frame=view.requestAnimationFrame(tick);
 }
 toggle.addEventListener('click',()=>{
  night=!night;menu.classList.toggle('evening',night);
  toggle.setAttribute('aria-pressed',String(night));
  toggle.title=night?'День на поляне':'Вечер на поляне';
  if(!run){dusk=+night;draw();}
 });
 function locate(e){
  if(!run||e.target.closest('button,.main-menu-saved,form,.main-menu-status,.main-menu-error'))return null;
  const x=(e.clientX-left)/scale,y=(e.clientY-Math.min(0,(height-scale*1000)*.6))/scale;
  return {x,y,at:t};
 }
 menu.addEventListener('pointermove',e=>{
  pointer=locate(e);
  const pet=pointer&&spots.find(([x,y,r])=>Math.hypot(x-pointer.x,y-pointer.y)<r);
  if(pet!==visitor){visitor=pet;menu.classList.toggle('over-pet',!!pet);}
 },{passive:true});
 menu.addEventListener('pointerleave',()=>{pointer=null;});
 menu.addEventListener('pointerup',e=>{
  const p=locate(e);if(!p||e.button!==0)return;
  pointer=p;
  const pet=spots.find(([x,y,r])=>Math.hypot(x-p.x,y-p.y)<r*1.4);
  if(!night&&p.y<290)flight=t-1.2;
  for(let i=0;i<11;i++)particles.push({...p,dx:(Math.random()-.5)*155,dy:78+Math.random()*117,heart:pet&&i%4===0});
  if(particles.length>55)particles.splice(0,particles.length-55);
 },{passive:true});
 new view.ResizeObserver(sync).observe(canvas);
 new view.MutationObserver(sync).observe(menu,{attributes:true,attributeFilter:['hidden']});
 doc.addEventListener('visibilitychange',sync);
 reduced.addEventListener('change',sync);
 sync();
}
