import {
  BufferGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Quaternion, Raycaster, Vector3, type Material, type Object3D,
} from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SEED } from '../shared/config';
import { random } from '../terrain/noise';
import { BOULDER_KINDS, boulderSurface, LOOKS, type BoulderKind } from '../world/boulder-shapes';
import { ground, PLANET_RADIUS } from './field';
import type { Obstacle } from './walker';

/** edge of the lattice cells that hold at most one group of boulders */
const CELL = 14;
const REACH = 170;
const CAPACITY = 1500;
const UP = new Vector3(0, 1, 0);
/** flat enough to lie on, as in the game */
const FLAT = 0.85;

function createGeometry(kind: BoulderKind): BufferGeometry {
  const ball = new IcosahedronGeometry(1, kind === 'rubble' ? 1 : 4);
  ball.deleteAttribute('normal');
  ball.deleteAttribute('uv');
  const geometry = mergeVertices(ball);
  const surface = boulderSurface(kind);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(i, ...surface(position.getX(i), position.getY(i), position.getZ(i)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

const ray = new Raycaster();

/** where the drawn ground is below a point, if it is flat enough there to lie on */
function groundBelow(terrain: Object3D, above: Vector3, up: Vector3): number | null {
  ray.set(above, up.clone().negate());
  ray.far = 12;
  const hit = ray.intersectObject(terrain, true)[0];
  return hit?.face && hit.face.normal.dot(up) >= FLAT ? hit.point.length() : null;
}

/**
 * Where a boulder of this width rests: on the lowest of the ground under its middle and its rim, so no
 * edge hangs in the air. Null where there is no flat ground.
 */
function restingPlace(terrain: Object3D, direction: Vector3, width: number): Vector3 | null {
  const { height } = ground(direction.x * PLANET_RADIUS, direction.y * PLANET_RADIUS, direction.z * PLANET_RADIUS);
  const above = direction.clone().multiplyScalar(PLANET_RADIUS + height + 4);
  const middle = groundBelow(terrain, above, direction);
  if (middle === null) return null;
  const side = new Vector3(1, 0, 0).cross(direction).normalize();
  let lowest = middle;
  for (let n = 0; n < 4; n++) {
    const rim = groundBelow(terrain, above.clone().addScaledVector(side.applyAxisAngle(direction, Math.PI / 2), width), direction);
    if (rim === null || middle - rim > width) return null;
    lowest = Math.min(lowest, rim);
  }
  return direction.clone().multiplyScalar(lowest);
}

/** Boulders around the viewer, one instanced mesh per kind; always the same at the same place. */
export function createRocks(material: Material, terrain: Object3D) {
  const root = new Group();
  const meshes = Object.fromEntries(BOULDER_KINDS.map((kind) => {
    const mesh = new InstancedMesh(createGeometry(kind), material, CAPACITY);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    return [kind, mesh];
  })) as Record<BoulderKind, InstancedMesh>;

  let obstacles: Obstacle[] = [];
  const drawnAt = new Vector3();
  const matrix = new Matrix4(), turn = new Quaternion(), twist = new Quaternion();

  const put = (kind: BoulderKind, direction: Vector3, size: number, angle: number): void => {
    const mesh = meshes[kind];
    turn.setFromUnitVectors(UP, direction).multiply(twist.setFromAxisAngle(UP, angle));
    const half = LOOKS[kind].extent.map((value) => value * size) as [number, number, number];
    const at = restingPlace(terrain, direction, Math.min(half[0], half[2]) * 0.7);
    if (!at || mesh.count >= CAPACITY) return;
    at.addScaledVector(direction, half[1] * 0.4);
    mesh.setMatrixAt(mesh.count++, matrix.compose(at, turn, new Vector3(size, size, size)));
    if (kind === 'rubble') return;
    const axis = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z).applyQuaternion(turn);
    obstacles.push({ position: at, axes: [axis(1, 0, 0), axis(0, 1, 0), axis(0, 0, 1)], half });
  };

  const rebuild = (viewer: Vector3): void => {
    obstacles = [];
    for (const kind of BOULDER_KINDS) meshes[kind].count = 0;
    const center = viewer.clone().setLength(PLANET_RADIUS);
    const low = (v: number): number => Math.floor((v - REACH) / CELL);
    const high = (v: number): number => Math.ceil((v + REACH) / CELL);
    const point = new Vector3();
    for (let i = low(center.x); i < high(center.x); i++) {
      for (let j = low(center.y); j < high(center.y); j++) {
        for (let k = low(center.z); k < high(center.z); k++) {
          const roll = (salt: number): number => random(i, j, k, SEED + 100 + salt);
          point.set(i + roll(0), j + roll(1), k + roll(2)).multiplyScalar(CELL);
          // only the cells the sand level runs through, so the spread is even
          if (Math.abs(point.length() - PLANET_RADIUS) > CELL / 2 || point.distanceTo(center) > REACH) continue;
          if (roll(3) > 0.45) continue;
          const direction = point.clone().normalize();
          const kind: BoulderKind = roll(4) < 0.5 ? 'block' : roll(4) < 0.8 ? 'slab' : 'pillar';
          const size = 0.6 + roll(5) ** 2 * 2.4;
          put(kind, direction, size, roll(6) * Math.PI * 2);
          for (let n = 0; n < 5; n++) {
            const piece = (salt: number): number => roll(10 + n * 4 + salt) - 0.5;
            const near = new Vector3(piece(0), piece(1), piece(2)).multiplyScalar((size * 6) / PLANET_RADIUS).add(direction);
            put('rubble', near.normalize(), 0.15 + (piece(3) + 0.5) * 0.4, piece(0) * 20);
          }
        }
      }
    }
    for (const kind of BOULDER_KINDS) meshes[kind].instanceMatrix.needsUpdate = true;
  };

  return {
    root,
    get obstacles(): readonly Obstacle[] {
      return obstacles;
    },
    update(viewer: Vector3): void {
      if (drawnAt.distanceTo(viewer) < 25) return;
      drawnAt.copy(viewer);
      rebuild(viewer);
    },
  };
}
