import {isPlane,topSpeed} from './buggy.js?v=giants1';

const paths={
 chute:'M2 11A10 9 0 0 1 22 11Q20 9 17 11Q12 8 7 11Q4 9 2 11ZM7 11Q7 4 12 2Q17 4 17 11M2 11L11 19M22 11L13 19M7 11L11 19M17 11L13 19M11 18H13V22H11Z',
 lights:'M13 5C3 4 3 20 13 19C17 18 17 6 13 5ZM18 7L23 5M18 12L23 10M18 17L23 15',
 horn:'M3 9H8L15 5V19L8 15H3ZM6 15L8 21H11L10 16M19 8Q23 12 19 16M17 10Q19 12 17 14',
 sound:'M3 9H7L13 4V20L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18',
 flight:'M12 2L14 4V9L22 14V16L14 14V18L17 21V22L12 21L7 22V21L10 18V14L2 16V14L10 9V4Z',
 brake:'M12 4A8 8 0 1 0 12 20A8 8 0 1 0 12 4M10 9V15M14 9V15',
 exit:'M10 4H4V20H10M9 12H22M17 7L22 12L17 17'
};
const svg=key=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
export function createInstruments(parent,driving,exit,chute){
 const board=document.createElement('section');board.className='dashboard';board.hidden=true;
 board.setAttribute('aria-label','Приборная панель');
 board.innerHTML=`<div class="meters"><div class="speed-dial" aria-label="Скорость"><svg viewBox="0 0 94 74" fill="none"><path d="M13 63A39 39 0 1 1 81 63" stroke="#487073"/><path class="speed-fill" pathLength="100" d="M13 63A39 39 0 1 1 81 63" stroke="#73f5bf"/></svg><strong>0</strong><small>км/ч</small></div>
 <div class="telemetry"><b></b><span>Ускорение</span><strong>0,0 м/с²</strong><i><em></em></i></div></div>
 <div class="dashboard-keys"></div>`;
 parent.append(board);
 const find=q=>board.querySelector(q);
 const speed=find('.speed-dial strong'),fill=find('.speed-fill'),label=find('.telemetry b'),a=find('.telemetry strong'),bar=find('em');
 const pointer=document.createElement('div');
 pointer.className='steer-position';pointer.setAttribute('aria-hidden','true');
 find('.speed-dial').append(pointer);
 const controls={};
 let brake=false,sound=true,lastSpeed=-1;
 const battery=document.createElement('div');battery.className='power-meter';
 battery.innerHTML='<span class="charge"></span><span class="station"></span>';
 find('.telemetry').append(battery);
 const charge=find('.charge'),station=find('.station');
 const entries=[['lights','Фары','B'],['horn','Сигнал','H'],['flight','Взлёт','Q'],['brake','Тормоз','Пробел'],['sound','Звук','M'],['exit','Выйти','E'],['chute','Парашют','J']];
 for(const [key,name,hotkey] of entries){
  const btn=document.createElement('button');btn.type='button';btn.title=name+' · '+hotkey;
  btn.setAttribute('aria-label',name);btn.innerHTML=svg(key)+'<span>'+name+'</span>';btn.className='motor-'+key;
  if(key==='brake'){
   btn.onpointerdown=e=>{brake=true;btn.setPointerCapture(e.pointerId);};
   btn.onpointercancel=btn.onlostpointercapture=btn.onpointerup=()=>brake=false;
   btn.onkeydown=e=>{if(e.key==='Enter')brake=true;};btn.onkeyup=()=>brake=false;
  }else btn.onclick=()=>command(key);
  controls[key]=btn;find('.dashboard-keys').append(btn);
 }
 function command(key){
  if(!driving.car)return;
  if(key==='chute')return chute?.();
  if(key==='exit')return exit();
  if(key==='sound'){
   sound=driving.action(key);
   controls.sound.querySelector('span').textContent=sound?'Звук':'Тихо';
  }else driving.action(key);
  update();
 }
 function update(steering=0){
  const car=driving.car;
  if(!car){board.hidden=true;brake=false;return;}
  const plane=isPlane(car.type),passenger=driving.passenger;
  controls.chute.hidden=!plane||car.phase!=='flight'||car.altitude<5;
  controls.exit.hidden=plane&&!!(car.altitude||car.route||car.phase==='rollout');
  battery.hidden=plane;
  if(!plane){
   const amount=Math.ceil(car.battery);
   const value='⚡ '+amount+'%';
   if(charge.textContent!==value)charge.textContent=value;
   charge.style.color=amount<16?'#ff998a':amount<35?'#ffdf8a':'#83ffd4';
   const dir=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(car.direction*4/Math.PI)%8+8)%8];
   const hint=car.charging||passenger?'':car.station<=4.3?(Math.abs(car.speed)<.08?'Готово':amount<100?'Стоп':'') :
    Number.isFinite(car.station)?dir+' '+Math.ceil(car.station)+' м':'';
   if(station.textContent!==hint)station.textContent=hint;
  }
  pointer.hidden=passenger;
  pointer.style.setProperty('--steering',String(steering));
  board.hidden=false;
  const kmh=Math.round(Math.abs(car.speed)*3.6),acc=car.acceleration||0;
  if(kmh!==lastSpeed){
   lastSpeed=kmh;speed.textContent=String(kmh);
   fill.style.strokeDasharray=Math.min(100,Math.abs(car.speed)*100/topSpeed(car.type))+' 100';
  }
  const status=plane&&car.altitude?'Высота '+car.altitude.toFixed(1).replace('.',',')+' м':passenger?'Пассажир':car.speed<-.05?'Задний ход':plane?'Пилот':!car.battery?'Резерв':car.charging?'Зарядка':'За рулём';
  if(label.textContent!==status)label.textContent=status;
  const text=(acc>.05?'+':'')+(Math.abs(acc)<.05?0:acc).toFixed(1).replace('.',',')+' м/с²';
  if(a.textContent!==text){
   a.textContent=text;bar.style.width=Math.min(50,Math.abs(acc)*4.5)+'%';
   bar.style.left=acc<0?'auto':'50%';bar.style.right=acc<0?'50%':'auto';bar.style.background=acc<0?'#ff967e':'#77f9b6';
  }
  for(const name of ['horn','lights','brake','flight'])controls[name].hidden=passenger||name==='flight'&&!plane;
  controls.lights.setAttribute('aria-pressed',String(!!car.lights));
  controls.sound.setAttribute('aria-pressed',String(sound));
  if(plane){
   const emergency=car.altitude&&driving.noHangar&&!car.route;
   controls.flight.disabled=!!car.route;
   const title=car.phase==='rollout'?'В ангар':emergency?'Прыжок':car.altitude?'Посадка':car.phase==='launch'?'Отмена':'Взлёт';
   if(controls.flight.textContent!==title){controls.flight.querySelector('span').textContent=title;controls.flight.title=emergency?'Нет ангара. Прыжок с парашютом, самолёт разобьётся · Q':title+' · Q';controls.flight.setAttribute('aria-label',title);}
  }
 }
 return {update,command,get braking(){return brake;}};
}
