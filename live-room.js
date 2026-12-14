const switches=['open','on','fanOn','channel'];
export const furnishingId=p=>p.type+':'+p.x+','+p.z;
const flags=p=>Object.fromEntries(switches.filter(k=>typeof p[k]==='boolean').map(k=>[k,p[k]]));

// Keep the saved layout separate from room-only switches, including old maps
// that already carry explicit on/off defaults.
export function createLiveRoom({world,pets,wildlife,robots,active,apply,wake,onLoans,arcade,clock=()=>performance.now()}){
 let original=new Map(),queue=[],recent=[],seq=0,v=-1,tick=-1,leader=true;
 let nextFrame=0,lastReply=-Infinity,contact,contactUntil=0;
 const contacts=new Map();
 let pending=null,loansKey='',offset=Date.now()-clock(),best=Infinity,lastSample=-Infinity;
 function transfer(action,id,target,done){
  if(pending)return false;
  const {x,z,rotation=0}=target;
  pending={request:[++seq,action,id,x,z,rotation],done};
  wake();return true;
 }
 function enqueue(id,name,value){
  queue=queue.filter(e=>e[1]!==id||name!=='forget'&&e[2]!==name);
  queue.push([++seq,id,name,value]);wake();
 }
 function layout(map,edit=false){
  const keys=new Map();
  for(const p of map.furniture){
   if(p.carId)continue;
   const id=furnishingId(p);
   keys.set(id,original.get(id)||flags(p));
  }
  if(edit)for(const id of original.keys())if(!keys.has(id)){
   recent=recent.filter(e=>e[0]!==id);
   enqueue(id,'forget',false);
  }
  original=keys;
 }
 layout(world());
 function savedPiece(item){
  const defaults=original.get(furnishingId(item));
  if(!defaults||!switches.some(k=>Object.hasOwn(item,k)||Object.hasOwn(defaults,k)))return item;
  const piece={...item};
  for(const name of switches){
   if(Object.hasOwn(defaults,name))piece[name]=defaults[name];else delete piece[name];
  }
  return piece;
 }
 function snapshot(map){
  return {...map,furniture:map.furniture.map(savedPiece)};
 }
 function change(before,after){
  if(!before||!after)return;
  for(const k of switches)if(after[k]!==before[k]&&(k==='channel'?Number.isInteger(after[k]):typeof after[k]==='boolean'))enqueue(furnishingId(after),k,after[k]);
 }
 function touched(target){
  if(!target)return;
  contact=[++seq,target.id||'clean',target.x,target.z];contactUntil=clock()+1900;wake();
 }
 function packet(){
  const now=clock();
  const state={active:active(),v,tick,changes:queue.slice(0,24)};
  if(!state.active)return state;
  if(pending)state.transfer=pending.request;
  if(arcade){state.life=arcade.life;state.arcade=arcade.request();state.raid=arcade.raidPacket?.();}
  if(now<contactUntil)state.contact=contact;
  state.lead=pets.lead();
  if(leader&&now>=nextFrame){
   nextFrame=now+180;
   state.animals={...pets.broadcast(),wild:wildlife.broadcast(),robots:robots?.broadcast()};
  }
  return state;
 }
 function changes(){
  const changes=new Map();
  for(const [id,name,value] of [...recent,...queue.map(e=>e.slice(1))]){
   if(name==='forget'){changes.delete(id);continue;}
   const props=changes.get(id)||{};
   changes.delete(id);
   props[name]=value;changes.set(id,props);
  }
  return changes;
 }
 function restore(){
  if(recent.length||queue.length)apply(changes());
 }
 function receive(result,started){
  const live=result.live;if(!live)return;
  lastReply=clock();
  // Use the shortest round trips to estimate server time. Local clock settings
  // and the date the browser joined do not determine the programme's frame.
  const rtt=lastReply-(started??lastReply);
  if(Number.isFinite(live.time)&&rtt>=0&&(rtt<=best||lastReply-lastSample>30000)){
   offset=live.time+rtt*.5-lastReply;best=rtt;lastSample=lastReply;
  }
  const n=queue.length;
  queue=queue.filter(e=>e[0]>live.ack);
  if(live.items)recent=live.items;
  if(live.items||queue.length!==n||result.world)restore();
  if(queue.length)wake();
  v=live.v;tick=live.tick;
  if(live.arcade)arcade?.receive(live.arcade,result.players,result.peer);
  if(live.loans){
   const key=JSON.stringify(live.loans);
   if(key!==loansKey||result.world){loansKey=key;onLoans?.(live.loans,result.peer);}
  }
  if(pending&&live.receipt?.[0]===pending.request[0]){
   const {done}=pending;pending=null;done(live.receipt[1]);
  }
  leader=live.leader===result.peer||!live.leader;
  if(live.animals){
   pets.receive(live.animals,leader);
   wildlife.receive(live.animals.wild,leader);robots?.receive(live.animals.robots);
  }
  pets.leads(live.leads,result.peer);
  if(leader)for(const [peer,id,target,x,z] of live.contacts||[]){
   if(contacts.get(peer)===id)continue;
   contacts.set(peer,id);pets.contact(target,x,z);
  }
 }
 function soloPacket(){
  if(!active()||!arcade)return {active:false};
  return {active:true,life:arcade.life,arcade:arcade.request(),raid:arcade.raidPacket()};
 }
 function soloReceive(result){
  if(!result.live?.arcade)return;
  offset=result.live.time-clock();
  arcade?.receive(result.live.arcade,[],result.peer);
 }
 return {layout,snapshot,savedPiece,change,touched,packet,receive,restore,changes,transfer,soloPacket,soloReceive,
  forget:id=>enqueue(id,'forget',false),serverTime:()=>clock()+offset,
  get simulating(){return leader||clock()-lastReply>4000;}};
}
