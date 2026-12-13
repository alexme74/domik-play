/** Dining modules connect across open shared cell edges; joins are never saved. */
const indexes = new WeakMap();
const cellKey = (x, z) => `${x},${z}`;
const wallKey = (axis, x, z) => `${axis}:${x},${z}`;
const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const rotations = [[1, 0], [0, 1], [-1, 0], [0, -1]];

function indexFor(state) {
  let index = indexes.get(state);
  if (index && index.furniture === state.furniture && index.walls === state.walls
    && index.furnitureCount === state.furniture.length && index.wallCount === state.walls.length) return index;
  index = {
    furniture: state.furniture, walls: state.walls,
    furnitureCount: state.furniture.length, wallCount: state.walls.length,
    tables: new Map(state.furniture.filter(p => p.type === 'diningtable').map(p => [cellKey(p.x, p.z), p])),
    blocked: new Set(state.walls.filter(p => ['wall', 'door', 'window'].includes(p.type)).map(p => wallKey(p.axis, p.x, p.z))),
  };
  indexes.set(state, index);
  return index;
}

/** Return original table references in world left/right/back/front order. */
export function getDiningNeighbors(state, item) {
  if (item.type !== 'diningtable') return [];
  const index = indexFor(state);
  const neighbors = [];
  for (const [dx, dz] of directions) {
    const neighbor = index.tables.get(cellKey(item.x + dx, item.z + dz));
    if (!neighbor) continue;
    const edge = dx
      ? wallKey('z', item.x + (dx > 0 ? 1 : 0), item.z)
      : wallKey('x', item.x, item.z + (dz > 0 ? 1 : 0));
    if (!index.blocked.has(edge)) neighbors.push(neighbor);
  }
  return neighbors;
}

/** Bounds and join flags use the item's rotated local axes, with front at +Z. */
export function getDiningLayout(state, item) {
  const neighbors = getDiningNeighbors(state, item);
  const edges = { left: false, right: false, back: false, front: false };
  const turn = Number.isFinite(item.rotation) ? ((Math.round(item.rotation / 90) % 4) + 4) % 4 : 0;
  const [cos, sin] = rotations[turn];
  for (const neighbor of neighbors) {
    const dx = neighbor.x - item.x, dz = neighbor.z - item.z;
    // Inverse of THREE's Y rotation: world X = local X*cos + local Z*sin.
    const localX = dx * cos - dz * sin;
    const localZ = dx * sin + dz * cos;
    if (localX < 0) edges.left = true;
    if (localX > 0) edges.right = true;
    if (localZ < 0) edges.back = true;
    if (localZ > 0) edges.front = true;
  }
  const connected = neighbors.length > 0;
  return {
    connected, edges,
    minX: edges.left ? -.5 : -.45,
    maxX: edges.right ? .5 : .45,
    minZ: edges.back ? -.5 : connected ? -.45 : -.32,
    maxZ: edges.front ? .5 : connected ? .45 : .32,
  };
}
