import {forestModels} from './forest-bosses.js?v=titan1';
import {prepareKnight,createKnight} from './knight.js?v=titan1';
import {prepareClown,createClown} from './clown.js?v=titan1';
import {raidField,restTime,clearance} from './raid-field.js?v=giants1';
import {bosses,raidLayout,rackSlots,rackId} from './raid-rules.js?v=giants1';
import {giant} from './giants.js?v=titan1';

function fireworks(root,b,ctx){
 const {THREE,player,cylinder}=ctx;
 const sparks=192,coords=new Float32Array(sparks*3),colors=new Float32Array(sparks*3);
 const geometry=new THREE.BufferGeometry(),palette=['#ff6b82','#ffe464','#83f9ff','#bb94ff','#fff3dd'];
 const attr=new THREE.BufferAttribute(coords,3);
 geometry.setAttribute('position',attr);geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
 const material=new THREE.PointsMaterial({size:.122,vertexColors:true,transparent:true,depthWrite:false,toneMapped:false});
 const lights=new THREE.Points(geometry,material);lights.frustumCulled=false;root.add(lights);
 const trails=new THREE.BufferGeometry(),lines=new THREE.BufferAttribute(new Float32Array(sparks*6),3);
 const tints=new THREE.BufferAttribute(new Float32Array(sparks*6),3);
 trails.setAttribute('position',lines);trails.setAttribute('color',tints);
 const streaks=new THREE.LineSegments(trails,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,toneMapped:false}));
 streaks.frustumCulled=false;streaks.userData.ownedMaterial=true;root.add(streaks);
 lights.userData.ownedMaterial=true;
 const velocities=[];
 for(let i=0;i<sparks;i++){
  const az=i*2.4,y=(i%48)/24-1,v=Math.sqrt(1-y*y);
  velocities.push([Math.cos(az)*v,y,Math.sin(az)*v]);
  new THREE.Color(palette[(i%2+Math.floor(i/48))%5]).toArray(colors,3*i);
  const color=new THREE.Color(['#ef185a','#ffa400','#007ff4','#9d37ed'][Math.floor(i/48)]);
  color.toArray(tints.array,i*6);color.lerp(new THREE.Color('#fffcc3'),.7).toArray(tints.array,i*6+3);
 }
 const coins=[];
 for(let i=0;i<12;i++){
  const token=new THREE.Group();root.add(token);
  const coin=cylinder(token,0,0,0,.169,.169,.052,'#ffac17',16);coin.rotation.x=Math.PI/2;
  const mark=cylinder(token,0,0,.026,.115,.115,.026,'#fff387',6);mark.rotation.x=Math.PI/2;coins.push(token);
 }
 const angle=Math.atan2(player.x-b.x,player.z-b.z);
 const back=Math.max(0,11-Math.hypot(player.x-b.x,player.z-b.z));
 const cx=b.x-back*Math.sin(angle),cz=b.z-back*Math.cos(angle);
 return t=>{
  for(let i=0;i<sparks;i++){
   const j=Math.floor(i/48),age=t-j*.59,spread=2.91*(1-Math.exp(-2.25*Math.max(0,age)));
   const offset=[-3.15,2.4,-1,4.1][j];
   const [x,y,z]=velocities[i];
   const height=Math.min(1+age*10,5.46+(j%2)*1.18);
   const r=age<.52?.025:spread*(1-Math.exp(-4*(age-.52)));
   const px=cx+offset*Math.cos(angle)+x*r,py=age<0||age>2.24?-50:height+y*r-1.48*Math.max(0,age-1)**2,pz=cz-offset*Math.sin(angle)+z*r;
   const len=age<.52?0:Math.min(r,1.33*Math.exp(-1.27*(age-.52)));
   attr.setXYZ(i,px,py,pz);
   lines.setXYZ(i*2,px-x*len,py-y*len+(age<.52?-.59:Math.max(0,age-1.18)*.26),pz-z*len);
   lines.setXYZ(i*2+1,px,py,pz);
  }
  lines.needsUpdate=attr.needsUpdate=true;streaks.material.opacity=material.opacity=Math.min(1,Math.max(0,4-t));
  coins.forEach((coin,i)=>{
   const u=Math.max(0,Math.min(1,(t-1.36-i*.043)/.66)),a=i*Math.PI/6;
   const rise=Math.max(.19,1.1+t*(4.1+i%3)-5*t*t);
   coin.position.set((b.x+Math.cos(a)*1.87)*(1-u)+player.x*u,rise*(1-u)+1.31*u+Math.sin(u*Math.PI),(b.z+Math.sin(a)*1.87)*(1-u)+player.z*u);
   coin.rotation.y=t*5+a;coin.scale.setScalar(1-u);coin.visible=u<1;
  });
  return t<4;
 };
}

