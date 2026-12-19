// Faceted silhouettes built from cross sections. Local forward points along +Z.
export function giant(kind,{THREE,box,blob,cylinder}){
 const root=new THREE.Group();root.name='forest-giant';
 function joint(p,x=0,y=0,z=0){const g=new THREE.Group();g.position.set(x,y,z);p.add(g);return g;}
 const body=joint(root),arms=[],legs=[],eyes=[],flags=[];
 const ink='#151426',bone='#e9d7ab',iron='#354257',gold='#ec9923',red='#a51537',ice='#72fcff',sides=[-1,1];
 const B=(p,x,y,z,w,h,d,color,rz=0)=>{const m=box(p,x,y,z,w,h,d,color);m.rotation.z=rz;return m;};
 const C=(p,x,y,z,a,b,h,c,n=7)=>cylinder(p,x,y,z,a,b,h,c,n);
 const paint=new Map();
 function material(c){
  if(!paint.has(c))paint.set(c,new THREE.MeshStandardMaterial({color:c,flatShading:true,roughness:.79,metalness:c===iron?.55:.1}));
  return paint.get(c);
 }
 function mesh(p,pts,c){
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,material(c));m.userData.ownedMaterial=true;m.castShadow=m.receiveShadow=true;p.add(m);return m;
 }
 // Rings [height, width radius, depth radius, forward offset, side offset].
 function shell(p,c,rings,n=7){
  const rows=rings.map(([y,w,d,z=0,x=0])=>Array.from({length:n},(_,i)=>{
   const a=(i+.5)*Math.PI*2/n;return [x+w*Math.sin(a),y,z+d*Math.cos(a)];
  }));
  const pts=[];
  for(let i=0;i<n;i++){
   const j=(i+1)%n;
   for(let r=1;r<rows.length;r++){
    const a=rows[r-1],b=rows[r];pts.push(...a[i],...a[j],...b[i],...b[i],...a[j],...b[j]);
   }
   if(i&&j)pts.push(...rows[0][0],...rows[0][j],...rows[0][i],...rows.at(-1)[0],...rows.at(-1)[i],...rows.at(-1)[j]);
  }
  return mesh(p,pts,c);
 }
 function fang(p,x,y,z,dx,dy,dz,w,c=bone){
  const g=C(p,x+dx/2,y+dy/2,z+dz/2,.009,w,Math.hypot(dx,dy,dz),c,5);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(dx,dy,dz).normalize());
  return g;
 }
 function light(p,x,y,z,w,h,c,tilt=0){
  const o=B(p,x,y,z,w,h,.072,c,tilt);
  o.material=new THREE.MeshBasicMaterial({color:c,toneMapped:false});o.userData.ownedMaterial=true;
  eyes.push(o);return o;
 }
 function glare(p,y,z,w,c){
  for(const s of sides){
   B(p,s*w,y,z,w*1.76,.264,.14,ink,.31*s);
   light(p,s*w,y-.018,z+.068,w*1.11,.082,c,.31*s);
   B(p,s*w,y+.14,z+.062,w*1.95,.107,.18,iron,.36*s);
  }
 }
 function boots(x,h,z,w,c,foot){
  for(const s of sides){
   const leg=joint(body,x*s,h,z);legs.push(leg);
   shell(leg,c,[[-h+.17,w*.78,w*.86],[-h*.58,w,w,.13],[-h*.42,w*.86,w*.95,.18],[0,w*1.13,w*1.21]]);
   shell(leg,foot,[[-h,w*1.17,w*1.62,.18],[-h+.21,w*1.25,w*1.69,.18],[-h+.46,w*.96,w*.9]]);
  }
 }
 function claws(x,h,l,w,c,mitt){
  for(const s of sides){
   const a=joint(body,s*x,h);arms.push(a);
   shell(a,c,[[-l,w*.71,w*.78,.32,s*.33],[-l*.55,w*1.1,w,-.07,s*.34],[-.23,w*1.23,w*1.24],[.19,w*.87,w*.91]]);
   shell(a,mitt,[[-l-.29,w*.96,w*.8,.47,s*.32],[-l+.04,w*1.25,w,.4,s*.33],[-l+.44,w*1.01,w*.93,.17,s*.34]]);
   for(let j=-1;j<=1;j++)fang(a,s*.32+j*w*.62,-l-.16,.56,0,-.336,.143,w*.24);
  }
 }
 let head,rotor,jaw,tail,balloons;
 if(kind===0){
  const wine='#77163c',cloth='#372046';
  boots(.435,1.63,0,.292,cloth,red);claws(.94,3.09,1.54,.317,wine,'#c6ae9b');
  shell(body,wine,[[.71,1.13,.73,-.2],[1.68,.63,.54],[2.17,.72,.49],[3.03,1.06,.62],[3.32,.51,.44]]);
  for(const s of sides){
   B(body,s*.28,2.65,.543,.17,1.08,.078,ink,s*-.45);
   for(let i=0;i<3;i++)fang(body,s*(.48+i*.193),1.49,.22,s*.16,-.75-i*.132,-.2,.21,i%2?wine:cloth);
  }
  for(let i=0;i<14;i++){
   const a=i*.449;fang(body,0,3.19,0,Math.sin(a)*1.43,i%2?.65:.25,Math.cos(a)*.88,.273,i%2?bone:ink);
  }
  for(let i=0;i<3;i++)B(body,0,2.04+.285*i,.585,.166,.166,.1,gold,.785);
  head=joint(body,0,4.09,.19);
  shell(head,'#f4e5ca',[[-.851,.23,.385,.29],[-.45,.704,.681,.12],[.18,.873,.743],[.74,.673,.64,-.04],[.93,.3,.37]]);
  for(const s of sides){
   for(let i=0;i<5;i++)fang(head,s*.54,-.225+i*.191,-.133,s*(.808-.08*i),.29+i*.18,-.262,.37,i%2?'#e74212':red);
   fang(head,s*.359,.41,.561,s*.138,.4,-.12,.103,ink);
   fang(head,s*.344,-.017,.712,s*.071,-.31,.028,.083,red);
   B(head,s*.435,-.408,.718,.38,.157,.087,red,s*.59);
  }
  glare(head,.143,.69,.312,'#ff3309');
  C(head,0,-.086,.897,.042,.177,.388,'#e31330').rotation.x=1.57;
  B(head,0,-.49,.774,.778,.234,.086,ink);
  for(let j=-3;j<=3;j++)fang(head,j*.103,-.385,.834,0,-.142+(j%2)*.041,.016,.061);
  C(head,0,1.056,-.242,.4,.47,.591,ink).rotation.z=-.3;
  C(head,0,.831,-.242,.727,.727,.093,red).rotation.z=-.3;
  balloons=joint(arms[1],.32,-1.54,.55);
  for(const [x,y,z,c] of [[.55,2.67,.13,red],[1.28,3.4,-.48,ink],[.54,3.94,-.45,'#e62131'],[1.67,2.41,-.13,'#e29c25']]){
   const line=C(balloons,x/2,y/2,z/2,.013,.013,Math.hypot(x,y,z),bone,5);
   line.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(x,y,z).normalize());
   blob(balloons,x,y,z,.516,c,[1,1.31,1]);
  }
 }else if(kind===1){
  const fur='#372930',moss='#1c493d';
  boots(.73,1.46,0,.52,fur,ink);claws(1.56,3.32,2.73,.646,fur,ink);
  shell(body,fur,[[.975,1,.84],[1.75,1.24,.85],[3.037,1.99,1.167],[3.81,1.19,1.03]]);
  shell(body,'#85503c',[[1.477,.484,.224,.823],[2.76,1.361,.34,.92],[3.127,1.152,.25,1]]);
  for(const s of sides){
   for(let j=0;j<5;j++){
    const x=s*(.625+.294*j);
    fang(body,x,3.57,0,s*.61,-1,.528,.57,moss);
    fang(body,x,3.456,.032,s*(.265+j*.118),1.23-.128*j,-.148,.28,j%2?'#bb6319':gold);
   }
  }
  head=joint(body,0,3.991,.751);
  shell(head,fur,[[-.88,.531,.5,.31],[-.15,1.01,.907],[.737,.838,.813],[1.095,.488,.531]]);
  for(const s of sides)for(let i=0;i<4;i++)fang(head,s*.826,i*.305-.23,.08,s*.446,-.77,.367,.333,moss);
  B(head,0,-.433,.945,1.006,.56,.389,ink);
  B(head,0,-.226,1.182,.62,.25,.216,'#734635');
  for(const s of sides)fang(head,s*.373,-.338,1.18,-s*.078,-.437,.04,.115);
  glare(head,.176,.839,.364,'#ffb515');
 }else if(kind===2){
  boots(.62,1.641,0,.442,iron,ink);claws(1.375,3.091,1.58,.468,iron,'#8c3521');
  shell(body,iron,[[1.083,.772,.546],[1.88,.958,.686],[3.153,1.407,.861],[3.543,.624,.685]],6);
  for(const s of sides){
   B(body,s*1.34,3.17,0,1.186,.842,1.551,'#b84620',-.285*s);
   B(body,s*1.241,3.61,-.598,.374,1.576,.555,ink,s*-.217);
   for(let j=0;j<3;j++)light(body,s*.712,2.105+j*.221,.704,.404,.069,ice,s*.18);
  }
  rotor=joint(body,0,2.815,.868);
  C(rotor,0,0,0,.526,.526,.198,ink,9).rotation.x=Math.PI/2;
  for(let j=0;j<3;j++)light(rotor,0,0,.112,.819,.073,'#ff642f',j*1.047);
  head=joint(body,0,4.073,0);
  shell(head,iron,[[-.604,.54,.645,.117],[-.263,.834,.711],[.271,.991,.813],[.749,.58,.611]],6);
  B(head,0,0,.729,1.341,.271,.177,ink);light(head,0,0,.831,1.15,.079,'#ff351b');
  for(let j=-2;j<=2;j++)B(head,j*.134,-.373,.701,.063,.281,.122,ink);
 }else if(kind===3){
  boots(.528,1.595,0,.282,bone,iron);claws(1.151,3.155,1.59,.312,iron,bone);
  shell(body,iron,[[1.115,.83,.581],[1.782,.647,.555],[3.17,1.207,.737],[3.435,.618,.449]]);
  for(let i=-3;i<=3;i++){
   const banner=joint(body,i*.29,3.3,-.57);flags.push(banner);
   fang(banner,0,0,0,i*.145,-2.97+.127*(i%2),-.63,.41,'#5b1545');
  }
  for(const s of sides){
   shell(body,'#5e637a',[[2.759,.582,.84,0,s*1.316],[3.391,.74,.805,0,s*1.261],[3.682,.309,.568,0,s*1.196]]);
   for(let j=0;j<3;j++)fang(body,s*(1.123+j*.281),3.394,0,s*(.213+j*.12),.88-.181*j,0,.172,iron);
   for(let j=0;j<4;j++)B(body,s*.39,1.951+j*.266,.665,.797-j*.021,.119,.205,bone,.25*s);
  }
  head=joint(body,0,4.049,.117);
  shell(head,bone,[[-.797,.431,.417,.269],[-.195,.773,.636,.134],[.427,.744,.684],[.785,.462,.415]]);
  glare(head,.033,.742,.305,'#e987ff');
  for(let j=-2;j<=2;j++)B(head,j*.152,-.573,.695,.079,.297,.124,ink);
  fang(head,0,-.094,.773,0,-.268,0,.144,ink);
  C(head,0,.585,0,.635,1,.592,iron);
  C(head,0,.335,0,1,1,.103,gold);
  for(const s of sides){
   fang(head,s*.59,.551,0,s*.634,.641,-.087,.261,bone);
   fang(head,s*1.059,1.044,-.069,-s*.039,.704,-.203,.113,bone);
  }
  const shield=joint(arms[1],.22,-1.167,.765);
  shell(shield,iron,[[-1.293,.009,.017],[-.315,.841,.222],[.718,.881,.213],[1.079,.171,.128]],6);
  B(shield,0,-.031,.218,.13,1.726,.085,gold);B(shield,0,.254,.224,1.178,.145,.08,gold);
 }else if(kind===4){
  head=joint(body,0,3.579,0);rotor=joint(head);
  shell(rotor,ink,[[-1.04,.597,.597],[-.642,1.426,1.426],[-.204,2.293,2.293],[.193,1.847,1.847],[.483,1.182,1.182]],10);
  C(head,0,-.251,0,2.31,2.3,.123,'#30fed3',10);
  shell(head,'#287486',[[.282,1.247,1.247],[.815,1.01,1.01],[1.37,.418,.418]],8);
  for(let i=0;i<10;i++){
   const blade=joint(rotor);blade.rotation.y=i*Math.PI/5;
   fang(blade,0,-.081,1.703,.46,-.914,1.086,.452,iron);
   light(blade,.089,.091,1.926,.488,.109,ice);
  }
  for(const s of sides){
   fang(head,s*.587,.648,0,s*.566,1.18,-.873,.191,iron);
   light(head,s*.417,.757,.932,.655,.135,'#87ffc4',.321*s);
  }
  for(let i=0;i<5;i++){
   const hook=joint(head);hook.rotation.y=i*1.257;
   fang(hook,0,-.421,1.163,0,-1.768,.344,.333,'#453769');
   fang(hook,0,-1.932,1.46,0,-.453,-.64,.13,ice);
  }
 }else if(kind===5){
  const hide='#643631',ridge='#331f2a';
  boots(.76,1.243,1.25,.367,hide,ink);boots(.717,1.21,-1.131,.401,hide,ink);
  shell(body,hide,[[.638,.912,1.495],[1.768,1.481,2.132],[2.817,1.154,1.618,.273],[3.209,.624,.836,.617]],8);
  for(let j=0;j<9;j++)fang(body,0,2.483-Math.abs(j-3)*.064,1.69-j*.34,0,1.438-.117*Math.abs(j-3),-.553,.366,ridge);
  head=joint(body,0,1.863,1.566);
  shell(head,'#843f32',[[-1.017,.536,.617,.648],[-.696,.925,.996,.45],[.286,1.265,1.104,.096],[1.3,.648,.585,-.146]]);
  B(head,0,-.512,1.46,1.052,.611,.582,'#45262d');
  for(const s of sides){
   B(head,s*.263,-.498,1.766,.151,.271,.11,ink);
   fang(head,s*.648,.531,-.354,s*.834,1.169,-.261,.437,ridge);
   fang(head,s*.675,-.628,1.083,s*.506,.541,.48,.245);
   fang(head,s*1.059,-.205,1.471,-s*.129,.856,.07,.159);
   for(let j=0;j<3;j++)fang(head,s*.887,.502-j*.376,-.039,s*.654,-.531,-.594,.37,ridge);
  }
  glare(head,.266,1.032,.491,'#ff4826');
 }else{
  const scale='#28584c',sun='#d6a04a';
  boots(.746,1.967,0,.591,scale,ink);claws(1.018,2.672,.682,.21,scale,scale);
  shell(body,scale,[[.973,.608,1.017],[1.965,1.441,1.685],[2.603,1.323,1.678,.213],[3.561,.782,.947,.683],[4.1,.736,.691,.887]],8);
  shell(body,sun,[[1.27,.467,.341,1.19],[2.273,.938,.482,1.487],[3.086,.612,.437,1.51]]);
  for(let i=0;i<5;i++)fang(body,0,2.144+i*.343,-1.291+.27*i,0,.867,-.559,.298,'#1b3737');
  tail=joint(body,0,2.017,-.464);
  fang(tail,0,0,0,0,.345,-3.54,.937,scale);
  head=joint(body,0,4.171,1.03);
  shell(head,scale,[[-.161,.95,1.292,.79],[.613,1.067,1.178,.558],[1.045,.613,.762,.164]],8);
  shell(head,'#527863',[[-.113,.761,.965,1.512],[.46,.849,.926,1.41],[.773,.541,.58,1.051]]);
  jaw=joint(head,0,-.18,.115);
  shell(jaw,'#8e3b32',[[-.536,.56,.833,1.05],[-.139,.83,1.156,1.02],[0,.864,1.189,1.033]]);
  for(let i=-3;i<=3;i++){
   const z=2.334-i*i*.049;
   fang(head,i*.224,-.075,z,0,-(i%2?.346:.251),.02,.131);
   fang(jaw,i*.189,-.085,z-.244,0,.241,.046,.11);
  }
  for(const s of sides){
   for(let i=0;i<4;i++)fang(head,s*.853,-.095,.597+i*.311,0,-.41,.036,.136);
   B(head,s*.364,.247,2.276,.149,.154,.062,ink);
   fang(head,s*.731,.673,.264,s*.341,.696,-.421,.218,iron);
   const brow=joint(head,s*.749,.601,1.307);brow.rotation.y=s*.796;
   B(brow,0,0,0,.614,.281,.191,ink,s*.28);
   light(brow,0,0,.112,.413,.112,'#ffbb0c',s*.28);
  }
 }
 // Use the same timing and silhouettes while a large model is loading.
 let phase=0;
 return {root,fall(u,bounce){
  const f=THREE.MathUtils.smoothstep(u,[.28,.33,.47,.45,.22,.19,.24][kind],[.79,.74,.83,.85,.68,.65,.75][kind]);
  const slump=Math.sin(Math.PI*f);
  const hovering=kind===4,roll=kind===5||kind===6;
  body.rotation.x=hovering?f*.144:roll?.184*slump:-f*Math.PI/2;
  body.rotation.z=roll?(kind===5?-1:1)*f*Math.PI/2:slump*(kind===2?.34:-.137);
  body.position.y=(hovering?-1.036:roll?1.435:.793)*f+bounce;
  head.rotation.x=.38*slump;
  if(balloons)balloons.visible=u<.53;
  for(const eye of eyes)eye.visible=u<.29;
  arms.forEach((a,i)=>{a.rotation.x=-f*.38;a.rotation.z=(i?1:-1)*(f*.47+slump*(kind===0?.777:.167));});
 },animate(t,moving,windup,flash,impactAge=null,frame){
  const u=impactAge===null?windup:1+impactAge*.65;
  const hit=THREE.MathUtils.smoothstep(u,.72,1)*(1-THREE.MathUtils.smoothstep(u,1,1.45));
  const pull=windup*(1-hit);
  phase+=(frame?.travel??(moving?.025:0))*[3,4.1,4.2,3.6,1,3.1,2.65][kind];
  const wave=Math.sin(phase);
  body.position.y=kind===4?.25*Math.sin(t*2.1)+.52*pull-.2*hit:.036*Math.sin(3*t)+(moving?.068*Math.abs(wave):0);
  body.scale.set(1+flash*.055,1-flash*.055,1+flash*.055);
  body.rotation.x=pull*(kind===5?.204:-.084)+hit*.135-flash*.063;
  head.rotation.x=.065*Math.sin(t*2.31)+pull*(kind===5?.24:-.18);
  legs.forEach((o,i)=>o.rotation.x=moving?wave*(i===0||i===3?.37:-.37):0);
  arms.forEach((o,i)=>{
   const cast=kind===0&&i?Math.sin(Math.PI*Math.min(1,windup/.426))*1.36:0;
   o.rotation.x=(moving?wave*(i?.23:-.23):0)-pull*[.06,1.94,.51,.98,0,0,.42][kind]-cast+hit*(kind===3?.52:.087);
  });
  if(balloons)balloons.rotation.x=-arms[1].rotation.x;
  for(const o of flags)o.rotation.x=.13*Math.sin(t*3+o.position.x)+.32*pull;
  if(rotor)rotor.rotation[kind===4?'y':'z']=t*(kind===4?.51:2.5)+pull*3;
  if(jaw)jaw.rotation.x=.265+.109*Math.sin(t*2)+pull*.348+.552*hit;
  if(tail)tail.rotation.y=.307*Math.sin(t*2.8)+.219*wave;
 }};
}
