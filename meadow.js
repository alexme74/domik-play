import * as THREE from './vendor/three.module.js';

// Decorative undergrowth has a separate random stream. Never consume the
// forest generator's draws or change IDs used by saved maps.
export function plantWildflowers(parent,trees){
 let seed=4091;
 const rand=()=>((seed=seed*16807%2147483647)-1)/2147483646;
 const shape=new THREE.IcosahedronGeometry(1,0);
 const samples=[],pose=new THREE.Object3D(),tone=new THREE.Color();
 const petal=(x,y,z,w,h,d,angle,color,tilt=0)=>{
  pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(0,angle,tilt,'YXZ');pose.updateMatrix();
  samples.push([pose.matrix.clone(),color]);
 };
 const groups=[];
 for(const tree of trees){
  const start=samples.length;
  const n=3+Math.floor(rand()*6),a=rand()*Math.PI*2;
  for(let i=0;i<n;i++){
   const angle=a+rand()*1.6,r=.49+rand()*.47;
   const x=tree.x+Math.sin(angle)*r,z=tree.z+Math.cos(angle)*r,height=.10+rand()*.14;
   for(const k of [-1,0,1])petal(x+.053*k,.06,z,.035,.07+.047*rand(),.028,0,k?'#6cb43b':'#98c844',-.67*k);
   if(i>2)continue;
   const color=['#fffcdf','#ffc028','#ff745b','#fff9f1'][Math.floor(rand()*4)];
   petal(x,height/2,z,.015,height/2,.015,0,'#59913e');
   for(let j=0;j<5;j++){
    const u=j*2*Math.PI/5;
    petal(x+.046*Math.cos(u),height,z-.046*Math.sin(u),.047,.021,.034,u,color,.32);
   }
   petal(x,height+.009,z,.036,.032,.036,0,'#ffb31f');
  }
  groups.push({tree,start,end:samples.length});
 }
 const sprigs=new THREE.InstancedMesh(shape,new THREE.MeshLambertMaterial({color:0xffffff}),samples.length);
 sprigs.name='woodland-flowers';sprigs.receiveShadow=true;sprigs.frustumCulled=false;
 parent.add(sprigs);
 return ()=>{
  let count=0;
  for(const {tree,start,end} of groups)if(!tree.removed)for(let j=start;j<end;j++){
   const [matrix,color]=samples[j];sprigs.setMatrixAt(count,matrix);sprigs.setColorAt(count++,tone.set(color));
  }
  sprigs.count=count;sprigs.instanceMatrix.needsUpdate=true;if(sprigs.instanceColor)sprigs.instanceColor.needsUpdate=true;
 };
}
