import {createWildlifeSimulation} from './wildlife-model.js?v=admin1';
import {addWildlifeVisual,updateWildlifeVisual,disposeWildlifeVisual} from './wildlife-visuals.js?v=grove1';

export function createWildlife({THREE,scene,canTraverse}){
 const group=new THREE.Group();group.name='forest-wildlife';scene.add(group);
 const simulation=createWildlifeSimulation({canTraverse}),models=new Map();let elapsed=0;
 function render(){
  const live=new Set(simulation.animals.map(a=>a.id));
  for(const [id,model] of models)if(!live.has(id)){group.remove(model);disposeWildlifeVisual(model);models.delete(id);}
  for(const a of simulation.animals){
   let model=models.get(a.id);
   if(!model){model=addWildlifeVisual(a.type,{THREE,parent:group,variation:Number(a.id.split('-')[1])%3});models.set(a.id,model);}
   model.position.set(a.x,0,a.z);model.rotation.y=a.heading;
   updateWildlifeVisual(model,{time:elapsed+a.phase,speed:a.speed,alert:a.alert});
  }
 }
 function sync(state,focus){simulation.sync(state,focus);render();}
 function update(dt,{playing,player}){simulation.update(dt,{playing,player});if(playing)elapsed+=dt;render();}
 return {group,sync,update};
}
