import {trailFootprint,areaIntersection} from './trail-area.js';

export const PATHS = [
 {type:'pathstone',label:'Каменная тропинка',category:'paths',hint:'Рисуй свободную линию без сетки'},
 {type:'pathgravel',label:'Гравийная тропинка',category:'paths',hint:'Рисуй свободную линию без сетки'},
 {type:'pathwood',label:'Деревянная дорожка',category:'paths',hint:'Рисуй свободную линию без сетки'}
];
export const PATH_BY_TYPE=Object.fromEntries(PATHS.map(p=>[p.type,p]));

// Fill every crossed grid cell, even when a fast pointer skips several metres.
export function pathStrokeCells(from,to){
 if(!from||!to||![from.x,from.z,to.x,to.z].every(Number.isInteger))return [];
 const cells=[],dx=to.x-from.x,dz=to.z-from.z,steps=Math.max(Math.abs(dx),Math.abs(dz));
 if(steps>4096)return [];
 for(let i=0;i<=steps;i++){const t=steps?i/steps:0,x=Math.round(from.x+dx*t),z=Math.round(from.z+dz*t);cells.push({x,z});}
 return cells;
}

export function addPathVisual(item,{THREE,parent,box,blob}){
 const group=new THREE.Group();group.position.set(item.x+.5,.018,item.z+.5);
 group.userData={kind:'path',piece:item};parent.add(group);
 const B=(x,y,z,w,h,d,c)=>box(group,x,y,z,w,h,d,c);
 if(item.type==='pathwood'){
  B(0,.025,0,1,.05,1,'#795d40');
  for(let n=0;n<6;n++){
   const z=-.416+n/6;B(0,.058,z,.99,.05,.148,n%2?'#bd9465':'#c8a577');
   for(const x of [-.36,.36])B(x,.085,z,.018,.005,.018,'#755c45');
  }
 }else if(item.type==='pathstone'){
  B(0,.015,0,1,.03,1,'#9e9c84');
  for(let row=0;row<3;row++)for(let col=0;col<3;col++){
   const x=-.333+col/3,z=-.333+row/3;
   const tile=B(x,.041,z,.316,.042,.316,['#c8c9b6','#b9bda9','#d6d3bf'][(row+col+Math.abs(item.x+item.z))%3]);tile.rotation.y=((row*3+col)%3-1)*.012;
  }
 }else{
  B(0,.012,0,1,.025,1,'#bca780');
  let seed=((item.x*73856093)^(item.z*19349663))>>>0;
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<19;i++)blob(group,(rand()-.5)*.92,.034,(rand()-.5)*.92,.025+rand()*.018,['#dfccaa','#a99777','#cdb995'][i%3],[1.3,.45,1]);
 }
 return group;
}

