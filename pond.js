// The rendered lake and every collision/fishing check share this shoreline.
export const POND=Object.freeze({x:25,z:9,rx:5,rz:3.2});

const finitePoint=(x,z)=>Number.isFinite(x)&&Number.isFinite(z);
const cleanRadius=radius=>Number.isFinite(radius)?Math.max(0,radius):0;

function shoreline(x,z){
 const px=Math.abs(x-POND.x),pz=Math.abs(z-POND.z);
 const ax=POND.rx*POND.rx,az=POND.rz*POND.rz;
 // For an exterior point the nearest point on the ellipse has one unique,
 // non-negative Lagrange multiplier. A radial projection is not the nearest
 // shoreline on a non-circular lake and gives incorrect collision margins.
 let low=0,high=Math.max(POND.rx*px,POND.rz*pz,1);
 const equation=t=>ax*px*px/(t+ax)**2+az*pz*pz/(t+az)**2;
 while(equation(high)>1)high*=2;
 for(let i=0;i<48;i++){
  const mid=(low+high)/2;
  if(equation(mid)>1)low=mid;else high=mid;
 }
 const t=(low+high)/2;
 const sx=ax*px/(t+ax),sz=az*pz/(t+az);
 const point={x:POND.x+Math.sign(x-POND.x)*sx,z:POND.z+Math.sign(z-POND.z)*sz};
 return {...point,distance:Math.hypot(x-point.x,z-point.z)};
}

export function isInPond(x,z,radius=0){
 if(!finitePoint(x,z))return false;
 const dx=x-POND.x,dz=z-POND.z,r=cleanRadius(radius);
 if(Math.abs(dx)>POND.rx+r+1e-9||Math.abs(dz)>POND.rz+r+1e-9)return false;
 if((dx/POND.rx)**2+(dz/POND.rz)**2<=1+1e-12)return true;
 return r>0&&shoreline(x,z).distance<=r+1e-9;
}

export function getFishingSpot(x,z,{maxDistance=2.4,radius=.22}={}){
 if(!finitePoint(x,z)||!Number.isFinite(maxDistance)||maxDistance<0||isInPond(x,z,radius))return null;
 if(Math.abs(x-POND.x)>POND.rx+maxDistance||Math.abs(z-POND.z)>POND.rz+maxDistance)return null;
 const shore=shoreline(x,z);
 if(shore.distance>maxDistance+1e-9)return null;
 const dx=POND.x-shore.x,dz=POND.z-shore.z,length=Math.hypot(dx,dz);
 const target={x:shore.x+dx/length*.9,z:shore.z+dz/length*.9};
 return {x,z,distance:shore.distance,shore:{x:shore.x,z:shore.z},target};
}
