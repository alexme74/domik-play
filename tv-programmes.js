// Original silent shorts. Every pose, cut and caption uses the same broadcast
// clock. No download, random seed, media playback permission or per-viewer timer.
export const channels=[
 ['Мультики','Ушастый и воздушный змей','#f98961'],
 ['Кино','Тайна старого маяка','#ad96fa'],
 ['Океан','Среди кораллов','#3dd6db'],
 ['Гонки','Кубок леса','#ffc04d'],
 ['Космос','Полёт к кольцам','#84a8ff'],
 ['Погода','Четыре сезона','#95d879']
].map(([name,title,color],i)=>({number:i+1,name,title,color}));
const {sin,cos,PI}=Math,turn=PI*2;
const ease=v=>.5-.5*cos(PI*Math.max(0,Math.min(1,v)));
export const broadcastFrame=ms=>Math.floor(ms*12/1000);
const secondTitles=['Мишка и пчёлка','Поезд к северному сиянию'];
export function nowShowing(number,frame){
 const channel=channels[number-1]||channels[0];
 return frame%864>=432&&secondTitles[number-1]?secondTitles[number-1]:channel.title;
}
export function drawShow(c,number,frame){
 const channel=channels[number-1]||channels[0];
 const t=(frame%432)/12,phase=t*turn/36;
 c.save();c.scale(c.canvas.width/480,c.canvas.height/270);
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
 const sky=(...stops)=>{
  const g=c.createLinearGradient(0,0,0,270);
  stops.forEach((col,i)=>g.addColorStop(i/(stops.length-1),col));rect(0,0,480,270,g);
 };
 const oval=(x,y,rx,ry,col,a=0)=>{
  c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,a,0,turn);c.fill();
 };
 const dot=(x,y,r,col)=>oval(x,y,r,r,col);
 const path=(col,points,w=0)=>{
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  if(w){c.lineWidth=w;c.strokeStyle=col;c.lineJoin=c.lineCap='round';c.stroke();}
  else{c.fillStyle=col;c.closePath();c.fill();}
 };
 const pose=(x,y,s,a,paint)=>{c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);paint();c.restore();};
 const text=(msg,x,y,size,color='white')=>{
  c.fillStyle=color;c.textAlign='center';c.font='900 '+size+'px Nunito, sans-serif';c.fillText(msg,x,y);
 };
 const stars=()=>{
  for(let i=0;i<63;i++)dot(i*127%480,i*i*13%225,1.1+.7*sin(2*t+i),'#fff5dd');
 };
 const clouds=(speed=5)=>{
  for(let i=0;i<4;i++)pose((i*164+speed*t)%600-60,35+(i*37)%65,.6+(i%3)*.28,0,()=>{
   for(const [x,y,r] of [[-24,2,12],[0,-6,19],[24,1,14]])dot(x,y,r,'#fff7e5');
   oval(0,7,44,9,'#fff7e5');
  });
 };
 const spruce=(x,y,h,col)=>{
  for(let j=0;j<3;j++){
   const w=h*(.15+j*.05),top=y-h+j*.2*h;
   path(col,[x,top,x+w,top+h*.6,x-w,top+h*.6]);
  }
 };
 const hills=(height,amplitude,speed,col)=>{
  const points=[0,270];
  for(let x=0;x<=480;x+=10)points.push(x,height+amplitude*sin(x*.018+speed*t)+amplitude*.6*cos(x*.029+speed*t*1.6));
  path(col,points.concat(480,270));
 };
 const caption=msg=>{
  rect(0,0,480,19,'#11182a');rect(0,245,480,25,'#11182a');text(msg,240,263,15,'#ffefcc');
 };
 if(number===1&&frame%864>=432){
  sky('#72d6fd','#fff8ce');clouds(9);
  hills(163,24,.07,'#76b699');hills(191,22,.13,'#73cd68');
  for(const x of [18,60,429,482]){
   rect(x-10,75,20,129,'#965531');
   dot(x,53,58,'#247d72');dot(x+20,29,46,'#46b76c');
  }
  hills(213,14,.04,'#9fd948');
  const visit=ease((t-14)/5)-ease((t-27)/6),bx=250+102*sin(phase*2),by=89+24*cos(phase*6)+64*visit;
  const bloom=ease((t-18)/3)-ease((t-31)/5);
  for(let i=0;i<10;i++)pose(i*56-12,267-i%3*12,1,.09*sin(t+i),()=>{
   const h=22+34*bloom;
   path('#2e8646',[0,0,0,-h],5);
   oval(7,-10,11,4,'#2e8646',-.6);
   for(let j=0;j<6;j++)dot(12*cos(j*PI/3),-h+12*sin(j*PI/3),6+2*bloom,i%2?'#fff4e0':'#ff7996');
   dot(0,-h,9,'#ffbf21');
  });
  pose(144+43*sin(phase),194+5*sin(phase*8),1,.04*sin(phase*3),()=>{
   const fur='#a75836',brown='#4b2727';
   oval(0,-11,50,49,'#138899');
   for(const side of [-1,1]){
    dot(side*45,-98,21,fur);dot(side*45,-98,12,brown);
    oval(side*31,20,21,14,fur);oval(side*46,-26,15,27,fur,side*(.75+.9*sin(5*t)));
   }
   oval(0,-71,62,49,fur);
   for(const side of [-1,1]){
    oval(side*24,-78,7,9,brown);dot(side*24+3,-80,2,'white');
    oval(side*39,-61,9,5,'#f89572');
   }
   oval(3,-56,24,18,'#ffcf8c');oval(3,-66,12,7,brown);
   path(brown,[-7,-54,3,-48,14,-54],3);
   path('#ffcb44',[-21,-21,16,-19,14,6,-17,5]);text('♥',0,1,18,'#ea613f');
  });
  pose(bx,by,.95,.17*sin(5*t),()=>{
   for(const i of [-1,1])oval(6+i*9,-20,14,19,'#fff7edf0',i*(.5+.45*sin(28*t)));
   oval(8,0,30,21,'#532e3d');oval(8,0,9,21,'#ffd438');oval(26,0,6,15,'#ffd438');
   dot(-17,0,22,'#ffc83d');dot(-24,-3,4,'#452937');dot(-10,-3,4,'#452937');
   path('#452937',[-23,6,-17,10,-11,6],2);
  });
  if(t<6||t>25&&t<31){rect(145,12,190,28,'#154455da');text(t<6?'Где же цветы?':'Целая поляна!',240,32,16);}
 }else if(number===2&&frame%864>=432){
  sky('#0e1840','#304f85','#eba7a6');stars();
  const glow=ease((t-8)/9);
  for(let i=0;i<82;i++){
   const x=i*6,y=80+20*cos(x*.021+t*.6)+15*sin(x*.029-t*.6);
   const light=c.createLinearGradient(0,y-78,0,y);
   light.addColorStop(0,'#88f8ff00');light.addColorStop(1,i%3?'#65ffc9':'#89ecff');
   c.globalAlpha=glow*(.36+.24*sin(i*.31+phase));rect(x,y-78,6,78,light);
  }
  c.globalAlpha=1;dot(387,68,22,'#fff0c9');
  for(let i=0;i<7;i++){
   const x=80*i-12,h=80+i*27%70;
   path('#385486',[x-100,218,x,h,x+88,218]);
   path('#cde9fa',[x-21,h+(218-h)*.21,x,h,x+19,h+(218-h)*.216,x+3,h+13,x-8,h+21]);
  }
  hills(190,14,.14,'#cce9f9');
  for(let i=0;i<13;i++)spruce((i*53+1700-t*42)%620-40,204,46+i%4*12,'#123956');
  rect(0,202,480,7,'#2b3556');
  for(let i=0;i<7;i++)rect((i*90+4500-t*112)%590-40,207,17,45,'#21324d');
  const x=-100+ease(t/36)*1010;
  for(let j=3;j>=0;j--)pose(x-111*j,191+sin(20*t+j),1,0,()=>{
   rect(-50,-37,100,39,j?'#a83044':'#db4947');rect(-53,-42,106,6,'#1d2642');
   for(let i=0;i<5;i++)rect(-44+i*19,-30,13,16,'#ffdf96');
   for(const k of [-34,34]){dot(k,4,8,'#14243c');dot(k,4,3,'#90a0ac');}
   if(!j){rect(22,-57,13,15,'#162c48');dot(48,-13,6,'#fff4bd');path('#fff39749',[49,-13,224,-48,224,6]);}
  });
  hills(244,5,1.8,'#8badd8');
  for(let i=0;i<66;i++)dot((i*61+5400-t*147)%500-8,(i*37+t*46)%267,1+i%2,'#ffffffbd');
  caption(['На север отправился ночной поезд.','За окном танцевали снежинки.','Кто это раскрасил небо?','Над лесом зажглось сияние.','Его увидел весь поезд!','ПОЕЗД К СЕВЕРНОМУ СИЯНИЮ   •   Конец'][Math.floor(t/6)]);
 }else if(number===1){
  sky('#53bdfa','#ffefd0');clouds(11);
  hills(160,24,.17,'#76bc92');hills(190,18,.5,'#9dd653');
  for(let i=0;i<10;i++)spruce((i*71+690-t*18)%650-60,193+8*sin(i),40+i%4*16,'#36957a');
  hills(209,7,.64,'#70c84f');
  for(let i=0;i<19;i++){
   const x=(i*139+2160-t*60)%540-20,y=220+i*19%48;
   dot(x,y,3,i%2?'#fff1e1':'#ffda51');dot(x+4,y-4,3,'#ffb666');
  }
  const loose=ease((t-8)/3)-ease((t-22)/3),jump=Math.abs(sin(t*5));
  const x=146+53*sin(phase*2)+loose*55,y=217-jump*14-ease((t-21)/1.5)*45+ease((t-22.5)/1.5)*45;
  const kx=345+44*cos(phase*3),ky=66+23*sin(phase*4)+loose*20;
  const stringEnd=[x+29+76*loose,y-28-loose*55];
  path('#5c4760',[kx,ky,kx-46,ky+47,...stringEnd],2);
  pose(kx,ky,1,.28*sin(t*2),()=>{
   for(let i=0;i<5;i++){
    const a=8*sin(t*3-i*.52),b=38+12*i;
    path(i%2?'#ffd24c':'#e5536d',[a-6,b-4,a+6,b+4,a+6,b-4,a-6,b+4]);
   }
   path('#f64c67',[0,-31,29,-5,0,36,-29,-5]);path('#ffca38',[0,-31,-29,-5,0,-5,29,-5,0,36]);
   path('#fff3d2',[-29,-5,29,-5],2);path('#fff3d2',[0,-31,0,36],2);
  });
  pose(x,y,1.08,.08*sin(5*t),()=>{
   const white='#fff8de',dark='#493049';
   dot(-21,-21,11,white);
   for(const side of [-1,1]){
    oval(side*13+side*8*sin(t*5),-3,13,7,white,side*.45*sin(t*5));
    pose(side*12,-68,1,-.38+side*.26+.2*sin(t*5),()=>{
     oval(0,-23,9,26,white);oval(0,-26,4,18,'#ffac9f');
    });
   }
   oval(0,-25,22,26,'#f66936');oval(14,-32,18,7,white,-.3-loose*.55);
   path('#e74542',[-8,-44,-59,-40+7*sin(t*6),-49,-31,-9,-35]);
   oval(2,-59,29,26,white);
   for(const side of [-1,1]){
    oval(8+side*11,-60,4,t%3<.16?1:6,dark);
    if(t%3>.16)dot(9+side*11,-63,1.5,'white');
    oval(7+side*17,-50,5,3,'#ffa493');
   }
   oval(9,-54,4,2.6,dark);
   if(loose>.5)oval(9,-47,3.4,4.5,dark);
   else path(dark,[3,-49,8,-46,14,-50],2);
  });
  if(t>8&&t<11||t>24&&t<27){
   oval(x-55,y-124,39,18,'white');text(t<11?'Ой!':'Ура!',x-55,y-118,18,'#4d3659');
  }
 }else if(number===2){
  const night=ease((t-5)/10)-ease((t-27)/8),arrival=ease((t-7)/20);
  sky('#444088','#fc8171','#ffc765');dot(136,98+76*night,42,'#fff2ab');
  c.save();c.globalAlpha=night;sky('#11132f','#504586','#f39a86');stars();dot(349,65,25,'#fff2c8');dot(358,59,24,'#2b2857');c.restore();
  path('#47426a',[0,160,0,102,52,134,108,118,201,160,296,135,375,151,450,125,480,138,480,175,0,175]);
  rect(0,157,480,113,'#224771');
  for(let i=0;i<50;i++){
   const x=i*151%515-25+8*sin(t*2+i),y=161+i*i%93+2*cos(t+i);
   rect(x,y,12+i%22,2,Math.abs(x-(136+night*210))<47?'#f9be8a':'#528da6');
  }
  path('#1b2441',[288,182,333,132,391,114,480,146,480,186]);
  pose(386,140,1,0,()=>{
   path('#fff4d4',[-19,0,-10,-73,10,-73,19,0]);path('#cc5351',[-17,-18,-15,-35,15,-35,17,-18]);
   rect(-15,-81,30,8,'#231e43');rect(-10,-97,20,16,'#ffe995');
   path('#c33746',[-16,-97,0,-111,16,-97]);
   const sweep=sin(t*.9);
   path('#fff8b54f',[0,-90,sweep*447,-68+sin(t)*45,sweep*447,1+sin(t)*45]);
   dot(0,-89,7+3*sin(t*3),'#fffcda');
  });
  const sailX=58+270*arrival+11*sin(t*1.7);
  pose(sailX,197+6*sin(t*2),1.1-arrival*.46,.09*cos(2*t),()=>{
   path('#391f42',[-54,-4,60,-8,32,14,-37,14]);
   path('#f29051',[-49,0,49,-4,42,2,-42,6]);rect(-6,-96,4,94,'#332345');
   path('#ffeac0',[-10,-88,-10,-11,-49,-9]);path('#ffbe6a',[0,-83,2,-14,49,-17]);
   path('#ff5450',[-5,-96,22,-89+4*sin(t*4),-5,-84]);
  });
  for(let i=0;i<3;i++)hills(222+i*12,4,1+i*.44,['#277e94','#1c5675','#152d4a'][i]);
  caption(['Вечером в бухте погас свет…','Куда же плыть в темноте?','Вдали мелькнул золотой луч.','Вперёд, за светом маяка!','Вот и родная гавань.','ТАЙНА СТАРОГО МАЯКА   •   Конец'][Math.floor(t/6)]);
 }else if(number===3){
  sky('#47e6db','#1176aa','#113664');
  for(let i=0;i<5;i++){
   const x=i*120+18*sin(t+i);path('#adfff521',[x,0,x+51,0,x-31,255,x-135,255]);
  }
  for(let i=0;i<23;i++)oval(i*71%480+6*sin(t+i),270-(i*47+t*(9+i%10))%280,1+i%4,1+i%4,'#ccffff66');
  hills(239,13,0,'#226986');
  for(let i=0;i<23;i++){
   const x=i*79%493,h=18+i%6*9,a=5*sin(t+i);
   path(i%3?'#1bada0':'#ff806e',[x,258,x-5,258-h*.5,x+a,258-h],7);
   path(i%3?'#1bada0':'#ff806e',[x-4,258-h*.45,x+9+a,258-h*.75],5);
  }
  for(let i=0;i<8;i++){
   const x=(t*30+i*98)%600-55,y=75+i*29%123+16*cos(t+i);
   pose(x,y,.55+i%3*.14,-.14*sin(t+i),()=>{
    const col=i%2?'#ffa22f':'#ff667c';
    path(col,[-19,0,-39,-14,-36+6*sin(t*8+i),14]);oval(0,0,24,15,col);
    oval(-8,0,4,14,'#fff0c4');dot(12,-3,4,'#192b4e');
   });
  }
  pose(555-(t*35)%630,126+50*sin(phase*3),1.15,.14*cos(t),()=>{
   const green='#7dd590';
   oval(25,7,11,24,green,-1+.35*sin(t*4));oval(-47,3,22,16,green);dot(-53,0,4,'#182849');dot(-54,-1,1,'white');
   oval(0,0,41,24,'#fac76a');oval(0,-4,39,20,'#216959');
   for(let i=-1;i<=1;i++)oval(i*22,-8+5*Math.abs(i),10,11,'#479873');
   oval(-19,12,11,27,green,.9+.65*sin(4*t));
  });
  hills(260,10,0,'#ffc386');
 }else if(number===4){
  sky('#2c9cd0','#ffdb95');clouds(23);hills(127,24,1.4,'#428584');
  for(let i=0;i<11;i++)spruce((i*65+3240-t*90)%648-64,156,70+i%3*15,'#195f60');
  rect(0,154,480,116,'#566477');
  for(let i=0;i<13;i++){
   const x=(i*60+9600-t*260)%600-60;
   rect(x,154,30,9,'#ff735d');rect(x+30,154,30,9,'white');rect(x,211,42,3,'#f2e8c8');
  }
  if(t>28){
   const x=550-(t-28)*112;
   for(let i=0;i<12;i++)for(let j=0;j<3;j++)rect(x+j*10,154+i*10,10,10,(i+j)%2?'white':'#233038');
   rect(x,70,6,82,'#294451');rect(x-130,66,140,30,'#213650');text('ФИНИШ',x-60,87,17);
  }
  for(const side of [-1,1]){
   const p=side===1;
   const finish=ease((t-26)/4);
   pose(220+side*((97*sin(t*.55)+49*sin(t*.92))*(1-finish)+108*finish),p?229:182,p?1.1:.86,.018*sin(t*28),()=>{
    const paint=p?'#ffd244':'#ff5451',ink='#122736';
    path(ink,[-48,-20,-22,-55,12,-55,37,-18],6);
    dot(-5,-37,15,p?'#11c8e1':'#ffee83');oval(1,-37,11,6,ink);
    path(paint,[-63,-31,44,-28,67,-14,53,3,-50,3]);rect(-11,-26,25,23,'white');text(p?'7':'3',2,-9,17,ink);
    for(const x of [-43,44])pose(x,1,1,t*13,()=>{
     dot(0,0,21,ink);dot(0,0,12,'#b7cfdb');rect(-10,-2,20,4,ink);rect(-2,-10,4,20,ink);dot(0,0,4,paint);
    });
   });
  }
  if(t>31.6){rect(130,23,220,34,'#162948');text('№ 7  •  ПОБЕДА!',240,46,19,'#ffce43');}
 }else if(number===5){
  sky('#111439','#413783','#9f5cbf');stars();
  pose(324+52*cos(phase),115+13*sin(phase*2),1.2+.4*sin(phase),-.28,()=>{
   dot(0,0,54,'#ea7878');
   for(let i=-2;i<=2;i++)oval(0,i*15,Math.sqrt(54*54-(i*15)**2),7,i%2?'#f6a982':'#ffcf8f');
   c.strokeStyle='#f6bae9';c.lineWidth=8;c.beginPath();c.ellipse(0,0,95,17,0,-.6,PI+.6);c.stroke();
  });
  for(let j=0;j<9;j++)dot((j*71+720-t*20)%540-28,210+21*sin(j+t*.45),j%4*3+3,'#9f91e4');
  pose(-70+(t*39)%635,114+52*sin(.8*t),1+.25*sin(phase*2),.48*cos(t*.8),()=>{
   path('#ffc532',[-28,-10,-77+12*sin(25*t),0,-28,10]);oval(-36,0,21,6,'#fff5bc');
   path('#ef535e',[-34,-32,19,0,-34,32]);oval(0,0,40,18,'#f8f8ec');
   path('#f7566c',[22,-16,48,0,22,16]);dot(5,0,14,'#34428f');dot(5,0,10,'#72dff7');dot(9,-4,3,'white');
  });
  caption(['Борт «Искра»   •   Старт!','Курс на планету с кольцами','Впереди пояс астероидов','Путь свободен!','Вид из иллюминатора','До встречи среди звёзд!'][Math.floor(t/6)]);
 }else{
  const season=Math.floor(t/9);
  const winter=season===3,rain=season===0;
  sky(['#729bc7','#3bbdef','#bb8bc6','#7d97d8'][season],'#ffefc8');
  dot(358,72,30,'#ffe174');clouds(8);
  hills(175,35,.12,winter?'#bad3ee':'#528799');
  hills(207,18,0,['#78be71','#80c957','#e88f44','#eaf7ff'][season]);
  for(let i=0;i<9;i++)spruce(18+i*55,213+18*sin(i*3),74+38*cos(i),'#236862');
  rect(204,168,82,62,'#df8a56');path('#8c3738',[188,170,245,123,303,170]);
  for(const x of [215,255])rect(x,184,19,24,'#fff1a7');
  for(let i=0;i<95;i++){
   const x=(i*59+60*sin(t+i)+480)%480,y=(i*37+t*(rain?165:41))%280;
   if(rain)path('#def9ffb0',[x,y,x-3,y+9],2);
   if(winter||season===2&&i%5===0)oval(x,y,winter?2:5,2,winter?'white':'#fc922e',t*3+i);
  }
  rect(18,27,167,96,'#112f54d9');text(['Весна','Лето','Осень','Зима'][season],102,58,22);text(['+12°','+25°','+8°','−6°'][season],102,105,40,'#ffdf83');
 }
 if(number!==2&&number!==5){
  rect(436,12,32,27,'#0d243ac9');text('0'+channel.number,452,32,16);
 }
 c.restore();
}
