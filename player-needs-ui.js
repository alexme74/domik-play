import { NEEDS, createNeeds, restoreNeeds, advanceNeeds, applyNeedAction, getNeedWarnings } from './player-needs.js';

/** A small live HUD; play time is supplied by the game rather than an independent timer. */
export function createPlayerNeeds({ onNotice, storageBackend, onStorageError } = {}) {
  const storage = 'domik-player-needs-v1';
  let backend = storageBackend;
  try { if (backend === undefined) backend = globalThis.localStorage; } catch (error) { onStorageError?.(error); }
  const displayNeeds = NEEDS.map(need => need.id === 'fatigue' ? { ...need, label: 'Бодрость', emoji: '⚡' } : need);
  displayNeeds.unshift({ id: 'health', label: 'Здоровье', emoji: '❤️' });
  let health = 100;
  let needs = createNeeds(), renderElapsed = 0, saveElapsed = 0;
  try { needs = restoreNeeds(JSON.parse(backend?.getItem(storage) ?? 'null')); } catch {}
  const panel = document.createElement('aside');
  panel.id = 'player-needs';
  panel.className = 'player-needs glass-panel';
  panel.hidden = true;
  panel.setAttribute('aria-labelledby', 'player-needs-title');
  const title = document.createElement('h2');
  title.id = 'player-needs-title';
  title.className = 'needs-title';
  title.textContent = 'Мой персонаж';
  panel.append(title);
  const rows = new Map();
  for (const need of displayNeeds) {
    const row = document.createElement('div');
    row.className = 'need-row';
    row.dataset.need = need.id;
    const label = document.createElement('span');
    label.className = 'need-label';
    label.id = `need-label-${need.id}`;
    const icon = document.createElement('span');
    icon.className = 'need-icon';
    icon.textContent = need.emoji;
    icon.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span');
    name.className = 'need-name';
    name.textContent = need.label;
    label.append(icon, name);
    const value = document.createElement('span');
    value.className = 'need-value';
    const meter = document.createElement('progress');
    meter.className = 'need-meter';
    meter.max = 100;
    meter.setAttribute('aria-labelledby', label.id);
    row.append(label, value, meter);
    panel.append(row);
    rows.set(need.id, { row, value, meter });
  }
  const explanation = document.createElement('p');
  explanation.className = 'needs-explanation';
  explanation.textContent = '100% — всё в порядке';
  panel.append(explanation);
  const hint = document.createElement('p');
  hint.className = 'needs-hint';
  hint.setAttribute('aria-live', 'polite');
  panel.append(hint);
  (document.querySelector('main') || document.body).append(panel);
  let warned = new Set();

  function persist() {
    let success = true;
    try { backend.setItem(storage, JSON.stringify(needs)); } catch (error) { success = false; onStorageError?.(error); }
    saveElapsed = 0;
    return success;
  }

  function render(notify = true) {
    const warnings = getNeedWarnings(needs);
    const warningIds = new Set(warnings.map(item => item.id));
    for (const need of displayNeeds) {
      const { row, value, meter } = rows.get(need.id);
      const comfort = need.id === 'health' ? health / 100 : need.higherIsBetter ? needs[need.id] : 1 - needs[need.id];
      const percent = need.id === 'health' ? Math.ceil(health) : Math.round(comfort * 100);
      const text = `${percent}%`;
      if (value.textContent !== text) value.textContent = text;
      meter.value = percent;
      meter.setAttribute('aria-valuetext', `${need.label}: ${percent}%`);
      row.title = `${need.label}: ${percent}% · 100% — всё в порядке`;
      meter.style.setProperty('--need-color', `hsl(${(4 + comfort * 110).toFixed(1)} 48% 47%)`);
      row.dataset.warning = String(warningIds.has(need.id));
    }
    const message = warnings[0]?.message || '';
    if (hint.textContent !== message) hint.textContent = message;
    hint.hidden = !message;
    if (notify && !panel.hidden) {
      const newWarning = warnings.find(item => !warned.has(item.id));
      if (newWarning) onNotice?.(newWarning.message);
    }
    warned = warningIds;
    renderElapsed = 0;
  }

  function setVisible(playing) {
    panel.hidden = !playing;
  }

  function update(dt, { playing = false, running = false, resting = false } = {}) {
    setVisible(playing);
    if (!playing || !Number.isFinite(dt) || dt <= 0) return;
    const seconds = Math.min(dt, 60);
    needs = advanceNeeds(needs, seconds, { running, resting });
    renderElapsed += seconds;
    saveElapsed += seconds;
    if (renderElapsed >= .25) render();
    if (saveElapsed >= 5) persist();
  }

  function action(type, options) {
    needs = applyNeedAction(needs, type, options);
    persist();
    render();
    return { ...needs };
  }

  const onVisibility = () => { if (document.visibilityState === 'hidden') persist(); };
  window.addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', onVisibility);
  render(false);
  return {
    update, action, setVisible, save: persist,
    setHealth(value) {
      if (value === health) return;
      if (value < health) rows.get('health').row.animate?.(
        [{ backgroundColor: '#ff887c88', transform: 'scale(1.07)' }, { backgroundColor: 'transparent', transform: 'scale(1)' }],
        { duration: 360 }
      );
      health = value;
      render(false);
    },
    get state() { return { ...needs }; },
    dispose() {
      persist();
      window.removeEventListener('pagehide', persist);
      document.removeEventListener('visibilitychange', onVisibility);
      panel.remove();
    },
  };
}
