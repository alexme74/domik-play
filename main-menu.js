import { MAX_BACKUP_BYTES, parseWorldBackup } from './world-backup.js';
import { countPieces } from './model.js';

const ICONS = {
 lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
 refresh: '<path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/>',
 play: '<path d="m9 5 11 7-11 7Z"/>',
 plus: '<path d="M12 5v14M5 12h14"/>',
 upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
 leaf: '<path d="M19 3C8 2 3 6 5 13c2 6 12 5 14-10ZM4 21 15 9"/>',
 check: '<path d="m5 12 4 4L19 6"/>',
 close: '<path d="m6 6 12 12M18 6 6 18"/>',
 house: '<path d="m3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7"/>',
};

function plural(value, forms) {
 const n = Math.abs(value) % 100, last = n % 10;
 return forms[n > 10 && n < 20 ? 2 : last === 1 ? 0 : last > 1 && last < 5 ? 1 : 2];
}

export function formatPieceCount(pieces) {
 return `${pieces.toLocaleString('ru-RU')} ${plural(pieces, ['деталь', 'детали', 'деталей'])}`;
}

export function formatWorldDetails(world) {
 const pieces = Math.max(0, Number(world.pieceCount) || 0), tiles = Math.max(1, Number(world.tileCount) || 1);
 return `${formatPieceCount(pieces)} · ${tiles.toLocaleString('ru-RU')} ${plural(tiles, ['участок', 'участка', 'участков'])}`;
}

function savedDate(value) {
 const date = new Date(value);
 return Number.isFinite(date.getTime()) ? date.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Недавно';
}

