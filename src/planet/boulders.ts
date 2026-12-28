import {
  BufferAttribute, BufferGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Quaternion, Vector3, type Material, type Object3D,
} from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SEED } from '../shared/config';
import type { Crater } from '../terrain/blasts';
import { isBlasted } from '../world/boulder-placement';
import { random } from '../terrain/noise';
import { BOULDER_KINDS, boulderSurface, LOOKS, type BoulderKind } from '../world/boulder-shapes';
import { ground, PLANET_RADIUS } from './density';
import { groundBelow } from './ground-query';

export type Cell = [number, number, number];

/** the dice of a cell: the same number for the same `salt` every time */
export const diceOf = ([i, j, k]: Cell) => (salt: number): number => random(i, j, k, SEED + 100 + salt);

/** edge of the cells that hold at most one group of boulders */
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
  // the terrain material asks how much sky a point sees; boulders stand in the open
  geometry.setAttribute('sky', new BufferAttribute(new Float32Array(position.count).fill(1), 1));
  return geometry;
}

/** how long placing boulders may take per frame, in milliseconds */
const BUDGET = 3;

/**
 * The cells of edge `size` around the viewer that the sand level runs through, so the spread is even; nearest last.
 * `diceOf` a cell places its middle.
 */
export function cellsAround(viewer: Vector3, size: number, reach: number): Cell[] {
  const center = viewer.clone().setLength(PLANET_RADIUS);
  const low = (v: number): number => Math.floor((v - reach) / size);
  const high = (v: number): number => Math.ceil((v + reach) / size);
  const found: { cell: Cell; away: number }[] = [];
  const point = new Vector3();
  for (let i = low(center.x); i < high(center.x); i++) {
    for (let j = low(center.y); j < high(center.y); j++) {
      for (let k = low(center.z); k < high(center.z); k++) {
        const roll = diceOf([i, j, k]);
        point.set(i + roll(0), j + roll(1), k + roll(2)).multiplyScalar(size);
        const away = point.distanceTo(center);
        if (Math.abs(point.length() - PLANET_RADIUS) <= size / 2 && away <= reach) found.push({ cell: [i, j, k], away });
      }
    }
  }
  return found.sort((a, b) => b.away - a.away).map(({ cell }) => cell);
}

/**
 * Where a boulder of this width rests on the drawn ground: on the lowest of the ground under its middle
 * and its rim, so no edge hangs in the air. Null where there is no flat ground, undefined where no ground
 * is drawn (yet).
 */
function restingPlace(terrain: Object3D, direction: Vector3, width: number): Vector3 | null | undefined {
  const { height } = ground(direction.x * PLANET_RADIUS, direction.y * PLANET_RADIUS, direction.z * PLANET_RADIUS);
  const above = direction.clone().multiplyScalar(PLANET_RADIUS + height + 4);
  const down = direction.clone().negate();
  const middle = groundBelow(terrain, above, down, 12);
  if (!middle) return undefined;
  if (Math.abs(middle.normal.dot(direction)) < FLAT) return null;
  const level = middle.point.length();
  const side = new Vector3(1, 0, 0).cross(direction).normalize();
  let lowest = level;
  for (let n = 0; n < 4; n++) {
    side.applyAxisAngle(direction, Math.PI / 2);
    const rim = groundBelow(terrain, above.clone().addScaledVector(side, width), down, 12)?.point.length();
    if (rim === undefined || level - rim > width) return null;
    lowest = Math.min(lowest, rim);
  }
  return direction.clone().multiplyScalar(lowest);
}

/** a placed boulder, kept so its place is only searched once */
/** a boulder that cannot be walked through: the corners of its shape, seen from the centre of the planet */
export interface Obstacle {
  center: Vector3;
  points: Float32Array;
}

interface Boulder {
  kind: BoulderKind;
  matrix: Matrix4;
  position: Vector3;
  /** roughly the farthest it reaches from its middle */
  reach: number;
  obstacle?: Obstacle;
}

/**
 * Boulders around the viewer, one instanced mesh per kind; always the same at the same place. They are
 * placed a few per frame, so walking does not stall.
 */
