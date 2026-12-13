// Owner controls are available only in an authenticated, writable session.
export function setupGuestAccess(session,clearInput){
 const header=document.querySelector('.header-right');
 if(session.guest){
  document.body.classList.add('guest-mode');
  const badge=document.createElement('span');
  badge.className='guest-badge';badge.textContent='Гость';
  badge.title='Доступны прогулки и взаимодействие с предметами';
  header.prepend(badge);
  const help=document.querySelector('#help-dialog form');
  help.innerHTML=`<button type="submit" class="dialog-close icon-button" aria-label="Закрыть">×</button>
   <span class="eyebrow">ГОСТЕВОЙ ДОСТУП</span><h2>Добро пожаловать!</h2>
   <p class="dialog-intro">Исследуй дом и лес. Каждый визит начинается с нового персонажа. В прогулке доступны те же действия, что и владельцу. Строительство доступно владельцу.</p>
   <div class="help-steps">
    <div><p><strong>Прогулка</strong>Веди джойстик слева, чтобы идти. Потяни дальше, чтобы побежать. Проведи по экрану, чтобы осмотреться. Раздвинь два пальца, чтобы приблизить камеру. На компьютере WASD — идти, Shift — бежать, пробел — прыжок. Перетаскивай мышь для осмотра. V переключает камеру.</p></div>
    <div><p><strong>В доме</strong>Подойди к предмету и нажми «Использовать» или E. Можно сесть, поспать, открыть дверцу, взять еду, книгу или гаджет. I открывает рюкзак.</p></div>
    <div><p><strong>Общий эфир</strong>Возьми пульт и нажми «Открыть пульт» рядом с ТВ. Кнопки, цифры 1–6 и стрелки переключают каналы для всех зрителей.</p></div><div><p><strong>Сундуки в лесу</strong>Ищи золотые кристаллы. Рядом с сундуком нажми E, реши пример или отгадай загадку. У тебя одна попытка. При ошибке в примере или загадке сундук взорвётся и ты возродишься без всей добычи. В каждом сундуке один предмет. Оружие и патроны ищи отдельно. В сундуке можно заменить оружие. Для выстрела нажми на цель или наведи точку и удерживай R или кнопку со звездой. Последний выстрел убирает только оружие. При возрождении теряется вся добыча. Техника восстанавливается через 20 секунд.</p></div><div><p><strong>В поездке</strong>Пассажир байка и багги может стрелять из любого оружия, водитель только из пистолета. В самолёте стрелять нельзя.</p></div><div><p><strong>Здоровье</strong>Бронежилет уменьшает урон на 30%, каска на 20%. При нуле здоровья ты вернёшься на поляну без оружия и брони. Первые 3 секунды действует защита.</p></div><div><p><strong>Вместе</strong>Нажми G или имя над персонажем. Можно подойти к игроку, помахать, улыбнуться или дать друг другу пять.</p></div>
    <div><p><strong>В лесу</strong>Подойди к питомцу и нажми «Использовать» или E. Значок лапки открывает меню питомцев. У озера нажми «Рыбачить» или F.</p></div>
   </div><button class="primary-button">Продолжить прогулку</button>`;
  return;
 }
 if(!session.setGuestAccess)return;
 const control=document.createElement('button');
 control.className='access-control glass-panel';control.type='button';
 control.title='Гостевой доступ';control.setAttribute('aria-label',control.title);
 control.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20v-1a6.5 5 0 0 1 13 0v1M15 4.8a3 3 0 0 1 0 5.8m2.6 3A5.5 5.5 0 0 1 21 19v1"/></svg><span>Гости</span>';
 header.prepend(control);
 const dialog=document.createElement('dialog');dialog.className='dialog guest-settings';
 dialog.setAttribute('aria-labelledby','guest-title');
 dialog.innerHTML=`<form>
  <button class="dialog-close icon-button" type="button" aria-label="Закрыть">×</button>
  <span class="eyebrow">НАСТРОЙКИ МИРА</span>
  <h2 id="guest-title">Гостевой доступ</h2>
  <p class="guest-state"></p>
  <p>Когда вход открыт, любой игрок может гулять, пользоваться предметами и играть с питомцами без пароля. Гости могут брать и класть вещи. Строительство доступно только владельцу.</p>
  <p>Вы видите друг друга и все изменения дома. Нажми G для встречи и жестов. У каждого свой рюкзак.</p>
  <label for="visit-link">Ссылка на прогулку</label>
  <input type="text" readonly class="main-menu-name" id="visit-link">
  <button type="button" class="copy-visit">Скопировать ссылку</button>
  <p role="status"></p><button class="primary-button" type="submit"></button>
 </form>`;
 document.body.append(dialog);
 const form=dialog.querySelector('form'),submit=form.querySelector('[type=submit]');
 const message=form.querySelector('[role=status]'),copy=form.querySelector('.copy-visit');
 const link=form.querySelector('input');
 link.value='https://alexme74.github.io/domik-play/?visit='+encodeURIComponent(session.get().id);
 let busy=false;
 function refresh(){
  const enabled=session.guestEnabled;
  control.classList.toggle('enabled',enabled);
  form.querySelector('.guest-state').textContent=enabled?'Вход без пароля открыт':'Вход для гостей закрыт';
  submit.textContent=enabled?'Закрыть гостевой вход':'Открыть вход без пароля';
  copy.hidden=link.hidden=form.querySelector('label').hidden=!enabled;
 }
 function notice(text,error=false){
  message.textContent=text;message.classList.toggle('failed',error);
 }
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(link.value);notice('Ссылка скопирована.');}
  catch{link.select();notice('Скопируй выделенную ссылку.');}
 };
 control.onclick=()=>{clearInput();refresh();notice('');dialog.showModal();};
 form.onsubmit=async event=>{
  event.preventDefault();
  if(busy)return;
  busy=true;
  for(const node of form.elements)node.disabled=true;
  notice('Сохраняем настройки…');
  try{
   await session.setGuestAccess(!session.guestEnabled);
   refresh();
   notice(session.guestEnabled?'Можешь отправить ссылку друзьям.':'Вход закрыт. Гости вернутся в меню.');
  }catch(error){notice(error.message,true);}
  finally{busy=false;for(const node of form.elements)node.disabled=false;}
 };
 form.querySelector('.dialog-close').onclick=()=>dialog.close();
 dialog.oncancel=e=>{if(busy)e.preventDefault();};
 refresh();
}
