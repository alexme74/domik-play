/** Player needs use values from 0 to 1; this module has no clock or storage side effects. */
export const NEEDS = Object.freeze([
  Object.freeze({ id: 'satiety', label: 'Сытость', emoji: '🍽️', higherIsBetter: true }),
  Object.freeze({ id: 'joy', label: 'Радость', emoji: '😊', higherIsBetter: true }),
  Object.freeze({ id: 'fatigue', label: 'Усталость', emoji: '😴', higherIsBetter: false }),
  Object.freeze({ id: 'bladder', label: 'Туалет', emoji: '🚽', higherIsBetter: false }),
]);

const DEFAULT_NEEDS = Object.freeze({ satiety: .82, joy: .76, fatigue: .18, bladder: .12 });
const FOOD_SATIETY = Object.freeze({ hotdog: .35, steak: .48, sausage: .30, sausages: .32, apple: .16, sandwich: .28, carrot: .12 });
const WARNING_TEXT = Object.freeze({
  satiety: 'Персонаж проголодался — возьмите еду из холодильника.',
  joy: 'Персонаж скучает — поиграйте, почитайте или погладьте питомца.',
  fatigue: 'Персонаж устал — отдохните или поспите в кровати.',
  bladder: 'Персонажу нужно в туалет.',
});
const clamp = value => Math.max(0, Math.min(1, value));

export function createNeeds() {
  return { ...DEFAULT_NEEDS };
}

/** Old or partial saves keep sensible defaults; invalid numbers never propagate into play. */
export function restoreNeeds(raw) {
  return Object.fromEntries(NEEDS.map(({ id }) => [
    id, Number.isFinite(raw?.[id]) ? clamp(raw[id]) : DEFAULT_NEEDS[id],
  ]));
}

/** dt is elapsed play time in seconds. The caller pauses these ticks outside play mode. */
export function advanceNeeds(needs, dt, { running = false, resting = false } = {}) {
  const next = restoreNeeds(needs);
  if (!Number.isFinite(dt) || dt <= 0) return next;
  // A suspended tab must not apply hours of accumulated frame time in one update.
  const seconds = Math.min(dt, 60);
  next.satiety = clamp(next.satiety - seconds / 600);
  next.joy = clamp(next.joy - seconds / 800);
  next.fatigue = clamp(next.fatigue + seconds * (resting ? -1 / 600 : (running ? 1.7 : 1) / 900));
  next.bladder = clamp(next.bladder + seconds / 480);
  return next;
}

/** Apply an action after it succeeds; unknown foods and actions grant no benefit. */
export function applyNeedAction(needs, action, { foodId } = {}) {
  const next = restoreNeeds(needs);
  if (action === 'eat' && Object.hasOwn(FOOD_SATIETY, foodId)) {
    next.satiety += FOOD_SATIETY[foodId];
  } else if (action === 'drink') {
    if (foodId === 'cola' || foodId === 'sprite') {
      next.satiety += .10;
      next.joy += .06;
      next.bladder += .16;
    } else if (foodId === 'milk') {
      next.satiety += .20;
      next.bladder += .12;
    }
  } else if (action === 'sleep') {
    next.fatigue = 0;
    next.joy += .12;
  } else if (action === 'toilet') {
    next.bladder = 0;
  } else if (action === 'play') {
    next.joy += .25;
  } else if (action === 'pet') {
    next.joy += .12;
  } else if (action === 'read') {
    next.joy += .10;
  }
  return restoreNeeds(next);
}

/** Warnings are informative only; needs never cause damage or death. */
export function getNeedWarnings(needs) {
  const values = restoreNeeds(needs);
  return NEEDS.filter(({ id, higherIsBetter }) => higherIsBetter ? values[id] <= .2 : values[id] >= .8)
    .map(({ id }) => ({ id, message: WARNING_TEXT[id] }));
}
