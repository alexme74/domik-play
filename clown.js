// Load the circus asset and its decoders only on a clown raid. Keep the
// glTF resources per world and independent skeletons for live and fallen actors.
export async function prepareClown(){
 const [{GLTFLoader},{MeshoptDecoder},{clone}]=await Promise.all([
  import('./vendor/gltf-loader.js'),import('./vendor/meshopt-decoder.js'),import('./vendor/skeleton-utils.js')
 ]);
 const url=new URL('./clown-boom.glb?v=boom1',import.meta.url);
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url.href);
 let skin;
 scene.traverse(node=>{if(node.isSkinnedMesh)skin=node;});
 if(!skin?.material.map||!skin.skeleton.getBoneByName('HandL'))throw new Error('Incomplete clown asset');
 return {instantiate:()=>clone(scene),dispose(){
  skin.geometry.dispose();skin.material.map.dispose();skin.material.map.source.data?.close?.();
  skin.material.dispose();skin.skeleton.dispose();
 }};
}

// The imported bind pose faces +Z. Convert rotations in the character frame
// to the individual rest basis of each Blender bone, including mirrored limbs.
export function createClown(asset,{THREE:T}){
 const root=new T.Group(),body=asset.instantiate();
 root.name='Clown Boom';root.add(body);body.updateMatrixWorld(true);
 const joints=Object.create(null);
 let skin;
 body.traverse(node=>{
  if(node.isSkinnedMesh)skin=node;
  if(!node.isBone)return;
  const basis=node.getWorldQuaternion(new T.Quaternion());
  joints[node.name]={node,base:node.quaternion.clone(),basis,inv:basis.clone().invert()};
 });
 const rotation=new T.Quaternion(),angles=new T.Euler();
 function turn(name,x=0,y=0,z=0){
  const j=joints[name];
  rotation.setFromEuler(angles.set(x,y,z,'YXZ'));
  j.node.quaternion.copy(j.base).multiply(j.inv).multiply(rotation).multiply(j.basis);
 }
 skin.castShadow=skin.receiveShadow=true;
 skin.material=skin.material.clone();
 skin.material.map.anisotropy=2;
 skin.userData.sharedGeometry=true;skin.userData.ownedMaterial=true;
 skin.material.emissive.setHex(0xff5728);
 skin.material.emissiveIntensity=0;
 // The bind pose bounds alone would cull an outstretched throwing arm.
 skin.frustumCulled=false;
 // Picking the skinned surface would skin 27,410 triangles on the CPU per
 // aim query. Attach low-poly hit volumes to the actual animated bones.
 skin.raycast=()=>{};
 const hull=new T.SphereGeometry(1,10,7),hidden=new T.MeshBasicMaterial({visible:false});
 function attach(name,obj,x,y,z){
  const {node,inv}=joints[name];
  obj.position.set(x,y,z);node.worldToLocal(obj.position);
  obj.quaternion.copy(inv);node.add(obj);
  return obj;
 }
 function hit(name,x,y,z,w,h,d,angle=0){
  const shape=attach(name,new T.Mesh(hull,hidden),x,y,z);
  shape.name='clown-contact';shape.scale.set(w,h,d);
  shape.rotateZ(angle);shape.userData.sharedGeometry=true;
 }
 hit('Head',0,4.55,.09,.43,.63,.49);
 hit('Chest',0,3.98,.04,.68,.35,.56);
 hit('Chest',0,3.54,0,.7,.55,.44);
 hit('Spine',0,3.05,.02,.46,.51,.4);
 hit('Hips',0,2.47,-.05,.66,.61,.42);
 for(const s of [-1,1]){
  const k=s>0?'L':'R';
  hit('Arm'+k,s*.856,3.514,-.14,.293,.546,.271,s*.527);
  hit('Elbow'+k,s*1.22,2.841,.105,.257,.507,.328,s*.455);
  hit('Hand'+k,s*1.44,2.26,.39,.207,.323,.226);
  hit('Thigh'+k,s*.428,1.793,-.134,.343,.76,.385,s*.17);
  hit('Shin'+k,s*.57,.762,-.053,.228,.59,.241);
  hit('Boot'+k,s*.72,.194,.27,.326,.178,.567);
 }
 const grip=attach('HandL',new T.Group(),1.465,2.297,.379);
 const balloons=new T.Group();
 root.add(balloons);
 const latex=new T.SphereGeometry(1,20,15);
 const stringMaterial=new T.MeshStandardMaterial({color:0xffdfa4,roughness:.56});
 const cord=new T.CylinderGeometry(.009,.009,1,5),tip=new T.CylinderGeometry(.019,.063,.09,8);
 const up=new T.Vector3(0,1,0),end=new T.Vector3();
 const knots=[];
 for(const [x,y,z,color] of [[.515,2.14,.234,0xda1031],[1.314,2.433,-.207,0x241832],[.68,3.088,-.392,0xfa2a27],[1.481,1.749,.427,0xff9324]]){
  const material=new T.MeshStandardMaterial({color,roughness:.22,metalness:.09});
  const ball=new T.Mesh(latex,material),thread=new T.Mesh(cord,stringMaterial),knot=new T.Mesh(tip,material);
  ball.scale.set(.415,.537,.415);ball.castShadow=true;
  for(const part of [ball,thread,knot]){part.userData.sharedGeometry=true;balloons.add(part);}
  knots.push({x,y,z,ball,thread,knot});
 }
 function float(t){
  grip.getWorldPosition(balloons.position);root.worldToLocal(balloons.position);
  for(const {x,y,z,ball,thread,knot} of knots){
   ball.position.set(x+.124*Math.sin(1.83*t+y),y+.063*Math.cos(2*t+z),z+.1*Math.sin(1.76*t+x));
   end.copy(ball.position);end.y-=.54;
   knot.position.copy(end);
   thread.position.copy(end).multiplyScalar(.5);thread.scale.y=end.length();
   thread.quaternion.setFromUnitVectors(up,end.normalize());
  }
 }
 let gait=0,last=0,phase=0,releasePoint;
 const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
 function animate(t,moving,charge,flash){
  const dt=Math.min(.1,Math.max(0,t-last));last=t;
  gait+=((moving?1:0)-gait)*(1-Math.exp(-dt*10));
  phase+=dt*3.85;
  const stride=Math.sin(phase)*gait,lift=Math.cos(phase)*gait;
  const inhale=Math.sin(2.32*t),brace=smooth(0,.115,charge),release=smooth(.105,.33,charge);
  const cast=release*(1-smooth(.38,.93,charge)),pull=brace-release;
  body.position.y=.014-.036*gait+.011*stride*stride+.006*inhale;
  turn('Hips',0,-stride*.081,.026*lift);
  turn('Spine',.023+.058*cast-.082*pull-.087*flash,stride*.063+.114*pull,-.048*cast);
  turn('Chest',.015*inhale-.093*flash,.082*stride-.24*cast+.042*Math.sin(t),-.037*lift);
  turn('Head',.045*Math.sin(t*1.65)-.134*pull+.064*cast,-.054*stride-.082*Math.sin(t*1.4),.064*Math.cos(t*.89)+.104*pull);
  turn('Coat',.029-.013*inhale+.056*gait,.056*stride,.032*lift);
  for(const s of [-1,1]){
   const k=s>0?'L':'R',knee=Math.max(0,-lift*s)*.31;
   turn('Thigh'+k,-stride*s*.188-knee*.42);
   turn('Shin'+k,knee);
   turn('Boot'+k,stride*s*.164-knee*.63);
   const throwing=s===1;
   turn('Arm'+k,s*stride*.193+(throwing?.38*pull-1.08*cast:.081*cast)-.043*inhale,0,s*(.035+.032*inhale+(throwing?.2*pull:.19*cast)));
   turn('Elbow'+k,-.074-.053*inhale-(throwing?.45*pull+.126*cast:.05));
   turn('Hand'+k,.052*inhale+(throwing?.34*cast:0));
  }
  skin.material.emissiveIntensity=flash*.53;
  float(t);
 }
 function fall(u,bounce){
  if(!releasePoint&&u<.74){
   float(last);
   releasePoint=balloons.position.clone();
  }
  balloons.visible=u<.74;
  if(balloons.visible){
   balloons.position.copy(releasePoint);
   balloons.position.y+=5.5*u;
   balloons.position.x+=.54*u;
   balloons.scale.setScalar(1-smooth(.42,.74,u));
  }
  skin.material.emissiveIntensity=0;
  body.rotation.x=-Math.PI*.5*u;
  body.position.y=.525*u*u*u+.59*u*(1-u)+bounce;
  turn('Head',.062*u,.218*u);turn('Chest',.006*u);
  turn('Spine',.025*u);turn('Hips');turn('Coat',-.323*u);
  for(const s of [-1,1]){
   const k=s===1?'L':'R';
   turn('Arm'+k,-.12*Math.sin(Math.PI*u),0,s*.35*u);
   turn('Elbow'+k,.326*u);turn('Hand'+k,.16*u);
   turn('Thigh'+k,-.074*u,0,.06*u*s);turn('Shin'+k,.195*u);turn('Boot'+k,.46*u);
  }
 }
 return {root,animate,fall,hand:()=>grip.getWorldPosition(new T.Vector3()),dispose(){
  skin.skeleton.dispose();hull.dispose();hidden.dispose();
  for(const g of [latex,cord,tip,stringMaterial])g.dispose();
  for(const {ball} of knots)ball.material.dispose();
 }};
}
