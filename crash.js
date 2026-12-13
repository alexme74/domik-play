import * as THREE from './vendor/three.module.js';

// Short, self-contained bursts. No terrain or building edits.
export function impact(scene,x,z,altitude=0){
 const root=new THREE.Group();
 root.name='forest-impact';root.position.set(x,.36+altitude,z);scene.add(root);
 const ball=new THREE.IcosahedronGeometry(1,1),wave=new THREE.TorusGeometry(1,.033,6,40);
 const make=color=>new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false});
 const colors=['#fffaaa','#ffbd38','#ff6424','#5e584f','#ab9d86'].map(make);
 const ring=new THREE.Mesh(wave,colors[0]);ring.rotation.x=Math.PI/2;root.add(ring);
 const sparks=[];
 for(let i=0;i<36;i++){
  const smoke=i>=22,ember=i<13;
  const mesh=new THREE.Mesh(ball,colors[smoke?3+i%2:i%3]);
  const a=i*2.39996,spread=(ember?5.3:smoke?1.2:2.2)*(.5+(i%6)/10);
  const dx=Math.sin(a)*spread,dz=Math.cos(a)*spread;
  const height=ember?2+i%5:smoke?3.6+i%4:1+i%3;
  root.add(mesh);
  sparks.push({mesh,smoke,ember,dx,dz,height,delay:smoke?.2+(i%6)*.07:0});
 }
 let age=0;
 return dt=>{
  age+=dt;
  if(age>=2.5){
   scene.remove(root);ball.dispose();wave.dispose();colors.forEach(m=>m.dispose());return false;
  }
  const t=Math.min(1,age/1.12);
  ring.scale.setScalar(5*(1-(1-t)**3));
  for(let i=0;i<colors.length;i++)colors[i].opacity=i<3?1-t*t:.77*Math.min(1,(2.5-age)/1.4);
  for(const {mesh,smoke,ember,dx,dz,height,delay} of sparks){
   const p=smoke?Math.max(0,(age-delay)/(2.5-delay)):t;
   const d=1-(1-p)**3;
   mesh.position.set(dx*d,height*(ember?3*p*(1-p):smoke?p:d),dz*d);
   mesh.scale.setScalar(ember?.15*(1-p):smoke?1.4*Math.sin(p*Math.PI):1.65*Math.sin(Math.PI*Math.sqrt(p)));
  }
  return true;
 };
}
