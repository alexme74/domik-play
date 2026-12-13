import * as THREE from './vendor/three.module.js';
import { HAIR_COLORS, SKIN_TONES, EYE_COLORS } from './appearance.js';

const shade = (base, color, weight) => '#' + new THREE.Color(base).lerp(new THREE.Color(color), weight).getHexString();
const eyeProfiles = {
  almond: [.034, .020, .05], round: [.030, .026, 0],
  narrow: [.034, .013, .03], lifted: [.033, .018, .23],
};

// Local coordinates use the same neck pivot and forward direction as the game rig.
export function addAvatarFace(body, S, look) {
  const female = look.sex === 'female', young = Math.max(0, (18 - look.age) / 12);
  const mature = THREE.MathUtils.smoothstep(look.age, 36, 82);
  const skin = SKIN_TONES[look.skin][1], hair = HAIR_COLORS[look.hairColor][1];
  const radiusX = (female ? .148 : .155) + .008 * young, radiusY = .193 - .012 * young;
  const face = S(body,0,.71,0,1,skin,[radiusX,radiusY,.15]);
  face.name = 'avatar-face';
  const surface = (x,y) => -.15 * Math.sqrt(Math.max(0, 1 - (x/radiusX)**2 - ((y-.71)/radiusY)**2));
  function line(points, radius, color) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x,y,depth=.002])=>new THREE.Vector3(x,y,surface(x,y)-depth)));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve,16,radius,7,false),new THREE.MeshStandardMaterial({color,roughness:.8}));
    body.add(mesh);
    return mesh;
  }
  const [width,height,tilt] = eyeProfiles[look.eyeShape];
  const browColor = shade(hair,'#241919',.5);
  const shadow = shade(skin,'#3f1c18',.26);
  const lips = shade(skin,'#68182c',.57);
  for (const side of [-1,1]) {
    S(body,side*radiusX,.695,.004,.04,skin,[.59,1,.54]);
    S(body,side*(radiusX+.009),.694,-.008,.023,shade(skin,'#a54836',.25),[.43,1,.48]);
    const x=side*.059, y=.712, eye = new THREE.Group();
    eye.name=side===1?'left-eye':'right-eye';
    eye.position.set(x,y,surface(x,y)-.001);
    eye.rotation.order='YXZ';eye.rotation.y=-side*.39;eye.rotation.z=tilt*side;
    body.add(eye);
    const white=S(eye,0,0,0,1,'#fffaf1',[width,height,.009]);
    white.name='eye-white';
    const r=Math.min(height*.97,.021);
    S(eye,0,0,-.0075,1,'#392d29',[.018,r,.0035]);
    const iris=S(eye,0,0,-.009,1,EYE_COLORS[look.eyeColor][1],[.016,r*.91,.0036]);
    iris.name='iris';
    S(eye,0,0,-.012,1,'#242229',[.009,r*.71,.0022]);
    S(eye,.006,r*.44,-.014,.0046,'#ffffff');
    S(eye,-.006,-r*.46,-.014,.0021,'#ffeed9');
    const lid=Array.from({length:7},(_,i)=>{
      const ratio=i/3-1;
      return [x+side*width*ratio,y+height*Math.sqrt(Math.max(0,1-ratio*ratio))+tilt*ratio*width,.002];
    });
    line(lid,female?.0026:.0019,browColor);
    const browY=.758-mature*.009;
    line([[side*.032,browY-.001],[side*.052,browY+.005],[side*.071,browY+.006],[side*.089,browY-.001]],
      female?.004:.006,browColor);
    if(mature>.1){
      const tone=shade(skin,'#351611',mature*.4);
      line([[side*.04,.685],[side*.057,.68],[side*.079,.683]],.0016,tone);
      line([[side*.092,.705],[side*.102,.702],[side*.11,.698]],.0014,tone);
      line([[side*.026,.653],[side*.039,.638],[side*.043,.619]],.0013,tone);
    }
  }
  S(body,0,.692,-.145,.018,skin,[.72,1.32,.75]);
  S(body,0,.674,-.156,.019,shade(skin,'#b05d3d',.11),[.96,.68,1-young*.25]);
  for(const side of [-1,1])S(body,side*.009,.666,-.165,.004,shadow,[1,.55,1]);
  line([[-.038,.642],[-.017,.630],[0,.627],[.017,.630],[.038,.642]],.0042,lips);
  line([[-.016,.625],[0,.623],[.016,.625]],.0031,shade(skin,lips,.55));
  return addHair(body,S,look.hair,hair,radiusX,radiusY,mature);
}

