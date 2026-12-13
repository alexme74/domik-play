import {isPlane,topSpeed} from './buggy.js?v=ride2';

const paths={
 lights:'M13 5C3 4 3 20 13 19C17 18 17 6 13 5ZM18 7L23 5M18 12L23 10M18 17L23 15',
 horn:'M3 9H8L15 5V19L8 15H3ZM6 15L8 21H11L10 16M19 8Q23 12 19 16M17 10Q19 12 17 14',
 sound:'M3 9H7L13 4V20L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18',
 flight:'M12 2L14 4V9L22 14V16L14 14V18L17 21V22L12 21L7 22V21L10 18V14L2 16V14L10 9V4Z',
 brake:'M12 4A8 8 0 1 0 12 20A8 8 0 1 0 12 4M10 9V15M14 9V15',
 exit:'M10 4H4V20H10M9 12H22M17 7L22 12L17 17'
};
const svg=key=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
export function createInstruments(parent,driving,exit){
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
 const entries=[['lights','Фары','B'],['horn','Сигнал','H'],['flight','Взлёт','Q'],['brake','Тормоз','Пробел'],['sound','Звук','M'],['exit','Выйти','E']];
 for(const [key,name,hotkey] of entries){
  const btn=document.createElement('button');btn.type='button';btn.title=name+' · '+hotkey;
  btn.innerHTML=svg(key)+'<span>'+name+'</span>';btn.className='motor-'+key;
  if(key==='brake'){
   btn.onpointerdown=e=>{brake=true;btn.setPointerCapture(e.pointerId);};
   btn.onpointercancel=btn.onlostpointercapture=btn.onpointerup=()=>brake=false;
   btn.onkeydown=e=>{if(e.key==='Enter')brake=true;};btn.onkeyup=()=>brake=false;
  }else btn.onclick=()=>command(key);
  controls[key]=btn;find('.dashboard-keys').append(btn);
 }
 function command(key){
  if(!driving.car)return;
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
  pointer.hidden=passenger;
  pointer.style.setProperty('--steering',String(steering));
  board.hidden=false;
  const kmh=Math.round(Math.abs(car.speed)*3.6),acc=car.acceleration||0;
  if(kmh!==lastSpeed){
   lastSpeed=kmh;speed.textContent=String(kmh);
   fill.style.strokeDasharray=Math.min(100,Math.abs(car.speed)*100/topSpeed(car.type))+' 100';
  }
  const status=plane&&car.altitude?'Высота '+car.altitude.toFixed(1).replace('.',',')+' м':passenger?'Пассажир':car.speed<-.05?'Задний ход':plane?'Пилот':'За рулём';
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
   const title=car.phase==='return'||car.phase==='landing'?'Посадка':car.altitude?'Посадка':car.phase==='launch'?'Отмена':'Взлёт';
   if(controls.flight.textContent!==title){controls.flight.querySelector('span').textContent=title;controls.flight.title=title+' · Q';}
  }
 }
 return {update,command,get braking(){return brake;}};
}
