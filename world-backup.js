import { validateState, countPieces } from './model.js?v=ride2';

export const MAX_BACKUP_BYTES = 32 * 1024 * 1024;
const WORLD_ARRAYS = ['floors', 'walls', 'furniture', 'expansions', 'nature', 'removedNature', 'paths', 'trails'];
const clone = value => JSON.parse(JSON.stringify(value));

/** A portable map, independent of the browser and its local save. */
export function makeWorldBackup(rawWorld, savedAt = new Date()) {
 const world = validateState(rawWorld), date = new Date(savedAt);
 if (!world || !Number.isFinite(date.getTime())) throw new Error('Не удалось прочитать текущую карту.');
 return { format: 'domik-map', version: 1, savedAt: date.toISOString(), world: clone(world) };
}

/** Reject incompatible imports instead of silently losing unsupported objects. */
export function parseWorldBackup(text) {
 if (typeof text !== 'string' || new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) throw new Error('Файл карты слишком большой. Максимум — 32 МБ.');
 let backup;
 try { backup = JSON.parse(text); } catch { throw new Error('Не удалось прочитать файл JSON.'); }
 if (backup?.format !== 'domik-map' || backup.version !== 1) throw new Error('Выбери резервную копию карты из игры «Домик».');
 const source = backup.world, world = validateState(source);
 if (!world) throw new Error('Карта повреждена или несовместима с этой версией игры.');
 for (const key of WORLD_ARRAYS) {
  if (source[key] !== undefined && (!Array.isArray(source[key]) || source[key].length !== (world[key]?.length || 0))) {
   throw new Error('Карта содержит повреждённые или неподдерживаемые объекты.');
  }
 }
 const date = new Date(backup.savedAt);
 if (typeof backup.savedAt !== 'string' || !Number.isFinite(date.getTime())) throw new Error('В резервной копии нет даты сохранения.');
 return { format: 'domik-map', version: 1, savedAt: date.toISOString(), world: clone(world) };
}

export function worldBackupSummary(backup) {
 const world = backup.world;
 const pieces = countPieces(world);
 return `${pieces.toLocaleString('ru-RU')} деталей · ${(1 + (world.expansions?.length || 0)).toLocaleString('ru-RU')} участков · ${new Date(backup.savedAt).toLocaleString('ru-RU')}`;
}

export function worldBackupFilename(backup) {
 const pieces = countPieces(backup.world);
 return `domik-map-${backup.savedAt.replace(/:/g, '-').replace(/\.\d{3}Z$/, 'Z')}-${pieces}.json`;
}

