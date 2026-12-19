import * as THREE from './vendor/three.module.js';

// All the little tapered strokes attached to a joint share one indexed mesh.
// Use a parallel-transport frame so that bends don't twist the highlights.
export function strokeBundle(parent,name,radial=8,hair=false) {
 const positions=[],indices=[],colors=[];
 function stroke(points,width,color,end=.08,segments=12,shine=.07){
  const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  path.arcLengthDivisions=segments*3;
  const {normals,binormals}=path.computeFrenetFrames(segments,false);
  const start=positions.length/3,base=new THREE.Color(color);
  for(let i=0;i<=segments;i++){
   const t=i/segments,c=path.getPointAt(t);
   const radius=width*(.68+.32*Math.sin(Math.min(1,t*2)*Math.PI/2))*(1-(1-end)*Math.pow(t,2.7));
   for(let j=0;j<radial;j++){
    const a=j/radial*Math.PI*2;
    const fibre=hair?Math.sin(9*a+.87*t)+.48*Math.sin(a*5-1.32*t):0;
    const r=radius*(1+fibre*.036);
    const v=c.clone().addScaledVector(normals[i],Math.cos(a)*r).addScaledVector(binormals[i],Math.sin(a)*r);
    positions.push(v.x,v.y,v.z);
    const glow=1+shine*(Math.cos(a*3+t*2)+.3)-.1*t+fibre*.161;
    colors.push(base.r*glow,base.g*glow,base.b*glow);
    if(i<segments){
     const k=start+i*radial+j,l=start+i*radial+(j+1)%radial;
     indices.push(k,l,k+radial,l,l+radial,k+radial);
    }
   }
  }
 }
 function build(){
  if(!positions.length)return;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}));
  mesh.name=name;mesh.userData.ownedGeometry=true;mesh.userData.ownedMaterial=true;
  mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);
  return mesh;
 }
 return {stroke,build};
}
