import * as THREE from './vendor/three.module.js';

// Sections run from the neck, down into the hood, over its rolled edge
// and round the hanging tip. Each row has different centre and side heights.
const sections=[
 [.451,.435,.097,.043,.012,.66],
 [.439,.452,.125,.084,.018,.58],
 [.407,.455,.144,.113,.026,.36],
 [.366,.445,.151,.144,.038,.28],
 [.351,.441,.159,.173,.048,.46],
 [.359,.445,.167,.191,.054,.94],
 [.351,.435,.171,.203,.058,1.12],
 [.335,.421,.172,.205,.061,.79],
 [.327,.414,.169,.201,.064,.62],
 [.309,.401,.165,.202,.071,.96],
 [.265,.378,.153,.191,.083,1.02],
 [.227,.351,.132,.174,.086,.86],
 [.216,.349,.115,.152,.083,.62],
 [.224,.350,.109,.123,.075,.55]
];
const mix=THREE.MathUtils.lerp;
function drape(u,[y,endY,width,z,endZ,light]){
 const a=u*u,fall=1-a;
 const crease=Math.cos(10*u+.35)*.004*fall;
 return [width*u,mix(y,endY,a)+crease*.5,mix(z,endZ,a)+crease,light*(1+crease*18)];
}

export function makeHoodie(body,dress,profile){
 const hood=new THREE.Group();hood.name='hood';body.add(hood);
 const back=new THREE.Group();back.name='draped-hood';hood.add(back);
 function add(parent,name,geometry,key='top',opts={}){
  const mesh=dress(new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({roughness:.94,...opts})),key);
  mesh.name=name;mesh.receiveShadow=true;mesh.userData.ownedGeometry=true;
  parent.add(mesh);return mesh;
 }
 function cloth(parent,name,rows,cols,point){
  const xyz=[],colors=[],indices=[],geometry=new THREE.BufferGeometry();
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const [x,y,z,c]=point(i/cols*2-1,j);
   xyz.push(x,y,z);colors.push(c,c,c);
   if(i&&j){
    const d=j*(cols+1)+i,b=d-cols-1;
    indices.push(b-1,d-1,b,b,d-1,d);
   }
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const m=add(parent,name,geometry,'top',{side:THREE.DoubleSide,vertexColors:true});
  m.castShadow=true;return m;
 }
 function cord(parent,name,points,r,key){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  return add(parent,name,new THREE.TubeGeometry(curve,Math.max(10,points.length*2),r,7,false),key);
 }
 cloth(back,'hood-lining-and-shell',sections.length-1,32,(u,j)=>drape(u,sections[j]));
 cord(back,'hood-binding',Array.from({length:17},(_,i)=>drape(i/8-1,sections[6])),.004,'accent');
 cord(back,'hood-seam',sections.slice(8,13).map(row=>drape(0,row)),.0024,'top');
 const front=(x,y,offset)=>{
  const k=profile.findIndex(p=>p[1]>=y),[a,b]=profile[k-1],[r,h]=profile[k];
  return [x,y,-Math.sqrt(Math.max(0,mix(a,r,(y-b)/(h-b))**2-x*x))*.69-offset];
 };
 // The pouch follows the actual torso, including the narrower waist.
 const pouch=(u,t)=>front(u*(.117-.048*t*t),.043+.103*t+.004*u*u,.005+.009*Math.sin(Math.PI*t)*(1-u*u));
 cloth(hood,'kangaroo-pocket',8,20,(u,j)=>[...pouch(u,j/8),.84+.14*j/8-.15*u*u]);
 for(const s of [-1,1]){
  cord(hood,'pocket-welt',[0,.3,.6,.84,1].map(t=>pouch(s,t)),.0042,'accent');
  const wrap=[[s*.142,.426,.059],[s*.142,.445,.007],[s*.111,.448,-.059],[s*.063,.429,-.099],[-s*.013,.411,-.12]];
  cord(hood,'folded-collar',wrap,.024,'top');
  const eyelet=add(hood,'eyelet',new THREE.TorusGeometry(.009,.0028,6,14),'accent');
  eyelet.position.set(s*.068,.426,-.123);
  const end=s>0?.285:.302;
  const points=[[s*.068,.426,-.125],front(s*.076,.397,.014),front(s*.088,.344,.012),front(s*.083,end,.012)];
  cord(hood,'drawstring',points,.0042,'accent');
  const tip=add(hood,'aglet',new THREE.CylinderGeometry(.006,.005,.02,8),'accent',{metalness:.35,roughness:.32});
  tip.position.set(...points.at(-1));tip.position.y-=.007;
 }
 return {hood,fit(pack,lying){
  // The hood gathers above the pack straps and flattens against a pillow.
  back.scale.set(1,pack?.38:1,lying?.74:1);
  back.position.y=pack?.28:0;
 }};
}
