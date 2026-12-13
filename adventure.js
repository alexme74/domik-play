import {createTreasures} from './treasures.js?v=math1';
import {advance,pack,equipment,playerTarget,canFireFrom} from './arcade-rules.js?v=math1';
import {impact} from './crash.js?v=tv1';

export function createAdventure(ctx){
 const {THREE,scene,avatar,player,id,online,clock,refresh,toast,clearGroup,groups,canPlay,clear,vehiclePosition,restore,disembark}=ctx;
 const hud=document.createElement('div');hud.id='arcade-hud';hud.hidden=true;
 hud.innerHTML='<span class="equipment"></span><button type="button" aria-label="Игровой выстрел" title="Удерживай R или кнопку">✦</button><meter min="0" max="100" aria-label="Прочность техники" hidden></meter>';
 document.body.append(hud);
 const label=hud.querySelector('span'),button=hud.querySelector('button'),meter=hud.querySelector('meter');
 const queue=[],bursts=new Set(),visibleDamage=new Map(),flashes=new Map();
 const local={},localBag=pack();
 let bag=pack(),seq=0,active=false,pointed='',next=0,damage=[],lastHud='',cooldown=0;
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
   advance(local,localBag,message,id,clock());
   const life=bag.life;
   receive({game:local,bag:{...localBag}},[]);
   if(action[0]==='loot'&&bag.life===life)treasures.finish(localBag.ok);
   return;
  }
  queue.push(message);refresh();
 }
 const rounds=()=>Math.max(0,bag.rounds-queue.reduce((used,p)=>used+(p[1]==='pulse'?p[3]:0),0));
 function stop(){active=false;pointed='';}
 function disabled(id){return damage.some(c=>c.id===id&&c.until>clock());}
 const object=id=>groups().find(g=>g.userData.piece.carId===id);
 function position(g){return vehiclePosition(g.userData.piece)||g.position;}
 function pickPlayer(raycaster){
  let best=null,distance=Infinity;
  for(const p of ctx.opponents()){
   if(p.protectedUntil>clock())continue;
   for(const hit of raycaster.intersectObject(p.group,true)){
    if(hit.distance>=distance)break;
    let node=hit.object;
    while(node&&node!==p.group&&node.visible)node=node.parent;
    if(node===p.group){best=playerTarget(p);distance=hit.distance;break;}
   }
  }
  return best;
 }
 function aim(){
  const dir={x:-Math.sin(player.yaw),z:-Math.cos(player.yaw)};
  let best=null,score=Infinity;
  function consider(target,p,radius){
   if(pointed&&pointed!==target)return;
   const dx=p.x-player.x,dz=p.z-player.z,d=Math.hypot(dx,dz);
   if(Math.hypot(d,p.altitude||0)>26||!clear(player,p))return;
   const forward=dx*dir.x+dz*dir.z,side=Math.abs(dx*dir.z-dz*dir.x);
   if(!pointed&&(forward<=0||side>radius+d*.23))return;
   const rank=side*4+d;
   if(rank<score){best={target,p};score=rank;}
  }
  const now=clock();
  for(const p of ctx.opponents()){
   if(p.protectedUntil>now)continue;
   consider(playerTarget(p),p,.85);
  }
  for(const g of groups()){
   const target=g.userData.piece.carId;
   if(target&&target!==ctx.rideId()&&g.visible&&!disabled(target))consider(target,position(g),1.15);
  }
  return best;
 }
 function pulse(from,destination,kind){
  const style=equipment[kind-1];if(!style)return;
  const group=new THREE.Group();scene.add(group);
  const spark=new THREE.Mesh(new THREE.OctahedronGeometry(.12),new THREE.MeshBasicMaterial({color:style.color}));
  spark.userData.ownedMaterial=true;group.add(spark);
  const a=new THREE.Vector3(from.x,(from.riding||from.ride&&!from.ride.auto?(from.y||0)+.46:1.08)+(from.jumpHeight||0),from.z);
  const b=new THREE.Vector3(destination.x,.7+(destination.altitude??destination.jumpHeight??0),destination.z);
  let life=0;
  bursts.add(dt=>{
   life+=dt*5.2;
   if(life>=1){clearGroup(group);scene.remove(group);return false;}
   spark.position.lerpVectors(a,b,life);spark.position.y+=Math.sin(life*Math.PI)*.3;
   spark.rotation.y=life*8;return true;
  });
 }
 function fire(){
  if(!ready()||!rounds()||!canPlay()||cooldown>0)return;
  const target=aim(),style=equipment[bag.kind-1];
  const p=target?.p||{x:player.x-10*Math.sin(player.yaw),z:player.z-10*Math.cos(player.yaw)};
  if(pointed&&!target){stop();return;}
  const angle=Math.atan2(player.x-p.x,player.z-p.z);
  if(player.riding){player.aim=angle;aimTime=.6;}
  else player.facing=angle;
  pulse(player,p,bag.kind);cooldown=style.delay;
  const dest=target?.target||'';
  const previous=queue.length>1&&queue.at(-1);
  if(previous&&previous[1]==='pulse'&&previous[2]===dest&&previous[3]<12)previous[3]++;
  else send(['pulse',dest,1]);
  if(!rounds())stop();
 }
 function trigger(target=''){
  if(!bag.kind||!canPlay())return false;
  if(!ready()){
   toast(player.riding==='plane'?'В самолёте стрелять нельзя':'За рулём доступен только пистолет');
   return false;
  }
  if(target&&target===ctx.rideId())return false;
  if(!rounds()){toast('Патроны можно найти в сундуках');return false;}
  pointed=target;active=true;fire();return true;
 }
 button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);trigger();});
 button.addEventListener('lostpointercapture',stop);
 button.addEventListener('click',e=>{if(e.detail===0){trigger();stop();}});
 function receive({game,bag:incoming},peers=[],self){
  const last=bag;
  bag={...pack(),...incoming};damage=game.cars;
  const respawned=bag.life>last.life;
  if(respawned){
   queue.length=0;stop();cooldown=0;
   treasures.cancel();
   ctx.respawn();refresh();
   if(bag.trapLife===bag.life){
    trapEffect.hidden=false;
    toast('Сундук взорвался! Ты снова на поляне без добычи');
   }else toast('Ты снова на поляне! Защита на 3 секунды');
  }
  seq=Math.max(seq,bag.ack);
  ctx.health(bag.health);
  treasures.receive(game);
  while(queue.length&&queue[0][0]<=bag.ack){
   const sent=queue.shift();
   if(sent[1]==='loot')treasures.finish(bag.ok);
  }
  if(queue.length)refresh();
  avatar.setGear(bag);
  if(!respawned&&last.kind&&!bag.kind&&bag.rounds===0){
   stop();toast('Патроны закончились');
   const fx=new THREE.Group();scene.add(fx);const color=equipment[last.kind-1].color;
   ctx.blob(fx,0,0,0,.13,color,[.68,.7,1.5]);ctx.blob(fx,0,0,-.19,.068,'#1c4466');
   const {x,z,yaw}=player;let t=0;
   bursts.add(dt=>{t+=dt*1.65;if(t>=1){clearGroup(fx);scene.remove(fx);return false;}
    fx.position.set(x-Math.sin(yaw)*t,1-t+.6*Math.sin(t*Math.PI),z-Math.cos(yaw)*t);fx.rotation.x=t*6;fx.scale.setScalar(1-t*t*t);return true;});
  }
  for(const p of peers){
   const event=p.gear?.flash;if(!event||flashes.get(p.peer)===event[0]||clock()-event[3]>1100)continue;
   flashes.set(p.peer,event[0]);
   if(event[1].startsWith('@')){
    const to=event[1]===playerTarget({peer:self,life:bag.life})?player:peers.find(q=>playerTarget(q)===event[1]);
    if(to)pulse(p,to,event[2]);
   }else{
    const g=object(event[1]);if(g)pulse(p,position(g),event[2]);
   }
  }
 }
 function update(dt,playing){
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
  if(!aimTime||!player.riding)player.aim=undefined;
  if(!playing||!canPlay()||!ready())stop();else if(active)fire();
  if(now<next)return;next=now+90;
  const style=equipment[bag.kind-1];
  const shield=Math.ceil((bag.protectedUntil-now)/1000);
  hud.hidden=!playing||(!style&&!bag.vest&&!bag.helmet&&!bag.rounds&&shield<=0)||!!player.riding&&!ready();
  if(hud.hidden)return;
  const stock=style?style.name+' · '+rounds():bag.rounds?'Патроны · '+rounds():'';
  const text=[shield>0?'🛡️ '+shield+' с':'',bag.helmet?'⛑':'',bag.vest?'🦺':'',stock].filter(Boolean).join(' ');
  if(lastHud!==text){lastHud=text;label.textContent=text;button.hidden=!style;hud.style.setProperty('--prize',style?.color||'#ffd772');}
  if(!style){meter.hidden=true;return;}
  const target=aim(),hit=target&&damage.find(c=>c.id===target.target&&now-c.at<30000);
  meter.hidden=!target;meter.value=target?.p.health??hit?.health??100;
  meter.setAttribute('aria-label',target?.p.peer?'Здоровье игрока':'Прочность техники');
 }
 return {get armed(){return !!bag.kind;},get life(){return bag.life;},receive,request:()=>queue[0],trigger,stop,disabled,update,reset:treasures.reset,
  pickPlayer,near:()=>treasures.nearby(player,clear),open:chest=>treasures.open(chest,bag),
  dispose(){stop();for(const tick of bursts)tick(10);treasures.dispose();trapEffect.remove();hud.remove();}};
}
