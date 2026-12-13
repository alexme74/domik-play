import {channels,drawShow,broadcastFrame,nowShowing} from './tv-programmes.js?v=tv1';

// TV sets share at most one texture per channel. Far-away sets display their
// last frame until they are close again. The player view uses the same feed.
export function createTelevision({THREE,clock,find,change,watch,clearInput}){
 const dialog=document.createElement('dialog');dialog.className='tv-room';dialog.id='tv-room';
 dialog.setAttribute('aria-label','Телевизор');
 const power='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 3v9 M7 5.5a9 9 0 1 0 10 0"/></svg>';
 dialog.innerHTML=`<div class="tv-layout">
  <div class="tv-view"><div class="tv-pane">
   <canvas width="640" height="360" aria-label="Передача"></canvas>
   <div class="tv-off" hidden>${power}<b>Телевизор выключен</b></div>
  </div>
  <div class="tv-info" aria-live="polite"><span></span><div><small></small><strong></strong></div></div>
  </div>
  <div class="tv-pad"><div class="tv-pad-title"><b>Пульт</b><button type="button" class="tv-close" aria-label="Закрыть телевизор">×</button></div>
  <div class="tv-keys"><button class="tv-power" aria-label="Выключить телевизор">${power}</button>
   <button class="tv-prev" aria-label="Предыдущий канал">−</button><button class="tv-next" aria-label="Следующий канал">+</button>
  </div><div class="tv-buttons"></div><div class="tv-note">Клавиши 1–6 или ← →</div>
  </div></div>`;
 document.body.append(dialog);
 const $=s=>dialog.querySelector(s),display=$('canvas').getContext('2d');
 const feeds=new Map(),sets=new Set();
 let focus=null,remote=false,rendered='',current='',elapsed=0,rewarded=false;
 function feed(number,frame){
  let f=feeds.get(number);
  if(!f){
   const image=document.createElement('canvas');image.width=640;image.height=360;
   const texture=new THREE.CanvasTexture(image);
   texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;
   texture.colorSpace=THREE.SRGBColorSpace;
   f={texture,ctx:image.getContext('2d'),frame:-1};feeds.set(number,f);
  }
  if(f.frame!==frame){drawShow(f.ctx,number,frame);f.frame=frame;f.texture.needsUpdate=true;}
  return f;
 }
 function mount(group,picture,y,z){
  const material=new THREE.MeshBasicMaterial({toneMapped:false});
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(.76,.445),material);
  plane.position.set(0,y,z+.047);plane.name='tv-programme';
  plane.userData.ownedMaterial=true;picture.add(plane);sets.add({group,plane});
  // The material belongs to the set, the channel texture belongs to the room.
  plane.material.map=feed(group.userData.piece.channel||1,broadcastFrame(clock())).texture;
 }
 function select(number){
  const item=focus&&find(focus);
  if(!item||(!remote&&number))return;
  change(item,number);update(0,null);
 }
 function step(by){
  const item=focus&&find(focus);
  if(remote&&item)select(((item.channel||1)-1+by+channels.length)%channels.length+1);
 }
 for(const channel of channels){
  const b=document.createElement('button');b.type='button';b.style.setProperty('--tv-accent',channel.color);
  b.innerHTML='<span>'+channel.number+'</span>'+channel.name;
  b.title=channel.title;b.addEventListener('click',()=>select(channel.number));$('.tv-buttons').append(b);
 }
 $('.tv-close').onclick=()=>dialog.close();$('.tv-prev').onclick=()=>step(-1);$('.tv-next').onclick=()=>step(1);
 $('.tv-power').onclick=()=>select(null);
 dialog.addEventListener('keydown',e=>{
  if(e.repeat)return;
  if(e.code==='KeyE'){dialog.close();return;}
  if(!remote)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1);}
  else if(/^[1-6]$/.test(e.key))select(Number(e.key));
 });
 dialog.addEventListener('close',()=>{focus=null;clearInput();});
 function open(item,hasRemote){
  clearInput();remote=hasRemote;focus={type:item.type,x:item.x,z:item.z};current=rendered='';
  elapsed=0;rewarded=false;
  dialog.classList.toggle('with-remote',remote);
  $('.tv-pad-title b').textContent=remote?'Пульт':'ТВ';
  $('.tv-note').textContent=remote?'Клавиши 1–6 или ← →':'Чтобы сменить канал, возьми пульт.';
  if(!dialog.open)dialog.showModal();
  update(0,null);
 }
 function update(dt,camera){
  if(!sets.size&&!focus)return;
  const frame=broadcastFrame(clock());
  if(camera)for(const {group,plane} of sets){
   const item=group.userData.piece;
   if(!item.on||!group.visible||group.position.distanceToSquared(camera.position)>22**2)continue;
   plane.material.map=feed(item.channel||1,frame).texture;
  }
  if(!focus||!dialog.open)return;
  const item=find(focus);
  if(!item){dialog.close();return;}
  const number=item.channel||1,channel=channels[number-1],on=item.on;
  const title=nowShowing(number,frame),key=number+'-'+on+'-'+title;
  if(current!==key){
   current=key;$('.tv-off').hidden=on;
   $('.tv-power').setAttribute('aria-label',on?'Выключить телевизор':'Включить телевизор');
   $('.tv-power').classList.toggle('tv-standby',!on);
   $('.tv-info span').textContent='0'+number;$('.tv-info span').style.background=channel.color;
   $('.tv-info small').textContent=channel.name;
   $('.tv-info strong').textContent=on?title:'Экран выключен';
   $('canvas').setAttribute('aria-label',on?title:'Экран выключен');
   [...$('.tv-buttons').children].forEach((b,i)=>b.title=nowShowing(i+1,frame));
   [...$('.tv-buttons').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i+1===number&&on)));
  }
  if(!on)return;
  if(!rewarded&&(elapsed+=dt)>=6){watch();rewarded=true;}
  if(rendered!==number+':'+frame){
   display.drawImage(feed(number,frame).texture.image,0,0);rendered=number+':'+frame;
  }
 }
 function dispose(){
  if(dialog.open)dialog.close();
  for(const f of feeds.values())f.texture.dispose();
  sets.clear();feeds.clear();dialog.remove();
 }
 return {mount,open,update,dispose,reset:()=>sets.clear()};
}
