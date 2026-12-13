// A sender's monotonic clock belongs to its random room token. Clients never
// have to agree on wall-clock time. Keep a short overlapping path so a missed
// poll doesn't turn a corner or a jump into a straight line.
const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const round=n=>Math.round((n||0)*1000)/1000;
const fields=['x','z','y','facing','height','velocity','bank','pitch','speed'];
function tuple(p,t){
 const a=[t,p.x,p.z,p.y,p.facing,p.jumpHeight,p.jumpVelocity];
 const r=p.ride;
 if(Number.isFinite(r?.x))a.push(r.x,r.z,r.altitude,r.yaw,r.bank,r.pitch,r.speed);
 return a.map(round);
}
export function motionRecorder(){
 let path=[],last=-Infinity,identity='';
 function capture(p,t){
  t=Math.floor(t);
  const key=[p.ride?.id,p.ride?.role,p.ride?.auto,p.pose,p.canopy,p.building].join(':');
  if(identity!==key){path=[];identity=key;last=-Infinity;}
  if(t-last<55)return;
  last=t;
  path.push(tuple(p,t));
  if(path.length>16)path.shift();
 }
 function attach(p,t){
  const stamp=Math.floor(t);
  capture(p,stamp);
  const end=tuple(p,stamp);
  // Don't keep writing a stationary player's timestamp to the room.
  const trace=path.filter(a=>a[0]<stamp&&stamp-a[0]<=1100);
  if(trace.some(a=>a.some((v,i)=>i&&v!==end[i])))p.trace=trace;
  p.frame=stamp;
  return p;
 }
 return {capture,attach};
}

function unpack(a,vehicle){
 const [t,x,z,y,facing,height,velocity,cx,cz,alt,yaw,bank,pitch,speed]=a;
 return vehicle?{t,x:cx,z:cz,y:alt,facing:yaw,bank,pitch,speed,height:0,velocity:0}:
  {t,x,z,y,facing,height,velocity,bank:0,pitch:0,speed:0};
}
function between(a,b,k){
 const result={};
 for(const f of fields)result[f]=a[f]+(f==='facing'?angle(a[f],b[f]):b[f]-a[f])*k;
 return result;
}

// Play back in source time, a fraction of a second behind the newest frame.
// Adapt the delay gradually. On a late packet, coast briefly and brake rather
// than repeatedly accelerating from rest towards each new position.
export function motionTrack(vehicle=false){
 const frames=[];
 let cursor,shown,received,stamp,interval=125,jitter=20,delay=160,coasting=false;
 let mode='';
 function push(p,at=performance.now()){
  const next=Number.isSafeInteger(p.frame)?p.frame:Math.floor(at);
  if(next<=stamp)return false;
  const key=vehicle?p.ride.id:[p.ride?.id,p.ride?.auto,p.pose,p.canopy,p.building].join(':');
  if(stamp!==undefined){
   const gap=at-received;
   if(gap>25&&gap<800&&next-stamp<800){
    jitter+=(Math.abs(gap-interval)-jitter)*.14;
    interval+=(gap-interval)*.14;
    delay=limit(interval+1.5*jitter,120,340);
   }
  }
  if(key!==mode||next-stamp>1400){
   frames.length=0;cursor=undefined;mode=key;
  }
  for(const a of shown&&p.trace||[]){
   if(a[0]<=stamp||a[0]>=next||vehicle&&a.length!==14)continue;
   frames.push(unpack(a,vehicle));
  }
  const current=unpack(tuple(p,next),vehicle);
  frames.push(current);
  if(!shown){
   shown={...current};cursor=next-delay;
  }else if(cursor===undefined||next-stamp>460&&!p.trace?.length){
   cursor=next-delay;
  }else if(next-stamp>460&&p.trace?.length){
   // Rejoin the recorded path near the point reached by prediction. Playing
   // from the beginning of a delayed packet would make the player backtrack.
   const gap=a=>Math.hypot(shown.x-a.x,shown.z-a.z,shown.height-a.height);
   let closest=current;
   // Prefer the last equally close point, skipping stationary samples.
   for(let i=frames.length-2;i>=0&&frames[i].t>=stamp;i--){
    if(gap(frames[i])<gap(closest))closest=frames[i];
   }
   cursor=Math.min(next-delay,closest.t);
  }
  stamp=next;received=at;
  if(frames.length>48)frames.splice(0,frames.length-48);
  coasting=vehicle?Math.abs(p.ride.speed)>.15:p.moving||p.canopy;
  return true;
 }
 function sample(dt,at=performance.now()){
  if(!frames.length)return null;
  const newest=frames.at(-1);
  const desired=stamp+Math.min(500,Math.max(0,at-received))-delay;
  // Slew the playback clock instead of skipping frames when latency changes.
  const rate=limit(1+(desired-cursor)*.0015,.80,1.3);
  cursor=Math.min(stamp+500,cursor+dt*1000*rate);
  if(desired-cursor>1140)cursor=desired;
  while(frames.length>3&&frames[1].t<cursor-100)frames.shift();
  let target=newest;
  if(cursor<=frames[0].t)target=frames[0];
  else if(cursor<=stamp){
   const i=frames.findIndex(a=>a.t>=cursor);
   const a=frames[i-1],b=frames[i];
   target=between(a,b,(cursor-a.t)/(b.t-a.t));
  }else if(frames.length>=2){
   const age=(cursor-stamp)/1000;
   let i=frames.length-2;
   while(i>0&&stamp-frames[i].t<55)i--;
   const a=frames[i],span=(stamp-a.t)/1000;
   if(coasting&&span>0&&span<.55){
    const u=limit((age-.16)/.28,0,1);
    const travel=Math.min(age,.16)+.28*(u-.5*u*u);
    const factor=travel/Math.max(span,Math.hypot(newest.x-a.x,newest.z-a.z)/(vehicle?21:6));
    target={...newest,x:newest.x+(newest.x-a.x)*factor,z:newest.z+(newest.z-a.z)*factor};
    if(vehicle)target.y=limit(newest.y+limit((newest.y-a.y)/span,-8,8)*travel,0,12);
   }
   if(newest.height>0){
    target={...target,height:Math.max(0,newest.height+newest.velocity*age-7.5*age*age),velocity:newest.velocity-15*age};
   }
  }
  if(vehicle&&cursor>stamp+160)target={...target,speed:target.speed*limit((stamp+440-cursor)/280,0,1)};
  const dx=target.x-shown.x,dz=target.z-shown.z,dist=Math.hypot(dx,dz);
  const cap=vehicle?25:7.6;
  const k=1-Math.exp(-dt*29);
  const step=Math.min(k,cap*dt/Math.max(.0001,dist));
  shown.x+=dx*step;shown.z+=dz*step;
  shown.facing+=angle(shown.facing,target.facing)*k;
  for(const key of ['height','velocity','bank','pitch','speed'])shown[key]+=(target[key]-shown[key])*k;
  shown.y+=limit((target.y-shown.y)*k,-dt*12,dt*12);
  shown.moving=dt>0&&dist*step>dt*.12;
  return shown;
 }
 return {push,sample};
}