// The menu uses saved-world metadata; the game itself starts only after a choice.
export function createMainMenu({ parent = document.body, getWorlds, onPlay, onCreate, onImport, createEditor, online }) {
 const doc = parent.ownerDocument;
 const element = (tag, className, text) => {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
 };
 const icon = name => {
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = ICONS[name];
  return svg;
 };
 const button = (className, text, iconName) => {
  const node = element('button', className); node.type = 'button';
  if (iconName) node.append(icon(iconName));
  node.append(element('span', '', text)); return node;
 };

 const menu = element('section', 'main-menu'); menu.id = 'main-menu';
 menu.setAttribute('aria-labelledby', 'main-menu-title');
 const layout = element('div', 'main-menu-layout');
 const intro = element('div', 'main-menu-intro');
 const brand = element('div', 'main-menu-brand');
 const brandMark = element('span', 'main-menu-mark'); brandMark.append(icon('house'));
 brand.append(brandMark, element('span', '', 'МЕСТО, КОТОРОЕ ТЫ СОЗДАЁШЬ'));
 const title = element('h1', 'main-menu-title', 'Домик'); title.id = 'main-menu-title';
 title.append(element('span', 'main-menu-title-dot', '.'));
 const tagline = element('p', 'main-menu-tagline', 'Твой дом. Твой лес. Твои истории.');
 const landscape = element('div', 'main-menu-landscape'); landscape.setAttribute('aria-hidden', 'true');
 landscape.innerHTML = `<svg viewBox="0 0 580 300" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="menu-ground" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#b6c8a2"/><stop offset="1" stop-color="#91ad8c"/></linearGradient><linearGradient id="menu-pine" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#6f9278"/><stop offset="1" stop-color="#466d58"/></linearGradient></defs>
  <circle cx="412" cy="54" r="31" fill="#f6e2b7"/><path d="M40 187Q160 85 278 150T540 176L540 251H40Z" fill="#dae1c7"/>
  <ellipse cx="292" cy="231" rx="265" ry="56" fill="url(#menu-ground)"/><path d="M204 282c21-36 155-31 116-57-20-13-72-7-61-26" fill="none" stroke="#e8d9b5" stroke-width="17" stroke-linecap="round"/>
  <g fill="#8a6d51"><path d="M91 124h8v103h-8ZM152 87h7v117h-7ZM452 83h8v132h-8ZM489 146h6v91h-6"/></g>
  <g fill="url(#menu-pine)"><path d="m96 42-39 83h17l-25 53h94l-25-53h17Z"/><path d="m156 24-33 72h13l-21 53h81l-22-53h15Z"/><path d="m456 24-40 93h17l-25 57h96l-27-57h17Z"/><path d="m492 100-29 67h11l-20 45h76l-20-45h11Z"/></g>
  <g fill="#a3bb8e"><circle cx="53" cy="223" r="18"/><circle cx="74" cy="227" r="13"/><circle cx="415" cy="223" r="16"/><circle cx="434" cy="224" r="13"/></g>
  <path d="m230 179 66-37 67 37-67 40Z" fill="#6f8c6b" opacity=".3"/>
  <path d="m239 151 55 31v44l-55-32Z" fill="#ead9b9"/><path d="m294 182 54-31v44l-54 31Z" fill="#cbb68f"/>
  <path d="m222 154 51-55 45 26-24 62Z" fill="#bf785b"/><path d="m273 99 45 26 48 29-72 33Z" fill="#d98d68"/>
  <path d="m249 167 17 10v20l-17-10Z" fill="#8fae9e" stroke="#fff3dc" stroke-width="4"/><path d="m314 185 19-11v30l-19 11Z" fill="#8f6d4c"/><path d="m319 189 9-5v12l-9 5Z" fill="#dbbe84"/>
  <path d="m325 130 0-29 11-6v42" fill="#c4a385"/><path d="m325 101 11-6 6 3-11 7Z" fill="#ecd7b8"/>
  <g fill="#efecd6"><ellipse cx="370" cy="231" rx="8" ry="3"/><ellipse cx="388" cy="240" rx="5" ry="2"/><ellipse cx="181" cy="240" rx="5" ry="2"/></g>
  <g fill="#fff8e4"><circle cx="117" cy="236" r="2"/><circle cx="126" cy="245" r="2"/><circle cx="438" cy="251" r="2"/></g>
 </svg>`;
 const introCopy = element('p', 'main-menu-copy', 'Начни с лесной поляны, построй уютный дом и наполни его жизнью. К своим мирам всегда можно вернуться.');
 const actionArea = element('div', 'main-menu-actions');
 const newButton = button('main-menu-primary', 'Новая игра', 'plus'); newButton.id = 'new-world';
 const importButton = button('main-menu-secondary', 'Загрузить карту', 'upload'); importButton.id = 'import-world';
 actionArea.append(newButton, importButton);

 const form = element('form', 'main-menu-form'); form.hidden = true; form.id = 'main-menu-world-form';
 const formHeading = element('div', 'main-menu-form-heading');
 const formTitle = element('h2', '', 'Новый мир');
 const cancel = button('main-menu-form-cancel', 'Отмена', 'close');
 formHeading.append(formTitle, cancel);
 const fieldLabel = element('label', 'main-menu-label', 'Название мира'); fieldLabel.htmlFor = 'new-world-name';
 const nameInput = element('input', 'main-menu-name'); nameInput.id = 'new-world-name'; nameInput.type = 'text'; nameInput.name = 'worldName'; nameInput.maxLength = 60; nameInput.required = true; nameInput.autocomplete = 'off';
 const formInfo = element('p', 'main-menu-form-info');
 const submit = button('main-menu-primary main-menu-submit', 'Создать и играть', 'play'); submit.type = 'submit';
 form.append(formHeading, fieldLabel, nameInput, formInfo, submit);
 const credentials=element('div','world-credentials');
 const password=element('input','main-menu-name');
 const visitInstead=button('visit-instead main-menu-secondary','Войти гостем без пароля','leaf');
 visitInstead.hidden=true;visitInstead.onclick=()=>visit(selected);
 if(online)form.append(visitInstead);
 const passLabel=element('label','main-menu-label','Пароль мира');passLabel.htmlFor='world-password';
 password.type='password';password.id='world-password';password.required=true;password.maxLength=128;
 const passNote=element('p','access-note','Название видят все. Пароль владельца даёт право строить. Гостевой вход можно открыть в игре.');
 const identity=element('div','world-identity');
 if(online){
  nameInput.placeholder='Придумай название';
  credentials.append(passLabel,password);const fields=element('div');fields.append(fieldLabel,nameInput);
  identity.append(fields,credentials,passNote);form.insertBefore(identity,formInfo);
 }
 const file = element('input'); file.type = 'file'; file.accept = '.json,application/json'; file.id = 'main-menu-import-file'; file.hidden = true; file.setAttribute('aria-label', 'Выбрать сохранённую карту');
 const error = element('p', 'main-menu-error'); error.id = 'main-menu-error'; error.setAttribute('role', 'alert'); error.hidden = true;
 const status = element('p', 'main-menu-status'); status.setAttribute('role', 'status'); status.hidden = true;
 intro.append(brand, title, tagline, landscape, introCopy, actionArea, form, file, error, status);

 const savedSection = element('section', 'main-menu-saved'); savedSection.setAttribute('aria-labelledby', 'saved-worlds-title');
 const savedHeading = element('div', 'main-menu-saved-heading');
 const savedHeadingText = element('div'); savedHeadingText.append(element('span', 'main-menu-eyebrow', 'ПРОДОЛЖИ СВОЮ ИСТОРИЮ'));
 const savedTitle = element('h2', '', 'Мои миры'); savedTitle.id = 'saved-worlds-title'; savedHeadingText.append(savedTitle);
 const worldCount = element('span', 'main-menu-world-count');
 if(online){
  savedHeadingText.querySelector('span').textContent='ОБЩАЯ БИБЛИОТЕКА';
  savedTitle.textContent='Миры игроков';
  const reload=button('world-refresh','','refresh');reload.setAttribute('aria-label','Обновить список миров');
  reload.addEventListener('click',()=>run(online.reload));
  savedHeading.append(reload);
 }
 savedHeading.append(savedHeadingText, worldCount);
 const list = element('div', 'main-menu-world-list'); list.id = 'saved-worlds';
 const saveNote = element('p', 'main-menu-save-note'); saveNote.append(icon('check'), element('span', '', 'Миры сохраняются автоматически и при выходе в меню — в этом браузере.'));
 if(online)saveNote.querySelector('span').textContent='Гуляйте вместе. Владелец строит, гости видят изменения сразу. Нажми G в мире, чтобы найти друзей.';
 savedSection.append(savedHeading, list, saveNote);
 const connectivity=element('p','directory-status');
 connectivity.setAttribute('role','status');connectivity.hidden=true;
 if(online)savedSection.insertBefore(connectivity,list);
 function setConnection(message,alternate){
  connectivity.hidden=!message;
  connectivity.textContent=message||'';
  if(alternate&&message){
   const link=element('a','','Открыть игру на сервере миров');link.href=alternate;
   link.target='_blank';link.rel='noopener';connectivity.append(' ',link);
  }
 }
 layout.append(intro, savedSection);
 const footer = element('footer', 'main-menu-footer'); footer.append(icon('leaf'), element('span', '', 'У большого уюта — маленькое начало'));
 menu.append(layout, footer); parent.append(menu);

 let busy = false, formMode = 'create', pendingBackup = null, fileRead = 0, lastRefreshError = null, editor = null;
 let selected=null, enterWorld=null;
 function clearError() { error.textContent = ''; error.hidden = true; }
 function showError(message) { error.textContent = message || 'Не удалось открыть мир. Попробуй ещё раз.'; error.hidden = false; }
 function setBusy(value, message = 'Открываем твой мир…') {
  busy = Boolean(value); menu.setAttribute('aria-busy', String(busy));
  menu.querySelectorAll('button, input, select').forEach(node => { node.disabled = busy; });
  status.textContent = message; status.hidden = !busy;
 }
 async function run(callback) {
  if (busy) return;
  clearError(); setBusy(true);
  try { await callback(); }
  catch (err) { showError(err?.message); }
  finally { setBusy(false); }
 }
 function closeForm() {
  fileRead++; pendingBackup = null; form.hidden = true; actionArea.hidden = false; clearError();
  editor?.destroy(); editor = null; menu.classList.remove('editing-character');
  visitInstead.hidden=true;selected=null;enterWorld=null;password.value='';menu.classList.remove('unlocking');
  nameInput.setCustomValidity('');
 }
 function openForm(mode, name, details) {
  formMode = mode; form.hidden = false; actionArea.hidden = true;
  formTitle.textContent = mode === 'import' ? 'Карта готова' : mode==='unlock'?name:mode==='visitor'?'Твой персонаж':'Новый мир';
  formInfo.textContent = details || 'Новая лесная поляна для твоих идей. Остальные миры сохранятся.';
  submit.querySelector('span').textContent = mode === 'import' ? 'Добавить и играть' : mode==='unlock'?'Войти в мир':mode==='visitor'?'Начать игру':'Создать и играть';
  nameInput.value = name; clearError();
  if(online){
   menu.classList.remove('unlocking');
   identity.hidden=mode==='visitor';
   identity.firstElementChild.hidden=mode==='unlock';
   nameInput.required=mode!=='unlock'&&mode!=='visitor';
   password.required=mode!=='visitor';
   password.value='';password.minLength=mode==='unlock'?1:8;
   password.placeholder=mode==='unlock'?'Введи пароль':'От 8 символов';
   password.autocomplete=mode==='unlock'?'current-password':'new-password';
   passNote.hidden=mode==='unlock';
   passLabel.textContent=mode==='unlock'?'Пароль владельца':'Пароль мира';
   visitInstead.hidden=mode!=='unlock'||!selected?.guestEnabled;
   if(mode==='unlock'){
    menu.classList.add('unlocking');password.focus();return;
   }
  }
  if ((mode === 'create'||mode==='visitor') && createEditor) {
   editor = createEditor(form,formInfo,{guest:!!selected?.visiting});
   if(selected?.visiting){
    formTitle.textContent='Персонаж гостя';
    submit.querySelector('span').textContent='Начать прогулку';
   }
   menu.classList.add('editing-character');
   menu.scrollTop = 0;
   formTitle.tabIndex = -1;
   formTitle.focus({preventScroll:true});
  } else { nameInput.focus(); nameInput.select(); }
 }
 function visit(world){
  if(busy||!world?.guestEnabled)return;
  closeForm();
  selected={...world,visiting:true};
  enterWorld=character=>online.visit(world,character);
  openForm('visitor',world.name);
 }
 function unlock(world){
  if(busy)return;
  closeForm(); selected=world;
  openForm('unlock',world.name,formatWorldDetails(world));
 }
 function refresh() {
  let worlds;
  try { worlds = [...(getWorlds() || [])].sort((a, b) => Number(!!b.shared)-Number(!!a.shared)||new Date(b.updatedAt) - new Date(a.updatedAt)); }
  catch (err) {
   lastRefreshError = err?.message || 'Не удалось прочитать сохранённые миры. Попробуй обновить список.';
   showError(lastRefreshError); worldCount.hidden = true;
   const unavailable = element('div', 'main-menu-empty');
   unavailable.append(icon('house'), element('h3', '', 'Не удалось загрузить список миров'), element('p', '', 'Сохранения не изменены. Попробуй прочитать список ещё раз.'));
   const retry = button('main-menu-secondary', 'Обновить список'); retry.id = 'retry-world-list';
   retry.addEventListener('click', refresh); unavailable.append(retry); list.replaceChildren(unavailable);
   if (busy) setBusy(true);
   return false;
  }
  if (lastRefreshError && error.textContent === lastRefreshError) clearError();
  lastRefreshError = null; worldCount.hidden = false;
  worldCount.textContent = worlds.length.toLocaleString('ru-RU'); list.replaceChildren();
  if (!worlds.length) {
   const empty = element('div', 'main-menu-empty'); empty.append(icon('leaf'), element('h3', '', 'Твоя история начинается здесь'), element('p', '', 'Создай первый мир или загрузи карту, которую сохранил раньше.')); list.append(empty); return;
  }
  worlds.forEach((world, index) => {
   const card = element('article', `main-menu-world${index === 0 ? ' main-menu-world-latest' : ''}`); card.dataset.worldId = world.id;
   const badge = element('div', 'main-menu-world-icon'); badge.append(icon(world.shared?'lock':index === 0 ? 'house' : 'leaf'));
   const body = element('div', 'main-menu-world-body');
   const access=world.pending?'ОЖИДАЕТ СИНХРОНИЗАЦИИ':world.bundled?'ЕСТЬ КОПИЯ ДЛЯ ПРОГУЛКИ':world.guestEnabled?'ДОСТУПЕН ГОСТЕВОЙ ВХОД':world.shared?'ВХОД ПО ПАРОЛЮ':'ТОЛЬКО НА ЭТОМ УСТРОЙСТВЕ';
   if (index === 0||online) body.append(element('span', 'main-menu-world-latest-label', online?access:'ПОСЛЕДНИЙ МИР'));
   const worldName = element('h3', '', world.name || 'Лесная поляна'); worldName.title = world.name || 'Лесная поляна';
   const details = element('p', 'main-menu-world-details', formatWorldDetails(world));
   const date = element('p', 'main-menu-world-date', `Сохранено ${savedDate(world.updatedAt)}`);
   body.append(worldName, details, date);
   const play = button(index === 0 ? 'main-menu-world-play main-menu-primary' : 'main-menu-world-play main-menu-secondary', index === 0 ? 'Продолжить' : 'Играть', 'play');
   play.setAttribute('aria-label', `${index === 0 ? 'Продолжить' : 'Играть'}: ${world.name || 'Лесная поляна'}`);
   if(world.shared){play.querySelector('span').textContent='Войти';play.setAttribute('aria-label','Войти в мир '+world.name);}
   play.addEventListener('click', () => world.shared?unlock(world):run(() => onPlay(world.id)));
   card.append(badge,body);
   if(world.guestEnabled){
    const choices=element('div','world-entry');
    const guest=button('main-menu-world-play guest-play','Войти гостем','leaf');
    guest.addEventListener('click',()=>visit(world));
    play.className='main-menu-world-play main-menu-secondary';
    play.querySelector('span').textContent='Владелец';
    play.setAttribute('aria-label','Владелец — '+world.name);
    choices.append(guest,play);card.append(choices);
   }else card.append(play);
   if(online&&!world.shared){
    const share=button('local-share','Добавить копию в общий список','lock');
    share.addEventListener('click',()=>{
     try{
      closeForm();
      pendingBackup=online.local(world.id);
      openForm('import',world.name,formatWorldDetails(world)+'. Исходная карта останется на устройстве.');
     }catch(err){showError(err.message);}
    });
    card.append(share);
   }
   list.append(card);
  });
  if (busy) setBusy(true);
 }

 newButton.addEventListener('click', () => { pendingBackup = null; openForm('create', 'Лесная поляна'); });
 cancel.addEventListener('click', () => { closeForm(); newButton.focus(); });
 importButton.addEventListener('click', () => { clearError(); file.value = ''; file.click(); });
 file.addEventListener('change', async () => {
  const request = ++fileRead, selected = file.files?.[0];
  pendingBackup = null; clearError();
  if (!selected) return;
  setBusy(true, 'Читаем сохранённую карту…');
  try {
   if (selected.size > MAX_BACKUP_BYTES) throw new Error('Файл карты слишком большой. Максимум — 32 МБ.');
   const backup = parseWorldBackup(await selected.text());
   if (request !== fileRead) return;
   pendingBackup = backup;
   const pieceCount = countPieces(backup.world);
   const importedName = selected.name.replace(/\.json$/i, '').replace(/^domik-map-.*$/i, 'Моя сохранённая карта').trim().slice(0, 60) || 'Моя сохранённая карта';
   setBusy(false);
   openForm('import', importedName, `${formatWorldDetails({ pieceCount, tileCount: 1 + (backup.world.expansions?.length || 0) })}. Карта появится отдельным миром.`);
  } catch (err) { if (request === fileRead) showError(err?.message); }
  finally { if (request === fileRead) setBusy(false); }
 });
 form.addEventListener('submit', event => {
  event.preventDefault();
  if(formMode==='unlock'){
   run(async()=>{
    const result=await online.unlock(selected,password.value);
    password.value='';
    if(result){enterWorld=result;openForm('visitor',selected.name);}
   });return;
  }
  if(formMode==='visitor'){run(()=>enterWorld(editor.value));return;}
  const name = nameInput.value.trim();
  if (!name) { nameInput.setCustomValidity('Придумай название для своего мира.'); nameInput.reportValidity(); return; }
  if (formMode === 'import' && !pendingBackup) { showError('Выбери файл карты ещё раз.'); return; }
  run(() => online ? online.create(name,password.value,formMode==='import'?pendingBackup.world:undefined,editor?.value) :
   formMode === 'import' ? onImport(name, pendingBackup.world) : onCreate(name, editor?.value));
 });
 nameInput.addEventListener('input', () => nameInput.setCustomValidity(''));
 form.addEventListener('keydown', event => { if (event.key === 'Escape' && !busy) { event.preventDefault(); closeForm(); newButton.focus(); } });
 function show() { menu.hidden = false; doc.body.classList.add('main-menu-open'); refresh(); }
 function hide() { menu.hidden = true; doc.body.classList.remove('main-menu-open'); closeForm(); }
 show();
 return { element: menu, show, hide, refresh, showError, setBusy, unlock, visit, setConnection, destroy() { fileRead++; editor?.destroy(); menu.remove(); doc.body.classList.remove('main-menu-open'); } };
}