export function createRaid(ctx){
 const {THREE,scene,player,groups,clearGroup,id,online}=ctx;
 const root=new THREE.Group(),signals=new THREE.Group(),celebration=new THREE.Group();
 scene.add(root);root.add(signals,celebration);
 const hud=document.createElement('section');hud.className='raid-panel';hud.hidden=true;
 hud.innerHTML='<div><b></b><strong></strong></div><meter min="0" aria-label="Здоровье босса"></meter><small></small>';
 document.body.append(hud);
 const [title,health]=hud.firstChild.children,bar=hud.querySelector('meter'),hint=hud.querySelector('small');
 let model,shown,view,prior,layout,lastMap,stock={},seenReward,finish,elapsed=0,zoneKey,localDims=0,serverDims=0;
 const fallen=new Map();
 // Preload just the approaching boss. A delayed asset can replace its
 // procedural stand-in in place, including during a fall.
 const models=new Map([
  ...forestModels(),
  [0,{prepare:prepareClown,create:createClown}],
  [3,{prepare:prepareKnight,create:createKnight}]
 ]);
 let closed=false;
 function preload(kind){
  const entry=models.get(kind);
  if(!entry||entry.loading)return;
  entry.loading=entry.prepare().then(asset=>{
   if(closed)asset.dispose();else entry.asset=asset;
  }).catch(error=>console.warn('Boss fallback:',error.message));
 }
 function actorFor(kind){
  const entry=models.get(kind);
  if(!entry)return giant(kind,ctx);
  preload(kind);
  const group=new THREE.Group();group.name='forest-giant';
  let rig,usingAsset=false,settled;
  function current(){
   if(!rig||(!usingAsset&&entry.asset)){
    if(rig)clearGroup(group);
    usingAsset=!!entry.asset;
    rig=usingAsset?entry.create(entry.asset,ctx):giant(kind,ctx);
    group.add(rig.root);
   }
   return rig;
  }
  current();
  return {root:group,animate(...args){current().animate(...args);},fall(u,bounce){
    const actor=current();
    if(u===1&&settled===actor)return;
    actor.fall(u,bounce);
    if(u===1)settled=actor;
   },
   hand:()=>rig.hand?.(),muzzle:()=>rig.muzzle?.(),dispose:()=>rig.dispose?.()};
 }
 let field,voiceKey,impactKey,sampledAt=0,nearby,origin;
 const key='domik-dims:'+id+(ctx.guest?':guest':':owner');
 let wallet=crypto.randomUUID();
 try{
  wallet=localStorage.getItem(key)||wallet;localStorage.setItem(key,wallet);
  localDims=Math.max(0,Number(localStorage.getItem(key+':solo'))||0);
  serverDims=Math.max(0,Number(localStorage.getItem(key+':room'))||0);
 }catch{}
 const balance=()=>localDims+serverDims;
 function packet(){
  const map=ctx.world();
  if(!layout||lastMap!==map){layout=raidLayout(map);field=raidField(map);lastMap=map;origin=null;}
  const b=view?.boss;
  if(b?.hp&&(!origin||Math.hypot(b.x-origin.x,b.z-origin.z)>1.5)){
   origin={x:b.x,z:b.z};nearby=[];
   function consider(x,z,r){
    const d=(b.x-x)**2+(b.z-z)**2;
    if(d<81)nearby.push([Math.round(10*x)/10,Math.round(10*z)/10,Math.round(10*r)/10,d]);
   }
   for(const p of ctx.forest.obstacles())consider(p.x,p.z,p.r||p.hx||.3);
   for(const p of map.nature||[])if(/rock|pine|birch|oak|spruce|tree/.test(p.type))consider(p.x+.5,p.z+.5,.3*(p.scale||1));
   nearby=nearby.sort((a,b)=>a[3]-b[3]).slice(0,18).map(a=>a.slice(0,3));
  }
  return {...layout,hour:ctx.hour(),wallet,nearby:b?.hp?nearby:undefined,field:online()&&view?.fieldKey===field.key?undefined:field};
 }
 function supplyOptions(item,bag){
  const used=stock[rackId(item)]||0;
  return rackSlots[item.type].map((kind,index)=>{
   const name=({1:'Пистолет №'+(index+1),2:'Автомат',4:'Дробовик',helmet:'Каска',vest:'Бронежилет',ammo:'+60 патронов'})[kind];
   const taken=!!(used&(1<<index)),held=typeof kind==='number'?kind===bag.kind:!!bag[kind];
   const prefix=typeof kind==='number'&&bag.kind?'Заменить на · ':kind==='vest'||kind==='helmet'?'Надеть · ':'Взять · ';
   return {index,label:taken?name+' · взято':held?name+' · уже есть':prefix+name,disabled:taken||held};
  });
 }
 function showStock(){
  for(const g of groups()){
   if(!g.userData.slots?.length)continue;
   const mask=stock[rackId(g.userData.piece)]||0;
   g.userData.slots.forEach((o,i)=>o.visible=!(mask&(1<<i)));
  }
 }
 function receive(game,bag){
  view=game.raid;sampledAt=ctx.clock();stock=game.stock||{};showStock();
  if(view&&view.until<1.6)preload(view.nextKind);
  if(online()&&Number.isSafeInteger(bag.dims)){
   serverDims=bag.dims;try{localStorage.setItem(key+':room',serverDims);}catch{}
  }
  if(bag.reward&&bag.reward[0]!==seenReward){
   seenReward=bag.reward[0];
   if(!online()){
    localDims+=bag.reward[1];try{localStorage.setItem(key+':solo',localDims);}catch{}
   }
  }
  const purse=document.querySelector('.dims-wallet');
  if(purse&&purse.textContent!=='🪙 '+balance()+' Dims')purse.textContent='🪙 '+balance()+' Dims';
 }
 function clearModel(){
  if(!model)return;
  model.dispose?.();clearGroup(model.root);root.remove(model.root);model=null;
 }
 function clearBoss(x,z,r=.25,from=player){
  const now=ctx.clock();
  const free=b=>{
   const d=clearance(b,x,z,now);
   return d>=r||d>clearance(b,from.x,from.z,now)+1e-6;
  };
  const b=view?.boss;
  if(b?.hp&&!free(b))return false;
  if(model&&b?.hp&&!free({...b,x:model.root.position.x,z:model.root.position.z}))return false;
  return !view?.fallen?.some(f=>now-f.fellAt<restTime&&!free(f));
 }
 function resting(now){
  const present=new Set();
  for(const b of view.fallen||[]){
   const age=now-b.fellAt;
   if(age>=restTime)continue;
   present.add(b.id);
   let actor=fallen.get(b.id);
   if(!actor){
    if(model&&shown===b.id){
     actor=model;model=null;
     actor.start={x:actor.root.position.x,z:actor.root.position.z,yaw:actor.root.rotation.y};
    }
    else{actor=actorFor(b.kind);root.add(actor.root);}
    fallen.set(b.id,actor);
   }
   const u=THREE.MathUtils.clamp(age/1800,0,1);
   const impact=[.781,.742,.832,.854,.668,.654,.747][b.kind];
   const rebound=THREE.MathUtils.clamp((u-impact)/.143,0,1);
   const bounce=4*rebound*(1-rebound)*[.056,.039,.024,.033,.139,.071,.044][b.kind];
   const start=actor.start||b,settle=THREE.MathUtils.smoothstep(u,0,.22);
   const turn=b.yaw-start.yaw;
   actor.root.rotation.y=start.yaw+settle*Math.atan2(Math.sin(turn),Math.cos(turn));
   actor.root.position.set(start.x+(b.x-start.x)*settle,0,start.z+(b.z-start.z)*settle);
   actor.root.scale.setScalar(Math.min(1,(restTime-age)/1700));
   actor.fall(u,bounce);
  }
  for(const [id,a] of fallen)if(!present.has(id)){
   a.dispose?.();clearGroup(a.root);root.remove(a.root);fallen.delete(id);
  }
 }
 function markers(event,kind){
  clearGroup(signals);
  if((kind===2||kind===4)&&event.zones.length){
   const [x,z]=event.zones.at(-1);
   const ray=new THREE.Mesh(new THREE.CylinderGeometry(kind===4?.235:.096,kind===4?.693:.157,1,12),
    new THREE.MeshBasicMaterial({color:kind===4?'#83ffe8':'#76edff',transparent:true,depthWrite:false,toneMapped:false}));
   ray.name='pulse';ray.visible=false;ray.userData.ownedMaterial=true;
   ray.userData.end=new THREE.Vector3(x,.28,z);
   ray.userData.up=new THREE.Vector3(0,1,0);
   signals.add(ray);
  }
  for(const [x,z,r] of event.zones){
   const ring=new THREE.Mesh(new THREE.RingGeometry(.81,1,44),new THREE.MeshBasicMaterial({color:0xff4337,transparent:true,opacity:.87,side:THREE.DoubleSide,depthWrite:false}));
   ring.userData.ownedMaterial=true;ring.rotation.x=-Math.PI/2;ring.position.set(x,.162,z);ring.scale.setScalar(r);signals.add(ring);
   const circle=new THREE.Mesh(new THREE.CircleGeometry(r,40),new THREE.MeshBasicMaterial({color:0xff7536,transparent:true,opacity:.23,side:THREE.DoubleSide,depthWrite:false}));
   circle.userData.ownedMaterial=true;circle.rotation.x=-Math.PI/2;circle.position.set(x,.16,z);signals.add(circle);
   const fx=new THREE.Group();fx.position.set(x,0,z);signals.add(fx);fx.name='strike';
   const paint=bosses[kind].color;
   if(kind===0){
    ctx.blob(fx,0,0,0,.47,paint,[1,1.18,1]);
    ctx.cylinder(fx,0,-.61,0,.03,.1,.15,'#ffd96b',6);
    ctx.blob(fx,-.21,.25,.31,.089,'#fffceb',[1,1.45,1]);
    const burst=new THREE.Group();signals.add(burst);
    burst.name='pop';burst.position.set(x,.32,z);
    for(let j=0;j<13;j++){
     const a=j*2.4,dy=(j%5)*.25;
     const spark=ctx.blob(burst,Math.sin(a)*.99,dy,Math.cos(a)*.99,.107,j%2?'#ff6a1e':'#ffe740',[1,1.3,1]);
     spark.castShadow=false;
    }
    const fire=ctx.blob(burst,0,.25,0,.9,'#ffca20',[1,.82,1]);
    fire.material=new THREE.MeshBasicMaterial({color:0xffb328,transparent:true,depthWrite:false});
    fire.castShadow=false;fire.userData.ownedMaterial=true;
    burst.userData.fire=fire;
   }else if(kind!==4&&kind!==2){
    for(let i=0;i<8;i++)ctx.blob(fx,r*.75*Math.cos(i*.785),.1,r*.75*Math.sin(i*.785),.14,paint,[1,2,1]);
   }
  }
 }
 function update(dt,playing){
  root.visible=playing;
  if(!playing||!view){hud.hidden=true;return;}
  resting(ctx.clock());
  const b=view.boss;
  if(!b){
   hud.hidden=view.until>.65;
   if(!hud.hidden){
    title.textContent='Босс приближается';health.textContent=Math.ceil(view.until*10)+' с';
    bar.hidden=true;hint.textContent='Приготовься защищать поляну';
   }
   return;
  }
  const spec=bosses[b.kind],t=view.time+Math.min(.45,Math.max(0,(ctx.clock()-sampledAt)/1000));
  if(shown!==b.id){
   clearModel();clearGroup(signals);zoneKey=null;
   shown=b.id;
   if(b.hp){
    model=actorFor(b.kind);root.add(model.root);model.root.position.set(b.x,0,b.z);model.root.rotation.y=b.yaw;
    hud.classList.remove('danger');
   }
  }
  if(!b.hp){
   clearModel();
   if(signals.children.length)clearGroup(signals);
   if(prior!==b.id&&t-b.won<4){
    prior=b.id;elapsed=0;finish=fireworks(celebration,b,ctx);
   }
   if(finish&&!finish(elapsed+=dt)){clearGroup(celebration);finish=null;}
   hud.hidden=t-b.won>5;
   hud.classList.remove('danger');
   title.textContent='Победа!';bar.hidden=true;health.textContent=seenReward===b.id?'+'+spec.reward+' Dims':'';
   hint.textContent=seenReward===b.id?'Монеты уже в рюкзаке':spec.name+' уступает поляну';return;
  }
  if(!model)return;
  const event=b.warning||(b.impact&&t-b.impact.at<.72?b.impact:null);
  const since=event?t-event.at:0;
  const p=model.root.position,x=p.x,z=p.z;
  const k=1-Math.exp(-dt*12);
  // The room confirms the boar's unobstructed endpoint in one packet.
  // Cover that actual segment in a short gallop instead of snapping to it.
  if(b.kind===5&&event&&!b.warning&&model.rush?.id!==event.at){
   const distance=Math.hypot(b.x-x,b.z-z);
   model.rush={id:event.at,x,z,dt:0,duration:THREE.MathUtils.clamp(distance/14,.12,.53)};
  }
  const rush=model.rush;
  if(rush&&rush.dt<rush.duration){
   rush.dt+=dt;
   const f=THREE.MathUtils.smoothstep(rush.dt,0,rush.duration);
   p.x=rush.x+(b.x-rush.x)*f;p.z=rush.z+(b.z-rush.z)*f;
  }else{
   p.x+=(b.x-x)*k;p.z+=(b.z-z)*k;
  }
  const travel=Math.hypot(p.x-x,p.z-z);
  const angle=b.yaw-model.root.rotation.y;
  const turn=Math.atan2(Math.sin(angle),Math.cos(angle));
  model.root.rotation.y+=turn*k;
  const charge=b.warning?THREE.MathUtils.clamp(1+since/(b.kind===5?1.8:1.55),0,1):0;
  model.animate(performance.now()/1000,travel>.001,charge,b.hit===undefined?0:THREE.MathUtils.clamp(1-(t-b.hit)*4,0,1),
   event&&!b.warning?Math.max(0,since):null,{dt,travel,turn});
  if(b.warning&&voiceKey!==b.id+':'+b.warning.at){
   voiceKey=b.id+':'+b.warning.at;ctx.audio.giant(b.kind,false,b.x,b.z);
  }
  if(event&&!b.warning&&impactKey!==b.id+':'+event.at){
   impactKey=b.id+':'+event.at;
   const [x,z]=event.zones[0];ctx.audio.giant(b.kind,true,x,z);
  }
  if(event?.at!==zoneKey){
   zoneKey=event?.at;
   if(event)markers(event,b.kind);else clearGroup(signals);
  }
  let index=0;
  for(const o of signals.children){
   if(o.name==='pulse'){
    const start=since>=0&&since<.43&&model.muzzle?.();
    o.visible=!!start;
    if(start){
     o.position.copy(start).lerp(o.userData.end,.5);
     start.sub(o.userData.end);
     o.scale.y=start.length();
     o.quaternion.setFromUnitVectors(o.userData.up,start.normalize());
     o.material.opacity=1-since/.43;
    }
   }else if(o.name==='strike'){
    if(b.kind===0){
     const [x,z]=event.zones[index++],flight=Math.min(1,Math.max(0,1+since/1.22));
     o.visible=since<0&&flight>0;
     if(!o.userData.origin||!flight)o.userData.origin=model.hand?.()||{x:b.x+Math.cos(b.yaw)*1.16,y:2.63,z:b.z-Math.sin(b.yaw)*1.16};
     const start=o.userData.origin;
     o.position.set(start.x+(x-start.x)*flight,.37+(start.y-.37)*(1-flight)+3.2*Math.sin(Math.PI*flight),start.z+(z-start.z)*flight);
     continue;
    }
    o.visible=since>-.14;
    o.position.y=Math.max(0,since*2);
    o.scale.setScalar(since>0?Math.max(0,1-1.8*since):1);
   }else if(o.name==='pop'){
    o.visible=since>=0;
    if(o.visible){
     o.scale.setScalar(.58+since*2.8);
     o.userData.fire.material.opacity=.9*Math.max(0,1-since*2.3);
     o.position.y=.31+since*.97;
     for(const p of o.children)if(p!==o.userData.fire)p.scale.setScalar(.145*Math.max(0,1-since*1.4));
    }
   }else o.material.opacity=(o.geometry.type==='RingGeometry'?.85:.23)*(since<0?.83+.15*Math.cos(t*15):Math.max(0,1-since*2));
  }
  if(hud.hidden)hud.hidden=false;
  const dx=b.x-player.x,dz=b.z-player.z;
  const look=Math.atan2(-dx,-dz)-player.yaw;
  const arrow=['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(look*4/Math.PI)%8+8)%8];
  const label=spec.name+' · '+arrow+' '+Math.round(Math.hypot(dx,dz))+' м';
  if(title.textContent!==label)title.textContent=label;
  const hp=b.hp+' / '+b.max;
  if(health.textContent!==hp){health.textContent=hp;bar.max=b.max;bar.value=b.hp;}
  bar.hidden=false;
  const caption=b.warning?spec.move+' · выйди из круга!':view.home?'Щит дома · '+view.shield+'%':'Защити поляну';
  if(hint.textContent!==caption)hint.textContent=caption;
  hud.classList.toggle('danger',!!b.warning);
 }
 return {packet,receive,update,supplyOptions,showStock,balance,clearBoss,
  candidate(){return model&&view?.boss?.hp?{id:view.boss.id,group:model.root,radius:6,lift:2.5,health:view.boss.hp}:null;},
  dispose(){
   closed=true;clearModel();
   for(const actor of fallen.values())actor.dispose?.();
   fallen.clear();
   for(const entry of models.values())entry.asset?.dispose();
   clearGroup(root);scene.remove(root);hud.remove();
  }};
}
