// Pure game rules shared by the room service and single-player worlds.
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
export function puzzle(world,key){
 const random=seeded(world+'|'+key);
 const a=100+Math.floor(random()*900),b=100+Math.floor(random()*900);
 const [text,...answers]=riddles[Math.floor(random()*riddles.length)];
 const kind=1+Math.floor(random()*4);
 const normalize=s=>String(s).trim().toLowerCase().replaceAll('ё','е').replace(/[.!?]+$/,'');
 return {a,b,text,kind,ammo:12+Math.floor(random()*13),
  correct:(mode,answer)=>mode==='code'?String(a+b)===String(answer).trim():
   mode==='riddle'&&answers.some(word=>normalize(word)===normalize(answer))};
}
export const pack=()=>({kind:0,rounds:0,vest:false,helmet:false,ack:0});
export const recovery=20000;

export function advance(game,bag,request,world,now){
 const round=roundAt(now);
 let changed=false;
 if(game.round!==round){game.round=round;game.opened=[];changed=true;}
 const prior=game.cars||[];
 game.cars=prior.filter(c=>c.until?c.until>now:now-c.at<30000);
 changed||=prior.length!==game.cars.length;
 if(!Array.isArray(request)||!Number.isSafeInteger(request[0])||request[0]<=bag.ack)return changed;
 const [seq,action,id,arg,value,take,vest,helmet]=request;
 bag.ack=seq;bag.ok=false;
 if(typeof id!=='string'||id.length>40)return true;
 if(action==='loot'){
  if(!/^\d{1,12}:-?\d{1,2}:-?\d{1,2}:[0-4]$/.test(id)||!id.startsWith(round+':')||
     game.opened.includes(id)||game.opened.length>=150||typeof value!=='string'||value.length>64)return true;
  const chest=puzzle(world,id);
  if(!chest.correct(arg,value))return true;
  game.opened.push(id);
  if(take===true&&!bag.kind)bag.kind=chest.kind;
  if(vest===true)bag.vest=true;
  if(helmet===true)bag.helmet=true;
  bag.rounds=Math.min(999,bag.rounds+chest.ammo);
  bag.ok=true;
 }else if(action==='pulse'&&bag.kind&&Number.isInteger(arg)&&arg>0&&arg<=12&&/^[a-zA-Z0-9_-]{0,36}$/.test(id)){
  const count=Math.min(bag.rounds,arg),style=equipment[bag.kind-1];
  if(!count)return true;
  bag.flash=[seq,id,bag.kind,now];
  bag.rounds-=count;if(!bag.rounds)bag.kind=0;
  if(id){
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
