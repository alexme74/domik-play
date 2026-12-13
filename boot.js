import { createWorldLibrary } from './world-library.js?v=hood1';
import { createMainMenu } from './main-menu.js?v=hood1';
import { createCharacterEditor } from './character-editor.js?v=hood1';
import { mirror,listShared, createShared, openShared, sharedSession, visitShared, pendingWorlds } from './shared-worlds.js?v=hood1';
import { forestCard,startingDirectory } from './forest-walk.js';

let library, startupError=null, launching=false, directory=startingDirectory();
try {
 library=createWorldLibrary();
 library.migrateLegacy();
} catch(error) { startupError=error; }

const cacheKey='domik-directory-v1';
try{
 const saved=JSON.parse(localStorage.getItem(cacheKey));
 directory=startingDirectory(saved);
}catch{}
let fetching,reconnectTimer;
function reload(){
 if(fetching)return fetching;
 clearTimeout(reconnectTimer);
 fetching=listShared().then(worlds=>{
  directory=worlds;
  try{localStorage.setItem(cacheKey,JSON.stringify(worlds));}catch{}
  menu.setConnection('');
  menu.refresh();
  openTarget();
 }).catch(error=>{
  if(!error.offline){menu.showError(error.message);return;}
  const copy=directory.some(w=>w.id===forestCard.id&&w.guestEnabled);
  const message=copy?'Нет связи с сервером. Гостям доступна копия «Лесной поляны» на 353 детали.':'Восстанавливаем связь с сервером миров…';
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
 getWorlds(){
  const warnings=[];
  let local=[],pending=[];
  try{local=library?.list({onError:error=>warnings.push(error.message)})||[];pending=pendingWorlds();}
  catch{warnings.push('Браузер ограничил доступ к сохранениям на устройстве.');}
  if(warnings.length)queueMicrotask(()=>menu.showError(warnings[0]));
  return [...pending,...directory.filter(world=>!pending.some(d=>d.id===world.id)),...local];
 },
 onPlay:id=>launch(id,library),
 online:{
  reload,
  local:id=>library.get(id),
  async visit(info,character){
   const current=directory.find(w=>w.id===info.id);
   if(!current?.guestEnabled)throw new Error('Владелец закрыл гостевой вход.');
   await launch(info.id,await visitShared(current,character));
  },
  async unlock(info,password){
   try{return await enter(await openShared(directory.find(w=>w.id===info.id)||info,password));}
   catch(error){
    if(error.offline&&info.id===forestCard.id)throw new Error('Для входа владельца нужна связь с сервером. Пока можно войти гостем.');
    throw error;
   }
  },
  async create(name,password,world,character,allowGuests){
   const unlocked=await createShared(name,password,world,localStorage,allowGuests);
   directory.push({...unlocked.info,shared:true});
   menu.refresh();
   await enter(unlocked,character||{outfit:'mint-hoodie'});
  }
 }
});

// Browsers remember failed imports by URL until the document is reloaded.
// Retry just the module, never the creation, authentication or save request.
async function loadScene(){
 try{return await import('./app.js?v=hood1');}
 catch(error){
  if(!(error instanceof TypeError))throw error;
  menu.setBusy(true,'Повторяем загрузку игры…');
  await new Promise(done=>setTimeout(done,600));
  try{return await import('./app.js?v=hood1&retry='+Date.now());}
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
if(startupError)menu.showError(startupError.message||'Не удалось открыть сохранённые миры.');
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
// Direct links to this public world must also work on the first visit.
if((target==='forest'||target===forestCard.id)&&(!visit||directory.some(w=>w.id===forestCard.id&&w.guestEnabled)))openTarget();
reload();
addEventListener('online',()=>{if(!launching)reload();});
setInterval(()=>{
 if(!launching&&!document.hidden&&document.getElementById('main-menu-world-form').hidden)reload().catch(()=>{});
},30000);
