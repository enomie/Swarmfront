import { BEDROCK_HEIGHT, BLAST, CHUNK_SIZE, MIN_Y, SEED } from '../shared/config';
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

export interface ChunkBlasts {
  craters: Crater[];
  dents: Dent[];
}

/** samples a chunk reads beyond its border */
const MARGIN = 2;
const NONE: ChunkBlasts = { craters: [], dents: [] };

/** All blasts of a match in their order, also filed by the chunks they change. */
export function createBlastLog() {
  const all: Blast[] = [];
  const craters: Crater[] = [];
  const chunks = new Map<string, ChunkBlasts>();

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
      const reach = blast.radius + (blast.kind === 'crater' ? BLAST.craterRoughness : 0) + MARGIN;
      const first = (value: number): number => Math.ceil((value - reach) / CHUNK_SIZE) - 1;
      const last = (value: number): number => Math.floor((value + reach) / CHUNK_SIZE);
      for (let x = first(blast.x); x <= last(blast.x); x++) {
        for (let z = first(blast.z); z <= last(blast.z); z++) {
          let list = chunks.get(`${x},${z}`);
          if (!list) chunks.set(`${x},${z}`, (list = { craters: [], dents: [] }));
          if (blast.kind === 'crater') list.craters.push(blast);
          else list.dents.push(blast);
        }
      }
    },
    /** the lists only grow, so their lengths tell what a mesh is missing */
    forChunk: (x: number, z: number): ChunkBlasts => chunks.get(`${x},${z}`) ?? NONE,
  };
}

export type BlastLog = ReturnType<typeof createBlastLog>;

const isFlatBedrock = (_x: number, y: number): boolean => y <= MIN_Y + BEDROCK_HEIGHT;

/** the density after all craters; the bedrock stays */
export function carve(
  value: number, x: number, y: number, z: number, craters: readonly Crater[],
  isBedrock: (x: number, y: number, z: number) => boolean = isFlatBedrock,
): number {
  if (isBedrock(x, y, z)) return value;
  for (const crater of craters) {
    const reach = crater.radius + BLAST.craterRoughness;
    const dx = x - crater.x, dy = y - crater.y, dz = z - crater.z;
    // cheap rejection, this runs for every sample of a chunk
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
