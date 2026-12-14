import {FOODS,BOOKS,restoreLife,takeFood,eatFood,takeBook,takeGadget,removeGadget,holdItem,receiveFish as addFish} from './life.js?v=tv1';
import {FISH} from './fishing-model.js';
import {outfitsFor,normalizeOutfit} from './wardrobe.js?v=grove1';
import {shirtIcon} from './tailor.js?v=hood1';
import {GADGETS} from './gadgets.js?v=tv1';

export function createHomeLife({arcade,guest=false,onAction,onOutfit,onHeld,onConsume,onGesture,onRead,onDropGadget,onUseGadget,getNearbyObjects,renderOutfit,clearInput,toast,storageBackend,onStorageError}){
 const $=s=>document.querySelector(s),storage='domik-life-v1';
 let backend=storageBackend;
 try{if(backend===undefined)backend=globalThis.localStorage;}catch(error){onStorageError?.(error);}
 let life=restoreLife(null),context=null,category='Все';
 try{life=restoreLife(JSON.parse(backend?.getItem(storage)??'null'));}catch{}
 const panel=$('#object-panel'),dialog=$('#life-dialog'),content=$('#life-content');
 const button=(text,fn,cls='life-button')=>{const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=text;b.addEventListener('click',fn);return b;};
 const p=text=>{const node=document.createElement('p');node.textContent=text;return node;};
 const dropHeld=button('Положить',()=>{if(life.held?.kind==='gadget')dropGadget(life.held.id);},'');dropHeld.id='drop-gadget';dropHeld.hidden=true;$('#stow-held').before(dropHeld);
 function save(){try{backend.setItem(storage,JSON.stringify(life));return true;}catch(error){onStorageError?.(error);return false;}}
 function persist(){const success=save();onOutfit(life.outfit);onHeld(life.held?.kind==='book'?'book':life.held?.kind==='fish'?'fish':life.held?.id||null);updateHeld();return success;}
 function updateHeld(){
  const bar=$('#held-item');bar.hidden=!life.held;
  dropHeld.hidden=life.held?.kind!=='gadget';
  if(!life.held)return;
  if(life.held.kind==='fish'){$('#held-label').textContent=`🐟 ${FISH.find(f=>f.id===life.held.id).label}`;$('#use-held').textContent='Рассмотреть';return;}
  const item=life.held.kind==='food'?FOODS.find(f=>f.id===life.held.id):life.held.kind==='gadget'?GADGETS.find(g=>g.id===life.held.id):BOOKS.find(b=>b.id===life.held.id);
  $('#held-label').textContent=life.held.kind==='book'?`📖 ${item.title}`:`${item.emoji} ${item.label}`;
  $('#use-held').textContent=life.held.kind==='book'?'Читать':life.held.kind==='gadget'?item.useLabel:item.drink?'Выпить':'Съесть';
 }
 function receiveGadget(id){
  const next=takeGadget(life,id);if(next===life){toast('Для этого гаджета в рюкзаке нет места');return false;}
  life=next;persist();onGesture?.('reach');closeContext();if(dialog.open)dialog.close();
  toast(`${GADGETS.find(g=>g.id===id).label} — в руках`);return true;
 }
 function receiveFish(catchResult){const next=addFish(life,catchResult);if(next===life)return false;life=next;persist();return true;}
 function dropGadget(id){
  if(!life.gadgets[id])return false;
  const result=onDropGadget?.(id);
  if(!result)return false;
  if(result==='pending'){if(dialog.open)dialog.close();return true;}
  life=removeGadget(life,id);persist();onGesture?.('reach');closeContext();if(dialog.open)dialog.close();return true;
 }
 function guestBag(ids){
  if(!guest)return;
  const gadgets={};
  for(const id of ids)if(GADGETS.some(g=>g.id===id))gadgets[id]=(gadgets[id]||0)+1;
  const added=Object.keys(gadgets).find(id=>gadgets[id]>(life.gadgets[id]||0));
  const held=added?{kind:'gadget',id:added}:life.held;
  life=restoreLife({...life,gadgets,held});persist();
 }
 function useGadget(id){
  if(!life.gadgets[id]||!onUseGadget||onUseGadget(id)===false)return false;
  life=holdItem(life,{kind:'gadget',id});persist();closeContext();if(dialog.open)dialog.close();return true;
 }
 function consume(id){
  if(!life.food[id])return;
  let finished=false;
  const finish=()=>{
   if(finished)return false;finished=true;
   const next=eatFood(life,id);if(next===life)return false;
   life=next;persist();toast(FOODS.find(f=>f.id===id)?.drink?'Напиток выпит':'Вкусно!');return true;
  };
  if(onConsume){
   if(!onConsume(id,finish))return;
   life=holdItem(life,{kind:'food',id});persist();
  }else finish();
  closeContext();if(dialog.open)dialog.close();
 }
 function read(id){
  const book=BOOKS.find(b=>b.id===id);if(!book)return;
  life=holdItem(life,{kind:'book',id});persist();
  openDialog(book.title,'reading');const text=p(book.text);text.className='book-text';content.append(text,button('Вернуться к рюкзаку',inventory));onRead?.(id);
 }
 function openDialog(title,kind){closeContext();clearInput();$('#life-title').textContent=title;dialog.dataset.kind=kind;content.replaceChildren();if(!dialog.open)dialog.showModal();}
 function closeContext(){context=null;panel.hidden=true;}
 function showFurniture(item,info){
  context={item,info};clearInput();panel.hidden=false;$('#object-title').textContent=info.label;
  const actions=$('#object-actions');actions.replaceChildren();
  const action=(label,type)=>actions.append(button(label,()=>onAction(type,item)));
  if(info.activity==='supply'){
   for(const choice of arcade.supplyOptions(item)){
    const b=button(choice.label,()=>onAction('supply-'+choice.index,item));
    b.disabled=choice.disabled;actions.append(b);
   }
   if(item.type!=='supplytable')actions.append(p('Стенд пополнится с приходом следующего босса.'));
  }
  if(info.activity==='sit')action('Сесть','sit');
  if(info.activity==='rest'){action('Лечь','lie');action('Спать до утра','sleep');}
  if(info.activity==='toilet')action('Сходить в туалет','toilet');
  if(info.activity==='play')action(item.type==='tv'?'Посмотреть телевизор':'Играть','play');
  if(item.type==='tv'&&life.gadgets.tvremote)action('Открыть пульт','remote');
  if(info.activity==='gadget'){
   action('Взять в руки','take-gadget');
   action(GADGETS.find(g=>g.id===item.type)?.useLabel||'Использовать','use-here');
  }
  if(info.openable)action(item.open?'Закрыть дверцу':'Открыть дверцу','open');
  if(info.activity==='wardrobe')actions.append(button('Выбрать одежду',()=>{if(!item.open)onAction('open',item);wardrobe();}));
  if(info.activity==='food'){
   if(!item.open)actions.append(p('Открой холодильник, чтобы взять еду.'));
   else for(const f of FOODS)actions.append(button(`${f.emoji} Взять: ${f.label}`,()=>{const next=takeFood(life,f.id);if(next===life){toast('В рюкзаке уже 20 порций');return;}life=next;persist();onGesture?.('reach');toast(`${f.label} — в руках. Остальное хранится в рюкзаке.`);}));
  }
  if(info.activity==='read')for(const b of BOOKS)actions.append(button(`📖 ${b.title}`,()=>{life=takeBook(life,b.id);persist();onGesture?.('reach');toast('Книга в руках · нажми «Читать»');}));
  if(item.type==='ceilingfan'){
   action(item.on===false?'Включить свет':'Выключить свет','toggle');
   action(item.fanOn===false?'Включить вентилятор':'Выключить вентилятор','toggle-fan');
  }else if(info.interactive){
   const care=['foodbowl','waterbowl','litterbox'].includes(item.type);
   const text=item.type==='robotvacuum'?(item.on?'Остановить уборку':'Начать уборку'):care?info.hint:info.interactive==='water'?(item.on?'Выключить воду':'Включить воду'):(item.on?'Выключить прибор':'Включить прибор');
   action(text,'toggle');
  }
  const seen=new Set(),nearby=(getNearbyObjects?.(item)||[]).filter(other=>{
   const piece=other?.item;if(!piece||piece.x===item.x&&piece.z===item.z&&piece.type===item.type)return false;
   const key=`${piece.type}:${piece.x}:${piece.z}`;if(seen.has(key))return false;seen.add(key);return true;
  });
  if(nearby.length){
   const label=p('На этом месте');label.className='life-nearby-label';actions.append(label);
   for(const other of nearby)actions.append(button(other.label||other.item.type,()=>onAction('inspect',other.item),'life-button life-nearby-button'));
  }
 }
 function inventory(){
  openDialog('Мой рюкзак','inventory');
  const wallet=p('🪙 '+(arcade?.dims||0)+' Dims');wallet.className='dims-wallet';content.append(wallet);
  content.append(p('Еду бери из холодильника, книги — из стеллажа, гаджеты — со столов и тумбочек. Рыбу можно поймать у озера.'+(guest?' При выходе вещи из рюкзака гостя вернутся на свои места.':'')));
  const rows=document.createElement('div');rows.className='inventory-list';content.append(rows);
  for(const fish of FISH)if(life.fish[fish.id]){
   const record=life.fish[fish.id],row=document.createElement('div');row.className='inventory-row';row.append(p(`🐟 ${fish.label} × ${record.count} · рекорд ${record.bestWeight} г`),button('Взять в руки',()=>{life=holdItem(life,{kind:'fish',id:fish.id});persist();dialog.close();}));rows.append(row);
  }
  for(const f of FOODS)if(life.food[f.id]){
   const row=document.createElement('div');row.className='inventory-row';row.append(p(`${f.emoji} ${f.label} × ${life.food[f.id]}`),button('Взять в руку',()=>{life=holdItem(life,{kind:'food',id:f.id});persist();onGesture?.('reach');dialog.close();}),button(f.drink?'Выпить':'Съесть',()=>consume(f.id)));rows.append(row);
  }
  for(const id of life.books){const b=BOOKS.find(b=>b.id===id),row=document.createElement('div');row.className='inventory-row';row.append(p(`📖 ${b.title}`),button('Взять',()=>{life=holdItem(life,{kind:'book',id});persist();onGesture?.('reach');dialog.close();}),button('Читать',()=>read(id)));rows.append(row);}
  for(const gadget of GADGETS)if(life.gadgets[gadget.id]){
   const row=document.createElement('div');row.className='inventory-row';
   row.append(p(`${gadget.emoji} ${gadget.label} × ${life.gadgets[gadget.id]}`),
    button('Взять в руки',()=>{life=holdItem(life,{kind:'gadget',id:gadget.id});persist();onGesture?.('reach');dialog.close();}),
    button(gadget.useLabel,()=>useGadget(gadget.id)),button('Положить',()=>dropGadget(gadget.id)));rows.append(row);
  }
  if(!rows.children.length)rows.append(p('Пока пусто. Самое время заглянуть на кухню или к книжному шкафу.'));
 }
 function wardrobe(){
  openDialog('Мой гардероб','wardrobe');
  const intro=p('Выбери наряд — персонаж сразу переоденется.');intro.className='wardrobe-intro';content.append(intro);
  const layout=document.createElement('div');layout.className='wardrobe-layout';
  const preview=document.createElement('div');preview.className='outfit-preview';const canvas=document.createElement('canvas');canvas.width=300;canvas.height=400;canvas.setAttribute('aria-label','Персонаж в выбранной одежде');
  const selected=document.createElement('strong');selected.id='outfit-name';preview.append(canvas,selected);
  const chooser=document.createElement('div');chooser.className='outfit-chooser';const tabs=document.createElement('div');tabs.className='outfit-tabs';const grid=document.createElement('div');grid.className='outfit-grid';
  chooser.append(tabs,grid);layout.append(preview,chooser);content.append(layout);
  const available=outfitsFor(life.appearance?.sex);
  const categories=['Все',...new Set(available.map(o=>o.category))];
  function draw(){
   tabs.replaceChildren(...categories.map(c=>{const b=button(c,()=>{category=c;draw();});b.setAttribute('aria-pressed',String(category===c));return b;}));
   grid.replaceChildren(...available.filter(o=>category==='Все'||o.category===category).map(o=>{
    const b=button('',()=>{life={...life,outfit:normalizeOutfit(o.id,life.appearance?.sex)};persist();onGesture?.('change');draw();});b.setAttribute('aria-pressed',String(life.outfit===o.id));
    const swatches=document.createElement('span');swatches.className='outfit-sample';swatches.innerHTML=shirtIcon(o);
    const name=document.createElement('span');name.textContent=o.label;b.append(swatches,name);return b;
   }));
   selected.textContent=available.find(o=>o.id===life.outfit)?.label||'';renderOutfit(life.outfit,canvas);
  }
  draw();
 }
 $('#close-object').addEventListener('click',closeContext);
 $('#close-life').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',clearInput);
 $('#inventory').addEventListener('click',inventory);
 $('#use-held').addEventListener('click',()=>{if(!life.held)return;if(life.held.kind==='food')consume(life.held.id);else if(life.held.kind==='gadget')useGadget(life.held.id);else if(life.held.kind==='fish'){onGesture?.('reach');toast(`${FISH.find(f=>f.id===life.held.id).label} · лучший улов ${life.fish[life.held.id].bestWeight} г`);}else read(life.held.id);});
 $('#stow-held').addEventListener('click',()=>{life={...life,held:null};persist();toast('Предмет убран в рюкзак');});
 persist();
 return {showFurniture,closeContext,inventory,updateHeld,receiveGadget,guestBag,receiveFish,save,get state(){return restoreLife(life);},get context(){return context;},close(){closeContext();if(dialog.open)dialog.close();}};
}
