import * as THREE from './vendor/three.module.js';
import {createAvatar} from './avatar.js?v=glade2';

import {motionRecorder,motionTrack} from './motion-stream.js?v=sync1';

const icon='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20v-1a6.5 5 0 0 1 13 0v1M15 4.8a3 3 0 0 1 0 5.8m2.6 3A5.5 5.5 0 0 1 21 19v1"/></svg>';
const actions={wave:['Помахать','👋','машет тебе'],heart:['Улыбнуться','💚','улыбается тебе'],five:['Дать пять','✋','предлагает дать пять'],accept:['Ответить','🙌','даёт тебе пять!']};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const nickname=id=>'Гость '+String(parseInt(id.slice(0,5),16)%1000).padStart(3,'0');
const short=n=>Math.round(n*100)/100;
const labelFor=p=>p.owner?'Владелец':nickname(p.peer);

export function visiblePlayer(avatar,player,moving,building,y,cue){
 const {appearance,outfit,pose,gesture,heldItem}=avatar.group.userData;
 return {x:short(player.x),z:short(player.z),y:short(y),facing:short(player.facing),
  jumpHeight:short(player.jumpHeight),jumpVelocity:short(player.jumpVelocity),
  moving:!building&&moving,building,pose,gesture,appearance,outfit,held:heldItem,cue};
}