/** The export shown in the dialog is exactly the export downloaded. */
export function createWorldBackup({ parent, getWorld, onRestore, onNotice = () => {}, onOpen = () => {}, iconOnly = false, allowImport = true }) {
 const document = parent.ownerDocument;
 const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
 };
 const button = element('button', 'world-backup-button', 'Сохранить карту');
 button.type = 'button'; button.id = 'save-world-backup'; parent.append(button);
 if(iconOnly){
  button.textContent='';button.classList.add('icon-only','icon-button');button.title='Сохранить мир';button.setAttribute('aria-label','Сохранить мир');
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M5 3h12l4 4v14H3V3h2Zm2 0v6h10V3M7 21v-8h10v8M14 5v2');icon.append(path);button.append(icon);
 }
 const dialog = element('dialog', 'dialog world-backup-dialog');
 dialog.id = 'world-backup-dialog'; dialog.setAttribute('aria-labelledby', 'world-backup-title');
 const closeButton = element('button', 'dialog-close icon-button', '×');
 closeButton.type = 'button'; closeButton.setAttribute('aria-label', 'Закрыть сохранение карты');
 const title = element('h2', '', 'Твоя карта'); title.id = 'world-backup-title';
 const description = element('p', 'world-backup-description', 'Карта сохраняется в этом браузере автоматически. Скачай отдельную копию, чтобы сохранить её у себя или перенести в другой браузер.');
 const summary = element('p', 'world-backup-summary'); summary.id = 'world-backup-summary';
 const download = element('button', 'primary-button', 'Скачать карту (.json)'); download.type = 'button'; download.id = 'download-world-backup';
 const details = element('details', 'world-backup-data');
 details.append(element('summary', '', 'Данные резервной копии'));
 const textArea = element('textarea', 'world-backup-json');
 textArea.id = 'world-backup-json'; textArea.readOnly = true; textArea.spellcheck = false; textArea.setAttribute('aria-label', 'Данные резервной копии карты');
 details.append(textArea);
 const importSection = element('section', 'world-backup-import');
 importSection.append(element('h3', '', 'Восстановить карту'));
 importSection.append(element('p', '', 'Выбери ранее сохранённый файл. Текущая карта будет заменена только после нажатия «Восстановить». Отмена — Ctrl+Z.'));
 const file = element('input'); file.type = 'file'; file.accept = '.json,application/json'; file.id = 'world-backup-file'; file.setAttribute('aria-label', 'Выбрать файл карты');
 const importSummary = element('p', 'world-backup-import-summary'); importSummary.hidden = true;
 const error = element('p', 'world-backup-error'); error.hidden = true; error.setAttribute('role', 'status');
 const restore = element('button', 'secondary-button', 'Восстановить'); restore.type = 'button'; restore.disabled = true; restore.id = 'restore-world-backup';
 importSection.append(file, importSummary, error, restore);
 const closeFooter = element('button', 'secondary-button world-backup-close', 'Закрыть'); closeFooter.type = 'button';
 dialog.append(closeButton, element('span', 'eyebrow', 'РЕЗЕРВНАЯ КОПИЯ'), title, description, summary, download, details);
 if(allowImport)dialog.append(importSection);
 dialog.append(closeFooter);
 document.body.append(dialog);
 let currentBackup = null, pendingBackup = null, fileRead = 0;
 function showError(message) { error.textContent = message; error.hidden = false; }
 function close() { fileRead++; pendingBackup = null; if (dialog.open) dialog.close(); }
 function open() {
  onOpen();
  try { currentBackup = makeWorldBackup(getWorld()); } catch (err) { onNotice(err.message); return false; }
  summary.textContent = worldBackupSummary(currentBackup); textArea.value = JSON.stringify(currentBackup, null, 2);
  fileRead++; file.value = ''; pendingBackup = null; restore.disabled = true; importSummary.hidden = true; error.hidden = true; details.open = false;
  if (!dialog.open) dialog.showModal();
  return true;
 }
 button.addEventListener('click', open);
 closeButton.addEventListener('click', close); closeFooter.addEventListener('click', close);
 dialog.addEventListener('close', () => { fileRead++; pendingBackup = null; });
 download.addEventListener('click', () => {
  if (!currentBackup) return;
  const url = URL.createObjectURL(new Blob([textArea.value], { type: 'application/json' }));
  const anchor = element('a'); anchor.href = url; anchor.download = worldBackupFilename(currentBackup); document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  onNotice('Копия карты подготовлена для скачивания.');
 });
 file.addEventListener('change', async () => {
  const request = ++fileRead, selected = file.files?.[0];
  pendingBackup = null; restore.disabled = true; importSummary.hidden = true; error.hidden = true;
  if (!selected) return;
  try {
   if (selected.size > MAX_BACKUP_BYTES) throw new Error('Файл карты слишком большой. Максимум — 32 МБ.');
   const backup = parseWorldBackup(await selected.text());
   if (request !== fileRead) return;
   pendingBackup = backup; importSummary.textContent = worldBackupSummary(backup); importSummary.hidden = false; restore.disabled = false;
  } catch (err) { if (request === fileRead) showError(err.message); }
 });
 restore.addEventListener('click', () => {
  if (!pendingBackup) return;
  try {
   if (onRestore(clone(pendingBackup.world)) === false) { showError('Не удалось восстановить карту. Текущая карта сохранена.'); return; }
   close(); onNotice('Карта восстановлена. Ctrl+Z вернёт предыдущую карту.');
  } catch { showError('Не удалось восстановить карту. Попробуй другой файл.'); }
 });
 return { button, dialog, open, close, get active() { return dialog.open; }, destroy() { close(); button.remove(); dialog.remove(); } };
}
