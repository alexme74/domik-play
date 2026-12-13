import {fitOutfit} from './character-rules.js';
export const DEFAULT_OUTFIT='forest-explorer';
// Saved games keep an id, not a mutable copy of these visual definitions.
const presets=[
 ['fox-club','Хитрый лис','Зверята','#ff8541','#30637b','#f97935','hoodie','#f57231','beanie','sneakers',{accent:'#fff0c9',mascot:'fox'}],
 ['panda-club','Панда','Зверята','#f6f4e7','#283b51','#283b51','hoodie','#faf5e5','beanie','sneakers',{accent:'#354557',mascot:'panda'}],
 ['bunny-club','Зайка','Зверята','#b9a3f6','#66539f','#feefeb','hoodie','#b79af6','beanie','sneakers',{accent:'#ffd9e3',mascot:'bunny'}],
 ['frog-club','Лягушонок','Зверята','#aadb4f','#25645f','#fcd055','coat','#a6d841','beanie','boots',{accent:'#fbffba',mascot:'frog'}],
 ['bear-club','Медвежонок','Зверята','#fdba5c','#765540','#fcf1cf','hoodie','#cb8352','beanie','boots',{accent:'#96532f',mascot:'bear'}],
 ['space-crew','Космический клуб','Приключения','#5447a4','#2b326b','#58e0de','hoodie','#5475d2','cap','sneakers',{accent:'#65e9ec',motif:'planet'}],
 ['sun-daisy','Ромашки','Приключения','#3abcb6','#157a92','#ffcb51','dress','#f7cf73','wide','slippers',{accent:'#ffcb51',motif:'flower'}],
 ['iris-dress','Лунный ирис','Нарядное','#8067c3','#6753a8','#644b95','dress',null,null,'slippers',{accent:'#ffe2a3',motif:'planet'}],
 ['cherry-dress','Сакура','Нарядное','#e66c8c','#923c64','#bf435a','dress',null,null,'slippers',{accent:'#ffedc7',motif:'flower'}],
 ['thunder-club','Молния','Приключения','#2c6ed4','#142c65','#fc6b49','sport','#ec4d41','cap','sneakers',{accent:'#ffce4a',motif:'bolt',shorts:true}],
 ['coral-trail','Коралловый поход','Приключения','#f75167','#3c5374','#855433','jacket','#ffbd42','cap','boots',{accent:'#ffcc62',backpack:true}],
 ['rainbow-day','Радуга','Приключения','#57c7e1','#375c91','#fef2da','tee',null,null,'sneakers',{accent:'#fa8798',motif:'rainbow'}],
 ['forest-explorer','Лесной исследователь','На прогулку','#db9950','#3c5c56','#e9d9bd','jacket','#648375','cap','boots',{backpack:true}],
 ['pine-ranger','Лесничий','На прогулку','#668267','#6e604b','#644c3f','jacket','#aa9069','wide','boots',{backpack:true}],
 ['rainy-day','Жёлтый дождевик','На прогулку','#e7bc4e','#4b657b','#547164','coat','#e7bc4e','beanie','boots'],
 ['autumn-coat','Осеннее пальто','На прогулку','#ad714e','#383f51','#6b4938','coat','#c9a88a','beanie','boots'],
 ['winter-walk','Зимняя прогулка','На прогулку','#7b9dac','#4c6074','#e9e0cc','coat','#ecd8b2','beanie','boots',{scarf:'#d47e67'}],
 ['berry-hike','За ягодами','На прогулку','#b76a85','#6f815e','#b9a27b','hoodie','#d3ac87','cap','boots',{backpack:true}],
 ['cream-knit','Молочный свитер','На каждый день','#eee1bf','#5a7894','#c79b72','sweater'],
 ['sea-stripes','Полосатая тельняшка','На каждый день','#e6e3cc','#45627e','#d9e6de','stripes',null,null,'sneakers',{accent:'#517c94'}],
 ['mint-hoodie','Мятное худи','На каждый день','#2bbda1','#395277','#fff0c9','hoodie',null,null,'sneakers',{accent:'#ffcc5f',motif:'mountain'}],
 ['plum-hoodie','Сливовое худи','На каждый день','#987494','#424b64','#dfb99e','hoodie','#8d6d86','cap'],
 ['denim-overalls','Джинсовый комбинезон','На каждый день','#e8bb81','#587c9b','#a47759','overalls',null,null,'boots'],
 ['red-tee','Красная футболка','На каждый день','#c96959','#6b807b','#e6e0c9','tee'],
 ['morning-run','Утренняя пробежка','Спорт','#75a9c7','#3b536e','#e4edcf','sport','#416985','cap','sneakers',{shorts:true}],
 ['orange-team','Оранжевая команда','Спорт','#e69b51','#485364','#e8d3b5','sport',null,null,'sneakers',{shorts:true}],
 ['lavender-fit','Лавандовый спорт','Спорт','#ae93c4','#725a87','#f2e5dc','sport'],
 ['green-court','Зелёный корт','Спорт','#77a475','#e4dcc2','#ecede1','tee','#e4dcc2','cap','sneakers',{shorts:true}],
 ['night-run','Ночная пробежка','Спорт','#4a5e6c','#373f49','#b5ca79','sport',null,null,'sneakers',{accent:'#c2d283'}],
 ['blue-pajamas','Голубая пижама','Для дома','#8eb7d1','#7ea6c4','#e7d6b2','pajamas',null,null,'slippers'],
 ['pink-pajamas','Розовая пижама','Для дома','#dca7ae','#ca929d','#eddfcb','pajamas',null,null,'slippers'],
 ['cozy-robe','Мягкий халат','Для дома','#d7be9e','#c1a88c','#9e7b65','coat',null,null,'slippers'],
 ['sunny-home','Солнечное утро','Для дома','#efcd80','#a9b8a0','#c88b70','tee',null,null,'slippers',{shorts:true}],
 ['night-sky','Звёздная пижама','Для дома','#596d9a','#4c5d87','#d2be91','pajamas',null,null,'slippers',{accent:'#ead29a'}],
 ['garden-dress','Платье «Летний сад»','Нарядное','#9cb57f','#9cb57f','#c99a75','dress','#ead4aa','wide','slippers'],
 ['berry-dress','Ягодное платье','Нарядное','#ba6d8a','#ba6d8a','#684b59','dress',null,null,'slippers'],
 ['blue-suit','Синий костюм','Нарядное','#516e91','#465d7b','#493f3a','suit',null,null,'boots'],
 ['warm-cardigan','Кардиган с бабочкой','Нарядное','#bd9b6c','#5b5552','#694c3b','suit',null,null,'boots',{accent:'#84698f'}],
 ['party-dress','Праздничное платье','Нарядное','#d6976d','#d6976d','#e6cfaa','dress',null,null,'slippers',{accent:'#f3d8a0'}],
 ['workshop','Мастерская','Особенное','#a1afa9','#bd895c','#675342','overalls','#ba8756','cap','boots'],
 ['beekeeper','Медовый день','Особенное','#e4d7ae','#c2af7c','#8a7152','jacket','#d8c69e','wide','boots'],
 ['stargazer','Наблюдатель звёзд','Особенное','#6a6798','#454a75','#bfa78d','coat','#7c78aa','beanie','boots',{scarf:'#d9ba78'}],
 ['bookworm','Любитель книг','Особенное','#b7886e','#667463','#795c48','sweater',null,null,'slippers',{scarf:'#98b8ad'}],
 ['forest-festival','Лесной праздник','Особенное','#65a392','#427e77','#f0d8b0','stripes','#dba764','wide','boots',{accent:'#ead094'}]
];
export const OUTFITS=Object.freeze(presets.map(([id,label,category,top,bottom,shoes,style,hat=null,hatStyle=null,shoeStyle='sneakers',extra={}])=>Object.freeze({id,label,category,top,bottom,shoes,style,hat,hatStyle,shoeStyle,...extra})));
const byId=new Map(OUTFITS.map(outfit=>[outfit.id,outfit]));
export function outfitsFor(sex){return OUTFITS.filter(o=>fitOutfit(o.id,sex)===o.id);}
export function normalizeOutfit(id,sex){return byId.has(id)?fitOutfit(id,sex):DEFAULT_OUTFIT;}
export function getOutfit(id,sex){return byId.get(normalizeOutfit(id,sex));}
