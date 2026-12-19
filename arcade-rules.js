// Pure game rules shared by the room service and single-player worlds.
import {supply} from './raid-rules.js?v=giants1';
export const roundAt=now=>Math.floor(now/180000);
export const equipment=[
 {name:'Пистолет',color:'#27ccba',delay:.32,power:12},
 {name:'Автомат',color:'#fb8057',delay:.18,power:7},
 {name:'Пулемёт',color:'#829efa',delay:.13,power:5},
 {name:'Дробовик',color:'#edb639',delay:.52,power:20}
];
const riddles=[
 ['Без рук, без ног, а рисовать на окнах умеет.','мороз'],
 ['Зимой и летом одним цветом.','ёлка','ель','сосна'],
 ['Кто на себе свой дом носит и оставляет блестящую дорожку?','улитка'],
 ['Висит груша, нельзя скушать. Что это за источник света?','лампочка','лампа'],
 ['Через речку поперёк перекинулся цветной мосток. Он появляется после дождя.','радуга'],
 ['С ветки на ветку прыгает ловко, в дупле прячет орехи. Кто это?','белка','белочка'],
 ['Сначала жёлтый, потом белый. Подуешь — улетят пушинки.','одуванчик'],
 ['Кто стучит в лесу по дереву и достаёт из коры жучков?','дятел'],
 ['Круглая, на небе ночью, а сама не светит, только отражает свет Солнца.','луна'],
 ['Пыхтит, сопит, на спине иголки. Кто это?','ёж','ёжик']
];
export function seeded(key){
 let h=2166136261;
 for(const letter of key)h=Math.imul(h^letter.charCodeAt(0),16777619);
 return ()=>{h=(Math.imul(h,1664525)+1013904223)>>>0;return h/4294967296;};
}
// Shuffle once per tile and wave. The starting tile has supplies for two players.
export const prizes=['weapon','ammo','vest','helmet','weapon','ammo'];
function reward(world,key){
 const split=key.lastIndexOf(':'),random=seeded('reward:'+world+'|'+key.slice(0,split));
 const items=prizes.slice();
 for(let i=items.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1));
  [items[i],items[j]]=[items[j],items[i]];
 }
 return items[Number(key.slice(split+1))];
}
export function puzzle(world,key){
 const random=seeded(world+'|'+key);
 const a=100+Math.floor(random()*900),b=100+Math.floor(random()*900);
 const [text,...answers]=riddles[Math.floor(random()*riddles.length)];
 const prize=reward(world,key);
 const item=prize==='weapon'?{kind:1+Math.floor(random()*4)}:prize==='ammo'?{ammo:12+Math.floor(random()*13)}:{};
 const normalize=s=>String(s).trim().toLowerCase().replaceAll('ё','е').replace(/[.!?]+$/,'');
 return {a,b,text,prize,...item,
  correct:(mode,answer)=>mode==='code'?String(a+b)===String(answer).trim():
   mode==='riddle'&&answers.some(word=>normalize(word)===normalize(answer))};
}
export const pack=()=>({kind:0,rounds:0,vest:false,helmet:false,ack:0,health:100,life:0,protectedUntil:0});
export const recovery=20000;
export const protection={vest:30,helmet:20};
export function canCollect(bag,prize,kind){
 if(prize==='weapon')return !bag.kind||!!equipment[kind-1]&&bag.kind!==kind;
 if(prize==='ammo')return bag.rounds<999;
 return (prize==='vest'||prize==='helmet')&&!bag[prize];
}
export const playerTarget=p=>'@'+p.peer+':'+(p.life||0);
export function canFireFrom(kind,riding,passenger){
 if(!equipment[kind-1])return false;
 if(!riding)return true;
 return (riding==='bike'||riding==='car')&&(passenger===true||kind===1);
}
export function hit(target,power,count,now){
 const reduction=(target.vest?protection.vest:0)+(target.helmet?protection.helmet:0);
 const points=power*(100-reduction);
 target.health=Math.max(0,Math.round((target.health??100)*100)-points*count)/100;
 if(target.health)return;
 respawn(target,now);
}
function respawn(target,now,trap=false){
 Object.assign(target,{health:100,life:(target.life||0)+1,protectedUntil:now+3000,kind:0,rounds:0,vest:false,helmet:false});
 delete target.flash;
 delete target.nextPulse;
 if(trap)target.trapLife=target.life;
 else delete target.trapLife;
}

