import {createFishingSession,FISH} from './fishing-model.js';
import {isInPond} from './pond.js';

export function createFishing({THREE,scene,avatar,getPlayer,getSpot,onCatch=()=>false,onNotice=()=>{},onStart=()=>true,onStop=()=>{}}){
 const session=createFishingSession();
 let playing=false,paused=false,spot=null,clock=0,lastPhase='',gestureTime=0;
 const parent=document.querySelector('main')||document.body;
 const shoreButton=document.createElement('button');
 shoreButton.id='fishing-start';shoreButton.className='fishing-start glass-panel';shoreButton.type='button';shoreButton.textContent='🎣 Рыбачить · F';shoreButton.hidden=true;
 shoreButton.setAttribute('aria-label','Рыбачить у озера · F');
 const panel=document.createElement('aside');panel.id='fishing-panel';panel.className='fishing-panel glass-panel';panel.hidden=true;panel.setAttribute('aria-label','Рыбалка у озера');
 const heading=document.createElement('span');heading.className='fishing-caption';heading.textContent='Рыбалка у озера';
 const status=document.createElement('strong');status.id='fishing-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const meter=document.createElement('progress');meter.id='fishing-progress';meter.max=1;meter.value=0;meter.setAttribute('aria-labelledby','fishing-status');
 const hookButton=document.createElement('button');hookButton.id='fishing-hook';hookButton.className='fishing-hook';hookButton.type='button';hookButton.textContent='Подсечь · F';hookButton.hidden=true;
 const cancelButton=document.createElement('button');cancelButton.id='fishing-cancel';cancelButton.className='fishing-cancel';cancelButton.type='button';cancelButton.textContent='Отмена · Esc';cancelButton.setAttribute('aria-label','Отменить рыбалку');
 const controls=document.createElement('div');controls.className='fishing-actions';controls.append(hookButton,cancelButton);
 panel.append(heading,status,meter,controls);parent.append(shoreButton,panel);

 const visual=new THREE.Group();visual.name='fishing-line-and-float';visual.visible=false;scene.add(visual);
 const positions=new Float32Array(33*3),lineGeometry=new THREE.BufferGeometry();lineGeometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 const line=new THREE.Line(lineGeometry,new THREE.LineBasicMaterial({color:'#f0e7d0',transparent:true,opacity:.8}));line.frustumCulled=false;visual.add(line);
 const bobber=new THREE.Group();bobber.name='fishing-bobber';visual.add(bobber);
 const sphere=new THREE.SphereGeometry(1,16,10);
 for(const [y,color,sx,sy] of [[.06,'#c8523f',.065,.085],[-.017,'#f5eddd',.058,.045]]){
  const mesh=new THREE.Mesh(sphere,new THREE.MeshStandardMaterial({color,roughness:.38}));mesh.position.y=y;mesh.scale.set(sx,sy,sx);bobber.add(mesh);
 }
 const antenna=new THREE.Mesh(new THREE.CylinderGeometry(.009,.009,.16,8),new THREE.MeshStandardMaterial({color:'#473b31'}));antenna.position.y=.16;bobber.add(antenna);
 const rings=[];
 for(let i=0;i<2;i++){
  const ring=new THREE.Mesh(new THREE.RingGeometry(.15,.162,40),new THREE.MeshBasicMaterial({color:'#d9f0e5',transparent:true,opacity:.4,side:THREE.DoubleSide,depthWrite:false}));
  ring.rotation.x=-Math.PI/2;visual.add(ring);rings.push(ring);
 }
 const fallbackTip=new THREE.Vector3(),end=new THREE.Vector3();
 const active=()=>session.phase!=='idle';
 function validSpot(){
  const result=getSpot?.();
  return result&&Number.isFinite(result.x)&&Number.isFinite(result.z)&&Number.isFinite(result.target?.x)&&Number.isFinite(result.target?.z)&&isInPond(result.target.x,result.target.z)?result:null;
 }
 function render(){
  const engaged=active();shoreButton.hidden=!playing||paused||engaged||!validSpot();panel.hidden=!playing||paused||!engaged;
  if(lastPhase!==session.phase){
   lastPhase=session.phase;panel.dataset.phase=session.phase;
   status.textContent=session.phase==='cast'?'Забрасываешь…':session.phase==='waiting'?'Ждём поклёвку…':session.phase==='bite'?'Клюёт! Подсекай · F':'';
  }
  meter.value=Math.max(0,Math.min(1,session.progress));hookButton.hidden=session.phase!=='bite';
  meter.setAttribute('aria-valuetext',session.phase==='bite'?'Время для подсечки':session.phase==='waiting'?'Ожидание поклёвки':'Заброс удочки');
 }
 function stop(){
  if(!active())return false;
  session.cancel();spot=null;visual.visible=false;avatar.clearGesture?.();onStop();render();return true;
 }
 function cancel(){return stop();}
 function action(){
  if(!playing||paused)return false;
  if(active()){
   const result=session.hook();
   if(!result){onNotice(session.phase==='cast'?'Сначала забрось удочку.':'Подожди, пока поплавок начнёт клевать.');return true;}
   // Restore the previous held item before the inventory equips the new catch.
   stop();
   if(onCatch(result)!==false){
    const fish=FISH.find(item=>item.id===result.id);
    onNotice(`${fish?.label||'Рыба'} · ${result.weight} г — улов в рюкзаке!`);
   }else onNotice('Не удалось убрать улов в рюкзак.');
   return true;
  }
  const next=validSpot();if(!next)return false;
  if(onStart(next)===false)return false;
  if(!session.cast())return false;
  spot={x:next.x,z:next.z,target:{...next.target}};gestureTime=0;
  avatar.setHeldItem?.('fishingrod');avatar.playGesture?.('fish',10);visual.visible=true;render();draw();return true;
 }
 function draw(){
  if(!spot)return;
  const player=getPlayer?.()||spot;
  fallbackTip.set(player.x,.95,player.z);
  const tip=avatar.getRodTipPosition?.()||fallbackTip;
  const cast=session.phase==='cast'?Math.max(0,Math.min(1,session.progress)):1;
  end.set(spot.target.x,.06+Math.sin(clock*3.8)*.012,spot.target.z);
  if(session.phase==='bite')end.y-=.045+Math.abs(Math.sin(clock*15))*.035;
  if(cast<1){end.lerpVectors(tip,end,cast);end.y+=Math.sin(cast*Math.PI)*.65;}
  bobber.position.copy(end);bobber.rotation.z=session.phase==='bite'?Math.sin(clock*13)*.3:Math.sin(clock*2)*.06;
  for(let i=0;i<33;i++){
   const t=i/32;positions[i*3]=tip.x+(end.x-tip.x)*t;positions[i*3+1]=tip.y+(end.y-tip.y)*t-Math.sin(t*Math.PI)*.10;positions[i*3+2]=tip.z+(end.z-tip.z)*t;
  }
  lineGeometry.attributes.position.needsUpdate=true;
  for(const [i,ring] of rings.entries()){
   const cycle=(clock*(session.phase==='bite'?1.2:.5)+i*.5)%1;
   ring.visible=cast>=1;ring.position.set(spot.target.x,.038+i*.001,spot.target.z);ring.scale.setScalar(.65+cycle*2.1);ring.material.opacity=(1-cycle)*(session.phase==='bite'?.65:.33);
  }
 }
 function update(dt,{playing:nextPlaying=false,paused:nextPaused=false}={}){
  playing=!!nextPlaying;paused=!!nextPaused;
  if(!playing){stop();render();return;}
  if(active()&&!paused){
   const player=getPlayer?.();
   if(!validSpot()||(player&&Math.hypot(player.x-spot.x,player.z-spot.z)>.65)){stop();onNotice('Рыбалка отменена: вернись к берегу.');}
   else{
    const elapsed=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;clock+=elapsed;gestureTime+=elapsed;session.update(elapsed);
    if(gestureTime>=8){avatar.playGesture?.('fish',10);gestureTime=0;}
    if(session.phase==='missed'){stop();onNotice('Рыба сорвалась. Попробуй забросить ещё раз.');}else draw();
   }
  }
  render();
 }
 shoreButton.addEventListener('click',action);hookButton.addEventListener('click',action);cancelButton.addEventListener('click',cancel);
 return {action,cancel,update,get active(){return active();},get available(){return playing&&!paused&&!!validSpot();},dispose(){
  stop();shoreButton.remove();panel.remove();visual.removeFromParent();
  const geometries=new Set(),materials=new Set();visual.traverse(part=>{if(part.geometry)geometries.add(part.geometry);if(part.material)materials.add(part.material);});
  for(const geometry of geometries)geometry.dispose();for(const material of materials)material.dispose();
 }};
}
