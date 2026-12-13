import * as THREE from './vendor/three.module.js';

// Original game props. Bake the layered, bevelled silhouettes into one shared
// vertex-coloured mesh per look, including the small highlights on both sides.
const looks=new Map();
const finish=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.22,roughness:.56});
const graphite=0x313943,black=0x1b2026,steel=0x515c68,edge=0x838e98,walnut=0x985632,
 leather=0x633c2b,grain=0xc4804b,olive=0x676547,sand=0xa38e65;

function sculpt(kind){
 const positions=[],colors=[],normals=[];
 const basis=new THREE.Matrix4().makeBasis(new THREE.Vector3(0,-1,0),new THREE.Vector3(0,0,-1),new THREE.Vector3(1,0,0));
 function append(shape,color){
  const {position,normal}=shape.attributes,tint=new THREE.Color(color);
  const count=shape.index?.count??position.count;
  for(let i=0;i<count;i++){
   const v=shape.index?shape.index.getX(i):i;
   positions.push(position.getX(v),position.getY(v),position.getZ(v));
   normals.push(normal.getX(v),normal.getY(v),normal.getZ(v));
   const light=.94-.18*normal.getZ(v);
   colors.push(tint.r*light,tint.g*light,tint.b*light);
  }
  shape.dispose();
 }
 function panel(color,width,outline,side=0){
  const shape=new THREE.Shape(outline.map(([along,up])=>new THREE.Vector2(along,up)));
  const bevel=Math.min(.32,width*.12);
  const g=new THREE.ExtrudeGeometry(shape,{depth:width-bevel*2,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:3});
  append(g.translate(0,0,side-width/2+bevel).applyMatrix4(basis),color);
 }
 const band=(color,width,a,b,h,k,offset=0)=>panel(color,width,[[a,h],[b,h],[b,k],[a,k]],offset);
 function round(color,r,a,b,up=0){
  append(new THREE.CylinderGeometry(r,r,b-a,12).translate(0,-(a+b)/2,-up),color);
 }
 function trim(from,to,top,side,colour,count){
  for(const sign of [-1,1])for(let i=0;i<count;i++){
   const u=from+(to-from)*i/count;
   panel(colour,.36,[[u,top],[u+.53,top],[u+.07,top-2.5],[u-.46,top-2.5]],side*sign);
  }
 }
 // Profile coordinates are in the artist's local grid, facing down local Y.
 const end=[0,17,47,56,52][kind];
 if(kind===1){
  panel(black,5.4,[[-5,1],[15,1],[15,-3],[5,-3],[3,-5],[1,-14],[-5,-14],[-3,-4],[-6,-2]]);
  panel(steel,5.6,[[-5,2.4],[15.7,2.4],[16,.8],[16,-1.2],[-5,-1.2]]);
  band(edge,4.7,-4.4,15.4,2.35,2.68);
  band(steel,3.6,-1,13,2.6,2.83);
  round(black,1.24,15.6,end);
  band(black,2,13,14.7,2.6,3.2);
  band(black,3,-4.5,-2.4,2.5,3.25);
  panel(graphite,5.75,[[-2.7,-4],[2.3,-4],[.7,-13],[-4.45,-13]]);
  trim(-3.9,1,1.65,2.87,black,4);
  for(const side of [-1,1])band(black,.35,4,10.4,-.7,1.73,side*2.82);
 }else{
  const heavy=kind===3,wood=kind===4;
  const paint=wood?walnut:heavy?olive:graphite;
  panel(paint,6.8,[[-23,2],[-10,2],[-4,.9],[-3,-3],[-11,-4],[-23,-8]]);
  band(black,7.1,-24,-22.8,-8,2.1);
  panel(black,5.6,[[-2,-1],[3,-2],[.4,-13],[-5,-13]]);
  if(wood){
   round(steel,1.79,10,end);
   band(graphite,.95,10,50,1.69,1.91);
   round(graphite,1.22,11,41,-3.2);
   panel(graphite,7.2,[[-6,2.6],[13,2.6],[13,-3.8],[-2,-4],[-6,-2]]);
   band(steel,6.4,-5.8,12.8,2.53,2.92);
   band(leather,6.7,-7,-5.9,1.4,2.68);
   panel(walnut,6.6,[[13,.3],[32,.3],[31,-4.9],[14,-5.3]]);
   trim(16,30,-1,3.34,leather,8);
   for(const s of [-1,1]){
    panel(grain,.3,[[-21,.6],[-13,1],[-8,.4],[-17,-.15]],3.43*s);
    band(steel,.32,1,11,-.9,1.42,3.68*s);
   }
  }else{
   round(graphite,heavy?2:1.48,20,end-3);
   round(black,heavy?2.52:1.97,end-4,end);
   round(steel,heavy?2.6:2.1,end-4,end-3.1);
   panel(graphite,8,[[-7,3.6],[17,3.6],[18,-3.3],[3,-4.8],[-6,-3.1]]);
   band(steel,6.5,-6,17,3.5,4.2);
   band(black,5.5,-5,18,4,4.9);
   for(let s=0;s<8;s++)band(graphite,5.57,-4+s*2.7,-2.45+s*2.7,4.86,5.23);
   for(const side of [-1,1])band(steel,.51,17,heavy?35:30,2.49,2.89,side*2.87);
   panel(paint,7.45,[[16,2.6],[heavy?36:31,2.6],[heavy?36:31,-2.1],[26,-3.7],[16,-3.7]]);
   trim(18,heavy?35:30,1.6,3.76,black,heavy?7:5);
   if(heavy){
    band(olive,12,3.8,17.8,-13,-4.2);
    band(black,12.4,3.45,18.1,-6,-4.25);
    band(sand,12.16,6,8,-12.4,-6.3);
    band(steel,7.4,-4,12,4.8,6.2);
    band(graphite,5.95,-3,11,6.1,6.45);
    for(let i=0;i<3;i++)band(steel,5.6,-2+i*2.2,-1.2+i*2.2,6.4,6.59);
    round(steel,2.49,36,39);
   }else{
    panel(black,5.95,[[6,-3],[13,-3],[14,-9],[17,-15],[11,-17],[8,-11]]);
    for(const s of [-1,1])panel(steel,.32,[[8,-5],[11.5,-5],[13,-10],[15,-14],[12,-15],[10,-10]],3*s);
    band(black,4.2,-20,-8,-4,-1.4);
   }
   for(const s of [-1,1]){
    band(black,.45,-3,12.5,.1,2.4,4*s);
    band(edge,.45,5,11.6,.6,1.72,4.27*s);
   }
  }
 }
 round(black,kind===1?.83:1.19,end-.12,end+.03);
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 geometry.scale(.01,.01,.01);geometry.computeBoundingBox();
 return geometry;
}

export function arcadeModel(kind){
 if(!looks.has(kind))looks.set(kind,sculpt(kind));
 const mesh=new THREE.Mesh(looks.get(kind),finish);
 mesh.userData.sharedGeometry=true;
 mesh.userData.tip=mesh.geometry.boundingBox.min.y;
 mesh.name='spark-'+kind;
 mesh.castShadow=mesh.receiveShadow=true;
 return mesh;
}
