// Placements stay in the building save. Only the moving robot and ordinary
// household dust live here; pet messes belong to the separate pet simulation.
const RADIUS=.24, SPEED=.56, MAX_DUST=24;
const key=(x,z)=>`${x},${z}`;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const hash=(x,z)=>{let n=Math.imul(x|0,374761393)^Math.imul(z|0,668265263);n=Math.imul(n^(n>>>13),1274126177);return (n^(n>>>16))>>>0;};

export function createRobotVacuums({THREE,scene,canWalk,box,blob,onNotice=()=>{}}){
  const robots=new Map(),dust=new Map();
  const dustGroup=new THREE.Group();dustGroup.name='robot-vacuum-dust';scene.add(dustGroup);
  let state={floors:[],walls:[],furniture:[]},collisionState=state,floorSet=new Set(),nodes=new Map();
  let playing=false,clock=0,lastDust=0,lastNotice=-20,initializedDust=false;

  const hasFloor=(x,z)=>floorSet.has(key(Math.floor(x),Math.floor(z)));
  function walkable(x,z){
    if(!hasFloor(x,z)||!canWalk(collisionState,x,z,RADIUS))return false;
    // Check the body, not just its centre, against exposed floor edges.
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      if(!hasFloor(x+Math.cos(a)*RADIUS,z+Math.sin(a)*RADIUS))return false;
    }
    return true;
  }
  function freeSegment(a,b){
    const steps=Math.max(1,Math.ceil(distance(a,b)/.08));
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      if(!walkable(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false;
    }
    return true;
  }
  const nodePoint=(ix,iz)=>({x:ix*.5,z:iz*.5});
  const nodeKey=p=>key(p.ix,p.iz);
  function validNode(ix,iz){
    const id=key(ix,iz);
    if(!nodes.has(id)){const p=nodePoint(ix,iz);nodes.set(id,walkable(p.x,p.z));}
    return nodes.get(id);
  }
  function nearestNode(robot){
    const ix=Math.round(robot.x*2),iz=Math.round(robot.z*2),near=[];
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      const n={ix:ix+dx,iz:iz+dz},p=nodePoint(n.ix,n.iz);
      if(validNode(n.ix,n.iz)&&freeSegment(robot,p))near.push({...n,...p});
    }
    near.sort((a,b)=>distance(robot,a)-distance(robot,b));return near[0];
  }
  function plan(robot){
    const start=nearestNode(robot);if(!start)return [];
    const targets=new Map();
    for(const d of dust.values())targets.set(key(Math.round(d.x*2),Math.round(d.z*2)),d);
    const queue=[start],seen=new Map([[nodeKey(start),null]]);
    let goal=null,target=null;
    for(let i=0;i<queue.length&&i<4096;i++){
      const current=queue[i],p=nodePoint(current.ix,current.iz),candidate=targets.get(nodeKey(current));
      if(candidate&&freeSegment(p,candidate)){goal=current;target=candidate;break;}
      for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){
        const next={ix:current.ix+dx,iz:current.iz+dz},id=nodeKey(next);
        if(seen.has(id)||!validNode(next.ix,next.iz)||!freeSegment(p,nodePoint(next.ix,next.iz)))continue;
        seen.set(id,current);queue.push(next);
      }
    }
    if(!goal){
      // Alternate distant reachable destinations once the room is clean.
      const reachable=queue.filter(n=>distance(robot,nodePoint(n.ix,n.iz))>.7);
      if(!reachable.length)return [];
      robot.trip++;goal=reachable[hash(robot.anchor.x+robot.trip,robot.anchor.z)%reachable.length];
    }
    const path=[];
    for(let n=goal;n;n=seen.get(nodeKey(n)))path.push(nodePoint(n.ix,n.iz));
    path.reverse();if(target)path.push({x:target.x,z:target.z});
    while(path.length&&distance(robot,path[0])<.025)path.shift();
    return path;
  }
  function removeDust(id){
    const d=dust.get(id);if(!d)return;
    // Helpers use cached geometries/materials; detaching must not dispose them.
    d.group.removeFromParent();dust.delete(id);
  }
  function spawnDust(limit=MAX_DUST){
    if(!robots.size)return;
    const candidates=[];
    for(const floor of state.floors){
      const id=key(floor.x,floor.z);if(dust.has(id))continue;
      const h=hash(floor.x,floor.z),x=floor.x+.5+((h%7)-3)*.025,z=floor.z+.5+(((h>>>3)%7)-3)*.025;
      if(!walkable(x,z))continue;
      const nearest=Math.min(...[...robots.values()].map(r=>distance(r,{x,z})));
      if(nearest<.5)continue;
      candidates.push({id,x,z,score:nearest+(h%101)*.015});
    }
    candidates.sort((a,b)=>a.score-b.score);
    for(const candidate of candidates.slice(0,Math.min(limit,MAX_DUST-dust.size))){
      const group=new THREE.Group();group.name='household-dust';group.position.set(candidate.x,.142,candidate.z);
      group.userData={kind:'vacuum-dust'};dustGroup.add(group);
      for(let i=0;i<5;i++){
        const a=i*2.39996,r=i*.016;
        blob(group,Math.cos(a)*r,.003+(i%2)*.003,Math.sin(a)*r,.035,i%2?'#aaa995':'#b9b6a2',[1,.11,.65]);
      }
      box(group,-.03,.007,.025,.025,.003,.005,'#8e9586');box(group,.04,.008,-.025,.006,.003,.026,'#929889');
      dust.set(candidate.id,{...candidate,group});
    }
  }
  function clean(robot){
    for(const [id,d] of dust){
      if(distance(robot,d)>.30||!freeSegment(robot,d))continue;
      removeDust(id);robot.cleaned++;
      if(clock-lastNotice>18){lastNotice=clock;onNotice('Робот-пылесос собирает пыль. Пол становится чище!');}
    }
  }
  function render(robot,moving,dt){
    robot.group.position.set(robot.x,.13,robot.z);robot.group.rotation.y=robot.yaw;
    robot.group.userData.vacuumState={moving,cleaned:robot.cleaned,dock:{...robot.anchor}};
    if(moving)for(const brush of robot.group.userData.vacuumParts?.brushes||[])brush.rotation.y+=dt*19;
  }
  function resetToDock(robot){
    robot.x=robot.anchor.x;robot.z=robot.anchor.z;robot.yaw=robot.anchor.rotation;
    robot.path=[];robot.wait=0;render(robot,false,0);
  }

  function sync(nextState,furnitureGroups){
    state=nextState;floorSet=new Set(state.floors.map(f=>key(f.x,f.z)));nodes.clear();
    collisionState={...state,furniture:state.furniture.filter(f=>f.type!=='robotvacuum')};
    const retained=new Set();
    for(const group of furnitureGroups){
      const piece=group.userData.piece;if(piece?.type!=='robotvacuum')continue;
      const id=`robotvacuum:${piece.x},${piece.z}`;retained.add(id);
      const anchor={x:piece.x+.5,z:piece.z+.5,rotation:(piece.rotation||0)*Math.PI/180};
      let robot=robots.get(id);
      if(!robot){robot={id,group,anchor,x:anchor.x,z:anchor.z,yaw:anchor.rotation,path:[],wait:0,trip:0,cleaned:0};robots.set(id,robot);}
      robot.group=group;robot.anchor=anchor;robot.path=[];robot.wait=0;
      if(!playing||!walkable(robot.x,robot.z))resetToDock(robot);else render(robot,false,0);
    }
    for(const id of robots.keys())if(!retained.has(id))robots.delete(id);
    for(const [id,d] of dust)if(!robots.size||!walkable(d.x,d.z))removeDust(id);
    if(!robots.size)initializedDust=false;
    else if(!initializedDust){spawnDust(Math.max(1,Math.ceil(state.floors.length/4)));initializedDust=true;}
  }
  function update(dt,{playing:inPlay,player,replica}={}){
    playing=!!inPlay;dustGroup.visible=playing;
    if(!playing){for(const robot of robots.values())resetToDock(robot);return;}
    dt=Number.isFinite(dt)?Math.max(0,Math.min(.25,dt)):0;clock+=dt;
    if(clock-lastDust>24){spawnDust(2);lastDust=clock;}
    for(const robot of robots.values()){
      if(replica&&robot.remote){
        const [,x,z,yaw]=robot.remote,k=1-Math.exp(-dt*10);
        const moving=Math.hypot(x-robot.x,z-robot.z)>.02;
        robot.x+=(x-robot.x)*k;robot.z+=(z-robot.z)*k;
        robot.yaw+=Math.atan2(Math.sin(yaw-robot.yaw),Math.cos(yaw-robot.yaw))*k;
        clean(robot);render(robot,moving,dt);continue;
      }
      if(robot.group.userData.piece?.on!==true){render(robot,false,0);continue;}
      if(!walkable(robot.x,robot.z)){resetToDock(robot);continue;}
      clean(robot);
      robot.wait-=dt;
      if(!robot.path.length&&robot.wait<=0){robot.path=plan(robot);robot.wait=robot.path.length?0:2;}
      let moving=false,remaining=dt*SPEED;
      while(remaining>0&&robot.path.length){
        const target=robot.path[0],d=distance(robot,target);
        if(d<.015){robot.path.shift();continue;}
        const step=Math.min(d,remaining),next={x:robot.x+(target.x-robot.x)/d*step,z:robot.z+(target.z-robot.z)/d*step};
        // Give a nearby person space without cutting through furniture to detour.
        if(player&&distance(next,player)<.42&&distance(next,player)<distance(robot,player)){robot.wait=.3;break;}
        if(!freeSegment(robot,next)){robot.path=[];robot.wait=.5;break;}
        robot.yaw=Math.atan2(target.x-robot.x,target.z-robot.z);robot.x=next.x;robot.z=next.z;
        remaining-=step;moving=true;if(step===d)robot.path.shift();
      }
      clean(robot);render(robot,moving,dt);
    }
  }
  function getStatus(){
    return [...robots.values()].map(r=>({id:r.id,x:r.x,z:r.z,on:r.group.userData.piece?.on===true,cleaned:r.cleaned,dock:{...r.anchor}}));
  }
  function receive(rows){
    for(const row of rows||[]){
      const robot=robots.get(row[0]);if(robot)robot.remote=row;
    }
  }
  return {sync,update,getStatus,receive,broadcast:()=>[...robots.values()].map(r=>[r.id,r.x,r.z,r.yaw])};
}
