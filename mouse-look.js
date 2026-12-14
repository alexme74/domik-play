// Mouse input for the armed first-person view. The browser can deny
// pointer lock (for example inside an embedded game), so keep hover look.
export function createMouseLook({canvas,enabled,steering,turn,trigger,stop}){
 const doc=canvas.ownerDocument,win=doc.defaultView;
 let pending=false,locked=false,paused=false,held=false,looking=false;
 const ownsLock=()=>doc.pointerLockElement===canvas;
 const canLook=()=>!doc.hidden&&enabled()&&!steering();

 function endPress(){
  if(!held)return;
  held=false;stop();
 }
 function release(){
  endPress();
  pending=false;looking=false;locked=false;
  if(ownsLock())doc.exitPointerLock();
 }
 function reset(){
  release();paused=false;
 }
 function escape(){
  if(!pending&&!locked&&!looking&&!held&&!ownsLock())return false;
  release();paused=true;
  return true;
 }
 function request(){
  if(!canLook()||pending||ownsLock()||!canvas.requestPointerLock)return;
  pending=true;
  try{
   canvas.requestPointerLock()?.catch(()=>{pending=false;});
  }catch{pending=false;}
 }
 function change(){
  const requested=pending;
  pending=false;
  if(ownsLock()){
   if(!requested||paused||!canLook()){doc.exitPointerLock();return;}
   locked=true;
  }else if(locked){
   // Browsers may consume Esc themselves, without sending a keydown.
   locked=false;paused=true;looking=false;endPress();
  }
 }
 function down(e){
  if(e.pointerType!=='mouse'||!enabled()||doc.hidden)return false;
  if(e.button===0&&!held){
   paused=false;
   request();
   held=true;
   trigger();
  }
  return true;
 }
 function move(e){
  if(e.pointerType!=='mouse'||!canLook())return false;
  if(!ownsLock()&&!paused)rotate(e);
  return true;
 }
 function rotate(e){
  if(!e.movementX&&!e.movementY)return;
  looking=true;
  turn(e.movementX||0,e.movementY||0);
 }
 function sync(){
  if((locked||pending||looking||paused||held)&&!canLook()){
   if(!enabled()||doc.hidden)reset();
   else if(locked||pending||looking)release();
  }
 }
 doc.addEventListener('pointerlockchange',change);
 doc.addEventListener('pointerlockerror',()=>{pending=false;});
 // Under pointer lock use relative mouse events only. Some browsers
 // emit both mousemove and pointermove, others only mousemove.
 doc.addEventListener('mousemove',e=>{
  if(ownsLock()&&!paused&&canLook())rotate(e);
 });
 canvas.addEventListener('mousedown',e=>{
  if(ownsLock()&&e.button===0&&!held)down({pointerType:'mouse',button:0});
 });
 win.addEventListener('mouseup',e=>{if(e.button===0)endPress();},true);
 win.addEventListener('pointercancel',e=>{if(e.pointerType==='mouse')endPress();},true);
 win.addEventListener('blur',reset);
 doc.addEventListener('visibilitychange',reset);
 return {down,move,sync,request,escape,reset};
}
