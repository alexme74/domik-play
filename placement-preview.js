import {isVehicle,VEHICLES} from './buggy.js?v=giants1';
import { applyPiece } from './model.js?v=giants1';
import { NATURE_BY_TYPE } from './nature.js';
import { getDiningLayout, getDiningNeighbors } from './dining-table.js';
import { PATH_BY_TYPE } from './paths.js';
import { FURNITURE_BY_TYPE } from './catalog.js?v=raid1';

// Resolve the same piece (including an appliance's power state) that a click installs.
export function resolvePreview(state, action) {
  if (action.type === 'erase' || action.type === 'erase-nature') return { piece: action, valid: true };
  const next = applyPiece(state, action);
  if(action.type==='finish'){
    const wall=next.walls.find(w=>w.axis===action.axis&&w.x===action.x&&w.z===action.z);
    return {piece:wall||action,valid:!!wall};
  }
  if(action.type==='airfield')return {piece:action,valid:next!==state};
  const items = PATH_BY_TYPE[action.type] ? next.paths || [] : NATURE_BY_TYPE[action.type] ? next.nature || [] : action.axis ? next.walls : action.type === 'floor' ? next.floors : next.furniture;
  if(isVehicle(action.type)&&next===state)return {piece:action,valid:false};
  const piece = items.find(p => p.x === action.x && p.z === action.z &&
    (action.axis ? p.axis === action.axis && p.type === action.type : action.type === 'floor' || p.type === action.type));
  const resolved=piece?{...piece,type:action.type}:action;
  if(piece&&action.type==='diningtable'){
    const diningLayout=getDiningLayout(next,piece);
    if(diningLayout.connected)return {piece:{...resolved,diningLayout},valid:true,neighbors:getDiningNeighbors(next,piece).map(p=>({...p,diningLayout:getDiningLayout(next,p)}))};
  }
  return { piece: resolved, valid: !!piece };
}

export function createPlacementPreview({ THREE, parent, clearGroup, box, addFloor, addWall, addFurniture, addNature, addPath }) {
  let signature = '';
  parent.visible = false;

  function soften(group, valid) {
    group.traverse(mesh => {
      if (!mesh.isMesh) return;
      const original = mesh.material;
      mesh.material = original.clone();
      if (mesh.userData.ownedMaterial) original.dispose();
      mesh.userData.ownedMaterial = true;
      mesh.material.color.lerp(new THREE.Color(valid ? '#a5f3d2' : '#ff6b61'), valid ? .28 : .7);
      mesh.material.transparent = true;
      mesh.material.opacity = .54;
      mesh.material.depthWrite = false;
      mesh.material.depthTest = false;
      if (mesh.material.emissive) {
        mesh.material.emissive.set(valid ? '#426859' : '#8d2420');
        mesh.material.emissiveIntensity = .35;
      }
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.renderOrder = 20;
    });
  }

  function markerMesh(geometry, color) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .92, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    mesh.userData.ownedMaterial = true;
    mesh.renderOrder = 21;
    return mesh;
  }

  function show(action, state, validOverride) {
    if (!action) { hide(); return null; }
    const resolved = resolvePreview(state, action);
    const { piece, neighbors=[] } = resolved;
    const valid = validOverride ?? resolved.valid;
    const { x, z, ...appearance } = piece;
    const adjacent=neighbors.map(p=>({...p,x:p.x-x,z:p.z-z}));
    const support=FURNITURE_BY_TYPE[piece.type]?.mount==='surface'?state.furniture.find(f=>f.x===x&&f.z===z&&!FURNITURE_BY_TYPE[f.type]?.mount):null;
    if(isVehicle(piece.type))delete appearance.carId;
    const nextSignature = JSON.stringify([appearance, valid, adjacent, support?.type, support?.rotation]);
    parent.position.set(x, 0, z);
    parent.visible = true;
    if (signature === nextSignature && parent.children.length) return { piece, valid };
    clearGroup(parent);
    signature = nextSignature;
    const local = { ...piece, x: 0, z: 0 };
    if (piece.previewType && (piece.type === 'erase' || piece.type === 'erase-nature')) {
      addNature({ ...local, type: piece.previewType }, parent);
      soften(parent, false);
      return { piece, valid };
    }
    if (piece.type === 'erase') {
      const ax = piece.axis === 'x';
      box(parent, piece.axis ? (ax ? .5 : 0) : .5, piece.axis ? 1.26 : .18,
        piece.axis ? (ax ? 0 : .5) : .5, piece.axis ? (ax ? 1.04 : .18) : .98,
        piece.axis ? 2.24 : .055, piece.axis ? (ax ? .18 : 1.04) : .98, '#ed7768');
      soften(parent, false);
      return { piece, valid };
    }
    if (PATH_BY_TYPE[piece.type]) addPath(local, parent);
    else if (NATURE_BY_TYPE[piece.type]) addNature(local, parent);
    else if (piece.axis) addWall(local, parent, true);
    else if (piece.type === 'floor') addFloor(local, parent);
    else addFurniture(local, parent, piece);
    adjacent.forEach(p=>addFurniture(p,parent));
    soften(parent, valid);

    const color = valid ? '#8df2c5' : '#ff786b';
    const outline = new THREE.Group();
    outline.position.set(piece.axis ? (piece.axis === 'x' ? .5 : 0) : .5, .17,
      piece.axis ? (piece.axis === 'x' ? 0 : .5) : .5);
    outline.rotation.y = piece.axis ? (piece.axis === 'z' ? -Math.PI / 2 : 0) : (piece.rotation || 0) * Math.PI / 180;
    parent.add(outline);
    const car=isVehicle(piece.type),air=piece.type==='airfield';
    const [halfWidth,halfDepth]=air?[4.5,16.5]:car?VEHICLES.find(t=>t.type===piece.type).footprint:[.51,piece.axis?.13:.5];
    for (const side of [-1, 1]) {
      const a = markerMesh(new THREE.BoxGeometry(halfWidth*2+.02, .012, .025), color);
      a.position.z = side * halfDepth; outline.add(a);
      const b = markerMesh(new THREE.BoxGeometry(.025, .012, halfDepth * 2), color);
      b.position.x = side * halfWidth; outline.add(b);
    }
    if (!piece.axis && piece.type !== 'floor' && !PATH_BY_TYPE[piece.type]) {
      // The tip points towards the actual model's front, local +Z.
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute([-.19, 0, .58, .19, 0, .58, 0, 0, .87], 3));
      if(car||air)geometry.translate(0,0,halfDepth-.5);
      outline.add(markerMesh(geometry, color));
    }
    return { piece, valid };
  }
  function hide() { parent.visible = false; }
  return { show, hide };
}
