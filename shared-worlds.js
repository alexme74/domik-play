import { countPieces, createEmptyWorld, initializeForestTrail } from './model.js?v=ride2';
import { checkedRuntime, checkedWorld } from './world-library.js?v=ride2';
import { forestCard, forestWalk } from './forest-walk.js';

export const api='https://functions.yandexcloud.net/d4ege8gmc71f6clpe67v';
export const mirror='https://domik-worlds-1213.enchantingjuniper.chatgpt.site';
const encode=value=>new TextEncoder().encode(value);
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
const random=size=>crypto.getRandomValues(new Uint8Array(size));
const busy='Сервис миров недоступен. Проверь подключение и повтори попытку.';
const offline=()=>Object.assign(new Error(busy),{offline:true});
async function request(path,data,timeoutMs) {
 try{return await send(path,data,timeoutMs);}
 catch(error){
  // Retry reads only. Replaying a save after a lost acknowledgement can create a conflict.
  if(!error.offline||!['/open','/visit'].includes(path))throw error;
  return send(path,data,timeoutMs);
 }
}
async function send(path,data,timeoutMs) {
 const body=data?JSON.stringify(data):undefined;
 let response;
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeoutMs??(path==='/create'?14000:path==='/sync'?6500:!data?10000:18000));
 try {
  // Simple CORS requests avoid a second, preflight round trip on each heartbeat.
  response=await fetch(api+'?action='+path.slice(1).replace('?','&'),{method:data?'POST':'GET',credentials:'omit',
   headers:data?{'Content-Type':'text/plain;charset=UTF-8'}:{},body,signal:controller.signal,
   keepalive:(path==='/save'||data?.leave)&&body.length<60000});
  if(response.ok)return await response.json();
 } catch { throw offline(); }
 finally{clearTimeout(timer);}
 if(!data||response.status>=500||response.status===408)throw offline();
 const msg={404:'Владелец закрыл гостевой вход.',403:'Неверный пароль мира. Попробуй ещё раз.',409:'Карта изменилась в другой игре. Скачай свою копию перед выходом.',429:'Слишком много попыток. Попробуй позже.',400:'Проверь название и размер карты.'};
 throw Object.assign(new Error(msg[response.status]||busy),{status:response.status});
}

export async function listShared(){
 let lastError;
 for(const delay of [0,450,1400]){
  if(delay)await new Promise(done=>setTimeout(done,delay));
  try{return await fetchDirectory();}
  catch(error){if(!error.offline)throw error;lastError=error;}
 }
 throw lastError;
}
async function fetchDirectory(){
 const worlds=[];
 for(;;){
  const page=await request('/worlds'+(worlds.length?'?after='+encodeURIComponent(worlds.at(-1).id):''));
  if(!Array.isArray(page))throw offline();
  worlds.push(...page.map(world=>({...world,shared:true})));
  if(page.length<200)return worlds;
 }
}

