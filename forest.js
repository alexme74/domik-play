import {plantWildflowers} from './meadow.js';
import * as THREE from './vendor/three.module.js';
import { addNatureVisual } from './nature.js';
import { createExpansionForest } from './expansion-forest.js?v=giants1';
import { forestTrailX as pathCenter } from './trails-model.js';
import { POND, isInPond } from './pond.js';

export function createForest({scene,box,blob,cylinder,mat,min=-24,max=40}) {
 const group=new THREE.Group();scene.add(group);
 const extra=createExpansionForest({THREE,parent:group,box,blob,cylinder,mat});
 const size=max-min,center=(min+max)/2;
 box(group,center,-.5,center,size+1,1,size+1,'#698768');
 box(group,center,-.025,center,size,.06,size,'#90bc53');
 const distant=new THREE.Mesh(new THREE.PlaneGeometry(10000,10000),mat('#6fba94'));distant.rotation.x=-Math.PI/2;distant.position.set(center,-1.02,center);distant.receiveShadow=true;scene.add(distant);
 let seed=81471;const rnd=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};
 const trees=[],bushes=[],rocks=[],mushrooms=[],lights=[],fireflies=[];
 const trunkGeometry=new THREE.CylinderGeometry(.1,.19,1,7);
 const pineGeometry=new THREE.LatheGeometry([[0,-.48],[.82,-.5],[.96,-.46],[1,-.39],[.96,-.31],[.59,-.05],[.24,.31],[.09,.46],[0,.50]].map(([r,y])=>new THREE.Vector2(r,y)),12);
 const leafGeometry=new THREE.IcosahedronGeometry(1,1);
 const trunkMaterial=mat('#695741'),barkMaterial=mat('#d5d9bd');
 const greens=['#247d62','#3d9967','#66ae50','#9acb49'].map(c=>mat(c));
 function addRock(x,z,r,color,scale){
  const rock=new THREE.Group();rock.position.set(x,0,z);group.add(rock);blob(rock,0,r*.45,0,r,color,scale);
  const id=`rock:${rocks.length}`;rock.name=id;rock.userData={kind:'nature',piece:{natureId:id,type:'rock',x,z,rotation:0,scale:r/.36}};
  rocks.push({id,group:rock,x,z,r:r*Math.max(scale[0],scale[2]),canopy:0,removed:false,hiddenByFloor:false});
 }
 function mesh(parent,geometry,material,x,y,z,sx,sy,sz){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
 function addTree(x,z,s,pine){
  const t=new THREE.Group();t.position.set(x,0,z);group.add(t);
  const id=`tree:${trees.length}`;
  t.name=id;t.userData={kind:'nature',piece:{natureId:id,type:pine?'pine':'birch',x,z,rotation:0,scale:s}};
  mesh(t,trunkGeometry,pine?trunkMaterial:barkMaterial,0,1.15*s,0,s,2.3*s,s);
  if(pine){for(let k=0;k<3;k++)mesh(t,pineGeometry,greens[k%3],0,(1.55+k*.7)*s,0,(1.07-k*.2)*s,1.7*s,(1.07-k*.2)*s);}
  else{mesh(t,leafGeometry,greens[3],0,2.5*s,0,1.05*s,1.2*s,.9*s);mesh(t,leafGeometry,greens[2],.5*s,2.15*s,.22*s,.65*s,.8*s,.65*s);}
  trees.push({id,group:t,x,z,r:.18*s,canopy:1.1*s,removed:false,hiddenByFloor:false});
 }
 const pond=POND;
 for(let i=0;i<180;i++){
  const x=min+2+rnd()*(size-4),z=min+2+rnd()*(size-4);
  if(x>-.8&&x<16.8&&z>-.8&&z<16.8)continue;
  if(z>10&&Math.abs(x-pathCenter(z))<2)continue;
  if(((x-pond.x)/(pond.rx+2))**2+((z-pond.z)/(pond.rz+2))**2<1)continue;
  if(trees.some(t=>Math.hypot(t.x-x,t.z-z)<2.05))continue;
  addTree(x,z,.85+rnd()*.65,rnd()>.35);
 }
 [[1,1,1.05],[3,-1,1.3],[13,0,1.25],[15.4,4,.95],[.8,6.2,1.05],[15,13,1.25],[1,14,.95],[12.8,16.5,1]].forEach(([x,z,s],i)=>addTree(x,z,s,i%3!==0));
 // Skip the old paving's random widths to keep saved scenery IDs at the same coordinates.
 for(let z=11;z<max-1;z+=.62)rnd();
 for(let i=0;i<75;i++){
  const x=min+1+rnd()*(size-2),z=min+1+rnd()*(size-2);
  if(x>2&&x<14&&z>2&&z<15)continue;
  if(Math.abs(x-pathCenter(z))<1.8&&z>10)continue;
  const r=.13+rnd()*.35;addRock(x,z,r,i%3?'#849572':'#9fa390',[1.35,.68,1]);
 }
 const pondMesh=new THREE.Mesh(new THREE.CircleGeometry(1,48),new THREE.MeshStandardMaterial({color:'#2ac8d6',roughness:.22,metalness:.25,transparent:true,opacity:.85}));
 pondMesh.rotation.x=-Math.PI/2;pondMesh.position.set(pond.x,.027,pond.z);pondMesh.scale.set(pond.rx,pond.rz,1);group.add(pondMesh);
 for(let i=0;i<24;i++){const a=i/24*Math.PI*2;addRock(pond.x+Math.cos(a)*pond.rx,pond.z+Math.sin(a)*pond.rz,.3,'#9da48b',[1.3,.5,1]);}
 // Mushrooms, fallen logs and warm trail lanterns.
 const mushroomSites=new Map();
 for(let i=0;i<28;i++){
  // Keep exactly one seeded draw per mushroom so every existing scenery id,
  // shrub, star and firefly retains its previous position.
  const t=trees[Math.floor(rnd()*trees.length)],duplicate=mushroomSites.get(t.id)||0;
  mushroomSites.set(t.id,duplicate+1);
  const x=t.x+(duplicate?Math.cos(.7+duplicate*1.7)*.85:.65),z=t.z+(duplicate?Math.sin(.7+duplicate*1.7)*.85:.55);
  const id=`mushroom:${i}`,type=i%2?'flyagaric':'mushroom';
  const m=addNatureVisual({type,x:x-.5,z:z-.5,rotation:0},{THREE,parent:group,box,blob,cylinder,mat});
  m.position.set(x,0,z);
  m.name=id;m.userData={kind:'nature',piece:{natureId:id,type,x,z,rotation:0}};
  mushrooms.push({soft:true,id,group:m,x,z,r:.16,canopy:0,removed:false,hiddenByFloor:false});
 }
 const props=[];
 for(const [x,z] of [[-4,14],[19,21],[-12,-7]]){const log=cylinder(group,x,.25,z,.25,.3,2.4,'#795b40',9);log.rotation.z=Math.PI/2;props.push({x,z,object:log,wide:true});}
 const warm=new THREE.MeshStandardMaterial({color:'#ffe2a2',emissive:'#ffbd58',emissiveIntensity:0,roughness:.45});
 for(const z of [13.8,21,29,36]){const x=pathCenter(z)+1.25;const lampPost=new THREE.Group();group.add(lampPost);props.push({x,z,object:lampPost});cylinder(lampPost,x,.62,z,.035,.045,1.25,'#3e5146',6);box(lampPost,x,1.2,z,.27,.05,.27,'#34463d');const lamp=new THREE.Mesh(new THREE.BoxGeometry(.18,.26,.18),warm);lamp.position.set(x,1.37,z);lampPost.add(lamp);box(lampPost,x,1.53,z,.3,.06,.3,'#34463d');const light=new THREE.PointLight('#ffce82',0,6,2);light.position.set(x,1.4,z);lampPost.add(light);lights.push(light);}
 const starPositions=[];for(let i=0;i<260;i++){const angle=rnd()*Math.PI*2,y=25+rnd()*50,r=38+rnd()*40;starPositions.push(center+Math.cos(angle)*r,y,center+Math.sin(angle)*r);}
 const starGeometry=new THREE.BufferGeometry();starGeometry.setAttribute('position',new THREE.Float32BufferAttribute(starPositions,3));
 const stars=new THREE.Points(starGeometry,new THREE.PointsMaterial({color:'#e7f1ff',size:.13,transparent:true,opacity:0,depthWrite:false,sizeAttenuation:true}));scene.add(stars);
 const flyGeo=new THREE.SphereGeometry(.025,5,4),flyMat=new THREE.MeshBasicMaterial({color:'#d9f58b',transparent:true,opacity:0});
 for(let i=0;i<24;i++){const x=-2+rnd()*21,z=14+rnd()*12,m=new THREE.Mesh(flyGeo,flyMat);m.position.set(x,.5+rnd(),z);group.add(m);fireflies.push({m,x,z,phase:rnd()*10});}
 const moon=new THREE.Mesh(new THREE.SphereGeometry(2,16,12),new THREE.MeshBasicMaterial({color:'#eff0d8'}));moon.position.set(-18,37,-20);scene.add(moon);moon.visible=false;
 // Generate shrubs last: existing scenery keeps its original seeded positions.
 for(let attempt=0;attempt<250&&bushes.length<20;attempt++){
  const x=min+2+rnd()*(size-4),z=min+2+rnd()*(size-4);
  if(x>-.8&&x<16.8&&z>-.8&&z<16.8)continue;
  if(z>10&&Math.abs(x-pathCenter(z))<2)continue;
  if(((x-pond.x)/(pond.rx+1))**2+((z-pond.z)/(pond.rz+1))**2<1)continue;
  if(trees.some(t=>Math.hypot(t.x-x,t.z-z)<1.35)||bushes.some(b=>Math.hypot(b.x-x,b.z-z)<1.5))continue;
  const id=`bush:${bushes.length}`,type=bushes.length%4===0?'flowerbush':'bush';
  const b=addNatureVisual({type,x:x-.5,z:z-.5,rotation:0},{THREE,parent:group,box,blob,cylinder,mat});
  b.position.set(x,0,z);
  b.name=id;b.userData={kind:'nature',piece:{natureId:id,type,x,z,rotation:0}};
  bushes.push({soft:true,id,group:b,x,z,r:.35,canopy:.55,removed:false,hiddenByFloor:false});
 }
 const refreshFlowers=plantWildflowers(group,trees);
 const plants=[...trees,...bushes,...rocks,...mushrooms],plantById=new Map(plants.map(p=>[p.id,p]));
 const removedIds=new Set();
 const floorSet=new Set();
 function syncRemoval(p){p.removed=removedIds.has(p.id)||p.hiddenByFloor;p.group.visible=!p.removed;}
 function setFloors(floors){extra.setFloors(floors);floorSet.clear();floors.forEach(f=>floorSet.add(`${f.x},${f.z}`));for(const {object,x,z,wide} of props){
    object.visible=!(wide?[-1,0,1]:[0]).some(d=>floorSet.has(Math.floor(x+d)+','+Math.floor(z)));
  }
  for(const p of plants){p.hiddenByFloor=false;for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)if(floorSet.has(`${Math.floor(p.x)+dx},${Math.floor(p.z)+dz}`))p.hiddenByFloor=true;syncRemoval(p);}refreshFlowers();}
 function setRemoved(ids=[]){extra.setRemoved(ids);removedIds.clear();for(const id of ids)if(plantById.has(id))removedIds.add(id);plants.forEach(syncRemoval);refreshFlowers();}
 function canTraverse(x,z,r=.18,vehicle=false){if(isInPond(x,z,r))return false;if(floorSet.has(`${Math.floor(x)},${Math.floor(z)}`))return true;return extra.canTraverse(x,z,r,vehicle)&&!plants.some(p=>!p.removed&&(!vehicle||!p.soft)&&Math.hypot(x-p.x,z-p.z)<p.r+r);}
 function update({night,time,camera,player,playing}){
  extra.update({camera,player,playing});
  stars.material.opacity=night*.85;moon.visible=night>.25;warm.emissiveIntensity=night*2;lights.forEach(l=>l.intensity=night*5);
  flyMat.opacity=night*.9;fireflies.forEach(f=>{f.m.position.y=.8+Math.sin(time*.7+f.phase)*.45;f.m.position.x=f.x+Math.sin(time*.3+f.phase)*.7;});
  for(const t of trees){
   let hidden=t.removed;
   if(playing&&!hidden){const dx=camera.position.x-player.x,dz=camera.position.z-player.z,l=dx*dx+dz*dz;const p=l?Math.max(0,Math.min(1,((t.x-player.x)*dx+(t.z-player.z)*dz)/l)):0;hidden=p>.08&&Math.hypot(t.x-player.x-dx*p,t.z-player.z-dz*p)<t.canopy+.45;}
   t.group.visible=!hidden;
  }
 }
 return {group,pond,obstacles:()=>[...trees,...rocks].filter(p=>!p.removed&&!p.hiddenByFloor).concat(extra.obstacles()),brush:(x,z,r)=>bushes.some(p=>!p.removed&&Math.hypot(x-p.x,z-p.z)<p.r+r)||extra.brush(x,z,r),trees:()=>[...trees.filter(t=>!t.removed),...extra.trees()],canTraverse,setFloors,setRemoved,setExpansions:extra.setExpansions,update,treeCount:trees.length,bushCount:bushes.length,rockCount:rocks.length,mushroomCount:mushrooms.length,
  editableObjects:()=>[...plants.filter(p=>p.group.visible).map(p=>p.group),...extra.editableObjects()],
  getPlant:id=>plantById.get(id)?.group||extra.getPlant(id)};
}
