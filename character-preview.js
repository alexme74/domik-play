import * as THREE from './vendor/three.module.js';
import { createAvatar } from './avatar.js?v=lifeart1';

// Render only on interaction or resize. The preview and the world use the same rig.
export function createCharacterPreview(canvas) {
  const renderer = new THREE.WebGLRenderer({canvas, alpha:true, antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,.01,12);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff6e7','#d2e2d3',1.65));
  const key = new THREE.DirectionalLight('#fff4e2',1.8);
  key.position.set(3,5,-4);
  const rim = new THREE.DirectionalLight('#fff1c8',2);
  rim.position.set(-3,4,3);
  scene.add(key,rim);
  let model, signature, last;
  function disposeModel() {
    if (!model) return;
    scene.remove(model.group);
    const materials=new Set(), geometry=new Set();
    model.group.traverse(node=>{
      if (!node.isMesh) return;
      materials.add(node.material); if(!node.userData.sharedGeometry)geometry.add(node.geometry);
    });
    for(const material of materials){material.map?.dispose();material.dispose();}
    for(const shape of geometry) shape.dispose();
  }
  function render(view) {
    if (!view) return;
    last=view;
    const {appearance,outfit,rotation,portrait}=view;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if (!width || !height) return;
    const next=JSON.stringify(appearance);
    if (next!==signature) {
      disposeModel();
      model=createAvatar({scene,appearance});
      model.group.visible=true;
      signature=next;
    }
    model.setOutfit(outfit);
    model.group.getObjectByName('player-marker').visible=false;
    model.update({x:0,z:0,facing:rotation,bob:0},1,false);
    const scale=model.heightScale;
    const ears=outfit==='bunny-club'?.18:0;
    const span=portrait ? Math.max(.81+ears,.65*height/width)*scale : Math.max(1.85+ears,.93*height/width)*Math.max(.83,scale);
    const center=portrait ? (model.eyeHeight.stand-.015+ears/2) : span*.474;
    camera.top=span/2;camera.bottom=-span/2;
    camera.right=span*width/height/2;camera.left=-camera.right;
    camera.position.set(0,center+(portrait?.04:.38),-4);
    camera.lookAt(0,center,0);
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    renderer.render(scene,camera);
  }
  const observer=new ResizeObserver(()=>render(last));
  observer.observe(canvas);
  return {render, destroy() {
    observer.disconnect();disposeModel();renderer.dispose();renderer.forceContextLoss();
  }};
}
