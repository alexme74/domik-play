import {GLTFLoader} from './vendor/gltf-loader.js';
import {MeshoptDecoder} from './vendor/meshopt-decoder.js';
import {clone} from './vendor/skeleton-utils.js';

const sources=new Map();
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

// Geometry is immutable across actors. Only rig transforms and tints are per instance.
export async function decodeForestModel(name,bytes){
 const {scene}=await loader.parseAsync(bytes,'');
 scene.updateMatrixWorld(true);
 sources.set(name,scene);
}

export function forestModel(name){
 return sources.get(name);
}

export function forestActor(name){
 const template=forestModel(name);
 return template?clone(template):null;
}

export async function preloadForestModels(names){
 if(typeof window==='undefined'||!/^https?:$/.test(globalThis.location?.protocol))return;
 await Promise.all(names.map(async name=>{
  if(sources.has(name))return;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),9000);
  try{
   const response=await fetch(new URL('./'+name+'.glb?v=lifeart1',import.meta.url),{signal:controller.signal});
   if(!response.ok)throw new Error(String(response.status));
   await decodeForestModel(name,await response.arrayBuffer());
  }catch(error){
   console.warn('Using the built-in model for '+name,error);
  }finally{clearTimeout(timer);}
 }));
}
