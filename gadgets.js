/** The same small objects can rest on furniture or travel in the player's hand. */
export const GADGETS = Object.freeze([
  Object.freeze({id:'iphone',type:'iphone',label:'iPhone',emoji:'📱',useLabel:'Посмотреть телефон'}),
  Object.freeze({id:'headphones',type:'headphones',label:'Наушники',emoji:'🎧',useLabel:'Слушать музыку'}),
  Object.freeze({id:'tvremote',type:'tvremote',label:'Пульт от ТВ',emoji:'📺',useLabel:'Переключить ТВ'}),
  Object.freeze({id:'tablet',type:'tablet',label:'Планшет',emoji:'📲',useLabel:'Играть'}),
]);

export function addGadgetVisual(type,{THREE,parent,box,blob,cylinder}){
 if(!GADGETS.some(item=>item.id===type))return null;
 const group=new THREE.Group();group.name='gadget-'+type;parent.add(group);
 const B=(x,y,z,w,h,d,c,name)=>{const mesh=box(group,x,y,z,w,h,d,c);if(name)mesh.name=name;return mesh;};
 const C=(x,y,z,r1,r2,h,c,name)=>{const mesh=cylinder(group,x,y,z,r1,r2,h,c,16);if(name)mesh.name=name;return mesh;};
 const S=(x,y,z,r,c,scale)=>blob(group,x,y,z,r,c,scale);
 if(type==='iphone'||type==='tablet'){
  const phone=type==='iphone',w=phone?.09:.22,d=phone?.18:.29,h=phone?.018:.017;
  B(0,.006+h/2,0,w,h,d,phone?'#697c88':'#748081','gadget-body');
  B(0,.007+h,0,w-.006,.003,d-.006,'#263332');
  B(0,.009+h,.002,w-.014,.002,d-.025,phone?'#648eaa':'#748ca4','gadget-screen');
  // Layered wallpaper and small app tiles keep screens readable at game scale.
  B(0,.0105+h,d*.14,w-.017,.001,d*.31,phone?'#9ac3bf':'#c1ada1');
  const cols=phone?3:4,icon=phone?.013:.027;
  for(let row=0;row<2;row++)for(let col=0;col<cols;col++){
   const x=(col-(cols-1)/2)*(icon*1.55),z=-d*.12+row*icon*1.55;
   B(x,.012+h,z,icon,.002,icon,['#d9bc78','#9aa9c3','#b9c67d','#cb9487'][(col+row)%4]);
  }
  B(0,.012+h,-d*.40,phone?.025:.006,.002,phone?.005:.006,'#263332');
  B(0,.012+h,d*.40,w*.32,.002,.003,'#e3eeeb');
  B(w/2+.001,.014,-d*.18,.003,.006,d*.15,'#b0bec0');
  B(-w/2-.001,.014,-d*.15,.003,.006,d*.10,'#b0bec0');
  if(phone){
   B(-.018,.006,-.052,.048,.007,.049,'#8d9da5','phone-camera-island');
   for(const [x,z] of [[-.030,-.065],[-.030,-.041],[-.007,-.053]]){
    C(x,.0025,z,.010,.010,.005,'#202b30','phone-camera');
    C(x,.0008,z,.0065,.0065,.0015,'#426475');
   }
   C(-.008,.0017,-.071,.004,.004,.002,'#eee2bd','phone-flash');
  }else{
   C(-.085,.003,-.114,.010,.010,.006,'#263332','tablet-camera');
   C(-.085,.0008,-.114,.006,.006,.0015,'#58727c');
  }
 }else if(type==='tvremote'){
  B(0,.014,0,.064,.028,.195,'#3b4541','gadget-body');
  B(0,.030,0,.056,.004,.181,'#59615b');
  C(-.016,.035,-.070,.007,.007,.006,'#c16b5c','remote-power');
  C(0,.035,-.025,.020,.020,.006,'#89948a','remote-direction');
  C(0,.039,-.025,.010,.010,.003,'#48584c','remote-ok');
  for(let row=0;row<3;row++)for(let col=0;col<3;col++)B((col-1)*.016,.036,.018+row*.022,.009,.006,.010,'#b7bcb1','remote-button');
  B(0,.015,-.099,.025,.012,.004,'#263c40');
 }else if(type==='headphones'){
  for(let i=0;i<12;i++){
   const a=i*Math.PI/12,b=(i+1)*Math.PI/12;
   const x1=Math.cos(a)*.106,z1=-Math.sin(a)*.119,x2=Math.cos(b)*.106,z2=-Math.sin(b)*.119;
   const band=B((x1+x2)/2,.037,(z1+z2)/2,Math.hypot(x2-x1,z2-z1)+.004,.024,.018,'#66786f','headphone-band');
   band.rotation.y=-Math.atan2(z2-z1,x2-x1);
  }
  for(const x of [-.106,.106]){
   B(x,.037,.020,.018,.024,.057,'#9caaa0');
   S(x,.037,.058,.045,'#52665c',[.66,.78,1.12]);
   S(x,.023,.058,.040,'#2c3a34',[.66,.57,1.08]);
   B(x,.070,.055,.031,.008,.048,'#7d9082','headphone-cup');
  }
 }
 return group;
}
