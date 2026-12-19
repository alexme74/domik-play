import {fits,isBike,isPlane} from './buggy.js?v=giants1';

// Reuse the vehicle footprints used for driving and placement. Decide a whole
// chain before committing it so a blocked tail cannot cause interpenetration.
const reach=v=>isPlane(v.type)?2.83:isBike(v.type)?1.04:1.31;
function circles(car){
 const list=[];fits(car,(x,z,r)=>{list.push({x,z,r});return true;});return list;
}
export function pushChain(driver,next,vehicles,clear){
 if(!fits(next,clear))return null;
 const dx=next.x-driver.x,dz=next.z-driver.z,step=Math.hypot(dx,dz);
 const group=[next],moved=new Map();
 for(let i=0;i<group.length;i++){
  const lead=group[i];let dots;
  for(const v of vehicles){
   if(moved.has(v.id)||v.id===driver.id||v.altitude>.1||v.phase==='crashed')continue;
   const x=v.x-lead.x,z=v.z-lead.z;
   if(Math.hypot(x,z)>reach(lead)+reach(v))continue;
   dots??=circles(lead);
   if(!circles(v).some(b=>dots.some(a=>(a.x-b.x)**2+(a.z-b.z)**2<(a.r+b.r)**2)))continue;
   if(x*dx+z*dz<0)continue;
   if(!step||v.auto||step>.16)return null;
   const shifted={...v,x:v.x+dx,z:v.z+dz};
   if(!fits(shifted,clear))return null;
   moved.set(v.id,shifted);group.push(shifted);
  }
 }
 return moved;
}
