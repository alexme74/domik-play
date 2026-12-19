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
 stage.innerHTML=`<svg class="portrait-woods" aria-hidden="true" viewBox="0 0 400 580" preserveAspectRatio="none">
 <defs>
  <linearGradient id="sunny-grass" x2="0" y2="1"><stop stop-color="#f5ea8c"/><stop offset=".47" stop-color="#b3d969"/><stop offset="1" stop-color="#6cb570"/></linearGradient>
  <linearGradient id="spruce" x2=".94" y2=".39"><stop stop-color="#12605d"/><stop offset=".73" stop-color="#248165"/><stop offset="1" stop-color="#7dbb70"/></linearGradient>
  <g id="pine"><path d="M-3 113V77H3V115Z"/><path d="M0 0Q-3 12 -10 25L-7 23L-15 36L-9 34Q-12 40 -21 48L-13 47L-25 64L-16 62Q-22 75 -31 79L-20 78Q-24 88 -35 96Q-22 97 -15 94L-19 99Q-4 95 0 96Q6 100 18 99L14 95Q23 99 35 96Q21 83 20 78L29 81Q20 71 15 61L25 65Q15 52 14 47L22 49L9 35L15 36L7 22L10 23Z"/></g>
  <g id="firs"><use href="#pine" transform="translate(30 13) scale(.6)"/><use href="#pine" transform="translate(0 2) scale(.82)"/><use href="#pine" transform="translate(59 -13) scale(.94)"/><use href="#pine" transform="translate(96 23) scale(.54)"/></g>
  <g id="bloom"><path d="M0 1V13L-5 8M0 10L4 6" fill="none" stroke="#569957" stroke-width="1.4"/><g fill="#fffbe6"><ellipse rx="2.2" ry="5.5" transform="rotate(-55)"/><ellipse rx="2.2" ry="5.5" transform="rotate(55)"/><ellipse rx="2" ry="5"/></g><circle r="2.35" fill="#f8b334"/></g>
  <g id="wildflowers"><use href="#bloom"/><use href="#bloom" transform="translate(9 7) scale(.75)"/><use href="#bloom" transform="translate(26 -13) scale(.64)"/><use href="#bloom" transform="translate(38 5) scale(.89)"/><path fill="#ffdf61" d="M-7 0a3 3 0 1 0 .1 0M23 5a3 3 0 1 0 .1 0M6 -15a2 2 0 1 0 .1 0"/></g>
 </defs>
 <path fill="#fffce8" opacity=".81" d="M-1 143q19-23 46-13Q70 88 101 128q16-4 32 10q9-2 23 5ZM224 191q17-12 40-6q26-28 50-6q27-8 50 8l37 4Z"/>
 <path fill="#badbd0" d="m0 228 36-26 32 21 45-45 43 49 15-19 67 81 65-75 25 27 68-74 4 220H0Z"/>
 <path fill="#fdf7dc" d="m83 209 30-31 33 38-23-12-11 8-8-11ZM282 239l21-25 20 22-18-8-7 6-3-4Z"/>
 <path fill="#92c7b5" d="M0 246Q54 200 135 276T400 248V440H0Z"/>
 <g fill="#7abaaa"><use href="#firs" transform="translate(68 246) scale(.95)"/><use href="#firs" transform="translate(164 255) scale(1.1)"/><use href="#firs" transform="translate(278 222) scale(1.22)"/></g>
 <path d="M0 288Q92 260 195 322T400 245V446H0Z" fill="#63ae8e"/>
 <g fill="#429580"><use href="#firs" transform="translate(-19 247) scale(1.51)"/><use href="#firs" transform="translate(288 252) scale(1.46)"/></g>
 <path d="M0 320Q76 334 201 370Q338 317 400 313V580H0Z" fill="#a3ce75"/>
 <g fill="url(#spruce)"><use href="#pine" transform="translate(38 184) scale(1.52 1.99)"/><use href="#pine" transform="translate(-12 132) scale(2.19 2.69)"/><use href="#pine" transform="translate(369 189) scale(-1.45 1.94)"/><use href="#pine" transform="translate(400 146) scale(-2.32 2.61)"/></g>
 <path d="M0 374Q56 354 187 396T400 351V580H0Z" fill="#74b95d"/>
 <path d="M0 428Q131 398 195 399Q338 368 400 407V580H0Z" fill="url(#sunny-grass)"/>
 <path d="M0 485Q55 423 252 447Q361 448 400 495Q323 463 230 469T0 485Z" fill="#fff5a4" opacity=".37"/>
 <g fill="#fff7bf"><path d="M0 532Q52 480 169 478Q314 466 400 523Q298 487 199 498T0 532Z" opacity=".34"/><circle cx="73" cy="311" r="2.4"/><circle cx="324" cy="353" r="2"/><circle cx="45" cy="363" r="2.2"/><circle cx="102" cy="411" r="2"/><circle cx="70" cy="288" r="1.8"/></g>
 <use href="#wildflowers" transform="translate(15 465)"/><use href="#wildflowers" transform="translate(314 490) scale(1.27)"/><use href="#wildflowers" transform="translate(354 445) scale(.73)"/><use href="#wildflowers" transform="translate(74 526) scale(1.32)"/><use href="#wildflowers" transform="translate(97 435) scale(.66)"/>
 <path d="M0 493Q32 534 83 544Q174 590 326 553Q388 524 400 517V580H0Z" fill="#459968" opacity=".7"/>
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
 let preview,portrait=false,rotation=0,drag,closed=false,speed=0;
 const movement=document.createElement('div');
 movement.className='motion-demo switch';
 movement.setAttribute('role','group');movement.setAttribute('aria-label','Движение персонажа');
 for(const [label,pace] of [['Стойка',0],['Шаг',2.6],['Бег',5.2]]){
  const btn=document.createElement('button');
  btn.type='button';btn.textContent=label;btn.dataset.pace=pace;
  btn.onclick=()=>{
   if(!speed&&pace&&Math.abs(rotation)<.18)rotation=-.83;
   speed=pace;render();
  };
  movement.append(btn);
 }
 if(!guest)stage.append(movement);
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
  movement.hidden=portrait;
  for(const btn of movement.children)btn.setAttribute('aria-pressed',String(Number(btn.dataset.pace)===speed));
  preview?.render({...value(),portrait,rotation,speed:portrait?0:speed});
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
 import('./character-preview.js?v=glade2').then(({createCharacterPreview})=>{
  if(closed)return;
  preview=createCharacterPreview(canvas);render();
 }).catch(()=>{if(!closed){const note=document.createElement('span');note.textContent='Для просмотра нужен WebGL';stage.append(note);}});
 return {get value(){return value();},destroy(){closed=true;preview?.destroy();stage.remove();fields.remove();}};
}
