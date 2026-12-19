import {puzzle,seeded,roundAt,equipment,prizes,canCollect,protection} from './arcade-rules.js?v=giants1';
import {getWorldTiles,tileOrigin} from './map-expansion.js?v=ride2';

// Scatter each wave deterministically so that a late join sees the same chests.
export function positions(world,id,round,free){
 const points=[];
 const floor=new Set(world.floors.map(p=>p.x+','+p.z));
 for(const {cx,cz} of getWorldTiles(world)){
  const origin=tileOrigin(cx,cz),base=cx===0&&cz===0;
  for(let index=0;index<(base?prizes.length:2);index++){
   const key=[round,cx,cz,index].join(':'),rnd=seeded('place:'+id+':'+key);
   for(let n=0;n<42;n++){
    let x=origin.x+3+Math.floor(rnd()*58)+.5,z=origin.z+3+Math.floor(rnd()*58)+.5;
    if(base&&index===0&&n<22){
     const a=(rnd()-.5)*1.8,range=3+rnd()*(3+n*.6);
     x=7.5+Math.round(range*Math.sin(a));z=11.5-Math.round(range*Math.cos(a));
    }
    if(floor.has(Math.floor(x)+','+Math.floor(z))||points.some(p=>Math.hypot(x-p.x,z-p.z)<4)||!free(x,z))continue;
    points.push({x,z,key});break;
   }
  }
 }
 return points;
}
export function createTreasures({THREE,scene,world,id,clearGroup,box,blob,forest,free,clock,clearInput,toast,claim,explode}){
 const root=new THREE.Group();root.name='treasures';scene.add(root);
 const dialog=document.createElement('dialog');dialog.className='treasure';dialog.setAttribute('aria-label','Сундук с кодовым замком');document.body.append(dialog);
 const $=s=>dialog.querySelector(s);
 let round,opened=[],points=[],current,waiting=false,layout=null;
 const seenBlasts=new Set();
 function drawChest(p){
  const g=new THREE.Group();p.mesh=g;root.add(g);g.position.set(p.x,0,p.z);
  const wood='#b1502f',gold='#ffbe42',edge='#733529',blue='#184363';
  const B=(x,y,z,w,h,d,color)=>box(g,x,y,z,w,h,d,color);
  B(0,.218,0,.82,.41,.6,wood);B(0,.43,0,.845,.08,.62,edge);
  blob(g,0,.46,0,.335,'#d36d36',[1.25,.66,.96]);
  for(const j of [-1,1]){
   B(j*.317,.249,0,.089,.47,.627,gold);
   B(0,.15,j*.302,.78,.016,.014,edge);
   B(0,.285,j*.302,.78,.016,.014,edge);
   B(0,.42,j*.318,.176,.2,.045,gold);
   B(0,.415,j*.346,.066,.097,.022,blue);
   blob(g,0,.448,j*.36,.049,blue,[1,1,.36]);
   B(j*.311,.536,0,.093,.157,.56,gold);
  }
  B(0,.056,0,.85,.082,.646,gold);B(0,.608,0,.68,.052,.367,gold);
  const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.153),new THREE.MeshBasicMaterial({color:0xffd358}));
  gem.userData.ownedMaterial=true;gem.scale.y=1.45;g.add(gem);p.gem=gem;
  for(let i=0;i<5;i++){
   const m=blob(g,0,0,0,.026,'#fff695');p.sparkles.push(m);
  }
 }
 function update(playing,player){
  root.visible=playing;if(!playing)return;
  const now=clock(),wave=roundAt(now),map=world();
  if(layout!==map.floors||round!==wave){
   if(round!==wave&&dialog.open&&!waiting)dialog.close();
   clearGroup(root);round=wave;layout=map.floors;
   const ground={...map,furniture:map.furniture.filter(f=>!f.carId)};
   points=positions(map,id,round,(x,z)=>forest.canTraverse(x,z,.63)&&free(ground,x,z,.6));
   for(const p of points)p.sparkles=[];
  }
  const time=now/1000;
  for(const p of points){
   const distance=Math.hypot(p.x-player.x,p.z-player.z);
   const visible=distance<42&&!opened.includes(p.key);
   if(visible&&!p.mesh)drawChest(p);
   if(!p.mesh)continue;
   p.mesh.visible=visible;if(!visible)continue;
   p.gem.position.y=1.07+.092*sin(time*2.9);p.gem.rotation.y=time*1.7;
   p.sparkles.forEach((m,i)=>{const a=time*1.5+i*2.51;m.position.set(Math.cos(a)*.4,.86+.37*sin(time*2+i),sin(a)*.34);});
  }
 }
 const sin=Math.sin;
 function nearby(player,clear){
  return root.visible&&points.find(p=>p.mesh?.visible&&Math.hypot(p.x-player.x,p.z-player.z)<2&&clear(player,p));
 }
 function open(chest,bag){
  if(waiting||!chest||opened.includes(chest.key))return;
  current=chest.key;waiting=false;const q=puzzle(id,current);
  clearInput();
  dialog.innerHTML=`<form><button type="button" class="treasure-x" aria-label="Закрыть сундук">×</button>
  <div class="prize-icon" aria-hidden="true">🔐</div><h2>Секретный сундук</h2>
  <div class="puzzle-tabs"><button type="button">Пример</button><button type="button">Загадка</button></div>
  <p class="trap-warning" id="trap-warning">💥 Одна попытка! Если ошибёшься, сундук взорвётся и ты возродишься без оружия, брони и патронов.</p>
  <label for="chest-answer"></label><input id="chest-answer" aria-describedby="trap-warning" autocomplete="off" maxlength="64" required>
  <p class="prize-status" role="status"></p><button class="collect" type="submit">Открыть замок</button></form>`;
  $('.treasure-x').onclick=()=>dialog.close();
  const input=$('input'),tabs=[...dialog.querySelectorAll('.puzzle-tabs button')];
  let mode;
  function switchTo(i){
   mode=i?'riddle':'code';tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
   $('label').textContent=i?q.text:q.a+' + '+q.b+' = ?';
   $('label').className=i?'':'sum';
   input.value='';input.inputMode=i?'text':'numeric';input.placeholder=i?'Твоя отгадка':'Код замка';
   $('.prize-status').textContent='';input.focus();
  }
  tabs.forEach((b,i)=>b.onclick=()=>switchTo(i));
  $('form').onsubmit=e=>{
   e.preventDefault();if(waiting)return;
   const answer=input.value.trim();
   if(!answer){$('.prize-status').textContent='Сначала введи ответ';input.focus();return;}
   if(!q.correct(mode,answer)){
    waiting=true;$('.collect').disabled=true;$('.collect').textContent='Проверяем…';
    tabs.forEach(b=>b.disabled=true);input.readOnly=true;
    claim(['loot',current,mode,answer]);return;
   }
   const available=canCollect(bag,q.prize,q.kind);
   const replace=available&&q.prize==='weapon'&&bag.kind;
   const [icon,name,detail,unavailable]={
    weapon:['⭐',equipment[q.kind-1]?.name,bag.rounds?'Запас патронов · '+bag.rounds:'Патроны ищи в других сундуках','Такое оружие уже у тебя'],
    ammo:['🎒','Патроны × '+q.ammo,'Общий запас для любого оружия','Запас полон'],
    vest:['🦺','Бронежилет','Урон меньше на '+protection.vest+'%','Бронежилет уже надет'],
    helmet:['⛑️','Каска','Урон меньше на '+protection.helmet+'%','Каска уже надета']
   }[q.prize];
   dialog.innerHTML=`<form><div class="prize-icon" aria-hidden="true">${icon}</div><h2>${name}</h2>
   <p class="reward">${available?detail:unavailable}</p>
   ${replace?'<p>Сейчас в руках «'+equipment[bag.kind-1].name+'». При замене прежнее оружие исчезнет, а патроны останутся.</p>':''}
   ${available?'<button class="collect" type="submit">'+(replace?'Заменить оружие':protection[q.prize]?'Надеть':'Забрать')+'</button>':''}
   <button class="skip" type="button">Оставить в сундуке</button></form>`;
   $('.skip').onclick=()=>dialog.close();
   $('form').onsubmit=e=>{
    e.preventDefault();if(waiting||!available)return;
    const result=['loot',current,mode,answer];
    if(replace)result.push(bag.kind);
    waiting=true;$('.collect').disabled=true;$('.collect').textContent='Забираем…';claim(result);
   };
  };
  dialog.showModal();switchTo(0);
 }
 dialog.addEventListener('close',()=>{current=null;clearInput();});
 function receive(game){
  if(!game)return;
  opened=game.opened;
  const blasts=game.blasts||[];
  for(const key of seenBlasts)if(!blasts.some(([id])=>id===key))seenBlasts.delete(key);
  for(const [key,at] of blasts){
   if(seenBlasts.has(key)||clock()-at>=2500)continue;
   const chest=points.find(p=>p.key===key);
   if(!chest)continue;
   seenBlasts.add(key);
   if(chest.mesh?.visible)explode(chest);
  }
  if(current&&opened.includes(current)&&!waiting){
   dialog.close();toast(seenBlasts.has(current)?'Сундук взорвался!':'Этот сундук уже забрали');
  }
 }
 return {update,nearby,open,receive,reset(){layout=null;},dispose(){clearGroup(root);scene.remove(root);dialog.remove();},
  cancel(){current=null;waiting=false;if(dialog.open)dialog.close();},
  finish(ok){waiting=false;if(dialog.open)dialog.close();toast(ok?'Награда получена!':'Сундук уже забрали или он исчез');}};
}
