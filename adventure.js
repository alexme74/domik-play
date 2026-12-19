import {arcadeModel} from './arcade-models.js?v=ray1';
import {trace,trail,reach,roomLimit} from './arcade-path.js?v=ray1';
import {createTreasures} from './treasures.js?v=giants1';
import {advance,pack,equipment,playerTarget,canFireFrom,hit} from './arcade-rules.js?v=giants1';
import {raidStep,rewardRaid,rackId} from './raid-rules.js?v=giants1';
import {createRaid} from './raid.js?v=giants1';
import {impact} from './crash.js?v=tv1';
import {createShotAudio} from './arcade-audio.js?v=giants1';

export function createAdventure(ctx){
 const {THREE,scene,avatar,player,id,online,clock,refresh,toast,clearGroup,groups,canPlay,clear,vehiclePosition,restore,disembark}=ctx;
 const hud=document.createElement('div');hud.id='arcade-hud';hud.hidden=true;
 hud.innerHTML='<span class="equipment"></span><button type="button" aria-label="Игровой выстрел" title="От первого лица — левая кнопка мыши. Также можно удерживать R или эту кнопку">✦</button><meter min="0" max="100" aria-label="Прочность техники" hidden></meter>';
 document.body.append(hud);
 const label=hud.querySelector('span'),button=hud.querySelector('button'),meter=hud.querySelector('meter');
 const queue=[],bursts=new Set(),visibleDamage=new Map(),flashes=new Map();
 const local={},localBag=pack();
 const audio=createShotAudio(ctx.listener);
 const raid=createRaid({...ctx,audio});
 const solo=[{bag:localBag}];
 let lastStep=-Infinity;
 function localRound(message){
  const now=clock(),layout=raid.packet();
  Object.assign(solo[0],{x:player.x,z:player.z,height:ctx.listener().y-1.2});
  const life=localBag.life;
  raidStep(local,solo,now,layout.hour,layout.home,hit,layout.field,layout.nearby);
  advance(local,localBag,localBag.life===life?message:null,id,now,null,null,{...solo[0],racks:layout.racks});
  rewardRaid(local,solo);
  receive({game:local,bag:{...localBag}},[]);
 }
 function supplied(ok){
  toast(ok?'Снаряжение получено':'Проверь запасы · за патронами можно вернуться через 3 секунды');
 }
 let bag=pack(),seq=0,active=false,pointed=null,next=0,damage=[],lastHud='',cooldown=0;
 let aimTime=0;
 const ready=()=>canFireFrom(bag.kind,player.riding,player.passenger);
 const treasures=createTreasures({...ctx,claim:action=>send(action),
  explode:p=>bursts.add(impact(scene,p.x,p.z))});
 const trapEffect=document.createElement('div');
 trapEffect.className='trap-effect';trapEffect.setAttribute('aria-hidden','true');
 trapEffect.textContent='💥';trapEffect.hidden=true;document.body.append(trapEffect);
 trapEffect.onanimationend=()=>{trapEffect.hidden=true;};
 function send(action){
  const message=[++seq,...action];
  if(!online()){
   const life=bag.life;
   localRound(message);
   if(action[0]==='supply')supplied(localBag.ok);
   if(action[0]==='loot'&&bag.life===life)treasures.finish(localBag.ok);
   return;
  }
  queue.push(message);refresh();
 }
 const rounds=()=>Math.max(0,bag.rounds-queue.reduce((used,p)=>used+(p[1]==='pulse'?p[3]:0),0));
 function stop(){active=false;if(!aimTime)pointed=null;}
 function disabled(id){return damage.some(c=>c.id===id&&c.until>clock());}
 const object=id=>groups().find(g=>g.userData.piece.carId===id);
 function position(g){return vehiclePosition(g.userData.piece)||g.position;}
 const pivot=new THREE.Vector3(),direction=new THREE.Vector3(),center=new THREE.Raycaster();
 const dot=document.createElement('div');dot.className='arcade-dot';dot.hidden=true;
 dot.setAttribute('aria-hidden','true');document.body.append(dot);
 function candidates(){
  const list=[],now=clock();
  const monster=raid.candidate();if(monster)list.push(monster);
  for(const p of ctx.opponents()){
   if(p.protectedUntil>now)continue;
   list.push({id:playerTarget(p),group:p.group,health:p.health,radius:1.6,lift:.7});
  }
  for(const group of groups()){
   const id=group.userData.piece.carId;
   if(id&&id!==ctx.rideId()&&!disabled(id))list.push({id,group,radius:5.5});
  }
  return list;
 }
 function pick(raycaster){
  const hit=trace(raycaster.ray,candidates(),ctx.world().walls,reach+10);
  return hit.target?hit.end:null;
 }
 function prepare(){
  if(!ready()||!canPlay()){player.aim=undefined;player.arcadeDirection=undefined;return;}
  const yaw=pointed?Math.atan2(player.x-pointed.x,player.z-pointed.z):player.yaw;
  if(player.riding)player.aim=Math.atan2(Math.sin(yaw),Math.cos(yaw));
  else{player.aim=undefined;player.facing=yaw;}
 }
 // The camera or an explicit click turns the model. Only the model's own
 // world-space axis determines what the spark touches.
 function point(){
  if(!avatar.prizePivot(pivot))return false;
  if(pointed)direction.subVectors(pointed,pivot);
  else if(ctx.firstPerson()){
   center.setFromCamera({x:0,y:0},ctx.camera);
   const end=trace(center.ray,candidates(),ctx.world().walls).end;
   direction.subVectors(end,pivot);
   if(direction.dot(center.ray.direction)<=0)direction.copy(center.ray.direction);
  }else{
   const yaw=player.riding?player.yaw:avatar.group.rotation.y,pitch=player.pitch-.55;
   direction.set(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
  }
  if(direction.lengthSq()<1e-8)return false;
  direction.normalize();avatar.pointPrize(direction);
  player.arcadeDirection=direction.toArray().map(n=>Math.round(n*1000)/1000);
  return true;
 }
 function aim(){
  const ray=avatar.arcadeRay();
  if(!ray)return null;
  const walls=ctx.world().walls;
  const start=new THREE.Vector3(player.x,ray.origin.y,player.z);
  const offset=ray.origin.clone().sub(start),length=offset.length();
  if(length&&roomLimit(new THREE.Ray(start,offset.normalize()),walls,length)<length)return null;
  const {target,end}=trace(ray,candidates(),walls);
  return {target,end,path:trail(ray.origin,end)};
 }
 function pulse(path,kind){
  const style=equipment[kind-1];if(!style)return;
  const group=new THREE.Group();scene.add(group);
  const spark=new THREE.Mesh(new THREE.OctahedronGeometry(.12),new THREE.MeshBasicMaterial({color:style.color}));
  spark.userData.ownedMaterial=true;group.add(spark);
  const a=new THREE.Vector3().fromArray(path),b=new THREE.Vector3().fromArray(path,3);
  spark.position.copy(a);
  const duration=Math.max(.09,a.distanceTo(b)/65);
  let life=0;
  bursts.add(dt=>{
   life+=dt/duration;
   if(life>=1){clearGroup(group);scene.remove(group);return false;}
   spark.position.lerpVectors(a,b,life);
   spark.rotation.y=life*8;return true;
  });
 }
 function fire(){
  if(!ready()||!rounds()||!canPlay()||cooldown>0)return;
  const shot=aim();if(!shot)return;
  pulse(shot.path,bag.kind);cooldown=equipment[bag.kind-1].delay;
  audio.local(bag.kind);
  const dest=shot.target?.id||'';
  const previous=queue.length>1&&queue.at(-1);
  if(previous&&previous[1]==='pulse'&&previous[2]===dest&&previous[3]<12){
   previous[3]++;previous[4]=shot.path;
  }else send(['pulse',dest,1,shot.path]);
  if(!rounds())stop();
 }
 function trigger(target=null){
  if(!bag.kind||!canPlay())return false;
  if(!ready()){
   toast(player.riding==='plane'?'В самолёте стрелять нельзя':'За рулём доступен только пистолет');
   return false;
  }
  if(!rounds()){toast('Патроны можно найти в сундуках');return false;}
  pointed=target;active=true;aimTime=target ? .36 : 0;
  prepare();
  if(pointed&&!player.riding)avatar.group.rotation.y=player.facing;
  if(point())fire();
  return true;
 }
 button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);trigger();});
 button.addEventListener('lostpointercapture',stop);
 button.addEventListener('click',e=>{if(e.detail===0){trigger();stop();}});
 function receive({game,bag:incoming},peers=[],self){
  audio.receive(peers,clock(),self);
  const last=bag;
  bag={...pack(),...incoming};damage=game.cars;
  raid.receive(game,bag);
  const respawned=bag.life>last.life;
  if(respawned){
   queue.length=0;aimTime=0;stop();cooldown=0;
   treasures.cancel();
   ctx.respawn();refresh();
   if(bag.trapLife===bag.life){
    trapEffect.hidden=false;
    toast('Сундук взорвался! Ты снова на поляне без добычи');
   }else toast('Добыча потеряна. Ты снова на поляне под защитой');
  }
  seq=Math.max(seq,bag.ack);
  ctx.health(bag.health);
  treasures.receive(game);
  while(queue.length&&queue[0][0]<=bag.ack){
   const sent=queue.shift();
   if(sent[1]==='loot')treasures.finish(bag.ok);
   if(sent[1]==='supply')supplied(bag.ok);
  }
  if(queue.length)refresh();
  avatar.setGear(bag);
  if(!respawned&&last.kind&&!bag.kind&&bag.rounds===0){
   stop();toast('Патроны закончились');
   const fx=new THREE.Group(),item=arcadeModel(last.kind);scene.add(fx);fx.add(item);
   item.rotation.x=Math.PI/2;fx.rotation.y=player.yaw;
   const {x,z,yaw}=player;let t=0;
   bursts.add(dt=>{t+=dt*1.65;if(t>=1){clearGroup(fx);scene.remove(fx);return false;}
    fx.position.set(x-Math.sin(yaw)*t,1-t+.6*Math.sin(t*Math.PI),z-Math.cos(yaw)*t);fx.rotation.x=t*6;fx.scale.setScalar(1-t*t*t);return true;});
  }
  for(const p of peers){
   const event=p.gear?.flash;if(!event||flashes.get(p.peer)===event[0]||clock()-event[3]>1100)continue;
   flashes.set(p.peer,event[0]);
   if(event[4])pulse(event[4],event[2]);
  }
 }
 function update(dt,playing){
  if(playing&&!online()&&clock()-lastStep>=100){lastStep=clock();localRound(null);}
  raid.update(dt,playing);
  treasures.update(playing,player);
  for(const tick of bursts)if(!tick(dt))bursts.delete(tick);
  const now=clock();
  for(const hit of damage){
   if(!hit.until||hit.until<=now)continue;
   const g=object(hit.id);if(!g)continue;
   if(!visibleDamage.has(hit.id)){
    const p=position(g);visibleDamage.set(hit.id,hit.until);
    if(hit.until-now>17500)bursts.add(impact(scene,p.x,p.z,p.altitude||0));
    disembark(hit.id);restore();
   }
   const current=object(hit.id);if(current)current.visible=!playing;
  }
  for(const [id,until] of visibleDamage)if(until<=now||!disabled(id)){
   visibleDamage.delete(id);const g=object(id);if(g)g.visible=true;restore();
  }
  cooldown=Math.max(0,cooldown-dt);
  aimTime=Math.max(0,aimTime-dt);
  if(!active&&!aimTime)pointed=null;
  const aiming=playing&&ready()&&canPlay()&&point();
  if(!aiming){aimTime=0;stop();dot.hidden=true;}
  else if(active)fire();
  if(now<next)return;next=now+90;
  const style=equipment[bag.kind-1];
  const shield=Math.ceil((bag.protectedUntil-now)/1000);
  hud.hidden=!playing||(!style&&!bag.vest&&!bag.helmet&&!bag.rounds&&shield<=0)||!!player.riding&&!ready();
  if(hud.hidden)return;
  const stock=style?style.name+' · '+rounds():bag.rounds?'Патроны · '+rounds():'';
  const text=[shield>0?'🛡️ '+shield+' с':'',bag.helmet?'⛑':'',bag.vest?'🦺':'',stock].filter(Boolean).join(' ');
  if(lastHud!==text){lastHud=text;label.textContent=text;button.hidden=!style;hud.style.setProperty('--prize',style?.color||'#ffd772');}
  const shot=aiming&&aim(),target=shot?.target;
  meter.hidden=!target||target.id.startsWith('boss_');
  if(target){
   const hit=damage.find(c=>c.id===target.id&&now-c.at<30000);
   meter.value=target.health??hit?.health??100;
   meter.setAttribute('aria-label',target.id.startsWith('@')?'Здоровье игрока':'Прочность техники');
  }
  dot.hidden=!shot||ctx.firstPerson()||!rounds();
  if(!dot.hidden){
   const mark=shot.end.clone();
   if(!target&&mark.distanceTo(pivot)>7)mark.sub(pivot).setLength(7).add(pivot);
   const screen=mark.project(ctx.camera);
   dot.hidden=Math.abs(screen.z)>1||Math.abs(screen.x)>1||Math.abs(screen.y)>1;
   dot.style.left=(50+50*screen.x)+'%';dot.style.top=(50-50*screen.y)+'%';
   dot.classList.toggle('on-target',!!target);
  }
 }
 return {get armed(){return !!bag.kind;},get mouseReady(){return ready()&&canPlay();},get life(){return bag.life;},receive,request:()=>queue[0],trigger,stop,disabled,update,reset:treasures.reset,
  raidPacket:raid.packet,clearBoss:raid.clearBoss,get dims(){return raid.balance();},
  supplyOptions:item=>raid.supplyOptions(item,bag),
  takeSupply:(item,slot)=>send(['supply',rackId(item),slot,bag.kind]),
  prepare,pick,near:()=>treasures.nearby(player,clear),open:chest=>treasures.open(chest,bag),
  dispose(){stop();raid.dispose();audio.dispose();for(const tick of bursts)tick(10);treasures.dispose();trapEffect.remove();dot.remove();hud.remove();}};
}
