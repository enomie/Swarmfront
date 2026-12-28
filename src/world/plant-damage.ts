import type { Vector3 } from 'three/webgpu';
import { blastPlant, breakPlant, damagePlant, type GrownPlant, type PlantNode } from '../spider-vendor/plants/core';

/** a jagged end on a standing stump */
export interface BrokenEnd {
  /** the point of the node it sits on */
  on: Vector3;
  direction: Vector3;
  radius: number;
}

/** a broken piece that lies on the ground */
export interface LyingPiece {
  plant: GrownPlant;
  /** it still has the foot of the stem */
  isRooted: boolean;
}

/** what is left of a plant; positions are in world space */
export interface Wreck {
  /** what still stands */
  plant: GrownPlant | null;
  pieces: LyingPiece[];
  ends: BrokenEnd[];
}

export const createWreck = (plant: GrownPlant): Wreck => ({ plant, pieces: [], ends: [] });

const endOf = (from: PlantNode, node: PlantNode): BrokenEnd =>
  ({ on: from.position, direction: node.position.clone().sub(from.position), radius: node.baseRadius });

/** ends stay as long as the wood they sit on stands */
function keepEnds(wreck: Wreck, added: BrokenEnd[]): void {
  const standing = new Set(wreck.plant?.nodes.map((node) => node.position));
  wreck.ends = [...wreck.ends, ...added].filter((end) => standing.has(end.on));
}

/** hits on the segment below `at`; returns what broke off */
export function strikeWreck(wreck: Wreck, at: number, hits: number): LyingPiece[] {
  if (!wreck.plant) return [];
  const { plant, isBroken } = damagePlant(wreck.plant, at, hits);
  wreck.plant = plant;
  if (!isBroken) return [];
  const node = plant.nodes[at]!;
  const parts = breakPlant(plant, at, { isShattered: true })!;
  wreck.plant = parts.stump;
  keepEnds(wreck, [endOf(plant.nodes[node.parent]!, node)]);
  return [{ plant: parts.piece, isRooted: false }];
}

/** a blast that reaches the standing wood; returns what broke off */
export function blastWreck(wreck: Wreck, point: Vector3, radius: number, hits: number): LyingPiece[] {
  if (!wreck.plant) return [];
  const { stump, breaks } = blastPlant(wreck.plant, point, radius, hits, { isShattered: true });
  wreck.plant = stump;
  keepEnds(wreck, breaks.map(({ from, node }) => endOf(from, node)));
  return breaks.map(({ piece }) => ({ plant: piece, isRooted: false }));
}

/** the whole plant comes down, as when its ground is gone */
export function fellWreck(wreck: Wreck): LyingPiece[] {
  const { plant } = wreck;
  wreck.plant = null;
  wreck.ends = [];
  return plant ? [{ plant, isRooted: true }] : [];
}

/** takes away the lying pieces a blast reaches; returns them */
export function clearPieces(wreck: Wreck, point: Vector3, radius: number): LyingPiece[] {
  const gone = wreck.pieces.filter(({ plant }) => plant.nodes.some((node) => node.position.distanceTo(point) < radius));
  wreck.pieces = wreck.pieces.filter((piece) => !gone.includes(piece));
  return gone;
}
