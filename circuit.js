import {initializeField,fieldPose,onField} from './airfield.js?v=giants1';
import {offset,isPlane,countBuggies} from './buggy.js?v=giants1';
import {applyPiece} from './model.js?v=giants1';

// Stay within the original -24…40 plot. The bend in the southwest crosses
// the runway ahead of the hangar. The apron leads to the open doors.
export const loop=[
 [-19.6,9],[-19.25,1],[-19,-8],[-17,-16.3],[-12,-20.6],[-6.5,-21.95],
 [2,-21],[12,-20.5],[21,-21],[30,-20.6],[35.4,-17.4],[37.2,-9.4],
 [37,0],[37.95,9],[37,18],[36.8,28],[34,34.6],[28,36.7],
 [19,36.4],[10,36.5],[3,36.5],[-2,34.5],[-5,29],[-10,25],[-16.5,22],[-19.5,17]
];
export function prepareGround(state,racing,restoreForest=false){
 // Only the original shared clearing opted into this one-time replacement.
 // Keep the marker even after a subsequent removal in the builder.
 const restore=restoreForest&&state.airfield===null&&!state.forestAirfieldV2;
 if(restoreForest&&!state.forestAirfieldV2){
  state={...state,forestAirfieldV2:true};
  if(restore)delete state.airfield;
 }
 const fresh=!Object.hasOwn(state,'airfield');
 let map=initializeField(state);
 const moved=state.airfield&&map.airfield!==state.airfield;
 if(!fresh&&!moved)return map;
 if(racing&&fresh&&!restore&&!countBuggies(map)){
  map=applyPiece(map,{type:'woodbuggy',carId:'forest-starter',paint:'red',x:6,z:36,rotation:90});
 }
 if(moved){
  const starter=map.furniture.find(f=>f.carId==='forest-starter'&&f.x===6&&f.z===14);
  if(starter)map=moveTo(map,starter,{x:6,z:36,rotation:90});
 }
 if(!map.airfield)return map;
 const spot=offset(fieldPose(map.airfield),0,-12.5);
 const hangar={x:Math.floor(spot.x),z:Math.floor(spot.z),rotation:map.airfield.rotation};
 const original=map.furniture.find(p=>p.carId==='forest-plane'&&isPlane(p.type));
 if(moved&&original&&onField(state.airfield,original.x+.5,original.z+.5))return moveTo(map,original,hangar);
 if(!fresh||!racing||map.furniture.some(p=>isPlane(p.type)))return map;
 return applyPiece(map,{type:'airplane',carId:'forest-plane',paint:'honey',...hangar});
}
function moveTo(map,item,destination){
 const base={...map,furniture:map.furniture.filter(v=>v!==item)};
 const next=applyPiece(base,{...destination,type:item.type,carId:item.carId,paint:item.paint});
 return next===base?map:next;
}
export function course(THREE,field){
 const curve=(points,closed=false)=>new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)),closed);
 const ring=curve(loop,true);
 if(!field)return [ring];
 const pose=fieldPose(field);
 const entrance=offset(pose,0,-9.4),apron=offset(pose,0,-5.2);
 const junction=field.rotation===180&&field.z>=22&&field.x>=-11&&field.x<=-9?
  [[-4.9,29.2],[-6.4,28.2],[pose.x+2.18,28.07],[pose.x+.38,29.14],[pose.x,30.3]]:
  [loop.reduce((a,b)=>Math.hypot(a[0]-apron.x,a[1]-apron.z)<Math.hypot(b[0]-apron.x,b[1]-apron.z)?a:b),[apron.x,apron.z]];
 return [ring,curve([...junction,[entrance.x,entrance.z]])];
}
export function buildGround(THREE,parent,field,racing){
 const cells=new Map();
 const mark=(x,z)=>cells.set(Math.floor(x)+','+Math.floor(z),{x:Math.floor(x),z:Math.floor(z)});
 if(field){
  const p=fieldPose(field);
  for(let i=-4;i<=4;i++)for(let j=-16;j<=16;j++){
   const a=offset(p,i,j);mark(a.x,a.z);
  }
 }
 if(!racing)return [...cells.values()];
 const vertices=[],colors=[],paint=new THREE.Color();
 const ivory='#fff3cd',red='#df5641',gold='#ffc151';
 function quad(a,b,c,d,y,tint){
  paint.set(tint);
  for(const v of [a,b,c,a,c,d]){
   vertices.push(v[0],y,v[1]);colors.push(paint.r,paint.g,paint.b);
  }
 }
 for(const [i,path] of course(THREE,field).entries()){
  const n=Math.ceil(path.getLength()/.22);
  const pts=path.getSpacedPoints(n);
  const lanes=pts.map((p,k)=>{
   const a=pts[k-1]||pts[i?0:n-1],b=pts[k+1]||pts[i?n:1];
   const v=b.clone().sub(a).normalize();
   const at=w=>[p.x+v.z*w,p.z-v.x*w];
   const width=i?1.29:1.68;
   for(let w=-width;w<=width+.12;w+=.28)mark(...at(w));
   return {at,width};
  });
  for(let j=0;j<n;j++){
   const a=lanes[j],b=lanes[j+1];
   const strip=(l,r,shade,y,scale=false)=>{
    const u=scale?a.width:1,v=scale?b.width:1;
    quad(a.at(l*u),a.at(r*u),b.at(r*v),b.at(l*v),y,shade);
   };
   const height=i?.061:.053;
   strip(-1,1,i?'#727880':'#535e6a',height,true);
   if(i&&j<6)continue;
   for(const side of [-1,1]){
    strip(side*.9,side,(i?gold:Math.floor(j/4)%2?ivory:red),height+.002,true);
    strip(side*.81,side*.84,ivory,height+.003,true);
   }
   if(i&&j%9===4){
    for(const s of [-1,1])quad(a.at(s*.37),a.at(s*.19),lanes[j+2].at(0),b.at(0),height+.005,gold);
   }else if(!i&&j%12<6&&Math.abs(pts[j].x-10)>.47)strip(-.042,.042,ivory,height+.003);
   if(!i&&pts[j].z>34&&Math.abs(pts[j].x-10)<.36){
    for(let k=-6;k<6;k++)strip(k*.23,(k+1)*.23,(k+j)%2?'#fbf5e5':'#343a45',.058);
   }
  }
 }
 // One draw call for the tarmac, chequered line, kerbs and taxiway arrows.
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
 const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true,roughness:.95}));
 mesh.userData.ownedMaterial=true;mesh.receiveShadow=true;mesh.raycast=()=>{};parent.add(mesh);
 return [...cells.values()];
}