function addHair(body,S,style,color,rx,ry,mature) {
  const base=new THREE.Group(), crown=new THREE.Group(), lengths=new THREE.Group();
  base.name='hair-'+style;crown.name='hair-crown';lengths.name='hair-lengths';
  body.add(base,crown,lengths);
  if(style==='bald')return ()=>{};
  const light=shade(color,'#ffd69d',.075), deep=shade(color,'#24151c',.26);
  const close=style==='buzz', thick=close?.005:.016;
  // Fit the cap to the skull, with a higher hairline at the forehead and a low nape.
  const cap=new THREE.SphereGeometry(1,48,24), pos=cap.attributes.position;
  for(let i=0;i<pos.count;i++){
    const a=(i%49)/48*Math.PI*2, front=Math.max(0, -Math.sin(a));
    const edge=1.74+.51*Math.sin(a)-.17*front**2+.035*Math.cos(a*5);
    const t=Math.floor(i/49)/24*edge;
    pos.setXYZ(i,-(rx+thick)*Math.cos(a)*Math.sin(t),(ry+thick)*Math.cos(t),(.15+thick)*Math.sin(a)*Math.sin(t));
  }
  cap.computeVertexNormals();
  const scalp=new THREE.Mesh(cap,new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide,roughness:.89}));
  scalp.position.y=.71;scalp.castShadow=true;base.add(scalp);
  if(close)return ()=>{};
  const back = style==='long'||style==='bob';
  const tied = style==='ponytail'||style==='bun';
  for(const side of [-1,1]){
    S(base,side*(rx-.008),.762,.003,.052,color,[.49,1.13,1.65]);
    if(mature>.15)S(base,side*(rx+.002),.763,-.036,.032,shade(color,'#e9e5d8',mature*.76),[.48,1.38,.94]);
  }
  if(style==='curls'){
    for(let row=0;row<3;row++){
      const count=[14,10,6][row], radius=[.142,.113,.059][row];
      for(let i=0;i<count;i++){
        const a=i*2*Math.PI/count+row*.35;
        S(crown,radius*Math.cos(a),.80+row*.05+Math.sin(i*3.5)*.009,radius*Math.sin(a),.054,i%4===0?light:color,[1,1.06,1]);
      }
    }
    for(let i=0;i<9;i++)S(lengths,.15*Math.cos(i*.394),.72,.15*Math.sin(i*.394),.049,deep,[1,1.35,1]);
  } else {
    const swept=style==='swept'||style==='bob'||style==='long';
    for(let i=-3;i<=3;i++){
      const lock=S(crown,i*.038,.848-Math.abs(i)*.009,-.081,.056,i%3===0?light:color,
        swept?[.8,1.39,1.2]:[.71,.94,1.32]);
      lock.rotation.z=swept?-.84:-.25+i*.1;
      lock.rotation.y=i*.19;
      if(swept){lock.position.x+=.016;lock.position.y+=i*.007;}
      if(tied){lock.position.y+=.018;lock.rotation.x=.65;}
    }
  }
  if(back){
    const long=style==='long';
    for(let i=-6;i<=6;i++){
      const a=i*.298, length=(long?.235:.15)+.01*Math.cos(i*1.8);
      const strand=S(lengths,.152*Math.sin(a),.828-length,.152*Math.cos(a),.052,
        i%4===0?light:i%3===0?deep:color,[1,length/.052,1.03]);
      strand.rotation.z=.08*Math.sin(a);strand.rotation.x=-.14;
    }
  }
  if(tied){
    const tie=S(lengths,0,.803,.17,.06,'#5e756c',[1,.86,.55]);
    const tail=S(lengths,0,.714,.219,.079,color,[.97,2.05,.9]);
    tail.rotation.x=-.3;
    if(style==='bun'){
      S(crown,0,.914,.074,.091,color,[1,.91,1]);
      S(crown,0,.871,.071,.089,deep,[1,.33,1]);
      tail.position.set(0,.728,.172);tail.scale.set(.078,.067,.064);
      tie.visible=false;
    }
    tail.name='tied-hair';
  }
  return (hat,lying)=>{
    crown.visible=!hat;
    lengths.visible=!lying || !tied;
    const lowBun=lengths.getObjectByName('tied-hair');
    if(lowBun&&style==='bun')lowBun.visible=hat;
    if(style==='long')lengths.scale.z=lying?.84:1;
  };
}
