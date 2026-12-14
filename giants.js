// Seven original toy-like rigs. +Z faces the player.
export function giant(kind,{THREE,box,blob,cylinder}){
 const root=new THREE.Group(),body=new THREE.Group();root.add(body);root.name='forest-giant';
 const ink='#22223d',white='#fff5d9',gold='#ffc348',red='#ef445c',teal='#35bfa5',purple='#7442ab';
 const joint=(p,x,y,z)=>{const o=new THREE.Group();p.add(o);o.position.set(x,y,z);return o;};
 const S=(p,x,y,z,a,b,d,c)=>blob(p,x,y,z,1,c,[a,b,d]);
 const B=(...args)=>box(...args);
 const C=(p,x,y,z,r,t,h,c)=>cylinder(p,x,y,z,r,t,h,c,12);
 const sides=[-1,1],legs=[],arms=[],floaters=[];
 let spin,jaw,head,tail;
 function face(p,w,y,z,r,color=white){
  for(const s of sides){
   S(p,w*s,y,z,r,r*1.22,r*.7,color);
   S(p,w*s,y,z+r*.6,r*.51,r*.75,r*.24,ink);
   S(p,w*s-.028,y+r*.29,z+r*.84,r*.16,r*.18,r*.1,white);
  }
 }
 function walk(color,boot,x,y,z,r){
  for(const s of sides){
   const leg=joint(body,x*s,y,z);
   S(leg,0,-y*.39,0,r,y*.61,r,color);
   S(leg,0,-y+.241,.146,r*1.21,.277,r*1.56,boot);
   legs.push(leg);
  }
 }
 function limb(color,hand,x,y,r,l){
  for(const s of sides){
   const arm=joint(body,s*x,y,0);arms.push(arm);
   S(arm,s*.134,-l*.43,.07,r,l*.65,r,color);
   S(arm,s*.19,-l,.236,r*1.1,r*1.2,r*1.14,hand);
  }
 }
 if(kind===0){
  walk(purple,red,.4,1.34,0,.277);limb('#7844b5',white,.866,2.83,.297,1.29);
  S(body,0,2.09,0,1.04,1.28,.77,'#d73682');
  for(const y of [1.57,2.03,2.47])S(body,0,y,.77,.135,.135,.082,white);
  head=joint(body,0,3.82,0);S(head,0,0,0,.92,.94,.83,white);
  for(const s of sides){
   for(let i=0;i<3;i++)S(head,s*(.81+.12*Math.sin(i*2)),i*.26-.12,0,.41,.465,.52,'#ff673b');
   S(body,s*.292,2.993,.726,.314,.217,.125,gold).rotation.z=s*.34;
   S(head,s*.53,-.165,.647,.163,.113,.101,'#ec6b87');
  }
  C(head,0,1.1,0,.005,.39,.77,teal);S(head,0,1.48,0,.128,.128,.128,gold);
  face(head,.269,.134,.79,.115);
  S(head,0,-.118,.885,.226,.215,.225,red);S(head,0,-.44,.695,.38,.16,.113,'#a92350');
  S(head,0,-.39,.719,.313,.098,.106,white);
  const bunch=joint(arms[1],.19,-1.29,.236);floaters.push(bunch);
  for(const [x,y,z,c] of [[.6,2.55,0,red],[1.15,2.97,-.39,teal],[.64,3.51,-.35,gold],[1.55,2.31,.2,purple]]){
   const line=C(bunch,x/2,y/2,z/2,.014,.014,Math.hypot(x,y,z),white);
   line.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(x,y,z).normalize());
   S(bunch,x,y,z,.487,.62,.487,c);S(bunch,x-.19,y+.26,z+.371,.084,.151,.068,white);
  }
 }else if(kind===1){
  const fur='#554336',moss='#387350';
  walk(fur,ink,.65,1.36,0,.49);limb(fur,'#362638',1.35,2.95,.62,2.19);
  S(body,0,2.15,0,1.45,1.59,.968,fur);S(body,0,2.18,.667,1.045,1.17,.39,'#c98950');
  for(const s of sides){
   S(body,1.32*s,3.035,0,.966,.64,.86,moss);
   for(let i=0;i<3;i++)C(body,s*(1+i*.341),3.56-i*.087,.1,.018,.203,.746,gold).rotation.z=-s*(.16+i*.23);
  }
  head=joint(body,0,3.81,.211);
  for(let i=0;i<11;i++)S(head,Math.sin(i*6.283/11)*.83,Math.cos(i*6.283/11)*.85,0,.39,.423,.64,i%2?moss:'#669440');
  S(head,0,0,.24,.855,.91,.81,fur);S(head,0,-.35,.967,.677,.49,.32,'#b38256');
  S(head,0,-.132,1.244,.318,.178,.149,ink);face(head,.34,.177,.994,.126,gold);
  for(const s of sides)B(head,s*.37,.355,1,.565,.13,.19,ink).rotation.z=s*.22;
 }else if(kind===2){
  const blue='#34649a',ice='#6ce6ff';
  walk(blue,ink,.56,1.35,0,.366);limb(ink,'#f59436',1.23,2.92,.38,1.445);
  B(body,0,2.23,0,1.97,1.85,1.32,blue);B(body,0,2.26,.68,1.55,1.3,.18,'#e2dfc7');
  for(const s of sides){
   S(body,s*1.26,2.977,0,.529,.575,.59,'#e88a37');
   for(let j=0;j<3;j++)B(body,.57*s,1.92+j*.18,.798,.219,.082,.087,ink);
  }
  spin=joint(body,0,2.36,.86);
  for(const angle of [0,1.57])B(spin,0,0,0,.13,.755,.151,ice).rotation.z=angle;
  head=joint(body,0,3.832,0);B(head,0,0,0,1.874,1.04,1.233,'#eaa235');
  B(head,0,0,.604,1.56,.616,.132,ink);
  for(const s of sides)S(head,s*.39,.047,.7,.155,.19,.088,ice);
  C(head,0,.718,0,.045,.045,.47,blue);S(head,0,1,0,.175,.175,.175,red);
 }else if(kind===3){
  const steel='#545574';walk(white,steel,.474,1.5,0,.235);limb(white,white,.98,2.89,.214,1.47);
  C(body,0,1.82,-.415,.684,1.37,2.661,purple);
  B(body,0,2.23,.063,1.47,1.797,.92,steel);
  for(const s of sides){
   S(body,s,2.918,.058,.56,.47,.57,steel);
   for(let i=0;i<4;i++)S(body,s*.3,1.863+i*.263,.528,.442-i*.03,.097,.133,white).rotation.z=.22*s;
  }
  head=joint(body,0,3.86,.092);
  S(head,0,0,0,.882,.904,.74,white);B(head,0,-.554,.293,.943,.54,.614,white);
  C(head,0,.643,0,.741,.982,.466,steel);C(head,0,.49,0,.987,.987,.111,gold);
  for(const s of sides){
   S(head,.336*s,.067,.651,.225,.241,.131,ink);S(head,.331*s,.047,.765,.086,.091,.048,'#e770eb');
   C(head,.742*s,1.07,0,0,.209,.8,gold).rotation.z=-s*.389;
  }
  for(let j=-2;j<=2;j++)B(head,j*.165,-.673,.607,.047,.258,.041,ink);
  S(head,0,-.231,.712,.117,.103,.066,ink);
  const shield=joint(arms[1],.17,-1.28,.635);
  for(const [z,r,c] of [[0,.765,gold],[.066,.624,purple],[.118,.309,gold]])C(shield,0,0,z,r,r,.13,c).rotation.x=1.57;
 }else if(kind===4){
  head=joint(body,0,2.85,0);spin=joint(head,0,0,0);
  S(head,0,.42,0,1.272,1.33,1.272,'#5fbee3');
  S(head,0,.6,.46,.911,.87,.911,'#b6e373');face(head,.34,.674,1.279,.189);
  S(spin,0,-.08,0,2.236,.672,2.236,purple);
  C(spin,0,0,0,2.217,2.217,.145,'#b1f4eb');
  for(let i=0;i<12;i++)S(spin,Math.sin(i*.524)*2,.214,Math.cos(i*.524)*2,.228,.18,.228,i%2?gold:teal);
  S(head,0,-.6,0,.947,.557,.947,'#50e1dc');
  for(const s of sides)C(head,s*.695,1.34,.58,.065,.1,.634,ink).rotation.z=-s*.37;
 }else if(kind===5){
  const fur='#954e36';
  walk(fur,ink,.731,1.147,1,.337);walk(fur,ink,.721,1.147,-1,.336);
  S(body,0,1.762,0,1.395,1.263,2.017,fur);
  for(let i=0;i<7;i++)C(body,0,2.865-Math.abs(3-i)*.061,i*.411-1.13,0,.409,.86,'#572f34').rotation.x=-.398;
  head=joint(body,0,1.93,1.363);
  S(head,0,0,0,1.22,1.134,1.213,'#a55e3d');face(head,.609,.23,1,.148);
  S(head,0,-.216,1.098,.64,.538,.404,'#ec916d');
  for(const s of sides){
   C(head,.825*s,.891,0,0,.418,.99,fur).rotation.z=-.54*s;
   C(head,.797*s,-.201,1.097,.017,.21,1,white).rotation.z=-.26*s;
   S(head,.247*s,-.212,1.482,.111,.155,.048,ink);
  }
 }else{
  const green='#499152';walk(green,'#3b6649',.729,1.793,0,.573);
  S(body,0,2.11,0,1.211,1.54,1.31,green);S(body,0,2.013,.598,.915,1.25,.817,'#e3c763');
  limb(green,'#96be53',.953,2.73,.174,.725);
  tail=joint(body,0,1.762,-.633);
  for(let i=0;i<6;i++)S(tail,0,i*.109,-.417*i,.83-i*.119,.73-i*.102,.859,green);
  head=joint(body,0,3.815,.643);
  S(head,0,0,0,1.21,1.1,1.267,green);S(head,0,-.056,.926,1.04,.631,1.079,'#68a850');
  face(head,.78,.295,.91,.222,gold);
  jaw=joint(head,0,-.42,.425);
  S(jaw,0,-.36,.35,.998,.354,1.113,'#be6548');
  for(let i=-3;i<=3;i++)C(head,i*.248,-.558,1.709-i*i*.042,.135,0,.371,white);
  for(const s of sides)S(head,.372*s,.09,1.942,.095,.084,.091,'#244636');
 }
 return {root,animate(t,moving,windup,flash){
  const wave=Math.sin(t*5.2);
  body.position.y=kind===4?.25*Math.sin(t*2.1):.036*Math.sin(3*t)+(moving?.068*Math.abs(wave):0);
  body.scale.set(1+flash*.055,1-flash*.055,1+flash*.055);
  body.rotation.x=windup*.12-flash*.063;
  head.rotation.x=.065*Math.sin(t*2.31)-windup*.18;
  legs.forEach((o,i)=>o.rotation.x=moving?wave*(i===0||i===3?.37:-.37):0);
  arms.forEach((o,i)=>o.rotation.x=(moving?wave*(i?.23:-.23):0)-windup*.78);
  for(const o of floaters)o.rotation.z=Math.sin(t*2.5)*.119;
  if(spin)spin.rotation[kind===4?'y':'z']=t*(kind===4?1.2:3);
  if(jaw)jaw.rotation.x=.035+windup*.47;
  if(tail)tail.rotation.y=.307*Math.sin(t*2.8);
 }};
}
