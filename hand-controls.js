export function stickMotion(x,y,r){
 const d=Math.hypot(x,y);
 if(d<=.13*r)return {forward:0,side:0,run:false};
 const amount=Math.min(1,(d/r-.13)/.68)/d;
 return {forward:-y*amount,side:x*amount,run:d>r*1.2};
}

export function installHandControls({surface,canWalk,startPinch,scaleView}){
 const root=document.querySelector('.game');
 const toggle=document.createElement('button');
 toggle.type='button';toggle.id='shelf-toggle';toggle.setAttribute('aria-controls','catalog');
 toggle.innerHTML='<svg viewBox="0 0 24 24"><path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 5l9 5v4"/></svg><span>Детали</span><b>⌄</b>';
 const shelf=document.querySelector('#catalog');
 root.append(toggle);
 const expand=open=>{
  toggle.setAttribute('aria-expanded',String(open));
  toggle.title=open?'Свернуть детали':'Выбрать деталь';
  toggle.setAttribute('aria-label',toggle.title);
  document.body.classList.toggle('shelf-closed',!open);
  shelf.inert=!open;
 };
 expand(true);
 toggle.onclick=()=>expand(document.body.classList.contains('shelf-closed'));
 document.querySelectorAll('[data-category]').forEach(button=>button.addEventListener('click',()=>{
  document.getElementById('piece-grid').scrollTo(0,0);
  button.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'});
 }));
 const stick=document.createElement('div');
 stick.className='walking-stick';stick.setAttribute('role','group');stick.setAttribute('aria-label','Джойстик движения');
 stick.innerHTML='<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M54 16 60 10 66 16M54 104 60 110 66 104M16 54 10 60 16 66M104 54 110 60 104 66"/></svg><span></span>';
 document.getElementById('touch-controls').append(stick);
 const knob=stick.querySelector('span'),motion={side:0,forward:0,run:false};
 let pointer,bounds;
 const release=()=>{
  pointer=null;motion.side=0;motion.forward=0;motion.run=false;
  stick.classList.remove('held');knob.style.transform='';
 };
 const aim=e=>{
  if(e.pointerId!==pointer)return;
  const x=e.clientX-bounds.left-bounds.width/2,y=e.clientY-bounds.top-bounds.height/2;
  const d=Math.hypot(x,y),r=bounds.width*.31,n=Math.min(1,r/Math.max(1,d));
  knob.style.transform='translate('+x*n+'px,'+y*n+'px)';
  Object.assign(motion,stickMotion(x,y,r));
 };
 stick.addEventListener('pointerdown',e=>{
  if(pointer!=null||!canWalk())return;
  e.preventDefault();pointer=e.pointerId;stick.setPointerCapture(pointer);bounds=stick.getBoundingClientRect();stick.classList.add('held');aim(e);
 });
 stick.addEventListener('pointermove',aim);
 for(const event of ['pointerup','lostpointercapture','pointercancel'])stick.addEventListener(event,e=>{if(e.pointerId===pointer)release();});

 const contacts=new Map();
 let previous=0,multiple=false;
 const spacing=()=>{const [a,b]=contacts.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);};
 const handle=e=>{
  if(e.pointerType!=='touch')return;
  if(e.type==='pointerdown'){contacts.set(e.pointerId,e);surface.setPointerCapture(e.pointerId);}
  if(contacts.size===2&&!multiple){multiple=true;startPinch();previous=spacing();}
  if(multiple)e.stopImmediatePropagation();
  if(e.type==='pointermove'&&contacts.has(e.pointerId)){
   contacts.set(e.pointerId,e);
   if(contacts.size===2){
    const now=spacing();
    if(now>8&&previous>8)scaleView(previous/now);
    previous=now;
   }
  }
  if(['pointerup','pointercancel','lostpointercapture'].includes(e.type)){
   contacts.delete(e.pointerId);if(!contacts.size)multiple=false;
  }
 };
 for(const event of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])surface.addEventListener(event,handle,true);
 const reset=()=>{release();contacts.clear();multiple=false;};
 window.addEventListener('blur',reset);document.addEventListener('visibilitychange',reset);
 return {motion,reset};
}