export function createMultiplayer({live,pets,session,scene,camera,avatar,player,read,applyMap,riders,seatPosition,meet,separate,followHost,closeVisit}){
 const room=session.room;
 if(!room)return null;
 const peers=new Map(),point=new THREE.Vector3();
 const panel=document.createElement('section');
 panel.className='company';panel.hidden=true;
 panel.innerHTML=`<button type="button" class="people-button glass-panel" aria-label="Игроки в мире" aria-expanded="false">${icon}<span>…</span></button>
 <section class="people-list glass-panel" hidden><header><strong>Вместе в мире</strong><button aria-label="Закрыть список" type="button">×</button></header><p></p><div></div></section>
 <button type="button" class="social-message" hidden></button>`;
 const root=document.querySelector('.game');
 root.append(panel);
 const toggle=panel.querySelector('.people-button'),count=toggle.querySelector('span'),list=panel.querySelector('.people-list');
 const summary=list.querySelector('p'),rows=list.querySelector('div'),message=panel.querySelector('.social-message');
 let self=null,selected=null,cue=null,cueUntil=0,invitation=null,inviteUntil=0;
 let stopped=false,enabled=false,inFlight=false,first=true,retry=0,timer,noticeTimer,lastSuccess=0,fast=false;
 const now=()=>performance.now();
 let path=motionRecorder();
 let lastCapture=-Infinity;
 const close=()=>{list.hidden=true;toggle.setAttribute('aria-expanded','false');};
 function open(target=null){
  list.hidden=false;toggle.setAttribute('aria-expanded','true');selected=target;
  renderRows();
  if(target)rows.querySelector('.chosen')?.scrollIntoView({block:'nearest'});
 }
 toggle.onclick=()=>list.hidden?open():close();
 list.querySelector('header button').onclick=close;
 function onKey(e){
  if(document.querySelector('dialog[open]')||panel.hidden)return;
  if(e.code==='Escape'&&!list.hidden){e.stopImmediatePropagation();close();}
  if(e.code==='KeyG'&&!e.repeat){e.preventDefault();toggle.click();}
 }
 window.addEventListener('keydown',onKey,true);
 function show(text,id){
  clearTimeout(noticeTimer);
  message.textContent=text;message.hidden=false;
  message.onclick=()=>{message.hidden=true;if(id)open(id);};
  noticeTimer=setTimeout(()=>message.hidden=true,4800);
 }
 function addButton(parent,text,action,title){
  const button=document.createElement('button');button.type='button';button.textContent=text;
  button.title=title;button.setAttribute('aria-label',title);button.onclick=action;parent.append(button);
 }
 function renderRows(){
  const me=session.guest&&self?nickname(self):session.guest?'Гость':'Владелец';
  summary.textContent=retry?'Восстанавливаем связь…':peers.size?'Ты — '+me:'Ты — '+me+'. Пока здесь только ты.';
  rows.replaceChildren();
  for(const [id,peer] of peers){
   const p=peer.data,name=labelFor(p);
   const row=document.createElement('article');if(id===selected)row.className='chosen';
   const header=document.createElement('div'),info=document.createElement('span');
   info.textContent=name+(p.building?' · строит':'')+' · '+Math.round(distance(player,p))+' м';
   header.append(info);
   addButton(header,'К игроку',()=>{meet(peer.data);close();},'К игроку — '+name);
   const buttons=document.createElement('div');
   const reply=invitation===id&&now()<inviteUntil;
   for(const key of ['wave','heart',reply?'accept':'five']){
    const [text,glyph]=actions[key];
    addButton(buttons,glyph+' '+text,()=>send(id,key),text+' — '+name);
   }
   row.append(header,buttons);rows.append(row);
  }
 }
 function turnToward(other){
  if(!avatar.group.userData.pose&&distance(player,other)>.05)
   player.facing=Math.atan2(player.x-other.x,player.z-other.z);
 }
 function send(id,action){
  const peer=peers.get(id);if(!peer)return;
  if((action==='five'||action==='accept')&&distance(player,peer.data)>3){
   show('Подойди ближе или нажми «К игроку»',id);return;
  }
  if(action==='accept'&&(id!==invitation||now()>inviteUntil)){renderRows();return;}
  if(action==='accept')invitation=null;
  turnToward(peer.data);
  cue={to:id,action,nonce:crypto.randomUUID()};cueUntil=now()+4200;
  avatar.playGesture(action==='accept'?'five':action,1.65);
  show(action==='accept'?'🙌 Дали пять!':actions[action][1]+' '+labelFor(peer.data)+' увидит твой жест');
  close();fast=true;schedule(0);
 }
 function receive(peer){
  const {cue:event,peer:id}=peer.data;
  if(!event||event.nonce===peer.lastCue||!Object.hasOwn(actions,event.action))return;
  peer.lastCue=event.nonce;
  peer.icon=actions[event.action][1];peer.iconUntil=now()+3000;
  peer.avatar.playGesture(event.action==='accept'?'five':event.action,1.65);
  if(event.to!==self)return;
  if(event.action==='five'){
   invitation=id;inviteUntil=now()+10000;
   setTimeout(()=>{if(!stopped&&!list.hidden&&now()>=inviteUntil)renderRows();},10100);
  }
  if(event.action==='accept'){turnToward(peer.data);avatar.playGesture('five',1.5);}
  show(peer.icon+' '+labelFor(peer.data)+' '+actions[event.action][2]+(event.action==='five'?' · Ответить':''),id);
  if(!list.hidden)renderRows();
 }
 function add(p){
  const model=createAvatar({scene,appearance:p.appearance});
  model.group.visible=true;
  const label=document.createElement('button');
  label.type='button';label.className='peer-label'+(p.owner?' owner':'');
  label.onclick=()=>open(p.peer);label.setAttribute('aria-label','Действия — '+labelFor(p));
  root.append(label);
  const entry={track:motionTrack(),avatar:model,data:p,label,bob:0,x:p.x,z:p.z,height:p.jumpHeight,level:p.y};
  peers.set(p.peer,entry);
  return entry;
 }
 function remove(id){
  const peer=peers.get(id);if(!peer)return;
  if(peer.line){scene.remove(peer.line);peer.line.geometry.dispose();peer.line.material.dispose();}
  scene.remove(peer.avatar.group);peer.label.remove();peers.delete(id);
  peer.avatar.group.traverse(mesh=>{
   if(mesh.isSkinnedMesh)mesh.skeleton.dispose();
   if(mesh.parent?.name==='parachute'){
    mesh.geometry.dispose();
    for(const material of [mesh.material].flat())material.dispose();
    return;
   }
   if(!mesh.isMesh)return;
   if(mesh.userData.ownedGeometry)mesh.geometry.dispose();
   if(mesh.userData.ownedMaterial)mesh.material.map?.dispose();
   if(mesh.userData.ownedMaterial||mesh.geometry.type==='TubeGeometry'||mesh.geometry.type==='LatheGeometry')mesh.material.dispose();
   if(mesh.geometry.type==='TubeGeometry'||mesh.geometry.type==='LatheGeometry')mesh.geometry.dispose();
  });
 }
 function reconcile(result){
  self=result.peer;let changed=first||retry>0;
  const present=new Set(result.players.map(p=>p.peer));
  for(const id of peers.keys())if(!present.has(id)){remove(id);changed=true;}
  for(const p of result.players){
   let peer=peers.get(p.peer);
   if(!peer){
    peer=add(p);changed=true;
    if(!first)show(labelFor(p)+' в игре',p.peer);
   }
   if(peer.data.life!==p.life)peer.track=motionTrack();
   peer.track.push(p,now());
   const model=peer.avatar;
   if(model.group.userData.outfit!==p.outfit)model.setOutfit(p.outfit);
   if(model.group.userData.pose!==(p.pose||null)){
    model.setPose(p.pose);
    // A pose change moves the pivot from feet to cushion or back in one frame.
    peer.level=p.y;peer.height=p.jumpHeight;
   }
   if(model.group.userData.heldItem!==p.held)model.setHeldItem(p.held);
   model.setGear(p.gear);
   if(p.gesture&&p.gesture!==peer.gesture)model.playGesture(p.gesture,1.2);
   peer.gesture=p.gesture;
   if(peer.data.building!==p.building||Math.round(distance(player,p))!==peer.distance)changed=true;
   peer.distance=Math.round(distance(player,p));peer.data=p;
   receive(peer);
  }
  if(session.guest){
   if(first)separate(result.players);
   const owner=result.players.find(p=>p.owner);
   if(owner)followHost(owner);
  }
  first=false;lastSuccess=now();retry=0;
  panel.classList.remove('reconnecting');
  count.textContent=String(1+peers.size);
  toggle.title='Игроки в мире · '+(1+peers.size)+' · G';
  if(changed&&!list.hidden)renderRows();
 }
 function schedule(delay){
  clearTimeout(timer);if(!stopped)timer=setTimeout(poll,delay);
 }
 async function poll(){
  if(stopped||inFlight)return;
  if(!session.guestEnabled){
   if(enabled)reset();
   // The authenticated owner can play a raid privately. Do not broadcast
   // appearance, inventory, animal animation or the full map.
   let delay=4800;
   if(!session.guest){
    inFlight=true;fast=false;
    try{
     const liveState=live?.soloPacket?.();
     const {x,z,y,ride}=liveState?.active?read():{x:0,z:0};
     const result=await room.sync({x,z,y,ride,building:!liveState?.active,live:liveState});
     if(!stopped&&!session.guestEnabled){
      live?.soloReceive?.(result);
      if(liveState?.active)delay=result.live?.arcade?.game.raid?.boss?.hp?200:480;
     }
    }catch{delay=1400;}finally{inFlight=false;}
   }
   schedule(fast&&!session.guest?0:delay);return;
  }
  enabled=true;panel.hidden=false;
  inFlight=true;fast=false;
  const started=now();
  let delay=650;
  try{
   const packet=path.attach(read(now()<cueUntil?cue:undefined),started);
   if(live)packet.live=live.packet();
   const result=await room.sync(packet);
   if(stopped||!session.guestEnabled)return;
   if(session.guest&&result.world){applyMap(result.world);result.applied();}
   reconcile(result);
   live?.receive(result,started);
   for(const [id,other] of peers)other.dog=result.live?.leads?.find(([peer])=>id===peer)?.[1]?.[0];
   riders?.(result.players,packet.ride,result.seat,result.parking);
   const active=packet.flights?.length||packet.ride?.speed||packet.canopy||packet.moving||packet.jumpHeight||packet.gesture||result.players.some(p=>p.flights?.length||p.ride?.speed||p.canopy||p.moving||p.jumpHeight||p.gesture);
   delay=document.hidden?1400:active?110:result.live?.arcade?.game.raid?.boss?.hp?200:peers.size?260:1150;
  }catch(error){
   if(stopped)return;
   if(error.status===404&&session.guest){stop();closeVisit();return;}
   if(error.status===404&&!session.guest){reset();delay=4000;return;}
   retry++;delay=error.status===429?4000:Math.min(7000,160*2**Math.min(retry-1,6));
   count.textContent='…';panel.classList.add('reconnecting');
   toggle.title='Восстанавливаем связь';
   if(lastSuccess&&now()-lastSuccess>16000){for(const id of peers.keys())remove(id);riders?.([],null,null);}
   if(!list.hidden)renderRows();
  }finally{
   inFlight=false;schedule(fast?0:Math.max(18,delay-(now()-started)));
  }
 }
 function reconnect(){
  if(stopped||document.hidden)return;
  fast=true;schedule(0);
 }
 window.addEventListener('online',reconnect);
 document.addEventListener('visibilitychange',reconnect);
 function reset(){
  enabled=false;first=true;panel.hidden=true;close();
  for(const id of peers.keys())remove(id);
 }
 function stop(){
  if(stopped)return;
  stopped=true;clearTimeout(timer);clearTimeout(noticeTimer);
  window.removeEventListener('keydown',onKey,true);
  window.removeEventListener('online',reconnect);
  document.removeEventListener('visibilitychange',reconnect);
  if(enabled||!session.guest)room.leave();
  reset();panel.remove();
 }
 let wasMoving=false;
 function update(dt,moving){
  if(!enabled||stopped)return;
  const time=now();
  if(peers.size&&time-lastCapture>=55){path.capture(read(),time);lastCapture=time;}
  if(wasMoving!==moving){wasMoving=moving;fast=true;schedule(0);}
  camera.updateMatrixWorld();
  for(const peer of peers.values()){
   const p=peer.data,model=peer.avatar;
   const pose=peer.track.sample(dt,time);
   peer.x=pose.x;peer.z=pose.z;peer.height=pose.height;
   peer.level=p.pose?p.y:pose.y;
   const seated=p.ride&&!p.ride.auto&&seatPosition?.(p.ride.id,!Number.isFinite(p.ride.x));
   if(seated){peer.x=seated.x;peer.z=seated.z;peer.level=seated.y;}
   const walking=!seated&&!p.canopy&&!p.pose&&pose.moving;
   if(walking)peer.bob+=dt*10;
   model.update({...seated,aim:p.aim,arcadeDirection:p.arcadeDirection,canopy:p.canopy,x:peer.x,z:peer.z,bob:peer.bob,facing:seated?.facing??pose.facing,jumpHeight:peer.height,jumpVelocity:pose.velocity},dt,walking,peer.level);
   const neck=peer.dog&&pets?.neck(peer.dog);
   if(neck){
    if(!peer.line){
     const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(9),3));
     peer.line=new THREE.Line(geo,new THREE.LineBasicMaterial({color:'#dfac62'}));
     peer.line.frustumCulled=false;scene.add(peer.line);
    }
    const hand=model.getHandPosition(),pos=peer.line.geometry.attributes.position;
    pos.setXYZ(0,hand.x,hand.y,hand.z);
    pos.setXYZ(1,(hand.x+neck.x)/2,(hand.y+neck.y+.36)/2-.08,(hand.z+neck.z)/2);
    pos.setXYZ(2,neck.x,neck.y+.4,neck.z);pos.needsUpdate=true;
   }
   if(peer.line)peer.line.visible=!!neck;
   point.set(peer.x,peer.level+peer.height+(p.pose==='lie'?.65:p.pose==='sit'?1.32:1.85)*model.heightScale,peer.z).project(camera);
   peer.label.hidden=point.z>=1||point.z<=-1||Math.abs(point.x)>.99||Math.abs(point.y)>1;
   if(peer.label.hidden)continue;
   const status=p.building?' · строит':p.protectedUntil>live?.serverTime()?' 🛡️':' ♥ '+Math.ceil(p.health??100);
   const title=(peer.iconUntil>now()?peer.icon+' ':'')+labelFor(p)+status;
   if(peer.label.textContent!==title)peer.label.textContent=title;
   peer.label.style.left=(50+50*point.x)+'%';peer.label.style.top=(50-50*point.y)+'%';
  }
 }
 window.addEventListener('pagehide',stop,{once:true});
 schedule(0);
 function near(x,z){
  for(const p of peers.values())if(!p.data.building&&(Math.hypot(p.x-x,p.z-z)<1.65||Math.hypot(p.data.x-x,p.data.z-z)<1.65))return true;
  return false;
 }
 function opponents(){
  const players=[];
  for(const {data:p,avatar,x,z,level,height} of peers.values()){
   if(!p.active||p.building||!avatar.group.visible||p.ride&&!p.ride.auto)continue;
   players.push({peer:p.peer,life:p.life,x,z,altitude:level+height,group:avatar.group,
    health:p.health,protectedUntil:p.protectedUntil});
  }
  return players;
 }
 return {stop,update,near,opponents,get others(){return [...peers.values()].map(p=>p.data);},
  respawn(){path=motionRecorder();cue=null;cueUntil=0;close();},
  refresh(){fast=true;schedule(0);}};
}
