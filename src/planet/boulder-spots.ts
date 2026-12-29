import { Matrix4, Quaternion, Vector3 } from 'three';
import { LOOKS, type BoulderKind } from '../world/boulder-shapes';
import { diceOf, isAtSandLevel, type Cell } from './cells';
import { PLANET_RADIUS } from './density';
import { surfacePlace } from './surface-place';
import { Y_AXIS } from '../shared/up';

/** edge of the cells that hold at most one group of boulders */
export const BOULDER_CELL = 14;
/** flat enough to lie on, as in the game */
const FLAT = 0.85;

/** where a boulder lies */
export interface BoulderSpot {
  kind: BoulderKind;
  matrix: Matrix4;
  position: Vector3;
  /** half its width, height and depth */
  half: readonly [number, number, number];
  /** roughly the farthest it reaches from its middle */
  reach: number;
}

/**
 * Where a boulder of this width rests: on the lowest of the ground under its middle and its rim, so no
 * edge hangs in the air. Null where there is no flat ground.
 */
function restingPlace(direction: Vector3, width: number): Vector3 | null {
  const middle = surfacePlace(direction);
  if (!middle || middle.normal.dot(direction) < FLAT) return null;
  const level = middle.point.length();
  const side = new Vector3(1, 0, 0).cross(direction).normalize();
  let lowest = level;
  for (let n = 0; n < 4; n++) {
    side.applyAxisAngle(direction, Math.PI / 2);
    const rim = surfacePlace(middle.point.clone().addScaledVector(side, width).normalize())?.point.length();
    if (rim === undefined || level - rim > width) return null;
    lowest = Math.min(lowest, rim);
  }
  return direction.clone().multiplyScalar(lowest);
}

function spot(kind: BoulderKind, direction: Vector3, size: number, angle: number): BoulderSpot | null {
  const half = LOOKS[kind].extent.map((value) => value * size) as [number, number, number];
  const position = restingPlace(direction, Math.min(half[0], half[2]) * 0.7);
  if (!position) return null;
  const turn = new Quaternion().setFromUnitVectors(Y_AXIS, direction).multiply(new Quaternion().setFromAxisAngle(Y_AXIS, angle));
  position.addScaledVector(direction, half[1] * 0.4);
  return { kind, position, half, reach: Math.max(...half), matrix: new Matrix4().compose(position, turn, new Vector3(size, size, size)) };
}

/** places are searched once */
const found = new Map<string, readonly BoulderSpot[]>();

/** The group of a cell, on the unblasted ground: a large boulder with rubble around, or nothing. */
export function boulderSpots(cell: Cell): readonly BoulderSpot[] {
  const key = cell.join();
  let group = found.get(key);
  if (group) return group;
  const [i, j, k] = cell, roll = diceOf(cell);
  const list: BoulderSpot[] = [];
  if (roll(3) <= 0.45 && isAtSandLevel(cell, BOULDER_CELL)) {
    const direction = new Vector3(i + roll(0), j + roll(1), k + roll(2)).normalize();
    const kind: BoulderKind = roll(4) < 0.5 ? 'block' : roll(4) < 0.8 ? 'slab' : 'pillar';
    const size = 0.6 + roll(5) ** 2 * 2.4;
    const large = spot(kind, direction, size, roll(6) * Math.PI * 2);
    if (large) list.push(large);
    for (let n = 0; n < 5; n++) {
      const piece = (salt: number): number => roll(10 + n * 4 + salt) - 0.5;
      const near = new Vector3(piece(0), piece(1), piece(2)).multiplyScalar((size * 6) / PLANET_RADIUS).add(direction);
      const rubble = spot('rubble', near.normalize(), 0.15 + (piece(3) + 0.5) * 0.4, piece(0) * 20);
      if (rubble) list.push(rubble);
    }
  }
  found.set(key, (group = list));
  return group;
}

/** whether a solid boulder reaches within `range` of a place */
export function isBoulderNear(position: Vector3, range: number): boolean {
  const middle = position.clone().setLength(PLANET_RADIUS).divideScalar(BOULDER_CELL).floor();
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        const group = boulderSpots([middle.x + x, middle.y + y, middle.z + z]);
        if (group.some((b) => b.kind !== 'rubble' && b.position.distanceTo(position) < b.reach + range)) return true;
      }
    }
  }
  return false;
}