export function createBoulders(material: Material, terrain: Object3D) {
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
  /** by cell */
  const placed = new Map<string, Boulder[]>();
  let wanted: Cell[] = [];
  let open: Cell[] = [];
  const drawnAt = new Vector3();
  let wasComplete = false;
  const turn = new Quaternion(), twist = new Quaternion();
  /** all craters so far: boulders placed later must not stand in one */
  const craters: Crater[] = [];

  /** false if the ground for it is not drawn */
  const put = (group: Boulder[], kind: BoulderKind, direction: Vector3, size: number, angle: number): boolean => {
    const half = LOOKS[kind].extent.map((value) => value * size) as [number, number, number];
    const at = restingPlace(terrain, direction, Math.min(half[0], half[2]) * 0.7);
    if (!at) return at === null;
    turn.setFromUnitVectors(UP, direction).multiply(twist.setFromAxisAngle(UP, angle));
    at.addScaledVector(direction, half[1] * 0.4);
    const boulder: Boulder = {
      kind, position: at, reach: Math.max(...half), matrix: new Matrix4().compose(at, turn, new Vector3(size, size, size)),
    };
    if (isBlasted(boulder, craters)) return true;
    if (kind !== 'rubble') {
      const shape = meshes[kind].geometry.getAttribute('position').clone().applyMatrix4(boulder.matrix);
      boulder.obstacle = { center: at, points: shape.array as Float32Array };
    }
    group.push(boulder);
    return true;
  };

  /** the group of a cell: a large boulder with rubble around, or nothing */
  const fill = (cell: Cell): void => {
    const [i, j, k] = cell, roll = diceOf(cell);
    const direction = new Vector3(i + roll(0), j + roll(1), k + roll(2)).normalize();
    const group: Boulder[] = [];
    if (roll(3) <= 0.45) {
      const kind: BoulderKind = roll(4) < 0.5 ? 'block' : roll(4) < 0.8 ? 'slab' : 'pillar';
      const size = 0.6 + roll(5) ** 2 * 2.4;
      if (!put(group, kind, direction, size, roll(6) * Math.PI * 2)) return;
      for (let n = 0; n < 5; n++) {
        const piece = (salt: number): number => roll(10 + n * 4 + salt) - 0.5;
        const near = new Vector3(piece(0), piece(1), piece(2)).multiplyScalar((size * 6) / PLANET_RADIUS).add(direction);
        put(group, 'rubble', near.normalize(), 0.15 + (piece(3) + 0.5) * 0.4, piece(0) * 20);
      }
    }
    placed.set(cell.join(), group);
  };

  const draw = (): void => {
    obstacles = [];
    for (const kind of BOULDER_KINDS) meshes[kind].count = 0;
    for (const cell of wanted) {
      for (const { kind, matrix, obstacle } of placed.get(cell.join()) ?? []) {
        const mesh = meshes[kind];
        if (mesh.count >= CAPACITY) continue;
        mesh.setMatrixAt(mesh.count++, matrix);
        if (obstacle) obstacles.push(obstacle);
      }
    }
    for (const kind of BOULDER_KINDS) meshes[kind].instanceMatrix.needsUpdate = true;
  };

  return {
    root,
    get obstacles(): readonly Obstacle[] {
      return obstacles;
    },
    /** all boulders around the viewer are placed */
    get isComplete(): boolean {
      return wasComplete && open.length === 0;
    },
    /** what of the placed boulders reaches into this, for what grows between them */
    near(position: Vector3, range: number): boolean {
      return wanted.some((cell) => placed.get(cell.join())?.some((b) => b.obstacle && b.position.distanceTo(position) < b.reach + range));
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
      const isNew = drawnAt.distanceTo(viewer) >= 25;
      if (isNew || (isComplete && !wasComplete)) {
        if (isNew) {
          drawnAt.copy(viewer);
          wanted = cellsAround(viewer, CELL, REACH);
        }
        open = wanted.filter((cell) => !placed.has(cell.join()));
        draw();
      }
      wasComplete = isComplete;
      if (open.length === 0) return;
      const until = performance.now() + BUDGET;
      while (open.length > 0 && performance.now() < until) fill(open.pop()!);
      draw();
    },
  };
}