export function advance(game,bag,request,world,now,opponent,seat,access){
 const round=roundAt(now);
 let changed=false;
 if(game.round!==round){game.round=round;game.opened=[];changed=true;}
 if(game.blasts?.length){
  const recent=game.blasts.filter(([,at])=>now-at<2500);
  changed||=recent.length!==game.blasts.length;
  game.blasts=recent;
 }
 const prior=game.cars||[];
 game.cars=prior.filter(c=>c.until?c.until>now:now-c.at<30000);
 changed||=prior.length!==game.cars.length;
 if(!Array.isArray(request)||!Number.isSafeInteger(request[0])||request[0]<=bag.ack)return changed;
 const [seq,action,id,arg,value]=request;
 bag.ack=seq;bag.ok=false;
 if(typeof id!=='string'||id.length>40)return true;
 if(action==='supply'){
  if(!seat&&access)bag.ok=supply(game,bag,id,arg,value,access,now);
 }else if(action==='loot'){
  if(!/^\d{1,12}:(?:0:0:[0-5]|-?\d{1,2}:-?\d{1,2}:[01])$/.test(id)||!id.startsWith(round+':')||
     game.opened.includes(id)||game.opened.length>=150||typeof value!=='string'||value.length>64)return true;
  const chest=puzzle(world,id);
  if(!chest.correct(arg,value)){
   if((arg==='code'||arg==='riddle')&&value.trim()){
    game.opened.push(id);
    (game.blasts??=[]).push([id,now]);
    respawn(bag,now,true);
   }
   return true;
  }
  if(!canCollect(bag,chest.prize,chest.kind))return true;
  // Only replace the specific item the player agreed to give up.
  if(chest.prize==='weapon'&&bag.kind&&request[5]!==bag.kind)return true;
  game.opened.push(id);
  if(chest.prize==='weapon'){bag.kind=chest.kind;bag.nextPulse=now;}
  else if(chest.prize==='ammo')bag.rounds=Math.min(999,bag.rounds+chest.ammo);
  else bag[chest.prize]=true;
  bag.ok=true;
 }else if(action==='pulse'&&bag.kind&&Number.isInteger(arg)&&arg>0&&arg<=12){
  if(seat&&(seat.id===id||!canFireFrom(bag.kind,seat.kind,seat.passenger)))return true;
  const player=/^@([0-9a-f]{16}):(\d{1,10})$/.exec(id);
  if(!player&&!/^[a-zA-Z0-9_-]{0,36}$/.test(id))return true;
  const count=Math.min(bag.rounds,arg),style=equipment[bag.kind-1];
  if(!count)return true;
  const path=value;
  if(path!==undefined&&(!Array.isArray(path)||path.length!==6||
   !path.every(n=>Number.isFinite(n)&&Math.abs(n)<100100)||
   Math.hypot(path[0]-path[3],path[1]-path[4],path[2]-path[5])>26.01))return true;
  const target=player&&opponent?.(player[1],path);
  const boss=id.startsWith('boss_')&&game.raid?.boss;
  if(id.startsWith('boss_')&&(!boss||boss.id!==id||!boss.hp||!path||
    Math.hypot(path[3]-boss.x,path[5]-boss.z)>5||path[4]<-.2||path[4]>7))return true;
  if(player&&(!target||target===bag||(target.life||0)!==Number(player[2])||target.protectedUntil>now))return true;
  // The network may deliver several inputs together after a slow poll.
  if(opponent){
   const step=style.delay*1000;
   const start=Math.max(now-2000,bag.nextPulse??now);
   if(start+(count-1)*step>now+120)return true;
   bag.nextPulse=start+count*step;
  }
  bag.flash=[seq,id,bag.kind,now];
  if(path)bag.flash.push(path);
  bag.rounds-=count;if(!bag.rounds)bag.kind=0;
  if(boss){
   boss.hp=Math.max(0,boss.hp-count*style.power);
   boss.hit=game.raid.time;
   if(!boss.hp){boss.won=game.raid.time;boss.fellAt=now;delete boss.warning;}
  }else if(target){
   hit(target,style.power,count,now);
  }else if(id){
   let car=game.cars.find(c=>c.id===id);
   if(!car&&game.cars.length<64){car={id,health:100,until:0};game.cars.push(car);}
   if(car&&!car.until){
    car.at=now;car.health=Math.max(0,car.health-count*style.power);
    if(!car.health)car.until=now+recovery;
   }
  }
  bag.ok=true;
 }
 return true;
}
