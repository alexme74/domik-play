import {generateTileNature,tileOrigin,TILE_SIZE,normalizeExpansions} from './map-expansion.js?v=ride2';
import {addNatureVisual,NATURE_BY_TYPE} from './nature.js';

/** Incremental scenery for purchased map tiles. Native plant ids survive rebuilds. */
export function createExpansionForest({THREE,parent,box,blob,cylinder,mat}){
 const tiles=new Map(),plants=new Map(),floorSet=new Set(),removedIds=new Set();
 const protectedGeometry=new Set(),geometryReferences=new Map(),geometryCache=new Map(),geometryKeys=new Map();
 const rememberShared=helper=>(...args)=>{const object=helper(...args);if(object?.geometry)protectedGeometry.add(object.geometry);return object;};
 const sharedBox=rememberShared(box),sharedBlob=rememberShared(blob);
 const key=(cx,cz)=>`${cx},${cz}`;
 const isTree=type=>type==='pine'||type==='birch';
 const nonBlocking=type=>type==='mushroom'||type==='flyagaric';

 function syncPlant(plant){
  plant.hiddenByFloor=false;
  const x=Math.floor(plant.x),z=Math.floor(plant.z);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)if(floorSet.has(`${x+dx},${z+dz}`))plant.hiddenByFloor=true;
  plant.removed=removedIds.has(plant.id)||plant.hiddenByFloor;
  plant.group.visible=!plant.removed;
 }
 function addTile(cx,cz){
  const origin=tileOrigin(cx,cz),group=new THREE.Group();group.name=`expansion:${cx},${cz}`;group.userData={kind:'expansion',cx,cz};parent.add(group);
  sharedBox(group,origin.x+TILE_SIZE/2,-.5,origin.z+TILE_SIZE/2,TILE_SIZE,1,TILE_SIZE,'#698768');
  sharedBox(group,origin.x+TILE_SIZE/2,-.025,origin.z+TILE_SIZE/2,TILE_SIZE,.06,TILE_SIZE,'#90bc53');
  const records=[];
  for(const item of generateTileNature(cx,cz)){
   const meta=NATURE_BY_TYPE[item.type];if(!meta)continue;
   const id=item.natureId,rotation=item.rotation||0,scale=item.scale||1;
   const piece={type:item.type,x:item.x,z:item.z,rotation,scale,natureId:id};
   const visual=addNatureVisual({...piece,x:item.x-.5,z:item.z-.5},{THREE,parent:group,box:sharedBox,blob:sharedBlob,cylinder,mat});
   visual.position.set(item.x,0,item.z);visual.name=id;visual.userData={kind:'nature',piece};
   const angle=rotation*Math.PI/180;
   const plant={id,group:visual,x:item.x,z:item.z,hx:meta.footprint[0]*scale,hz:meta.footprint[1]*scale,cos:Math.cos(angle),sin:Math.sin(angle),canopy:(item.type==='birch'?1.25:1.12)*scale,bush:item.type.endsWith("bush"),tree:isTree(item.type),blocking:!nonBlocking(item.type),removed:false,hiddenByFloor:false};
   records.push(plant);plants.set(id,plant);syncPlant(plant);
  }
  const geometry=new Set(),discarded=new Set();
  group.traverse(object=>{
   const shape=object.geometry;if(!shape||protectedGeometry.has(shape))return;
   // Nature shapes have fixed local dimensions; whole plants carry their scale.
   // Pool those shapes across tiles instead of uploading thousands of duplicates.
   if(shape.parameters){
    const shapeKey=shape.type+JSON.stringify(shape.parameters),cached=geometryCache.get(shapeKey);
    if(cached&&cached!==shape){object.geometry=cached;if(!discarded.has(shape)){discarded.add(shape);shape.dispose();}}
    else{geometryCache.set(shapeKey,shape);geometryKeys.set(shape,shapeKey);}
   }
   geometry.add(object.geometry);
  });
  for(const shape of geometry)geometryReferences.set(shape,(geometryReferences.get(shape)||0)+1);
  tiles.set(key(cx,cz),{group,records,geometry});
 }
 function removeTile(tileKey){
  const tile=tiles.get(tileKey);if(!tile)return;
  tile.group.removeFromParent();for(const plant of tile.records)plants.delete(plant.id);
  for(const shape of tile.geometry){
   const count=(geometryReferences.get(shape)||1)-1;
   if(count>0)geometryReferences.set(shape,count);
   else{
    geometryReferences.delete(shape);
    if(!protectedGeometry.has(shape)){const shapeKey=geometryKeys.get(shape);if(shapeKey!==undefined)geometryCache.delete(shapeKey);geometryKeys.delete(shape);shape.dispose();}
   }
  }
  // All materials come from the caller's cache; box/blob geometries are shared.
  tile.group.clear();tiles.delete(tileKey);
 }
 function setExpansions(expansions=[]){
  const wanted=new Map();
  for(const tile of normalizeExpansions(expansions))wanted.set(key(tile.cx,tile.cz),tile);
  for(const tileKey of tiles.keys())if(!wanted.has(tileKey))removeTile(tileKey);
  for(const [tileKey,tile] of wanted)if(!tiles.has(tileKey))addTile(tile.cx,tile.cz);
 }
 function setFloors(floors=[]){floorSet.clear();for(const floor of floors)floorSet.add(`${floor.x},${floor.z}`);for(const plant of plants.values())syncPlant(plant);}
 function setRemoved(ids=[]){removedIds.clear();for(const id of ids)if(typeof id==='string')removedIds.add(id);for(const plant of plants.values())syncPlant(plant);}
 function canTraverse(x,z,r=.18,vehicle=false){
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(r)||r<0)return false;
  if(floorSet.has(`${Math.floor(x)},${Math.floor(z)}`))return true;
  for(const plant of plants.values()){
   if(plant.removed||!plant.blocking||vehicle&&plant.bush)continue;
   const dx=x-plant.x,dz=z-plant.z;
   if(Math.abs(dx)>plant.hx+plant.hz+r||Math.abs(dz)>plant.hx+plant.hz+r)continue;
   const localX=dx*plant.cos-dz*plant.sin,localZ=dx*plant.sin+dz*plant.cos;
   const nearX=Math.max(0,Math.abs(localX)-plant.hx),nearZ=Math.max(0,Math.abs(localZ)-plant.hz);
   if(nearX*nearX+nearZ*nearZ<r*r||(r===0&&nearX===0&&nearZ===0))return false;
  }
  return true;
 }
 function update({camera,player,playing}={}){
  for(const plant of plants.values()){
   let hidden=plant.removed;
   if(!hidden&&plant.tree&&playing&&camera?.position&&player){
    const dx=camera.position.x-player.x,dz=camera.position.z-player.z,length=dx*dx+dz*dz;
    const t=length?Math.max(0,Math.min(1,((plant.x-player.x)*dx+(plant.z-player.z)*dz)/length)):0;
    hidden=t>.08&&Math.hypot(plant.x-player.x-dx*t,plant.z-player.z-dz*t)<plant.canopy+.45;
   }
   plant.group.visible=!hidden;
  }
 }
 function brush(x,z,r){
  for(const plant of plants.values())if(plant.bush&&!plant.removed&&Math.hypot(x-plant.x,z-plant.z)<r+plant.hx)return true;
  return false;
 }
 return {brush,obstacles:()=>[...plants.values()].filter(p=>p.blocking&&!p.bush&&!p.removed&&!p.hiddenByFloor),trees:()=>[...plants.values()].filter(p=>p.tree&&!p.removed),setExpansions,setFloors,setRemoved,canTraverse,editableObjects:()=>[...plants.values()].filter(p=>p.group.visible).map(p=>p.group),getPlant:id=>plants.get(id)?.group||null,update};
}
