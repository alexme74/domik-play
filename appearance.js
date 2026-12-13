import {MIN_AGE,MAX_AGE,ageInRange,fitHair} from './character-rules.js';
export {MIN_AGE,MAX_AGE};
export const HAIR_STYLES = {
  short: 'Короткая', swept: 'Набок', curls: 'Кудри', bob: 'Каре',
  long: 'Длинные волосы', waves:'Мягкие волны', braid:'Коса с лентой',
  ponytail: 'Хвост', bun: 'Пучок', buzz: 'Ёжик', bald: 'Без волос',
};
export const EYE_SHAPES = {
  almond: 'Миндалевидный', round: 'Круглый', narrow: 'Узкий', lifted: 'Приподнятый',
};
export const HAIR_COLORS = {
  black: ['Чёрные', '#29222a'], chestnut: ['Каштановые', '#62402f'], brown: ['Русые', '#8c674e'],
  copper: ['Рыжие', '#bc542b'], blonde: ['Светлые', '#e5b467'], silver: ['Седые', '#d9d5cf'],
  rose: ['Розовые', '#d16c88'], lilac: ['Сиреневые', '#885999'], ocean: ['Синие', '#355c83'],
};
export const SKIN_TONES = {
  porcelain: ['Фарфоровый', '#ffe0cc'], light: ['Светлый', '#edc4a3'], peach: ['Персиковый', '#e8aa89'],
  honey: ['Медовый', '#cd9264'], tan: ['Загорелый', '#ac6c49'], bronze: ['Бронзовый', '#8c5036'],
  brown: ['Коричневый', '#67382a'], dark: ['Тёмный', '#47271f'],
};
export const EYE_COLORS = {
  dark: ['Тёмно-карие', '#4b2b24'], brown: ['Карие', '#8d5129'], amber: ['Янтарные', '#c28a36'],
  hazel: ['Ореховые', '#838044'], green: ['Зелёные', '#398158'], turquoise: ['Бирюзовые', '#399696'],
  blue: ['Голубые', '#5799c9'], navy: ['Синие', '#33548b'], grey: ['Серые', '#818c96'],
};
export function hairStylesFor(sex){
 return Object.fromEntries(Object.entries(HAIR_STYLES).filter(([hair])=>fitHair(hair,sex)===hair));
}
export function randomAppearance(random=Math.random) {
  const pick=options=>{const keys=Object.keys(options);return keys[Math.floor(random()*keys.length)];};
  const sex=random()<.5?'male':'female';
  return {
    sex,age:ageInRange(MIN_AGE+Math.floor(random()*(MAX_AGE-MIN_AGE+1))),
    hair:pick(hairStylesFor(sex)),hairColor:pick(HAIR_COLORS),skin:pick(SKIN_TONES),
    eyeShape:pick(EYE_SHAPES),eyeColor:pick(EYE_COLORS),
  };
}
export const DEFAULT_APPEARANCE = Object.freeze({
  sex: 'male', age: 25, hair: 'short', hairColor: 'chestnut', skin: 'light', eyeShape: 'almond', eyeColor: 'hazel',
});

export function normalizeAppearance(raw) {
  const value = { ...DEFAULT_APPEARANCE };
  if (!raw || typeof raw !== 'object') return value;
  if (raw.sex === 'female') value.sex = 'female';
  value.age=ageInRange(raw.age);
  for (const [key, options] of Object.entries({ hair: HAIR_STYLES, hairColor: HAIR_COLORS, skin: SKIN_TONES, eyeShape: EYE_SHAPES, eyeColor: EYE_COLORS })) {
    if (typeof raw[key] === 'string' && Object.hasOwn(options, raw[key])) value[key] = raw[key];
  }
  value.hair=fitHair(value.hair,value.sex);
  return value;
}