/** A continuous ribbon follows the actual pointer coordinates, independent of the building grid. */
export function addTrailVisual(item,{THREE,parent,box,blob,cylinder,mat,preview=false,valid=true}){
 const group=new THREE.Group();group.userData={kind:'trail',piece:item};parent.add(group);
 const points=item.points||[];if(points.length<2)return group;
 const masked=Array.isArray(item.area);if(masked&&!item.area.length)return group;
 const width=item.width||.8,colors=item.type==='pathwood'?['#766345','#b4976b']:item.type==='pathstone'?['#9a9d80','#bfc1a5']:['#a9a781','#d0bf95'];
 const color=c=>preview?(valid?'#84d6ac':'#e78b7e'):c;
 function ribbon(w,y,c){
  const verts=[],indices=[];
  for(let i=0;i<points.length;i++){
   const before=points[Math.max(0,i-1)],after=points[Math.min(points.length-1,i+1)];
   let dx=after.x-before.x,dz=after.z-before.z;
   if(Math.hypot(dx,dz)<.0001){dx=points[i].x-before.x;dz=points[i].z-before.z;}
   const len=Math.hypot(dx,dz)||1,nx=-dz/len*w/2,nz=dx/len*w/2;
   verts.push(points[i].x+nx,y,points[i].z+nz,points[i].x-nx,y,points[i].z-nz);
   if(i){const a=(i-1)*2,b=i*2;indices.push(a,b,a+1,b,b+1,a+1);}
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geometry.setIndex(indices);geometry.computeVertexNormals();
  const material=new THREE.MeshStandardMaterial({color:color(c),roughness:1,side:THREE.DoubleSide,transparent:preview,opacity:preview?.65:1,depthWrite:!preview});
  const mesh=new THREE.Mesh(geometry,material);mesh.userData.ownedMaterial=true;mesh.receiveShadow=true;group.add(mesh);
  const caps=[points[0],points.at(-1)];
  for(let i=1;i<points.length-1;i++){const a=points[i-1],b=points[i],c=points[i+1],dx=b.x-a.x,dz=b.z-a.z,ex=c.x-b.x,ez=c.z-b.z,length=Math.hypot(dx,dz)*Math.hypot(ex,ez);if(length&&(dx*ex+dz*ez)/length<.35)caps.push(b);}
  for(const p of caps){const cap=cylinder(group,p.x,y-.003,p.z,w/2,w/2,.006,color(c),20);cap.castShadow=false;if(preview){cap.material=cap.material.clone();cap.userData.ownedMaterial=true;cap.material.transparent=true;cap.material.opacity=.65;cap.material.depthWrite=false;}}
 }
 let maskTriangles;
 if(masked){
  // The saved area is the paint that was actually accepted. Fill its exact
  // outline so touching strokes join without a grass seam or a second coat.
  maskTriangles=triangulateArea(item.area,THREE);
  addAreaSurface(maskTriangles,.025,color(colors[0]),group,THREE,preview);
  const core=areaIntersection(item.area,trailFootprint(item,width));
  addAreaSurface(triangulateArea(core,THREE),.032,color(colors[1]),group,THREE,preview);
 }else{ribbon(width+.10,.025,colors[0]);ribbon(width,.032,colors[1]);}
 if(preview)return group;
 const cumulative=[0];for(let i=1;i<points.length;i++)cumulative.push(cumulative.at(-1)+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
 const total=cumulative.at(-1),step=item.type==='pathwood'?.18:item.type==='pathstone'?.36:.25;
 let segment=1;
 for(let d=step/2,n=0;d<total&&n<700;d+=step,n++){
  while(segment<cumulative.length-1&&cumulative[segment]<d)segment++;
  const a=points[segment-1],b=points[segment],len=cumulative[segment]-cumulative[segment-1],t=len?(d-cumulative[segment-1])/len:0;
  const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,angle=Math.atan2(b.x-a.x,b.z-a.z);
  if(item.type==='pathwood'){
   const plank=box(group,x,.064,z,width,.055,.155,n%2?'#c4a375':'#b99462');plank.rotation.y=angle;
   for(const side of [-1,1]){const nail=box(group,x+Math.cos(angle)*width*.35*side,.094,z-Math.sin(angle)*width*.35*side,.018,.004,.018,'#6f624e');nail.rotation.y=angle;}
  }else if(item.type==='pathstone'){
   const offset=(n%2?.08:-.08),rock=cylinder(group,x+Math.cos(angle)*offset,.06,z-Math.sin(angle)*offset,.25,.27,.05,n%3?'#c6c7b2':'#adb6a1',6);
   rock.userData.trailOwnedGeometry=true;
   rock.scale.z=.72;rock.rotation.y=angle+.2*(n%3);rock.castShadow=false;
  }else{
   const offset=Math.sin(n*13.17)*width*.38;
   blob(group,x+Math.cos(angle)*offset,.045,z-Math.sin(angle)*offset,.022+(n%3)*.008,n%2?'#deccaa':'#b3a386',[1.4,.22,.8]);
  }
 }
 if(masked)clipTrailDetails(group,maskTriangles,item.area,THREE);
 return group;
}

/** Triangulate a MultiPolygon in the ground plane, retaining holes. */
function triangulateArea(area,THREE){
 const triangles=[];
 for(const polygon of area){
  const rings=polygon.map(ring=>{
   const points=ring.map(([x,z])=>new THREE.Vector2(x,z));
   if(points.length>1&&points[0].equals(points.at(-1)))points.pop();
   return points;
  });
  if(!rings[0]||rings[0].length<3)continue;
  const flat=rings.flat();
  for(const face of THREE.ShapeUtils.triangulateShape(rings[0],rings.slice(1))){
   const triangle=face.map(i=>[flat[i].x,flat[i].y]);
   const [a,b,c]=triangle,cross=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
   if(Math.abs(cross)<1e-14)continue;
   if(cross<0)[triangle[1],triangle[2]]=[triangle[2],triangle[1]];
   triangle.bounds={minX:Math.min(...triangle.map(p=>p[0])),maxX:Math.max(...triangle.map(p=>p[0])),minZ:Math.min(...triangle.map(p=>p[1])),maxZ:Math.max(...triangle.map(p=>p[1]))};
   triangles.push(triangle);
  }
 }
 return triangles;
}

function addAreaSurface(triangles,y,color,parent,THREE,preview){
 if(!triangles.length)return;
 const vertices=[];
 // XZ polygon winding is reversed to face upwards in Three's XYZ space.
 for(const triangle of triangles)for(const i of [0,2,1])vertices.push(triangle[i][0],y,triangle[i][1]);
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
 const material=new THREE.MeshStandardMaterial({color,roughness:1,side:THREE.DoubleSide,transparent:preview,opacity:preview?.65:1,depthWrite:!preview});
 const mesh=new THREE.Mesh(geometry,material);mesh.receiveShadow=true;mesh.userData.ownedMaterial=true;mesh.userData.trailAreaSurface=true;parent.add(mesh);
}

// Clip decoration triangles in 3D against vertical planes around the accepted
// ground area. This keeps plank/stone sides as well as their tops, even when a
// stroke only adds a narrow strip beside an existing trail.
function clipTrailDetails(group,maskTriangles,area,THREE){
 const cellSize=2,bins=new Map(),edgeBins=new Map();
 const cells=b=>({x0:Math.floor(b.minX/cellSize),x1:Math.floor(b.maxX/cellSize),z0:Math.floor(b.minZ/cellSize),z1:Math.floor(b.maxZ/cellSize)});
 function indexBounds(target,bounds,value){
  const b=cells(bounds);
  for(let x=b.x0;x<=b.x1;x++)for(let z=b.z0;z<=b.z1;z++){
   const key=`${x},${z}`;if(!target.has(key))target.set(key,[]);target.get(key).push(value);
  }
 }
 for(let i=0;i<maskTriangles.length;i++){
  indexBounds(bins,maskTriangles[i].bounds,i);
 }
 for(const polygon of area)for(const ring of polygon)for(let i=1;i<ring.length;i++){
  const [a,b]=[ring[i-1],ring[i]],bounds={minX:Math.min(a[0],b[0]),maxX:Math.max(a[0],b[0]),minZ:Math.min(a[1],b[1]),maxZ:Math.max(a[1],b[1])};indexBounds(edgeBins,bounds,{a,b,bounds});
 }
 const overlaps=(a,b)=>a.minX<=b.maxX+1e-10&&a.maxX>=b.minX-1e-10&&a.minZ<=b.maxZ+1e-10&&a.maxZ>=b.minZ-1e-10;
 function pointInRing(x,z,ring){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
 }
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function convexHull(vertices){
  const points=vertices.map(p=>[p[0],p[2]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),unique=points.filter((p,i)=>!i||p[0]!==points[i-1][0]||p[1]!==points[i-1][1]);
  const half=list=>{const result=[];for(const p of list){while(result.length>1&&cross(result.at(-2),result.at(-1),p)<=0)result.pop();result.push(p);}return result;};
  const lower=half(unique),upper=half([...unique].reverse());lower.pop();upper.pop();return [...lower,...upper];
 }
 function edgeTouchesHull(edge,hull){
  const inside=p=>hull.every((a,i)=>cross(a,hull[(i+1)%hull.length],p)>=-1e-10);
  if(inside(edge.a)||inside(edge.b))return true;
  for(let i=0;i<hull.length;i++){
   const a=hull[i],b=hull[(i+1)%hull.length],bounds={minX:Math.min(a[0],b[0]),maxX:Math.max(a[0],b[0]),minZ:Math.min(a[1],b[1]),maxZ:Math.max(a[1],b[1])};
   if(!overlaps(bounds,edge.bounds))continue;
   const c1=cross(a,b,edge.a),c2=cross(a,b,edge.b),c3=cross(edge.a,edge.b,a),c4=cross(edge.a,edge.b,b);
   if((c1<=1e-10&&c2>=-1e-10||c2<=1e-10&&c1>=-1e-10)&&(c3<=1e-10&&c4>=-1e-10||c4<=1e-10&&c3>=-1e-10))return true;
  }
  return false;
 }
 function fullyInside(bounds,range,vertices){
  // No boundary through the mesh's projected convex hull plus one interior
  // point proves it fits. Most decorations retain their shared geometry.
  let hull;const checked=new Set();
  for(let x=range.x0;x<=range.x1;x++)for(let z=range.z0;z<=range.z1;z++)for(const edge of edgeBins.get(`${x},${z}`)||[])if(!checked.has(edge)&&overlaps(bounds,edge.bounds)){
   checked.add(edge);if(!hull)hull=convexHull(vertices);if(hull.length<3||edgeTouchesHull(edge,hull))return false;
  }
  const x=(bounds.minX+bounds.maxX)/2,z=(bounds.minZ+bounds.maxZ)/2;
  return area.some(polygon=>pointInRing(x,z,polygon[0])&&!polygon.slice(1).some(ring=>pointInRing(x,z,ring)));
 }
 function cut(vertices,a,b){
  if(!vertices.length)return vertices;
  const result=[],distance=v=>(b[0]-a[0])*(v[2]-a[1])-(b[1]-a[1])*(v[0]-a[0]);
  let before=vertices.at(-1),previous=distance(before);
  for(const current of vertices){
   const next=distance(current),wasInside=previous>=-1e-10,isInside=next>=-1e-10;
   if(wasInside!==isInside){const t=previous/(previous-next);result.push(before.map((v,i)=>v+(current[i]-v)*t));}
   if(isInside)result.push(current);
   before=current;previous=next;
  }
  return result;
 }
 group.updateMatrixWorld(true);
 const inverse=new THREE.Matrix4().copy(group.matrixWorld).invert();
 for(const mesh of [...group.children]){
  if(!mesh.isMesh||mesh.userData.trailAreaSurface)continue;
  const source=mesh.geometry,position=source.getAttribute('position'),normal=source.getAttribute('normal'),index=source.index;
  const transform=new THREE.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld),normalMatrix=new THREE.Matrix3().getNormalMatrix(transform),vertex=new THREE.Vector3(),direction=new THREE.Vector3();
  const transformed=[],bounds={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity};
  for(let i=0;i<position.count;i++){
   vertex.fromBufferAttribute(position,i).applyMatrix4(transform);
   if(normal)direction.fromBufferAttribute(normal,i).applyMatrix3(normalMatrix).normalize();else direction.set(0,1,0);
   transformed.push([vertex.x,vertex.y,vertex.z,direction.x,direction.y,direction.z]);
   bounds.minX=Math.min(bounds.minX,vertex.x);bounds.maxX=Math.max(bounds.maxX,vertex.x);bounds.minZ=Math.min(bounds.minZ,vertex.z);bounds.maxZ=Math.max(bounds.maxZ,vertex.z);
  }
  const candidates=new Set(),range=cells(bounds);
  if(fullyInside(bounds,range,transformed)){delete mesh.userData.trailOwnedGeometry;continue;}
  for(let x=range.x0;x<=range.x1;x++)for(let z=range.z0;z<=range.z1;z++)for(const i of bins.get(`${x},${z}`)||[])if(overlaps(bounds,maskTriangles[i].bounds))candidates.add(i);
  const vertices=[],normals=[],count=index?index.count:position.count;
  for(let i=0;i<count;i+=3){
   const original=[0,1,2].map(offset=>transformed[index?index.getX(i+offset):i+offset]);
   const b={minX:Math.min(...original.map(p=>p[0])),maxX:Math.max(...original.map(p=>p[0])),minZ:Math.min(...original.map(p=>p[2])),maxZ:Math.max(...original.map(p=>p[2]))};
   for(const candidate of candidates){
    const mask=maskTriangles[candidate];if(!overlaps(b,mask.bounds))continue;
    let clipped=original;for(let edge=0;edge<3&&clipped.length;edge++)clipped=cut(clipped,mask[edge],mask[(edge+1)%3]);
    for(let n=1;n+1<clipped.length;n++){
     const a=clipped[0],b=clipped[n],c=clipped[n+1],ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
     if(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)<1e-13)continue;
     for(const p of [a,b,c]){vertices.push(p[0],p[1],p[2]);direction.set(p[3],p[4],p[5]).normalize();normals.push(direction.x,direction.y,direction.z);}
    }
   }
  }
  if(mesh.userData.trailOwnedGeometry)source.dispose();
  delete mesh.userData.trailOwnedGeometry;
  if(!vertices.length){group.remove(mesh);continue;}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  mesh.geometry=geometry;mesh.position.set(0,0,0);mesh.rotation.set(0,0,0);mesh.scale.set(1,1,1);mesh.updateMatrix();
 }
}

/** Keep old painted routes in place while displaying them as connected ribbons. */
export function legacyTrailSegments(paths){
 const byCell=new Map(paths.map(p=>[`${p.x},${p.z}`,p])),trails=[];
 for(const p of paths){
  const point={x:p.x+.5,z:p.z+.5};let joined=false;
  for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){
   const other=byCell.get(`${p.x+dx},${p.z+dz}`);if(other?.type!==p.type)continue;joined=true;
   if(dx<0||dz<0)continue;
   trails.push({id:`legacy:${p.x}:${p.z}:${dx}:${dz}`,type:p.type,width:.8,points:[point,{x:point.x+dx,z:point.z+dz}],legacy:p});
  }
  if(!joined)trails.push({id:`legacy:${p.x}:${p.z}`,type:p.type,width:.8,points:[{x:point.x-.015,z:point.z},point],legacy:p});
 }
 return trails;
}
