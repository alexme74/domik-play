import { DEFAULT_OUTFIT, normalizeOutfit } from './wardrobe.js?v=grove1';
import { normalizeAppearance } from './appearance.js?v=grove1';
import { GADGETS } from './gadgets.js?v=tv1';
import { FISH } from './fishing-model.js';

export const FOODS = [
 {id:'hotdog',label:'Хот-дог',emoji:'🌭'}, {id:'steak',label:'Стейк',emoji:'🥩'},
 {id:'sausage',label:'Колбаса',emoji:'🍖'}, {id:'sausages',label:'Сосиски',emoji:'🌭'},
 {id:'apple',label:'Яблоко',emoji:'🍎'}, {id:'sandwich',label:'Бутерброд',emoji:'🥪'},
 {id:'carrot',label:'Морковка',emoji:'🥕'},
 {id:'cola',label:'Кола',emoji:'🥤',drink:true}, {id:'sprite',label:'Спрайт',emoji:'🥤',drink:true},
 {id:'milk',label:'Молоко',emoji:'🥛',drink:true}
];
export const BOOKS = [
 {id:'forest',title:'Тайны лесной тропинки',text:'Каждое утро Мира находила возле дома новый лист. Кленовый, берёзовый, дубовый — они складывались в карту. Однажды она пошла по этой карте и увидела маленький родник. Рядом сидела белка, словно ждала гостя.\n\nМира принесла деревянную скамейку и поставила её у воды. Теперь у леса и у Миры было общее любимое место. А новые листья больше не появлялись: дорогу домой они уже знали.'},
 {id:'home',title:'Дом, в котором живёт свет',text:'У каждого окна в этом доме был свой час. Восточное встречало рассвет, южное собирало солнечные зайчики, а западное окрашивало стены в абрикосовый цвет.\n\nХозяин долго выбирал лучшее окно. Но однажды вечером включил настольную лампу, сел в кресло с книгой и понял: уют начинается там, где тебе хочется остаться.'},
 {id:'cat',title:'Кот и большая экспедиция',text:'Кот Финик собирался в большое путешествие. Он взял клубок, одну хрустящую подушечку и очень серьёзный вид. Первой остановкой стал диван. Второй — подоконник. На третьей, возле миски, путешественник встретил собаку Тучу.\n\nОни поделили подушечку и решили, что самая удачная экспедиция — та, из которой возвращаешься с другом. Впрочем, до ужина ещё оставалось время исследовать шкаф.'},
 {id:'stars',title:'Письма ночному небу',text:'Когда в лесу темнело, Лёва писал звёздам письма. Он рассказывал о дожде, о выросшем кусте и о том, как научился печь яблочный пирог. Ответов не было.\n\nНо каждую ночь над крышей загорались новые огоньки. И Лёве казалось, что это небо ставит маленькие закладки возле особенно хороших историй. Он закрыл тетрадь и оставил на завтра чистую страницу.'},
 {id:'garden',title:'Сад маленьких открытий',text:'Чтобы вырастить сад, нужны земля, вода и немного терпения. Но Ника добавила ещё одну вещь — любопытство. Она следила, кто прилетает к цветам и куда прячутся жуки перед дождём.\n\nК концу лета у неё выросли не только кусты. Появилась целая тетрадь открытий. Первой записью было: «Если смотреть внимательно, даже самый маленький сад оказывается огромным».'}
];
export function createLife(){return {food:{},books:[],gadgets:{},fish:{},held:null,outfit:DEFAULT_OUTFIT};}
export function restoreLife(raw){
 const life=createLife();if(!raw||typeof raw!=='object')return life;
 for(const f of FOODS){const n=raw.food?.[f.id];if(Number.isInteger(n)&&n>0)life.food[f.id]=Math.min(20,n);}
 for(const gadget of GADGETS){const n=raw.gadgets?.[gadget.id];if(Number.isInteger(n)&&n>0)life.gadgets[gadget.id]=Math.min(20,n);}
 for(const fish of FISH){const record=raw.fish?.[fish.id];if(Number.isInteger(record?.count)&&record.count>0&&Number.isFinite(record.bestWeight))life.fish[fish.id]={count:Math.min(999,record.count),bestWeight:Math.max(fish.minWeight,Math.min(fish.maxWeight,Math.round(record.bestWeight)))};}
 life.books=BOOKS.filter(b=>Array.isArray(raw.books)&&raw.books.includes(b.id)).map(b=>b.id);
 if(raw.appearance)life.appearance=normalizeAppearance(raw.appearance);
 life.outfit=normalizeOutfit(raw.outfit,life.appearance?.sex);
 if(raw.held?.kind==='food'&&Object.hasOwn(life.food,raw.held.id))life.held={kind:'food',id:raw.held.id};
 if(raw.held?.kind==='book'&&life.books.includes(raw.held.id))life.held={kind:'book',id:raw.held.id};
 if(raw.held?.kind==='gadget'&&Object.hasOwn(life.gadgets,raw.held.id))life.held={kind:'gadget',id:raw.held.id};
 if(raw.held?.kind==='fish'&&Object.hasOwn(life.fish,raw.held.id))life.held={kind:'fish',id:raw.held.id};
 return life;
}
export function takeFood(life,id){
 if(!FOODS.some(f=>f.id===id)||(life.food[id]||0)>=20)return life;
 return {...life,food:{...life.food,[id]:(life.food[id]||0)+1},held:{kind:'food',id}};
}
export function eatFood(life,id){
 if(!life.food[id])return life;
 const food={...life.food,[id]:life.food[id]-1};if(!food[id])delete food[id];
 return {...life,food,held:life.held?.kind==='food'&&life.held.id===id&&!food[id]?null:life.held};
}
export function takeBook(life,id){
 if(!BOOKS.some(b=>b.id===id))return life;
 return {...life,books:life.books.includes(id)?life.books:[...life.books,id],held:{kind:'book',id}};
}
export function takeGadget(life,id){
 if(!GADGETS.some(gadget=>gadget.id===id)||(life.gadgets?.[id]||0)>=20)return life;
 return {...life,gadgets:{...life.gadgets,[id]:(life.gadgets?.[id]||0)+1},held:{kind:'gadget',id}};
}
export function removeGadget(life,id){
 if(!GADGETS.some(gadget=>gadget.id===id)||!life.gadgets?.[id])return life;
 const gadgets={...life.gadgets,[id]:life.gadgets[id]-1};if(!gadgets[id])delete gadgets[id];
 return {...life,gadgets,held:life.held?.kind==='gadget'&&life.held.id===id&&!gadgets[id]?null:life.held};
}
export function holdItem(life,held){return restoreLife({...life,held});}

