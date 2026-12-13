import { createWorldLibrary } from './world-library.js';
import { createMainMenu } from './main-menu.js';
import { createCharacterEditor } from './character-editor.js';
import { listShared, createShared, openShared, sharedSession, visitShared, pendingWorlds } from './shared-worlds.js';

let library, startupError=null, launching=false, directory=[];
try {
 library=createWorldLibrary();
 library.migrateLegacy();
} catch(error) { startupError=error; }

async function reload(){
 directory=await listShared();
 menu.refresh();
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
  const local=library?.list({onError:error=>warnings.push(error.message)})||[];
  if(warnings.length)queueMicrotask(()=>menu.showError(warnings[0]));
  const pending=pendingWorlds();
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
reload().then(()=>{
 if(!target||document.getElementById('main-menu-world-form').hidden===false)return;
 const world=directory.find(entry=>entry.id===(target==='forest'?'8ee47bdc-cde4-4943-94d6-ecd93e3b680d':target));
 if(visit&&world?.guestEnabled)menu.visit(world);
 else if(visit&&world)menu.showError('Владелец закрыл гостевой вход.');
 else if(world)menu.unlock(world);
 else menu.showError('Этого мира нет в списке.');
}).catch(error=>menu.showError(error.offline?'Общий список временно недоступен. Новый мир можно создать на этом устройстве.':error.message));
setInterval(()=>{
 if(!launching&&!document.hidden&&document.getElementById('main-menu-world-form').hidden)reload().catch(()=>{});
},30000);
