import {hairStylesFor,EYE_SHAPES,HAIR_COLORS,SKIN_TONES,EYE_COLORS,MIN_AGE,MAX_AGE,normalizeAppearance,randomAppearance} from './appearance.js?v=grove1';
import {outfitsFor,normalizeOutfit} from './wardrobe.js?v=grove1';
import {shirtIcon} from './tailor.js?v=hood1';

const choices=options=>Object.entries(options).map(([key,label])=>`<option value="${key}">${label}</option>`).join('');
function palette(key,label,colors){
 return `<div class="palette" role="group" aria-label="${label}"><div>${label}<small></small></div><div class="swatches">${Object.entries(colors).map(([id,[name,color]])=>
  `<button type="button" data-field="${key}" data-choice="${id}" title="${name}" aria-label="${label} — ${name}" style="background:${color}"></button>`).join('')}</div></div>`;
}
function clothes(available){
 const groups=new Map();
 for(const item of available){
  if(!groups.has(item.category))groups.set(item.category,{});
  groups.get(item.category)[item.id]=item.label;
 }
 return [...groups].map(([name,items])=>`<optgroup label="${name}">${choices(items)}</optgroup>`).join('');
}

export function createCharacterEditor(form,before,{guest=false}={}){
 const appearance=normalizeAppearance();
 const stage=document.createElement('div'),fields=document.createElement('div');
 stage.className='character-stage';fields.className='character-fields';
 stage.innerHTML=`<svg class="portrait-woods" aria-hidden="true" viewBox="0 0 380 460" preserveAspectRatio="none">
 <defs><path id="pine" d="M0 0 -28 70 -19 68 -39 112 -25 110 -51 164 -4 159 -4 183 4 183 4 159 51 164 25 110 39 112 19 68 28 70Z"/></defs>
 <path d="M0 241Q92 176 208 232T380 170V460H0Z" fill="#c4d7be"/>
 <path d="M0 230Q87 270 231 204T380 197V460H0Z" fill="#aec8ac"/>
 <g fill="#8caf92"><use href="#pine" transform="translate(66 175) scale(.79)"/><use href="#pine" transform="translate(302 163) scale(.84)"/></g>
 <g fill="#68947c"><use href="#pine" transform="translate(0 94) scale(1.5)"/><use href="#pine" transform="translate(372 113) scale(1.3)"/></g>
 <path d="M0 334 Q115 291 251 329 T380 301V460H0Z" fill="#b6cc93"/>
 <path d="M0 358 Q157 421 380 335V460H0Z" fill="#9bb983"/>
 <g fill="#fff4cc"><circle cx="86" cy="360" r="3"/><circle cx="69" cy="355" r="2"/><circle cx="88" cy="386" r="2"/><circle cx="280" cy="371" r="3"/><circle cx="298" cy="380" r="2"/><circle cx="312" cy="345" r="2"/></g>
 </svg><div class="model-shadow"></div><canvas aria-label="Персонаж. Потяни, чтобы повернуть"></canvas>
 <div class="portrait-tools switch"><button type="button" data-zoom="body">В полный рост</button><button type="button" data-zoom="face">Лицо</button></div>
 <button type="button" class="turn left" aria-label="Повернуть влево">↶</button><button type="button" class="turn right" aria-label="Повернуть вправо">↷</button>`;
 fields.innerHTML=`<div class="character-pair"><div>Пол<div class="switch"><button type="button" data-field="sex" data-choice="male">Мужской</button><button type="button" data-field="sex" data-choice="female">Женский</button></div></div>
 <div><label for="age">Возраст <small>14–80</small></label><div class="stepper"><button type="button" aria-label="Младше">−</button><input id="age" type="number" inputmode="numeric" step="1" required min="${MIN_AGE}" max="${MAX_AGE}" value="${appearance.age}"><button type="button" aria-label="Старше">+</button></div></div></div>
 <div class="character-pair"><label>Причёска<select id="hair"></select></label><label>Разрез глаз<select id="eyeShape">${choices(EYE_SHAPES)}</select></label></div>
 ${palette('hairColor','Цвет волос',HAIR_COLORS)}${palette('skin','Цвет кожи',SKIN_TONES)}${palette('eyeColor','Цвет глаз',EYE_COLORS)}
 <div><label for="outfit">Одежда</label><div class="stepper"><button type="button" aria-label="Предыдущий наряд">‹</button><select id="outfit"></select><button type="button" aria-label="Следующий наряд">›</button></div></div>`;
 form.insertBefore(stage,before);form.insertBefore(fields,before);
 const age=fields.querySelector('#age'),outfit=fields.querySelector('#outfit'),canvas=stage.querySelector('canvas');
 const hair=fields.querySelector('#hair');
 const savedStyle=new Map();
 const tabs=document.createElement('div'),closet=document.createElement('div'),look=document.createElement('div');
 tabs.className='style-tabs';look.className='look-controls';closet.className='closet';
 tabs.innerHTML='<button type="button" aria-pressed="true">Внешность</button><button type="button" aria-pressed="false">Наряды</button>';
 const outfitRow=outfit.closest('.stepper').parentElement;
 outfitRow.className='outfit-row';
 look.append(...Array.from(fields.children).filter(n=>n!==outfitRow));
 closet.hidden=true;
 fields.append(tabs,look,closet,outfitRow);
 let samples=[];
 function refreshStyles(id){
  const available=outfitsFor(appearance.sex);
  hair.innerHTML=choices(hairStylesFor(appearance.sex));
  hair.value=appearance.hair;
  outfit.innerHTML=clothes(available);
  outfit.value=normalizeOutfit(id,appearance.sex);
  closet.replaceChildren();
  samples=available.map(o=>{
   const sample=document.createElement('button');sample.type='button';sample.title=o.label;sample.dataset.style=o.id;
   sample.innerHTML=shirtIcon(o);const label=document.createElement('span');label.textContent=o.label;sample.append(label);
   sample.onclick=()=>{outfit.value=o.id;outfit.onchange();};closet.append(sample);return sample;
  });
 }
 refreshStyles('fox-club');
 for(const [index,tab] of Array.from(tabs.children).entries())tab.onclick=()=>{
  for(const b of tabs.children)b.setAttribute('aria-pressed',String(b===tab));
  closet.hidden=index===0;look.hidden=index===1;portrait=false;rotation=0;render();
  if(index===1){const current=samples.find(b=>b.dataset.style===outfit.value);closet.scrollTop=Math.max(0,current.offsetTop-closet.offsetTop-6);}
 };
 let preview,portrait=false,rotation=0,drag,closed=false;
 const value=()=>({appearance:normalizeAppearance(appearance),outfit:normalizeOutfit(outfit.value,appearance.sex)});
 function render(){
  for(const b of samples)b.setAttribute('aria-pressed',String(b.dataset.style===outfit.value));
  stage.classList.toggle('portrait',portrait);
  for(const btn of stage.querySelectorAll('[data-zoom]'))btn.setAttribute('aria-pressed',String(portrait===(btn.dataset.zoom==='face')));
  for(const btn of fields.querySelectorAll('[data-choice]')){
   const active=appearance[btn.dataset.field]===btn.dataset.choice;
   btn.setAttribute('aria-pressed',String(active));
   if(active&&btn.title)btn.closest('.palette').querySelector('small').textContent=btn.title;
  }
  preview?.render({...value(),portrait,rotation});
 }
 for(const btn of stage.querySelectorAll('[data-zoom]'))btn.onclick=()=>{portrait=btn.dataset.zoom==='face';render();};
 for(const btn of fields.querySelectorAll('[data-choice]'))btn.onclick=()=>{
  if(btn.dataset.field==='sex'&&btn.dataset.choice!==appearance.sex){
   savedStyle.set(appearance.sex,{hair:appearance.hair,outfit:outfit.value});
   appearance.sex=btn.dataset.choice;
   const saved=savedStyle.get(appearance.sex);
   const female=appearance.sex==='female';
   appearance.hair=saved?.hair??(female?'waves':'short');
   refreshStyles(saved?.outfit??(female?'cherry-dress':'fox-club'));
  }else appearance[btn.dataset.field]=btn.dataset.choice;
  if(btn.dataset.field==='eyeColor'){portrait=true;rotation=0;}
  render();
 };
 const ageButtons=age.parentElement.querySelectorAll('button');
 function updateAge(){
  ageButtons[0].disabled=appearance.age===MIN_AGE;
  ageButtons[1].disabled=appearance.age===MAX_AGE;
 }
 age.oninput=()=>{
  if(age.validity.valid){appearance.age=age.valueAsNumber;updateAge();render();}
  else for(const btn of ageButtons)btn.disabled=false;
 };
 age.onchange=age.onblur=()=>{
  if(!age.validity.valid){
   age.value=Number.isFinite(age.valueAsNumber)?normalizeAppearance({age:age.valueAsNumber}).age:appearance.age;
   age.oninput();
  }
 };
 updateAge();
 for(const key of ['hair','eyeShape']){
  const select=fields.querySelector('#'+key);
  select.onchange=()=>{appearance[key]=select.value;portrait=true;rotation=0;render();};
 }
 outfit.onchange=()=>{portrait=false;rotation=0;render();};
 for(const [i,btn] of fields.querySelectorAll('.stepper button').entries()){
  btn.onclick=()=>{
   const delta=i%2?1:-1;
   if(i<2){age.value=Math.min(MAX_AGE,Math.max(MIN_AGE,appearance.age+delta));age.oninput();}
   else{outfit.selectedIndex=(outfit.selectedIndex+delta+outfit.options.length)%outfit.options.length;outfit.onchange();}
  };
 }
 for(const btn of stage.querySelectorAll('.turn'))btn.onclick=()=>{rotation+=(btn.classList.contains('left')?-1:1)*Math.PI/4;render();};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,rotation};};
 canvas.onpointermove=e=>{if(drag){rotation=drag.rotation+(e.clientX-drag.x)*.016;render();}};
 canvas.onlostpointercapture=()=>{drag=null;};
 if(guest){
  const shuffle=document.createElement('button');
  shuffle.type='button';shuffle.className='random-visitor';
  shuffle.innerHTML='<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8 8h.1M12 12h.1M16 16h.1M16 8h.1M8 16h.1" stroke-width="2.7"/></svg>Другой персонаж';
  stage.append(shuffle);
  shuffle.onclick=()=>{
   Object.assign(appearance,randomAppearance());
   savedStyle.clear();refreshStyles('fox-club');
   age.value=appearance.age;updateAge();
   for(const key of ['hair','eyeShape'])fields.querySelector('#'+key).value=appearance[key];
   outfit.selectedIndex=Math.floor(Math.random()*outfit.options.length);
   portrait=false;rotation=0;render();
  };
  shuffle.onclick();
 }
 render();
 import('./character-preview.js?v=lifeart1').then(({createCharacterPreview})=>{
  if(closed)return;
  preview=createCharacterPreview(canvas);render();
 }).catch(()=>{if(!closed){const note=document.createElement('span');note.textContent='Для просмотра нужен WebGL';stage.append(note);}});
 return {get value(){return value();},destroy(){closed=true;preview?.destroy();stage.remove();fields.remove();}};
}
