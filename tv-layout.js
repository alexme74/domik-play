// Pair adjacent sets in screen-local order. Both cells remain selectable.
// Opposite-facing sets, corners and sets separated by a wall stay independent.
const cache=new WeakMap();
const key=(x,z)=>x+','+z;
export function tvLayout(world,item){
 if(item.type!=='tv')return null;
 let index=cache.get(world);
 if(!index||index.items!==world.furniture||index.walls!==world.walls){
  const sets=world.furniture.filter(f=>f.type==='tv');
  const blocked=new Set(world.walls.map(w=>w.axis+key(w.x,w.z)));
  const cells=new Map(sets.map(p=>[key(p.x,p.z),p])),pairs=new Map();
  for(const turn of [0,90,180,270]){
   const dx=Math.round(Math.cos(turn*Math.PI/180)),dz=-Math.round(Math.sin(turn*Math.PI/180));
   const values=sets.filter(f=>(f.rotation||0)===turn).sort((a,b)=>(a.x-b.x)*dx+(a.z-b.z)*dz);
   for(const a of values){
    const b=cells.get(key(a.x+dx,a.z+dz));
    if(!b||(b.rotation||0)!==turn||pairs.has(key(a.x,a.z)))continue;
    if(blocked.has((dx?'z':'x')+key(Math.max(a.x,b.x),Math.max(a.z,b.z))))continue;
    pairs.set(key(a.x,a.z),{main:true,partner:b});
    pairs.set(key(b.x,b.z),{main:false,partner:a});
   }
  }
  index={items:world.furniture,walls:world.walls,pairs};cache.set(world,index);
 }
 return index.pairs.get(key(item.x,item.z))||null;
}

// Resolve legacy pairs with different power settings and partially delivered
// switch updates. The most recently touched half controls the entire screen.
export function tvPower(world,changes){
 const order=new Map();let i=0;
 for(const [id] of changes)if(id.startsWith('tv:'))order.set(id,++i);
 for(const item of world.furniture){
  if(item.type!=='tv')continue;
  const pair=tvLayout(world,item);
  if(!pair?.main)continue;
  const a='tv:'+key(item.x,item.z),b='tv:'+key(pair.partner.x,pair.partner.z);
  const latest=(order.get(b)||0)>(order.get(a)||0)?b:a;
  const previous=latest===a?b:a;
  for(const field of ['on','channel']){
   const value=changes.get(latest)?.[field]??changes.get(previous)?.[field]??item[field];
   if(value===undefined||(!changes.has(a)&&!changes.has(b)&&item[field]===pair.partner[field]))continue;
   for(const id of [a,b])changes.set(id,{...changes.get(id),[field]:value});
  }
 }
 return changes;
}
