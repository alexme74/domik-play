// Keep one immutable glTF per model per world. Each actor has its own pose.
export async function loadRig(url,valid){
 const [{GLTFLoader},{MeshoptDecoder},{clone}]=await Promise.all([
  import('./vendor/gltf-loader.js'),import('./vendor/meshopt-decoder.js'),import('./vendor/skeleton-utils.js')
 ]);
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url.href);
 const skins=[];
 scene.traverse(node=>{if(node.isSkinnedMesh)skins.push(node);});
 function dispose(){
  for(const skeleton of new Set(skins.map(s=>s.skeleton)))skeleton.dispose();
  for(const skin of skins){
   skin.geometry.dispose();
   const map=skin.material.map;
   if(map){map.dispose();map.source.data?.close?.();}
   skin.material.dispose();
  }
 }
 if(!skins.length||!valid(skins)){
  dispose();
  throw new Error('Incomplete raid asset');
 }
 return {instantiate:()=>clone(scene),dispose};
}
