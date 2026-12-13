import { TILE_SIZE, MAX_EXPANSIONS, getWorldTiles, getExpansionOptions, tileOrigin, getExpansionRemoval } from './map-expansion.js?v=ride2';

/** The overview and the large ground tiles perform the same expansion action. */
export function createExpansionUI({THREE,scene,getState,onExpand,onRemove,onToggle,onFocus}) {
 const panel=document.querySelector('#expansion-panel'),map=document.querySelector('#expansion-map');
 const button=document.querySelector('#expand-map'),count=document.querySelector('#expansion-count');
 const layer=new THREE.Group();scene.add(layer);layer.visible=false;
 const geometry=new THREE.PlaneGeometry(TILE_SIZE-.3,TILE_SIZE-.3);
 const fill=new THREE.MeshBasicMaterial({color:'#a8db9b',transparent:true,opacity:.37,side:THREE.DoubleSide,depthWrite:false});
 const hoverFill=fill.clone();hoverFill.color.set('#f5ce88');hoverFill.opacity=.64;
 const plusGeometry=new THREE.BoxGeometry(1,1,1),plusMaterial=new THREE.MeshBasicMaterial({color:'#fff4d2'});
 let active=false,last=null,selected=null,tiles=[];
 function setActive(value){
  if(active===value)return;active=value;layer.visible=active;panel.hidden=!active;
  document.body.classList.toggle('expanding-map',active);button.setAttribute('aria-pressed',String(active));
  if(active)refresh();onToggle(active);
 }
 function add(cx,cz){if(onExpand(cx,cz)){last={cx,cz};refresh();}}
 function refresh(){
  const state=getState(),options=getExpansionOptions(state),owned=getWorldTiles(state);
  if(selected&&!owned.some(p=>p.cx===selected.cx&&p.cz===selected.cz))selected=null;
  count.textContent=`${(owned.length*TILE_SIZE*TILE_SIZE).toLocaleString('ru-RU')} м² · добавлено ${state.expansions?.length||0} из ${MAX_EXPANSIONS} участков`;
  const all=[...owned,...options],minX=Math.min(...all.map(p=>p.cx)),minZ=Math.min(...all.map(p=>p.cz)),maxX=Math.max(...all.map(p=>p.cx)),maxZ=Math.max(...all.map(p=>p.cz));
  map.style.gridTemplateColumns=`repeat(${maxX-minX+1}, 30px)`;map.style.gridTemplateRows=`repeat(${maxZ-minZ+1}, 30px)`;
  map.replaceChildren();
  for(const [items,available] of [[owned,false],[options,true]])for(const p of items){
   const b=document.createElement('button');b.type='button';b.className=available?'land-tile available':'land-tile owned';
   const origin=tileOrigin(p.cx,p.cz),position=`${origin.x}, ${origin.z}`;
   b.textContent=available?'+':p.cx===0&&p.cz===0?'⌂':'·';
   b.title=available?`Добавить участок ${TILE_SIZE} × ${TILE_SIZE} м (${position})`:`Выбрать участок (${position})`;
   if(!available)b.setAttribute('aria-pressed',String(selected?.cx===p.cx&&selected?.cz===p.cz));
   b.setAttribute('aria-label',b.title);b.style.gridColumn=String(p.cx-minX+1);b.style.gridRow=String(p.cz-minZ+1);
   b.addEventListener('click',()=>{if(available)add(p.cx,p.cz);else{selected=p;refresh();}});map.append(b);
  }
  layer.clear();tiles=[];
  for(const p of options){
   const origin=tileOrigin(p.cx,p.cz),g=new THREE.Group();g.position.set(origin.x+TILE_SIZE/2,.08,origin.z+TILE_SIZE/2);layer.add(g);
   const tile=new THREE.Mesh(geometry,fill);tile.rotation.x=-Math.PI/2;tile.userData.tile=p;g.add(tile);tiles.push(tile);
   for(const [w,d] of [[TILE_SIZE*.18,TILE_SIZE*.025],[TILE_SIZE*.025,TILE_SIZE*.18]]){const plus=new THREE.Mesh(plusGeometry,plusMaterial);plus.scale.set(w,.035,d);plus.position.y=.025;g.add(plus);}
  }
  document.querySelector('#expansion-latest').hidden=!last||(state.expansions||[]).every(p=>p.cx!==last.cx||p.cz!==last.cz);
  document.querySelector('#expansion-limit').hidden=options.length>0;
  const selection=document.querySelector('#expansion-selection');selection.hidden=!selected;
  if(selected){
   const check=getExpansionRemoval(state,selected.cx,selected.cz),origin=tileOrigin(selected.cx,selected.cz);
   document.querySelector('#expansion-selected').textContent=selected.cx===0&&selected.cz===0?'Основной участок':`Участок ${origin.x}, ${origin.z}`;
   document.querySelector('#expansion-remove-reason').textContent=check.reason||'Построек нет. Ландшафт исчезнет вместе с участком.';
   document.querySelector('#expansion-remove').disabled=!check.allowed;
  }
 }
 function hover(raycaster){for(const tile of tiles)tile.material=fill;if(!active||!raycaster)return;const hit=raycaster.intersectObjects(tiles)[0];if(hit)hit.object.material=hoverFill;}
 function click(raycaster){if(!active)return false;const hit=raycaster.intersectObjects(tiles)[0];if(hit){const p=hit.object.userData.tile;add(p.cx,p.cz);}return true;}
 button.addEventListener('click',()=>setActive(!active));
 document.querySelector('#expansion-close').addEventListener('click',()=>setActive(false));
 document.querySelector('#expansion-latest').addEventListener('click',()=>{if(last){setActive(false);onFocus(last.cx,last.cz);}});
 document.querySelector('#expansion-focus').addEventListener('click',()=>{if(selected){setActive(false);onFocus(selected.cx,selected.cz);}});
 document.querySelector('#expansion-remove').addEventListener('click',()=>{if(selected&&getExpansionRemoval(getState(),selected.cx,selected.cz).allowed&&onRemove?.(selected.cx,selected.cz)){selected=null;refresh();}});
 return {setActive,refresh,hover,click,get active(){return active;}};
}