// Derive independent encryption and access keys. Only the access proof goes to the server.
export async function worldKeys({id,salt},password){
 if(!crypto.subtle)throw new Error('Для входа открой игру по HTTPS.');
 const {subtle}=crypto;
 const base=await subtle.importKey('raw',encode(password),'PBKDF2',false,['deriveBits']);
 const seed=await subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encode('domik/v1/'+id+'/'+salt),iterations:600000},base,256);
 const master=await subtle.importKey('raw',seed,'HKDF',false,['deriveBits','deriveKey']);
 const purpose=name=>({name:'HKDF',hash:'SHA-256',salt:encode(id),info:encode(name)});
 const proof=hex(await subtle.deriveBits(purpose('access'),master,256));
 const key=await subtle.deriveKey(purpose('snapshot'),master,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const params=(iv,kind)=>({name:'AES-GCM',iv,additionalData:encode(id+'/'+kind)});
 async function seal(value,kind){
  const plain=encode(JSON.stringify(value)),iv=random(12);
  const stream=new Blob([plain]).stream().pipeThrough(new CompressionStream('gzip'));
  const zipped=await new Response(stream).arrayBuffer();
  const data=new Uint8Array(await subtle.encrypt(params(iv,kind),key,zipped));
  let text=String.fromCharCode(...iv);
  for(let i=0;i<data.length;i+=8192)text+=String.fromCharCode(...data.subarray(i,i+8192));
  return btoa(text);
 }
 async function unseal(value,kind){
  const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0));
  const zipped=await subtle.decrypt(params(bytes.slice(0,12),kind),key,bytes.slice(12));
  return decompress(zipped);
 }
 return {id,proof,seal,unseal};
}
async function decompress(zipped){
  const reader=new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  let size=0;
  const chunks=[];
  for(;;){
   const {value:chunk,done}=await reader.read();
   if(done)break;
   size+=chunk.length;
   if(size>33554432){await reader.cancel();throw new Error('Мир слишком большой.');}
   chunks.push(chunk);
  }
  return JSON.parse(await new Blob(chunks).text());
}
async function pack(keys,world,revision){
 const payload=await keys.seal(world,'map/'+revision);
 if(payload.length>1500000)throw new Error('Большая карта. Скачай копию через дискету.');
 return {id:keys.id,proof:keys.proof,payload,pieceCount:countPieces(world),tileCount:1+(world.expansions?.length||0)};
}
// If hosting is temporarily unreachable, keep the new map encrypted on the
// device. Its stable ID also covers a lost response after a successful create.
const draftPrefix='domik-pending-v1:';
export function pendingWorlds(storage=localStorage){
 const list=[];
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i);
  if(!key?.startsWith(draftPrefix))continue;
  try{
   const {info}=JSON.parse(storage.getItem(key));
   if(info?.pending&&key===draftPrefix+info.id)list.push({...info,shared:true});
  }catch{}
 }
 return list;
}
function saveDraft(storage,name,salt,packet,allowGuests){
 const {id,payload,pieceCount,tileCount}=packet;
 const info={id,name,salt,pieceCount,tileCount,allowGuests,pending:true,revision:0,updatedAt:new Date().toISOString()};
 try{storage.setItem(draftPrefix+id,JSON.stringify({info,payload}));}
 catch{throw new Error('Не удалось сохранить мир на устройстве. Проверь свободное место и повтори попытку.');}
 return info;
}
export async function createShared(name,password,source=createEmptyWorld(),storage=globalThis.localStorage,allowGuests=true){
 if(password.length<8||!password.trim())throw new Error('В пароле должно быть хотя бы 8 символов.');
 const id=crypto.randomUUID(),salt=hex(random(32));
 const keys=await worldKeys({id,salt},password);
 const world=initializeForestTrail(checkedWorld(source));
 const packet=await pack(keys,world,1);
 let info;
 if(allowGuests)packet.snapshot=await guestSnapshot(world);
 try{info=await request('/create',{name,salt,...packet});}
 catch(error){
  if(!error.offline||!storage)throw error;
  info=saveDraft(storage,name,salt,packet,allowGuests);
 }
 return {info,keys,world};
}
export async function openShared(info,password,storage=globalThis.localStorage){
 if(info.bundled){
  // The link can be selected before the online directory has arrived.
  const current=(await fetchDirectory()).find(entry=>entry.id===info.id);
  if(!current)throw new Error('Этого мира нет в списке.');
  info=current;
 }
 const keys=await worldKeys(info,password);
 if(info.pending){
  const draft=JSON.parse(storage.getItem(draftPrefix+info.id));
  if(!draft)throw new Error('Мир уже синхронизирован. Обнови список.');
  let world;
  try{world=await keys.unseal(draft.payload,'map/1');}
  catch{throw new Error('Неверный пароль мира. Попробуй ещё раз.');}
  return {info,keys,world:checkedWorld(world)};
 }
 return fetchRemote(info,keys);
}
async function fetchRemote(info,keys){
 const {payload,revision,guestEnabled}=await request('/open',{id:info.id,proof:keys.proof});
 const world=checkedWorld(await keys.unseal(payload,'map/'+revision));
 return {info:{...info,revision,guestEnabled},keys,world};
}

// Guest snapshots are opt-in public map data. They contain neither the owner
// key nor the encrypted player save. Changes during a visit stay in memory.
async function guestSnapshot(map){
 const stream=new Blob([JSON.stringify(checkedWorld(map))]).stream().pipeThrough(new CompressionStream('gzip'));
 const data=new Uint8Array(await new Response(stream).arrayBuffer());
 let text='';
 for(let i=0;i<data.length;i+=8192)text+=String.fromCharCode(...data.subarray(i,i+8192));
 return btoa(text);
}
async function unpackView(snapshot){
 const bytes=Uint8Array.from(atob(snapshot),c=>c.charCodeAt(0));
 return checkedWorld(await decompress(bytes));
}
function room(id,revision,proof){
 const token=hex(random(32));
 let join=true;
 return {
  async sync(player){
   const result=await request('/sync',{id,token,proof,revision,player,join});
   join=false;
   if(result.snapshot){
    result.world=await unpackView(result.snapshot);
    result.applied=()=>{revision=result.revision;};
   }else revision=result.revision;
   return result;
  },
  leave(){return request('/sync',{id,token,leave:true}).catch(()=>{});}
 };
}
export async function visitShared(info,character){
 const hasCopy=info.id===forestCard.id&&!!info.guestEnabled;
 let world,revision;
 try{
  const view=await request('/visit',{id:info.id},hasCopy?8500:18000);
  world=await unpackView(view.snapshot);
  revision=view.revision;
 }catch(error){
  // Only this public layout can cover a network outage. Respect server denials.
  if(!hasCopy||!error.offline)throw error;
  world=checkedWorld(forestWalk());
  revision=0;
 }
 const runtime=checkedRuntime({'domik-life-v1':JSON.stringify(character)});
 // Revision 0 forces an authoritative snapshot on the first successful sync.
 return Object.freeze({guest:true,guestEnabled:true,startedWithCopy:revision===0,room:room(info.id,revision),get:()=>({id:info.id,name:info.name,world,runtime})});
}