export function receiveFish(life,catchResult){
 const species=FISH.find(f=>f.id===catchResult?.id);if(!species||!Number.isFinite(catchResult.weight))return life;
 const current=life.fish?.[species.id]||{count:0,bestWeight:0};if(current.count>=999)return life;
 const weight=Math.max(species.minWeight,Math.min(species.maxWeight,Math.round(catchResult.weight)));
 return {...life,fish:{...life.fish,[species.id]:{count:current.count+1,bestWeight:Math.max(current.bestWeight,weight)}},held:{kind:'fish',id:species.id}};
}

/** Find a reachable standing point around a seat without crossing a wall. */
export function findStandPosition(item, previous, canMove, clearLine){
 const x=item.x+.5,z=item.z+.5;
 if(previous&&canMove(previous.x,previous.z)&&clearLine({x,z},previous))return previous;
 const angle=(item.rotation||0)*Math.PI/180;
 for(const radius of [.85,1.05,1.3])for(const offset of [0,Math.PI/2,-Math.PI/2,Math.PI,Math.PI/4,-Math.PI/4,Math.PI*.75,-Math.PI*.75]){
  const p={x:x+Math.sin(angle+offset)*radius,z:z+Math.cos(angle+offset)*radius};
  if(canMove(p.x,p.z)&&clearLine({x,z},p))return p;
 }
 return null;
}
