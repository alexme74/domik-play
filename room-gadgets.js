import {GADGETS} from './gadgets.js?v=tv1';
import {furnishingId} from './live-room.js?v=raid1';

const types=new Set(GADGETS.map(f=>f.id));
export const portable=item=>types.has(item.type);
export const sourceId=item=>item.borrowedFrom||furnishingId(item);
const cell=p=>p.x+','+p.z;

// Resolve only items already present on this map. A guest can carry a gadget
// or set it down, but no room message creates a new object in a saved layout.
export function projectGadgets(world,loans){
 if(!loans.length)return world.furniture;
 const bySource=new Map(loans.map(row=>[row[0],row]));
 const moving=[],fixed=[];
 for(const p of world.furniture){
  const loan=portable(p)&&bySource.get(furnishingId(p));
  if(!loan)fixed.push(p);
  else if(!loan[1])moving.push([p,loan]);
 }
 if(!moving.length)return fixed;
 const floors=new Set(world.floors.map(cell)),busy=new Set(fixed.filter(portable).map(cell));
 for(const [p,[id,,x,z,rotation]] of moving){
  const target={...p,x,z,rotation,borrowedFrom:id};
  const item=floors.has(cell(target))&&!busy.has(cell(target))?target:p;
  if(!busy.has(cell(item))){fixed.push(item);busy.add(cell(item));}
 }
 return fixed;
}
export function createRoomGadgets({world,playing,refresh,bag}){
 let loans=[],peer,source,projected;
 function items(){
  const map=world();
  if(!playing()||!loans.length)return map.furniture;
  if(source!==map){source=map;projected=projectGadgets(map,loans);}
  return projected;
 }
 function receive(rows,self){
  const previous=JSON.stringify(loans);
  loans=rows;peer=self;source=null;
  const ids=loans.filter(row=>row[1]===self).map(row=>row[0].split(':')[0]);
  bag(ids);
  if(previous!==JSON.stringify(rows)&&playing())refresh();
 }
 return {items,receive,held:id=>loans.find(row=>row[1]===peer&&row[0].startsWith(id+':'))?.[0],
  get changed(){return loans.length>0;}};
}
