// Local -Z is forward. Each half-cycle alternates a planted foot and a recovering foot.
// Both remote and local avatars use the distance actually travelled, including wall slides.
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
const smooth=x=>x*x*(3-2*x);
const tau=Math.PI*2;
const thigh=.298,shin=.249,sole=.1287;
const hipHeight=thigh+shin+sole;

function placeFoot({leg,knee,ankle},down,forward,roll){
 const span=clamp(Math.hypot(down,forward),thigh-shin+.001,thigh+shin);
 const flex=Math.acos(clamp((span*span-thigh*thigh-shin*shin)/(2*thigh*shin),-1,1));
 const pitch=Math.atan2(forward,down)+Math.atan2(shin*Math.sin(flex),thigh+shin*Math.cos(flex));
 leg.rotation.x=pitch;
 knee.rotation.x=-flex;
 ankle.rotation.x=roll-pitch+flex;
}

export function createStride({legs,arms,body,rig,head,heightScale,seniority}){
 let x,z,clock=0,phase=.245,weight=0,run=0,bank=0,air=0,speed=0;
 const hair=head.getObjectByName('hair-lengths');
 return ({player,dt,moving,pose,airborne,jumpHeight,jumpVelocity,turn,gliding,landingTime,aiming,heldItem})=>{
  const distance=x===undefined?0:Math.hypot(player.x-x,player.z-z);
  x=player.x;z=player.z;
  const step=Math.min(.1,dt);
  clock+=step;
  const travel=moving&&distance<Math.max(.65,dt*8)?distance:0;
  const pace=dt>0?Math.min(6,travel/dt):0;
  speed+=(pace-speed)*(1-Math.exp(-step*16));
  if(pose||gliding){
   weight=run=bank=speed=air=0;
   if(hair)hair.rotation.set(0,0,0);
   for(const part of legs)part.ankle.rotation.x=0;
   return;
  }
  const active=smooth(clamp(speed/.79));
  weight+=(active-weight)*(1-Math.exp(-step*(active>weight?21:17)));
  run+=(smooth(clamp((speed-2.72)/1.96))-run)*(1-Math.exp(-step*13));
  bank+=(clamp(turn,-.67,.67)-bank)*(1-Math.exp(-step*9));
  air+=(Number(airborne)-air)*(1-Math.exp(-step*23));
  const stride=(1.279+.891*run)*(1-.074*seniority);
  const planted=.444-.139*run;
  if(!airborne)phase=(phase+travel/(stride*heightScale))%1;
  const walk=weight*(1-air);
  const angle=tau*(phase-.5*planted);
  const swing=Math.sin(angle),support=Math.cos(angle);
  const breathing=Math.sin(clock*2.36);
  const land=landingTime?Math.sin(landingTime/.18*Math.PI):0;
  if(hair){
   hair.rotation.x=.028*walk*Math.sin(angle*2-.8)-.043*land;
   hair.rotation.z=.016*walk*Math.cos(angle-.58)+.063*bank;
  }
  const up=Math.min(1,jumpHeight*4);
  const pelvis=hipHeight-walk*(.016+.055*swing*swing-.039*run*swing*swing)-.063*land;
  rig.position.y=pelvis*heightScale;
  rig.position.x=(.003*Math.sin(clock*1.31)*(1-walk)-.022*support*walk)*heightScale;
  const lean=walk*(.068+.121*run)+land*.164;
  body.position.y=.0027*breathing;
  body.rotation.x=-lean-seniority*.105-.049*air;
  body.rotation.y=(.134+.07*run)*swing*walk*(aiming?.22:1);
  body.rotation.z=.047*support*walk-.119*bank*walk+.008*Math.sin(clock*1.46)*(1-weight);
  head.rotation.x=.76*lean+.068*seniority+.019*breathing-.047*air;
  head.rotation.y=.433*bank-body.rotation.y*.823+.041*Math.sin(clock*.975)*(1-weight);
  head.rotation.z=-.77*body.rotation.z;
  for(let i=0;i<2;i++){
   const side=i?1:-1;
   const p=(phase+i*.5)%1;
   const grounded=p<planted;
   const t=grounded?p/planted:(p-planted)/(1-planted);
   const excursion=.5*planted*stride;
   const flight=grounded?0:Math.sin(t*Math.PI);
   const progress=grounded?1-2*t:2*smooth(t)-1;
   const forward=walk*(excursion*progress-.065*flight*(1+run));
   const roll=walk*(grounded?.192*(1-t)**5-(.425+.31*run)*t**4:
    -.425-.31*run+(.617+.31*run)*smooth(t)-(.216+.399*run)*flight);
   const height=sole*Math.cos(roll)+(roll<0?.147:.059)*Math.abs(Math.sin(roll))
      +flight*walk*(.074+.135*run)*(1.33-.7*t);
   const part=legs[i];
   placeFoot(part,pelvis-height,forward,roll);
   part.leg.rotation.z=side*(.018+.023*(1-walk))+.021*support*walk;
   part.leg.rotation.y=-side*.052+.079*swing*walk;
   if(air>.001){
    const rise=clamp(jumpVelocity*.24+.48);
    part.leg.rotation.x+=(.176+rise*(i?.648:.195)+.12*up-part.leg.rotation.x)*air;
    part.knee.rotation.x+=(-.397-(i?.412:.846)*rise-part.knee.rotation.x)*air;
    part.ankle.rotation.x+=((i?-.265:-.441)-part.ankle.rotation.x)*air;
   }
   const {arm,elbow}=arms[i];
   const armBeat=-side*Math.sin(angle-.183);
   const arc=walk*(.385+.318*run);
   arm.rotation.x=-.113-.169*run*walk+arc*armBeat+.023*breathing+.12*land;
   arm.rotation.z=side*(.096+.047*walk+.372*air+.031*breathing);
   arm.rotation.y=-side*(.051+.14*walk);
   elbow.rotation.x=.193+walk*(.217+.729*run+.113*armBeat)+.256*air;
   if(aiming||heldItem&&i===1)arm.rotation.y=0;
  }
 };
}
