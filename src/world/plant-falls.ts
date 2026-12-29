import { Group, Vector3 } from 'three/webgpu';
import { createFall, removeOrgans, turnPlant, type Fall } from '../spider-vendor/plants/core';
import { createPlantField, type PlantMesh } from '../spider-vendor/plants/render/plant-field';
import type { createSplinters } from '../spider-vendor/plants/render/splinters';
import { FALL_GRAVITY, PLANT, TICK_SECONDS } from '../shared/config';
import type { LyingPiece } from './plant-damage';
import { fieldPlant } from './plant-forms';
import type { createPlantFruits } from './plant-fruits';
import type { Tree } from './plant-tree';

/** chips of a hit, and of a break */
export const CHIPS = { hit: 6, break: 20 };

interface Falling {
  tree: Tree;
  piece: LyingPiece;
  fall: Fall;
  pivot: Group;
  mesh: PlantMesh;
  /** seconds until it starts to move */
  wait: number;
}

/** Broken pieces on their way down, in plant space. */
export function createPlantFalls(
  root: Group,
  splinters: ReturnType<typeof createSplinters>,
  fruits: ReturnType<typeof createPlantFruits>,
  groundBelow: (x: number, y: number, z: number, rest: number) => number,
  /** a piece has become part of the wreck of its tree; `mesh` draws it where it lies, inside `pivot` */
  onLaid: (tree: Tree, lying: LyingPiece, mesh: PlantMesh, pivot: Group) => void,
) {
  let falling: Falling[] = [];

  /** the piece has landed: from here on it is part of the wreck */
  const lay = ({ tree, piece, fall, pivot, mesh }: Falling): void => {
    // its fruits burst as it comes down
    const turned = turnPlant(piece.plant, fall.about, fall.turn, fall.position);
    fruits.splash(turned.organs ?? []);
    for (const organ of piece.plant.organs ?? []) mesh.hideOrgan(0, organ);
    const lying = { plant: removeOrgans(turned, turned.organs ?? []), isRooted: piece.isRooted };
    tree.wreck.pieces.push(lying);
    onLaid(tree, lying, mesh, pivot);
  };

  const pose = ({ pivot, fall }: Falling): void => {
    pivot.position.copy(fall.position);
    pivot.quaternion.copy(fall.turn);
  };

  /** brings a piece to rest at once, without showing the way there */
  const land = (piece: Falling): void => {
    for (let step = 0; step < 600 && !piece.fall.isResting; step++) piece.fall.update(TICK_SECONDS);
    pose(piece);
    lay(piece);
  };

  return {
    start(tree: Tree, piece: LyingPiece, push: Vector3, wait: number): void {
      const { nodes } = piece.plant;
      splinters.burst(nodes[0]!.position, push, nodes[0]!.radius, CHIPS.break);
      if (nodes.length < PLANT.pieceNodes) {
        fruits.splash(piece.plant.organs ?? [], push);
        return;
      }
      const top = nodes[0]!.position.y + 1;
      const fall = createFall(nodes, {
        groundAt: (x, z) => groundBelow(x, top, z, tree.foot.y),
        push, gravity: FALL_GRAVITY,
        // only the heavy wood carries it, or it would stand on its branches as on stilts
        minRadius: Math.max(PLANT.solidRadius, nodes[0]!.radius * PLANT.bearing),
      });
      const mesh = createPlantField([fieldPlant(tree.spot.species, piece.plant)]);
      const pivot = new Group();
      pivot.position.copy(fall.about);
      mesh.object.position.copy(fall.about).negate();
      pivot.add(mesh.object);
      const next = { tree, piece, fall, pivot, mesh, wait };
      if (falling.length < PLANT.falling) {
        root.add(pivot);
        falling.push(next);
        return;
      }
      land(next);
    },
    /** what is still falling from these trees lands at once */
    land(trees: readonly Tree[]): void {
      for (const one of falling.filter(({ tree }) => trees.includes(tree))) {
        falling = falling.filter((other) => other !== one);
        land(one);
      }
    },
    update(seconds: number): void {
      for (const one of falling) {
        one.wait -= seconds;
        if (one.wait > 0) continue;
        if (one.fall.update(seconds)) {
          falling = falling.filter((other) => other !== one);
          lay(one);
        }
        pose(one);
      }
    },
  };
}
