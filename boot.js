import { createWorldLibrary } from './world-library.js';
import { createMainMenu } from './main-menu.js';
import { createCharacterEditor } from './character-editor.js';
import { api,listShared, createShared, openShared, sharedSession, visitShared, pendingWorlds } from './shared-worlds.js';

let library, startupError=null, launching=false, directory=[];
try {
 library=createWorldLibrary();
 library.migrateLegacy();
} catch(error) { startupError=error; }

const cacheKey='domik-directory-v1';
try{
 const saved=JSON.parse(localStorage.getItem(cacheKey));
 if(Array.isArray(saved))directory=saved.filter(w=>w?.shared&&typeof w.name==='string'&&typeof w.id==='string');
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
  const message=directory.length?'Показан последний список. Восстанавливаем связь…':'Восстанавливаем связь… Можно начать новый мир на этом устройстве.';
  menu.setConnection(message,location.origin===api?null:api+'/play/');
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
  async visit(info,character){await launch(info.id,await visitShared(info,character));},
  async unlock(info,password){return enter(await openShared(info,password));},
  async create(name,password,world,character){
   const unlocked=await createShared(name,password,world);
   directory.push({...unlocked.info,shared:true});
   menu.refresh();
   await enter(unlocked,character||{outfit:'mint-hoodie'});
  }
 }
});

async function launch(id,store){
 if(launching)return;
 if(!store?.get(id))throw new Error('Этот мир не найден. Обнови список сохранений.');
 launching=true;
 menu.setBusy(true,'Открываем мир…');
 try {
  const {startGame}=await import('./app.js');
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
if(target){url.searchParams.delete('visit');url.searchParams.delete('world');history.replaceState(null,'',url);}
if(startupError)menu.showError(startupError.message||'Не удалось открыть сохранённые миры.');
let targetPending=!!target;
function openTarget(){
 if(!targetPending||launching)return;
 targetPending=false;
 if(!document.getElementById('main-menu-world-form').hidden)return;
 const world=directory.find(entry=>entry.id===(target==='forest'?'8ee47bdc-cde4-4943-94d6-ecd93e3b680d':target));
 if(visit&&world?.guestEnabled)menu.visit(world);
 else if(visit&&world)menu.showError('Владелец закрыл гостевой вход.');
 else if(world)menu.unlock(world);
 else menu.showError('Этого мира нет в списке.');
}
reload();
addEventListener('online',()=>{if(!launching)reload();});
setInterval(()=>{
 if(!launching&&!document.hidden&&document.getElementById('main-menu-world-form').hidden)reload().catch(()=>{});
},30000);
