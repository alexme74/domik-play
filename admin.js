import {api} from './shared-worlds.js?v=giants1';

const $=id=>document.getElementById(id);
const set=(id,value)=>{$(id).textContent=value;};
const el=(name,value='',cls='')=>{
 const item=document.createElement(name);
 item.textContent=value;
 if(cls)item.className=cls;
 return item;
};
const date=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'});
const time=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
const split=(a,b)=>'Владельцы '+a+' · Гости '+b;
const online=w=>w.owners+w.guests;
const titles={history:'Журнал входов',rename:'Переименовать мир',delete:'Удалить мир'};
const dialog=$('dialog');
let session=null,worlds=[],selection=null,lastActivity=0;
const idle=30*60*1000;
function logout(message=''){
 session?.controller.abort();
 session=null;
 worlds=[];
 selection=null;
 dialog.close();
 for(const id of ['key','filter','name'])$(id).value='';
 for(const id of ['list','entries','notice','status','worldName','worldId','worlds','open','players','visits','total','online','problem'])set(id,'');
 $('active').checked=false;
 $('board').hidden=$('logout').hidden=true;
 $('login').hidden=$('back').hidden=false;
 $('signIn').querySelector('button').disabled=false;
 set('loginError',message);
}
function expired(){
 if(session&&Date.now()-lastActivity>=idle)logout('Сеанс завершён. Введите ключ заново.');
 return !session;
}
for(const event of ['pointerdown','keydown','wheel','touchstart'])addEventListener(event,()=>{
 if(!expired())lastActivity=Date.now();
},{passive:true});
addEventListener('pagehide',()=>logout());
$('logout').onclick=()=>logout();
async function request(s,op,data={}){
 const error='Не удалось связаться с сервером. Обновите список и проверьте результат.';
 let response;
 try{
  response=await fetch(api+'?action=admin',{
   method:'POST',cache:'no-store',credentials:'omit',redirect:'error',
   headers:{'Content-Type':'text/plain'},
   body:JSON.stringify({op,key:s.key,...data}),
   signal:AbortSignal.any([s.controller.signal,AbortSignal.timeout(20000)])
  });
 }catch{throw Error(error);}
 if(response.status===403&&s===session)logout('Ключ не подошёл. Проверьте его и попробуйте снова.');
 if(!response.ok)throw Error(({
  400:'Проверьте название мира.',404:'Этот мир больше не существует.',
  409:'Мир изменился. Закройте окно, обновите список и повторите действие.',
  429:'Слишком много запросов. Повторите попытку через несколько минут.'
 })[response.status]||error);
 return response.json();
}
function render(){
 const search=$('filter').value.trim().toLocaleLowerCase('ru');
 const rows=worlds.filter(w=>(!$('active').checked||online(w))&&
  (w.name+' '+w.id).toLocaleLowerCase('ru').includes(search));
 const list=document.createDocumentFragment();
 for(const world of rows){
  const tr=el('tr'),name=el('td');
  name.append(el('b',world.name),el('small',world.pieceCount+' дет. · '+(world.guestEnabled?'Гости разрешены':'Только владелец')),el('small',world.id,'identifier'));
  tr.append(name);
  for(const [label,a,b] of [['Сейчас в игре',world.owners,world.guests],['Входы',world.ownerEntries,world.guestEntries]]){
   const td=el('td');td.dataset.label=label;
   if(label==='Сейчас в игре'&&a+b)td.append(el('i'));
   td.append(el('b',a+b),el('small',split(a,b)));
   tr.append(td);
  }
  const last=el('td'),actions=el('td','','actions');
  last.dataset.label='Последний вход';
  if(world.lastEntry)last.append(date.format(world.lastEntry),el('small',time.format(world.lastEntry)));
  else last.textContent='Пока нет';
  for(const action of Object.keys(titles)){
   const button=el('button','','action'+(action==='delete'?' remove':''));
   button.title=titles[action];button.setAttribute('aria-label',titles[action]+' «'+world.name+'»');
   const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
   const use=document.createElementNS(icon.namespaceURI,'use');
   use.setAttribute('href','#'+action);icon.setAttribute('class','icon');icon.setAttribute('aria-hidden','true');
   icon.append(use);button.append(icon);button.dataset.key=world.id+action;
   button.onclick=()=>show(action,world);
   actions.append(button);
  }
  tr.append(last,actions);
  list.append(tr);
 }
 const focus=document.activeElement?.dataset.key;
 $('list').replaceChildren(list);
 if(focus)Array.from($('list').querySelectorAll('button')).find(b=>b.dataset.key===focus)?.focus({preventScroll:true});
 $('empty').hidden=!!rows.length;
 set('empty',worlds.length?'Нет миров с такими условиями.':'На сервере пока нет миров.');
}
$('filter').oninput=render;
$('active').onchange=render;
function update(){
 const sum=field=>worlds.reduce((s,w)=>s+Number(w[field]),0);
 set('worlds',worlds.length);set('open','Открыто для гостей '+sum('guestEnabled'));
 set('players',split(sum('owners'),sum('guests')));set('online',sum('owners')+sum('guests'));
 set('visits',split(sum('ownerEntries'),sum('guestEntries')));set('total',sum('ownerEntries')+sum('guestEntries'));
 render();
}
function notify(message,error=false){
 $('notice').classList.toggle('error',error);set('notice',message);
}
async function refresh(){
 if(expired())return;
 const s=session;
 if(s.busy||dialog.open)return;
 s.busy=true;$('refresh').disabled=true;
 try{
  const version=s.version;
  let after=null,now;
  const list=[];
  do{
   const data=await request(s,'list',{after});
   if(s!==session||s.version!==version)return;
   list.push(...data.worlds);after=data.after;now=data.now;
  }while(after);
  worlds=list.sort((a,b)=>online(b)-online(a)||(b.lastEntry||0)-(a.lastEntry||0)||a.name.localeCompare(b.name,'ru'));
  update();
  $('login').hidden=$('back').hidden=true;
  $('board').hidden=$('logout').hidden=false;
  set('status','Обновлено в '+time.format(now));
  if($('notice').classList.contains('error'))notify('');
 }catch(error){
  if(s===session){
   if($('board').hidden)logout(error.message);
   else notify(error.message,true);
  }
 }finally{
  s.busy=false;
  if(s===session)$('refresh').disabled=false;
 }
}
$('signIn').onsubmit=event=>{
 event.preventDefault();
 const key=$('key').value.trim();
 if(!key||session)return;
 set('loginError','');$('key').value='';
 $('signIn').querySelector('button').disabled=true;
 lastActivity=Date.now();
 session={key,version:0,controller:new AbortController()};
 refresh();
};
$('refresh').onclick=refresh;
setInterval(()=>{if(!expired()&&!document.hidden)refresh();},12000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});

