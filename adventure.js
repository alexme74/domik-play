import {createTreasures} from './treasures.js?v=tv1';
import {advance,pack,equipment} from './arcade-rules.js?v=tv1';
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
 const treasures=createTreasures({...ctx,claim:action=>send(action)});
 function send(action){
  const message=[++seq,...action];
  if(!online()){
   advance(local,localBag,message,id,clock());
   receive({game:local,bag:{...localBag}},[]);if(action[0]==='loot')treasures.finish(localBag.ok);return;
  }
  queue.push(message);refresh();
 }
 const rounds=()=>Math.max(0,bag.rounds-queue.reduce((used,p)=>used+(p[1]==='pulse'?p[3]:0),0));
 function stop(){active=false;pointed='';}
 function disabled(id){return damage.some(c=>c.id===id&&c.until>clock());}
 const object=id=>groups().find(g=>g.userData.piece.carId===id);
 function position(g){return vehiclePosition(g.userData.piece)||g.position;}
 function aim(){
  const dir={x:-Math.sin(player.yaw),z:-Math.cos(player.yaw)};
  let best=null,score=Infinity;
  for(const g of groups()){
   const target=g.userData.piece.carId;
   if(!target||!g.visible||disabled(target)||pointed&&pointed!==target)continue;
   const p=position(g);
   const dx=p.x-player.x,dz=p.z-player.z,d=Math.hypot(dx,dz);
   if(Math.hypot(d,p.altitude||0)>26||!clear(player,p))continue;
   const forward=dx*dir.x+dz*dir.z,side=Math.abs(dx*dir.z-dz*dir.x);
   if(!pointed&&(forward<=0||side>1.15+d*.23))continue;
   const rank=side*4+d;
   if(rank<score){best={target,p};score=rank;}
  }
  return best;
 }
 function pulse(from,destination,kind){
  const style=equipment[kind-1];if(!style)return;
  const group=new THREE.Group();scene.add(group);
  const spark=new THREE.Mesh(new THREE.OctahedronGeometry(.12),new THREE.MeshBasicMaterial({color:style.color}));
  spark.userData.ownedMaterial=true;group.add(spark);
  const a=new THREE.Vector3(from.x,1.08+(from.jumpHeight||0),from.z);
  const b=new THREE.Vector3(destination.x,.7+(destination.altitude||0),destination.z);
  let life=0;
  bursts.add(dt=>{
   life+=dt*5.2;
   if(life>=1){clearGroup(group);scene.remove(group);return false;}
   spark.position.lerpVectors(a,b,life);spark.position.y+=Math.sin(life*Math.PI)*.3;
   spark.rotation.y=life*8;return true;
  });
 }
 function fire(){
  if(!bag.kind||!rounds()||!canPlay()||cooldown>0)return;
  const target=aim(),style=equipment[bag.kind-1];
  const p=target?.p||{x:player.x-10*Math.sin(player.yaw),z:player.z-10*Math.cos(player.yaw)};
  if(pointed&&!target){stop();return;}
  player.facing=Math.atan2(player.x-p.x,player.z-p.z);
  pulse(player,p,bag.kind);cooldown=style.delay;
  const dest=target?.target||'';
  const previous=queue.length>1&&queue.at(-1);
  if(previous&&previous[1]==='pulse'&&previous[2]===dest&&previous[3]<12)previous[3]++;
  else send(['pulse',dest,1]);
  if(!rounds())stop();
 }
 function trigger(target=''){
  if(!bag.kind||!canPlay()||!rounds())return false;
  pointed=target;active=true;fire();return true;
 }
 button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);trigger();});
 button.addEventListener('lostpointercapture',stop);
 button.addEventListener('click',e=>{if(e.detail===0){trigger();stop();}});
 function receive({game,bag:incoming},peers=[]){
  const last=bag;
  bag=incoming;damage=game.cars;treasures.receive(game);
  while(queue.length&&queue[0][0]<=bag.ack){
   const sent=queue.shift();
   if(sent[1]==='loot')treasures.finish(bag.ok);
  }
  if(queue.length)refresh();
  avatar.setGear(bag);
  if(last.kind&&!bag.kind&&bag.rounds===0){
   stop();toast('Патроны закончились');
   const fx=new THREE.Group();scene.add(fx);const color=equipment[last.kind-1].color;
   ctx.blob(fx,0,0,0,.13,color,[.68,.7,1.5]);ctx.blob(fx,0,0,-.19,.068,'#1c4466');
   const {x,z,yaw}=player;let t=0;
   bursts.add(dt=>{t+=dt*1.65;if(t>=1){clearGroup(fx);scene.remove(fx);return false;}
    fx.position.set(x-Math.sin(yaw)*t,1-t+.6*Math.sin(t*Math.PI),z-Math.cos(yaw)*t);fx.rotation.x=t*6;fx.scale.setScalar(1-t*t*t);return true;});
  }
  for(const p of peers){
   const event=p.gear?.flash;if(!event||flashes.get(p.peer)===event[0]||clock()-event[3]>1100)continue;
   flashes.set(p.peer,event[0]);const g=object(event[1]);
   if(g)pulse(p,position(g),event[2]);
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
  if(!playing||!canPlay())stop();else if(active)fire();
  if(now<next)return;next=now+90;
  const style=equipment[bag.kind-1];
  hud.hidden=!playing||(!style&&!bag.vest&&!bag.helmet&&!bag.rounds)||!!player.riding;
  if(hud.hidden)return;
  const text=[bag.helmet?'⛑':'',bag.vest?'🦺':'',style?.name||'Патроны','·',String(rounds())].filter(Boolean).join(' ');
  if(lastHud!==text){lastHud=text;label.textContent=text;button.hidden=!style;hud.style.setProperty('--prize',style?.color||'#ffd772');}
  if(!style){meter.hidden=true;return;}
  const target=aim(),hit=target&&damage.find(c=>c.id===target.target&&now-c.at<30000);
  meter.hidden=!target;meter.value=hit?.health??100;
 }
 return {get armed(){return !!bag.kind;},receive,request:()=>queue[0],trigger,stop,disabled,update,reset:treasures.reset,
  near:()=>treasures.nearby(player,clear),open:chest=>treasures.open(chest,bag),
  dispose(){stop();for(const tick of bursts)tick(10);treasures.dispose();hud.remove();}};
}
