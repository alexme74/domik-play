import * as THREE from './vendor/three.module.js';
import { createAvatar } from './avatar.js?v=glade2';

// Render on demand unless the player has explicitly requested a motion preview.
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
  let model, signature, last,frame=0,previous=0,path=0;
  function draw(dt){
    const {rotation,speed}=last;
    path+=speed*dt;
    model.group.rotation.y=rotation;
    model.update({x:0,z:-path,facing:rotation,bob:path*3.7},dt,speed>0);
    model.group.position.z=0;
    model.group.getObjectByName('player-marker').visible=false;
    renderer.render(scene,camera);
  }
  function tick(now){
    frame=requestAnimationFrame(tick);
    if(now-previous<32)return;
    draw(Math.min((now-previous)/1000,.08));previous=now;
  }
  function disposeModel() {
    if (!model) return;
    scene.remove(model.group);
    const materials=new Set(), geometry=new Set();
    model.group.traverse(node=>{
      if (!node.isMesh) return;
      if(node.isSkinnedMesh)node.skeleton.dispose();
      materials.add(node.material); if(!node.userData.sharedGeometry)geometry.add(node.geometry);
    });
    for(const material of materials){material.map?.dispose();material.dispose();}
    for(const shape of geometry) shape.dispose();
  }
  function render(view) {
    if (!view) return;
    const stopping=last?.speed&&!view.speed;
    last={speed:0,...view};
    const {appearance,outfit,portrait}=last;
    if(!last.speed){cancelAnimationFrame(frame);frame=0;}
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
    if(stopping){
      // Finish the deceleration before the last static render.
      for(let i=0;i<9;i++)model.update({x:0,z:-path,facing:last.rotation,bob:0},.08,false);
    }
    const scale=model.heightScale;
    const ears=outfit==='bunny-club'?.18:0;
    const span=portrait ? Math.max(.564+ears,.388*height/width)*scale : Math.max(1.736+ears,.826*height/width)*Math.max(.83,scale);
    const center=portrait ? (model.eyeHeight.stand-.015+ears/2) : span*.468;
    camera.top=span/2;camera.bottom=-span/2;
    camera.right=span*width/height/2;camera.left=-camera.right;
    camera.position.set(0,center+(portrait?.04:.38),-4);
    camera.lookAt(0,center,0);
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    draw(0);
    if(last.speed&&!frame){previous=performance.now();frame=requestAnimationFrame(tick);}
  }
  const observer=new ResizeObserver(()=>render(last));
  observer.observe(canvas);
  return {render, destroy() {
    cancelAnimationFrame(frame);observer.disconnect();disposeModel();renderer.dispose();renderer.forceContextLoss();
  }};
}