function validate(){
 if(!selection)return;
 const {action,world,busy}=selection;
 const name=$('name').value;
 $('submit').disabled=busy||(action==='delete'?name!==world.name:!name.trim()||name.trim()===world.name);
}
$('name').oninput=validate;
async function show(action,world){
 if(expired())return;
 const current=selection={action,world};
 const remove=action==='delete',history=action==='history';
 set('title',titles[action]);set('worldName',world.name);set('worldId',world.id);
 set('problem','');set('entries','Загрузка…');notify('');
 $('edit').hidden=history;$('journal').hidden=!history;
 $('danger').hidden=!remove;
 set('prompt',remove?'Введите точное название для удаления':'Новое название');
 $('name').value=action==='rename'?world.name:'';
 set('submit',remove?'Удалить навсегда':'Сохранить');
 $('submit').className=remove?'remove':'primary';
 validate();
 dialog.showModal();
 if(!history){$('name').select();return;}
 try{
  const {events}=await request(session,'history',{id:world.id});
  if(current!==selection)return;
  set('entries',events.length?'':'Входов ещё не было.');
  for(const {owner,time:ms} of events){
   const item=el('li');
   item.append(el('span',owner?'Владелец':'Гость',owner?'owner':''),date.format(ms)+' · '+time.format(ms));
   $('entries').append(item);
  }
 }catch(error){
  if(current===selection){set('entries','');set('problem',error.message);}
 }
}
$('cancel').onclick=$('closeDialog').onclick=()=>{if(!selection?.busy)dialog.close();};
dialog.oncancel=event=>{if(selection?.busy)event.preventDefault();};
dialog.onclose=()=>{selection=null;};
$('edit').onsubmit=async event=>{
 event.preventDefault();
 if(expired()||!selection||$('submit').disabled)return;
 const current=selection,{action,world}=current;
 const data={id:world.id,expectedName:world.name};
 if(action==='delete'){
  if($('name').value!==world.name)return;
  data.confirm=world.id;data.revision=world.revision;
 }else data.name=$('name').value.trim();
 current.busy=true;validate();set('problem','');
 try{
  const result=await request(session,action,data);
  if(current!==selection)return;
  session.version++;
  if(result.deleted)worlds=worlds.filter(w=>w.id!==world.id);
  else worlds=worlds.map(w=>w.id===world.id?{...w,name:result.name}:w);
  dialog.close();update();
  notify(result.deleted?'Мир «'+world.name+'» удалён.':'Новое название сохранено.');
  refresh();
 }catch(error){
  if(current===selection){current.busy=false;validate();set('problem',error.message);}
 }
};
