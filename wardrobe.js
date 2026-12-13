export const DEFAULT_OUTFIT='forest-explorer';
// Saved games keep an id, not a mutable copy of these visual definitions.
const presets=[
 ['forest-explorer','Лесной исследователь','На прогулку','#db9950','#3c5c56','#e9d9bd','jacket','#648375','cap','boots',{backpack:true}],
 ['pine-ranger','Лесничий','На прогулку','#668267','#6e604b','#644c3f','jacket','#aa9069','wide','boots',{backpack:true}],
 ['rainy-day','Жёлтый дождевик','На прогулку','#e7bc4e','#4b657b','#547164','coat','#e7bc4e','beanie','boots'],
 ['autumn-coat','Осеннее пальто','На прогулку','#ad714e','#383f51','#6b4938','coat','#c9a88a','beanie','boots'],
 ['winter-walk','Зимняя прогулка','На прогулку','#7b9dac','#4c6074','#e9e0cc','coat','#ecd8b2','beanie','boots',{scarf:'#d47e67'}],
 ['berry-hike','За ягодами','На прогулку','#b76a85','#6f815e','#b9a27b','hoodie','#d3ac87','cap','boots',{backpack:true}],
 ['cream-knit','Молочный свитер','На каждый день','#eee1bf','#5a7894','#c79b72','sweater'],
 ['sea-stripes','Полосатая тельняшка','На каждый день','#e6e3cc','#45627e','#d9e6de','stripes',null,null,'sneakers',{accent:'#517c94'}],
 ['mint-hoodie','Мятное худи','На каждый день','#83b8a7','#575c6a','#f2e8d2','hoodie'],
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
export function normalizeOutfit(id){return byId.has(id)?id:DEFAULT_OUTFIT;}
export function getOutfit(id){return byId.get(normalizeOutfit(id));}