// Keep each visitor's character, inventory and view on their own device, encrypted.
// Serialize writes and reject stale edits instead of overwriting someone else's work.
export async function sharedSession({info,keys,world},character,storage=localStorage){
 const playerKey='domik-visitor-v1:'+info.id;
 const saved=storage.getItem(playerKey);
 let runtime=saved?checkedRuntime(await keys.unseal(saved,'player')):{};
 if(character)runtime=checkedRuntime({'domik-life-v1':JSON.stringify(character)});
 let revision=info.revision, sent=JSON.stringify(world), savedPlayer=saved&&!character?JSON.stringify(runtime):null;
 let pending=null,working=null,conflict=null,guestEnabled=!!info.guestEnabled;
 let localOnly=!!info.pending,retryAt=0;
 const events=new EventTarget();
 function signal(message,error=false){
  events.dispatchEvent(new CustomEvent('status',{detail:{message,error}}));
 }
 async function drain(){
  while(pending){
   const state=pending;pending=null;
   const player=JSON.stringify(state.runtime);
   if(savedPlayer!==player){
    storage.setItem(playerKey,await keys.seal(state.runtime,'player'));
    savedPlayer=player;
   }
   const text=JSON.stringify(state.world);
   if(localOnly){
    if(text!==sent)saveDraft(storage,info.name,info.salt,await pack(keys,state.world,1),info.allowGuests);
    sent=text;
    if(Date.now()<retryAt)continue;
    retryAt=Date.now()+30000;
    try{
     const packet=await pack(keys,state.world,1);
     if(info.allowGuests)packet.snapshot=await guestSnapshot(state.world);
     let remote;
     try{remote=await request('/create',{name:info.name,salt:info.salt,...packet});}
     catch(error){
      if(error.status!==409)throw error;
      const opened=await fetchRemote({...info,pending:false},keys);
      if(opened.info.revision!==1&&JSON.stringify(opened.world)!==text)throw error;
      remote=opened.info;sent=JSON.stringify(opened.world);
     }
     revision=remote.revision;guestEnabled=!!remote.guestEnabled;localOnly=false;
     storage.removeItem(draftPrefix+info.id);
     signal('Мир добавлен в общий список');
    }catch(error){
     if(!error.offline)throw error;
     continue;
    }
   }
   if(sent===text)continue;
   if(conflict)throw conflict;
   const packet=await pack(keys,state.world,revision+1);
   if(guestEnabled)packet.snapshot=await guestSnapshot(state.world);
   const result=await request('/save',{...packet,revision});
   revision=result.revision; sent=text;
  }
 }
 function flush(){
  if(!working){
   working=drain().then(()=>signal(localOnly?'Сохранено на устройстве':'Сохранено'),err=>{
    if(err.status===409)conflict=err;
    signal(err.message,true);throw err;
   }).finally(()=>{working=null;});
  }
  return working;
 }
 async function setGuestAccess(enabled){
  while(working)await working;
  if(localOnly)throw new Error('Гостевой вход станет доступен после синхронизации мира.');
  if(conflict)throw conflict;
  const change=async()=>{
   const snapshot=enabled?await guestSnapshot(JSON.parse(sent)):null;
   const result=await request('/access',{id:info.id,proof:keys.proof,revision,snapshot});
   guestEnabled=result.guestEnabled;
  };
  working=change().finally(drain).finally(()=>{working=null;});
  return working;
 }
 return {events,flush,setGuestAccess,room:room(info.id,revision,keys.proof),get localOnly(){return localOnly;},get guestEnabled(){return guestEnabled;},get:()=>({id:info.id,name:info.name,world,runtime}),
  saveSession(id,map,values){
   if(id!==info.id)throw new Error('Другой мир.');
   pending={world:structuredClone(map),runtime:{...values}};
   signal('Сохранение…');flush().catch(()=>{});
  }
 };
}
