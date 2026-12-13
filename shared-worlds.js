import { countPieces, createEmptyWorld, initializeForestTrail } from './model.js';
import { checkedRuntime, checkedWorld } from './world-library.js';

const api='https://domik-worlds-1213.enchantingjuniper.chatgpt.site';
const encode=value=>new TextEncoder().encode(value);
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
const random=size=>crypto.getRandomValues(new Uint8Array(size));
const busy='Сервис миров недоступен. Проверь подключение и повтори попытку.';
async function request(path,data) {
 const body=data?JSON.stringify(data):undefined;
 let response;
 try {
  response=await fetch(api+path,{method:data?'POST':'GET',cache:'no-store',credentials:'omit',
   headers:data?{'Content-Type':'application/json'}:{},body,signal:AbortSignal.timeout(18000),
   keepalive:path==='/save'&&body.length<60000});
 } catch { throw new Error(busy); }
 if(!response.ok){
  const msg={403:'Неверный пароль мира. Попробуй ещё раз.',409:'Карта изменилась в другой игре. Скачай свою копию перед выходом.',429:'Слишком много попыток. Попробуй позже.',400:'Проверь название и размер карты.'};
  throw Object.assign(new Error(msg[response.status]||busy),{status:response.status});
 }
 try{return await response.json();}catch{throw new Error(busy);}
}

export async function listShared(){
 const worlds=[];
 for(;;){
  const page=await request('/worlds'+(worlds.length?'?after='+encodeURIComponent(worlds.at(-1).id):''));
  if(!Array.isArray(page))throw new Error(busy);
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
 return {id,proof,seal,unseal};
}
async function pack(keys,world,revision){
 const payload=await keys.seal(world,'map/'+revision);
 if(payload.length>1500000)throw new Error('Большая карта. Скачай копию через дискету.');
 return {id:keys.id,proof:keys.proof,payload,pieceCount:countPieces(world),tileCount:1+(world.expansions?.length||0)};
}
export async function createShared(name,password,source=createEmptyWorld()){
 if(password.length<8||!password.trim())throw new Error('В пароле должно быть хотя бы 8 символов.');
 const id=crypto.randomUUID(),salt=hex(random(32));
 const keys=await worldKeys({id,salt},password);
 const world=initializeForestTrail(checkedWorld(source));
 const info=await request('/create',{name,salt,...await pack(keys,world,1)});
 return {info,keys,world};
}
export async function openShared(info,password){
 const keys=await worldKeys(info,password);
 const {payload,revision}=await request('/open',{id:info.id,proof:keys.proof});
 const world=checkedWorld(await keys.unseal(payload,'map/'+revision));
 return {info:{...info,revision},keys,world};
}

// Keep each visitor's character, inventory and view on their own device, encrypted.
// Serialize writes and reject stale edits instead of overwriting someone else's work.
export async function sharedSession({info,keys,world},character,storage=localStorage){
 const playerKey='domik-visitor-v1:'+info.id;
 const saved=storage.getItem(playerKey);
 let runtime=saved?checkedRuntime(await keys.unseal(saved,'player')):{};
 if(character)runtime=checkedRuntime({'domik-life-v1':JSON.stringify(character)});
 let revision=info.revision, sent=JSON.stringify(world), savedPlayer=saved&&!character?JSON.stringify(runtime):null;
 let pending=null,working=null,conflict=null;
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
   if(sent===text)continue;
   if(conflict)throw conflict;
   const packet=await pack(keys,state.world,revision+1);
   const result=await request('/save',{...packet,revision});
   revision=result.revision; sent=text;
  }
 }
 function flush(){
  if(!working){
   working=drain().then(()=>signal('Сохранено'),err=>{
    if(err.status===409)conflict=err;
    signal(err.message,true);throw err;
   }).finally(()=>{working=null;});
  }
  return working;
 }
 return {events,flush,get:()=>({id:info.id,name:info.name,world,runtime}),
  saveSession(id,map,values){
   if(id!==info.id)throw new Error('Другой мир.');
   pending={world:structuredClone(map),runtime:{...values}};
   signal('Сохранение…');flush().catch(()=>{});
  }
 };
}
