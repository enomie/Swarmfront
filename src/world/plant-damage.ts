import type { Vector3 } from 'three/webgpu';
import { blastPlant, breakPlant, damagePlant, type GrownPlant } from '../spider-vendor/plants/core';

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
}

export const createWreck = (plant: GrownPlant): Wreck => ({ plant, pieces: [] });

/** every part of a plant that is still there: what stands and what lies */
export const woodOf = ({ plant, pieces }: Wreck): GrownPlant[] => [...(plant ? [plant] : []), ...pieces.map((piece) => piece.plant)];

/** hits on the segment below `at`; returns what broke off */
export function strikeWreck(wreck: Wreck, at: number, hits: number): LyingPiece[] {
  if (!wreck.plant) return [];
  const { plant, isBroken } = damagePlant(wreck.plant, at, hits);
  wreck.plant = plant;
  if (!isBroken) return [];
  const parts = breakPlant(plant, at, { isShattered: true })!;
  wreck.plant = parts.stump;
  return [{ plant: parts.piece, isRooted: false }];
}

/** a blast that reaches the standing wood; returns what broke off */
export function blastWreck(wreck: Wreck, point: Vector3, radius: number, hits: number): LyingPiece[] {
  if (!wreck.plant) return [];
  const { stump, breaks } = blastPlant(wreck.plant, point, radius, hits, { isShattered: true });
  wreck.plant = stump;
  return breaks.map(({ piece }) => ({ plant: piece, isRooted: false }));
}

/** the whole plant comes down, as when its ground is gone */
export function fellWreck(wreck: Wreck): LyingPiece[] {
  const { plant } = wreck;
  wreck.plant = null;
  return plant ? [{ plant, isRooted: true }] : [];
}

/** takes away the lying pieces a blast reaches; returns them */
export function clearPieces(wreck: Wreck, point: Vector3, radius: number): LyingPiece[] {
  const gone = wreck.pieces.filter(({ plant }) => plant.nodes.some((node) => node.position.distanceTo(point) < radius));
  wreck.pieces = wreck.pieces.filter((piece) => !gone.includes(piece));
  return gone;
}
