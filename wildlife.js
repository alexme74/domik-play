import {createWildlifeSimulation} from './wildlife-model.js?v=paws1';
import {addWildlifeVisual,updateWildlifeVisual,disposeWildlifeVisual} from './wildlife-visuals.js?v=paws1';

export function createWildlife({THREE,scene,canTraverse}){
 const group=new THREE.Group();group.name='forest-wildlife';scene.add(group);
 const simulation=createWildlifeSimulation({canTraverse}),models=new Map();let elapsed=0;
 function render(dt=0){
  const live=new Set(simulation.animals.map(a=>a.id));
  for(const [id,model] of models)if(!live.has(id)){group.remove(model);disposeWildlifeVisual(model);models.delete(id);}
  for(const a of simulation.animals){
   let model=models.get(a.id);
   if(model&&model.userData.kind!==a.type){group.remove(model);disposeWildlifeVisual(model);model=null;}
   if(!model){model=addWildlifeVisual(a.type,{THREE,parent:group,variation:Number(a.id.split('-')[1])%3});model.userData.kind=a.type;models.set(a.id,model);model.rotation.y=a.heading;}
   const turn=a.heading-model.rotation.y;
   model.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*21));
   model.position.set(a.x,0,a.z);
   const offset=Number(a.id.split('-')[1])*.69;
   updateWildlifeVisual(model,{time:elapsed+offset,speed:a.speed,phase:a.phase,alert:a.alert,dt});
  }
 }
 function sync(state,focus){simulation.sync(state,focus);render();}
 function update(dt,{playing,player,replica,others}){
  if(!playing)return;
  if(replica)simulation.follow(dt);else simulation.update(dt,{playing,player,others});
  elapsed+=dt;render(dt);
 }
 const q=n=>Math.round(n*1000)/1000;
 function broadcast(){return simulation.animals.map(a=>[a.id,a.type,q(a.x),q(a.z),q(a.heading),q(a.speed),a.alert,q(a.phase)]);}
 return {group,sync,update,broadcast,receive:simulation.adopt};
}
