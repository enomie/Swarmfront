import { anchor } from '../shared/anchor';
import {
  BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Vector3, type BufferGeometry, type Material,
} from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SLICE_MS } from '../shared/config';
import { isBlasted, type Crater } from '../terrain/blasts';
import { BOULDER_KINDS, boulderSurface, type BoulderKind } from '../world/boulder-shapes';
import { BOULDER_CELL, boulderSpots, type BoulderSpot } from './boulder-spots';
import { createCellsNearby, type Cell } from './cells';

const REACH = 170;
const CAPACITY = 1500;

/** the mesh of a boulder shape at scale 1; `detail` is that of the ball it is made from */
function createBoulderGeometry(kind: BoulderKind, detail: number): BufferGeometry {
  const ball = new IcosahedronGeometry(1, detail);
  ball.deleteAttribute('normal');
  ball.deleteAttribute('uv');
  const geometry = mergeVertices(ball);
  const surface = boulderSurface(kind);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(i, ...surface(position.getX(i), position.getY(i), position.getZ(i)));
  }
  geometry.computeVertexNormals();
  // the terrain material asks how much sky a point sees; boulders stand in the open
  geometry.setAttribute('sky', new BufferAttribute(new Float32Array(position.count).fill(1), 1));
  return geometry;
}

/** a boulder that cannot be walked through: the corners of its shape, seen from the centre of the planet */
export interface Obstacle {
  center: Vector3;
  points: Float32Array;
}

interface Boulder extends BoulderSpot {
  obstacle?: Obstacle;
}

/**
 * Boulders around the viewer, one instanced mesh per kind; always the same at the same place. They are
 * placed a few per frame, so walking does not stall.
 */
export function createBoulders(material: Material) {
  const root = new Group();
  const meshes = Object.fromEntries(BOULDER_KINDS.map((kind) => {
    const mesh = new InstancedMesh(createBoulderGeometry(kind, kind === 'rubble' ? 1 : 4), material, CAPACITY);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    return [kind, mesh];
  })) as Record<BoulderKind, InstancedMesh>;

  let obstacles: Obstacle[] = [];
  const placedAt = new Matrix4();
  /** counts the changes of the obstacles */
  let version = 0;
  /** by cell */
  const placed = new Map<string, Boulder[]>();
  let wanted: Cell[] = [];
  let open: Cell[] = [];
  const nearby = createCellsNearby(BOULDER_CELL, REACH);
  let wasComplete = false;
  /** all craters so far: boulders placed later must not stand in one */
  const craters: Crater[] = [];

  /** the boulders of a cell that no crater has taken */
  const fill = (cell: Cell): void => {
    placed.set(cell.join(), boulderSpots(cell).filter((spot) => !isBlasted(spot, craters)).map((spot): Boulder => {
      if (spot.kind === 'rubble') return spot;
      // the corners count from the boulder's place, so they stay exact however far that is
      const local = spot.matrix.clone();
      local.elements[12]! -= spot.position.x;
      local.elements[13]! -= spot.position.y;
      local.elements[14]! -= spot.position.z;
      const shape = meshes[spot.kind].geometry.getAttribute('position').clone().applyMatrix4(local);
      return { ...spot, obstacle: { center: spot.position, points: shape.array as Float32Array } };
    }));
  };

  /** adds the boulders of a cell behind those that are drawn */
  const append = (cell: Cell): void => {
    for (const { kind, matrix, obstacle } of placed.get(cell.join()) ?? []) {
      const mesh = meshes[kind];
      if (mesh.count >= CAPACITY) continue;
      // relative to where the mesh stands, set when all are drawn anew
      const at = placedAt.copy(matrix).elements;
      at[12]! -= mesh.position.x;
      at[13]! -= mesh.position.y;
      at[14]! -= mesh.position.z;
      mesh.setMatrixAt(mesh.count++, placedAt);
      if (obstacle) {
        obstacles.push(obstacle);
        version++;
      }
    }
  };

  /** draws what `write` adds or replaces, sent to the GPU as one stretch of each kind */
  const send = (write: () => void): void => {
    const before = BOULDER_KINDS.map((kind) => meshes[kind].count);
    write();
    BOULDER_KINDS.forEach((kind, at) => {
      const { count, instanceMatrix } = meshes[kind];
      const from = before[at]!;
      if (count === from) return;
      instanceMatrix.addUpdateRange(from * 16, (count - from) * 16);
      instanceMatrix.needsUpdate = true;
    });
  };

  const draw = (): void => {
    obstacles = [];
    version++;
    for (const kind of BOULDER_KINDS) {
      meshes[kind].count = 0;
      meshes[kind].position.copy(anchor);
    }
    send(() => wanted.forEach(append));
  };

  return {
    root,
    get obstacles(): readonly Obstacle[] {
      return obstacles;
    },
    get version(): number {
      return version;
    },
    /** all boulders around the viewer are placed */
    get isComplete(): boolean {
      return wasComplete && open.length === 0;
    },
    /** takes away what the craters reach; returns it */
    blast(fresh: readonly Crater[]): readonly { position: Vector3; reach: number }[] {
      if (fresh.length === 0) return [];
      craters.push(...fresh);
      const gone: Boulder[] = [];
      for (const [cell, group] of placed) {
        const hit = group.filter((b) => isBlasted(b, fresh));
        if (hit.length === 0) continue;
        gone.push(...hit);
        placed.set(cell, group.filter((b) => !hit.includes(b)));
      }
      if (gone.length > 0) draw();
      return gone;
    },
    /** `isComplete`: all ground that is wanted is drawn */
    update(viewer: Vector3, isComplete: boolean): void {
      const fresh = nearby(viewer);
      if (fresh || (isComplete && !wasComplete)) {
        wanted = fresh ?? wanted;
        open = wanted.filter((cell) => !placed.has(cell.join()));
        draw();
      }
      wasComplete = isComplete;
      if (open.length === 0) return;
      const until = performance.now() + SLICE_MS.boulders;
      while (open.length > 0 && performance.now() < until) {
        const cell = open.pop()!;
        fill(cell);
        send(() => append(cell));
      }
    },
  };
}
