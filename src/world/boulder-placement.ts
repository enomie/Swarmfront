import { Quaternion, Vector3 } from 'three/webgpu';
import { BOULDER, CHUNK_SIZE, SEED, SPAWN } from '../shared/config';
import { column, START_TUNNEL } from '../terrain/density';
import { random } from '../terrain/noise';
import type { ChunkMesh } from '../terrain/surface-nets';
import { LOOKS, type BoulderKind } from './boulder-shapes';

/** A boulder standing in the world. */
export interface Boulder {
  kind: BoulderKind;
  position: Vector3;
  turn: Quaternion;
  scale: Vector3;
  /** roughly the farthest it reaches from its middle */
  reach: number;
}

type Point = { x: number; y: number; z: number };

const UP = new Vector3(0, 1, 0);
/** flat enough to lie on */
const FLAT = 0.85;
/** share of the ground slope a boulder leans with */
const LEAN = 0.6;

const pickKind = (roll: number): BoulderKind => (roll < 0.5 ? 'block' : roll < 0.8 ? 'slab' : 'pillar');

/** higher ground close by: the foot of a wall */
function isBelowWall(x: number, z: number, y: number): boolean {
  const { wallDistance: d, wallHeight } = BOULDER;
  return [[d, 0], [-d, 0], [0, d], [0, -d]].some(([dx, dz]) => column(x + dx!, z + dz!).height > y + wallHeight);
}

/**
 * Groups of boulders on the flat ground of a chunk, each a large one with rubble around.
 * Always the same for the same chunk; positions are in world space.
 */
export function placeBoulders(chunkX: number, chunkZ: number, { positions, normals }: ChunkMesh): Boulder[] {
  const boulders: Boulder[] = [];
  const count = positions.length / 3;
  const originX = chunkX * CHUNK_SIZE, originZ = chunkZ * CHUNK_SIZE;
  const tilt = new Quaternion(), normal = new Vector3();

  /** how far the ground falls away under a boulder that stands on corner `i` and leans with it */
  const gapBelow = (i: number, radius: number): number => {
    let gap = 0;
    const slopeX = (-normals[i]! / normals[i + 1]!) * LEAN, slopeZ = (-normals[i + 2]! / normals[i + 1]!) * LEAN;
    for (let v = 0; v < positions.length; v += 3) {
      const dx = positions[v]! - positions[i]!, dz = positions[v + 2]! - positions[i + 2]!;
      // only ground, not the roof of a cave below
      if (dx * dx + dz * dz > radius * radius || normals[v + 1]! < 0.5) continue;
      const below = positions[i + 1]! + slopeX * dx + slopeZ * dz - positions[v + 1]!;
      if (below > gap && below < radius) gap = below;
    }
    return gap;
  };

  /** stands the boulder on the mesh corner `i`, unless that is too steep or inside a cave */
  const put = (kind: BoulderKind, i: number, size: number, roll: (salt: number) => number): Point | null => {
    if (normals[i + 1]! < FLAT) return null;
    const x = originX + positions[i]!, y = positions[i + 1]!, z = originZ + positions[i + 2]!;
    if (Math.abs(y - column(x, z).height) > 2.5) return null;
    const stretch = (salt: number): number => size * (0.8 + roll(salt) * 0.4);
    const scale = new Vector3(stretch(3), stretch(4), stretch(5));
    const [, height] = LOOKS[kind].extent;
    const reach = Math.max(...LOOKS[kind].extent.map((half, axis) => half * scale.getComponent(axis)));
    if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < SPAWN.clearance + reach) return null;
    const [doorX, , doorZ] = START_TUNNEL.from;
    if (Math.hypot(x - doorX, z - doorZ) < START_TUNNEL.radius + reach) return null;
    // leans a little with the ground and a little on its own
    tilt.setFromUnitVectors(UP, normal.set(normals[i]!, normals[i + 1]!, normals[i + 2]!).normalize());
    const turn = new Quaternion().setFromAxisAngle(UP, roll(6) * Math.PI * 2);
    turn.premultiply(new Quaternion().slerp(tilt, LEAN));
    turn.multiply(new Quaternion().setFromAxisAngle(normal.set(1, 0, 0), (roll(7) - 0.5) * 0.3));
    // sunk into the ground, so no edge hangs in the air
    const drop = Math.min(height * scale.y, gapBelow(i, reach * 0.7));
    const position = new Vector3(x, y + height * scale.y * (1 - 2 * BOULDER.sunk) - drop, z);
    boulders.push({ kind, position, turn, scale, reach });
    return { x, y, z };
  };

  for (let n = 0; n < BOULDER.groups && count > 0; n++) {
    const roll = (salt: number): number => random(chunkX, chunkZ, n * 64 + salt, SEED);
    const i = Math.floor(roll(0) * count) * 3;
    const x = originX + positions[i]!, z = originZ + positions[i + 2]!;
    if (roll(1) > (isBelowWall(x, z, positions[i + 1]!) ? BOULDER.wallShare : BOULDER.openShare)) continue;
    const kind = pickKind(roll(2));
    const [min, max] = BOULDER.size[kind];
    // most are small, a few are large
    const size = min + (max - min) * roll(8) ** 2;
    const at = put(kind, i, size, roll);
    if (!at) continue;

    const near: number[] = [];
    const around = size * 3;
    for (let v = 0; v < positions.length; v += 3) {
      const dx = originX + positions[v]! - at.x, dz = originZ + positions[v + 2]! - at.z;
      const distance = Math.hypot(dx, dz);
      if (distance > size && distance < around && Math.abs(positions[v + 1]! - at.y) < size * 2) near.push(v);
    }
    const [small, large] = BOULDER.size.rubble;
    const pieces = near.length > 0 ? 3 + Math.floor(roll(9) * BOULDER.rubble) : 0;
    for (let k = 0; k < pieces; k++) {
      const piece = (salt: number): number => roll(10 + k * 8 + salt);
      put('rubble', near[Math.floor(piece(0) * near.length)]!, small + (large - small) * piece(1) ** 2, piece);
    }
  }
  return boulders;
}

/** blasted away: a crater reaches into it */
export const isBlasted = ({ position, reach }: Boulder, craters: readonly (Point & { radius: number })[]): boolean =>
  craters.some((c) => Math.hypot(position.x - c.x, position.y - c.y, position.z - c.z) < c.radius + reach * 0.7);
