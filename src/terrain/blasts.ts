import { BLAST, SEED } from '../shared/config';
import { createSpatialIndex } from '../shared/spatial-index';
import { noise3 } from './noise';

export interface Crater {
  kind: 'crater';
  x: number;
  y: number;
  z: number;
  radius: number;
  /** dug by a shot: it takes only what has lost its ground, and breaks nothing around */
  isShot?: boolean;
  /** place in the blast log */
  id?: number;
}

export interface Dent {
  kind: 'dent';
  x: number;
  y: number;
  z: number;
  radius: number;
  depth: number;
  /** surface normal at the hit */
  nx: number;
  ny: number;
  nz: number;
  id?: number;
  /** a later crater has removed the ground it was pressed into */
  isGone?: boolean;
  /** a footprint instead of a round hole; `radius` is then half its length */
  shoe?: { yaw: number; halfWidth: number };
}

type Blast = Crater | Dent;

/** edge of the cubes dents are filed in, in meters */
const CELL = 8;

/** All blasts of a match in their order, the dents also by where they are. */
export function createBlastLog() {
  const all: Blast[] = [];
  const craters: Crater[] = [];
  const dents = createSpatialIndex<Dent>(CELL);

  return {
    all,
    /** only these change the density; kept apart, as there are far more shots than rockets */
    craters,
    add(blast: Blast): void {
      blast.id = all.length;
      all.push(blast);
      if (blast.kind === 'crater') {
        craters.push(blast);
        for (const old of all) {
          if (old.kind === 'dent' && Math.hypot(old.x - blast.x, old.y - blast.y, old.z - blast.z) < blast.radius) old.isGone = true;
        }
      }
      // a shoe print is longer than it is wide: its radius is half its length
      else dents.add(blast, blast.radius * 1.5);
    },
    /** the dents that may reach a place */
    dentsAt: dents.at,
  };
}

export type BlastLog = ReturnType<typeof createBlastLog>;

/** the density after all craters; the bedrock stays */
export function carve(
  value: number, x: number, y: number, z: number, craters: readonly Crater[],
  isBedrock: (x: number, y: number, z: number) => boolean,
): number {
  if (isBedrock(x, y, z)) return value;
  for (const crater of craters) {
    const reach = crater.radius + BLAST.craterRoughness;
    const dx = x - crater.x, dy = y - crater.y, dz = z - crater.z;
    // cheap rejection, this runs for every sample of a block
    if (dx > reach + value || -dx > reach + value || dz > reach + value || -dz > reach + value) continue;
    const rough = noise3(x / 1.6, y / 1.6, z / 1.6, SEED + 30) * BLAST.craterRoughness;
    value = Math.min(value, Math.hypot(dx, dy, dz) - crater.radius - rough);
  }
  return value;
}

/** a boulder that a crater reaches into is blasted away */
export const isBlasted = (
  { position, reach }: { position: { x: number; y: number; z: number }; reach: number },
  craters: readonly { x: number; y: number; z: number; radius: number; isShot?: boolean }[],
): boolean => craters.some((c) => Math.hypot(position.x - c.x, position.y - c.y, position.z - c.z)
  < c.radius + (c.isShot ? 0 : reach * 0.7));
