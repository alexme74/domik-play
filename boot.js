import { createMainMenu } from './main-menu.js?v=admin1';
import {unlockShotAudio} from './arcade-audio.js?v=giants1';
import { createCharacterEditor } from './character-editor.js?v=lifeart1';
import { mirror,listShared, createShared, openShared, sharedSession, visitShared } from './shared-worlds.js?v=giants1';
import {forestCard} from './forest-walk.js?v=admin1';

let launching=false,directory=[],loaded=false;
let fetching,reconnectTimer;
function reload(){
 if(fetching)return fetching;
 clearTimeout(reconnectTimer);
 fetching=listShared().then(worlds=>{
  directory=worlds;
  loaded=true;
  menu.setConnection('');
  menu.refresh();
  openTarget();
 }).catch(error=>{
  if(!error.offline){menu.showError(error.message);return;}
  const message='Нет связи с сервером миров. Повторяем подключение…';
  menu.setConnection(message,location.origin===mirror?null:mirror+'/play/'+inviteQuery);
  if(!launching)reconnectTimer=setTimeout(reload,8000);
 }).finally(()=>{fetching=null;});
 return fetching;
}
async function enter(unlocked,character){
 const session=await sharedSession(unlocked,character);
 if(!character&&!session.get().runtime['domik-life-v1']){
  return visitor=>enter(unlocked,visitor);
 }
 await launch(unlocked.info.id,session);
}
const menu=createMainMenu({
 createEditor:createCharacterEditor,
 getWorlds:()=>loaded?directory.map(w=>({...w,featured:w.id===forestCard.id})):null,
 online:{
  reload,
  async visit(info,character){
   unlockShotAudio();
   const current=directory.find(w=>w.id===info.id);
   if(!current?.guestEnabled)throw new Error('Владелец закрыл гостевой вход.');
   await launch(info.id,await visitShared(current,character));
  },
  async unlock(info,password){
   unlockShotAudio();
   return enter(await openShared(directory.find(w=>w.id===info.id)||info,password));
  },
  async create(name,password,character,allowGuests){
   unlockShotAudio();
   const unlocked=await createShared(name,password,allowGuests);
   loaded=true;
   directory=directory.filter(w=>w.id!==unlocked.info.id);
   directory.push({...unlocked.info,shared:true});
   menu.refresh();
   await enter(unlocked,character||{outfit:'mint-hoodie'});
  }
 }
});

// Browsers remember failed imports by URL until the document is reloaded.
// Retry just the module, never the creation, authentication or save request.
async function loadScene(){
 try{return await import('./app.js?v=lifeart1');}
 catch(error){
  if(!(error instanceof TypeError))throw error;
  menu.setBusy(true,'Повторяем загрузку игры…');
  await new Promise(done=>setTimeout(done,600));
  try{return await import('./app.js?v=lifeart1&retry='+Date.now());}
  catch{throw new Error('Не удалось загрузить 3D-сцену. Обнови страницу и попробуй снова.');}
 }
}
async function launch(id,store){
 if(launching)return;
 if(!store?.get(id))throw new Error('Этот мир не найден. Обнови список сохранений.');
 launching=true;
 menu.setBusy(true,'Открываем мир…');
 try {
  const {startGame}=await loadScene();
  menu.hide();
  startGame({worldId:id,worldLibrary:store,onExit:()=>location.reload()});
 } catch(error) {
  launching=false;
  menu.show();
  menu.showError(error?.message||'Не удалось открыть мир. Попробуй ещё раз.');
 } finally {menu.setBusy(false);}
}

const url=new URL(location.href);
const visit=url.searchParams.get('visit');
const target=visit||url.searchParams.get('world');
const inviteQuery=target?'?'+(visit?'visit':'world')+'='+encodeURIComponent(target):'';
if(target){url.searchParams.delete('visit');url.searchParams.delete('world');history.replaceState(null,'',url);}
document.getElementById('loading-home')?.remove();
let targetPending=!!target;
function openTarget(){
 if(!targetPending||launching)return;
 targetPending=false;
 if(!document.getElementById('main-menu-world-form').hidden)return;
 const world=directory.find(entry=>entry.id===(target==='forest'?forestCard.id:target));
 if(visit&&world?.guestEnabled)menu.visit(world);
 else if(visit&&world)menu.showError('Владелец закрыл гостевой вход.');
 else if(world)menu.unlock(world);
 else menu.showError('Этого мира нет в списке.');
}
// Resolve invitations only after the server confirms the room and guest policy.
reload();
addEventListener('online',()=>{if(!launching)reload();});
setInterval(()=>{
 if(!launching&&!document.hidden&&document.getElementById('main-menu-world-form').hidden)reload().catch(()=>{});
},30000);
