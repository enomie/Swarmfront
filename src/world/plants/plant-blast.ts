import { Vector3 } from 'three/webgpu';
import { organsWithin, type PlantOrgan } from '../../plants/core';
import { PLANT } from '../../shared/config';
import { distanceBetween } from '../../shared/math';
import type { Crater } from '../../terrain/blasts';
import { blastWreck, clearPieces, fellWreck, type LyingPiece, type Wreck } from './plant-damage';
import type { createPlantDrawing } from './plant-drawing';
import type { createPlantFruits } from './plant-fruits';
import { FRUIT_REACH } from './plant-hit';
import type { createPlantSpace } from './plant-space';
import { PLANT_SPECIES } from './plant-species';
import type { Patch, Tree } from './plant-tree';

/** whether a crater takes the ground of a plant that stands here */
export const reaches = (position: Vector3, crater: Crater): boolean =>
  distanceBetween(position, crater) < crater.radius + PLANT.room / 2;

/** what a blast needs of the plants it hits */
interface BlastHost {
  patches: ReadonlyMap<string, Patch>;
  toLocal: ReturnType<typeof createPlantSpace>['toLocal'];
  fruits: ReturnType<typeof createPlantFruits>;
  drawing: ReturnType<typeof createPlantDrawing>;
  burst: (tree: Tree, organs: readonly PlantOrgan[], along: Vector3) => void;
  remember: (tree: Tree) => void;
  refresh: (tree: Tree) => void;
  damage: (tree: Tree, push: Vector3, act: (wreck: Wreck) => LyingPiece[]) => void;
}

/** What craters do to the plants: one without ground falls, one in reach breaks; low growth is blown away. */
export function createPlantBlast({ patches, toLocal, fruits, drawing, burst, remember, refresh, damage }: BlastHost) {
  return (craters: readonly Crater[]): void => {
    const point = new Vector3(), push = new Vector3();
    for (const crater of craters) {
      toLocal(crater, point);
      fruits.clear(point, crater.radius);
      for (const patch of patches.values()) {
        for (const tree of patch.trees) {
          if (tree.bounds.distanceToPoint(point) > crater.radius + FRUIT_REACH) continue;
          push.copy(tree.foot).sub(point).setY(0).normalize();
          const isLoose = reaches(tree.foot, { ...crater, ...point });
          // a shot breaks nothing around its hole
          if (crater.isShot && !isLoose) continue;
          burst(tree, organsWithin(tree.wreck.plant?.organs ?? [], point, crater.radius), push);
          const cleared = clearPieces(tree.wreck, point, crater.radius);
          if (cleared.length > 0) {
            for (const piece of cleared) drawing.hide(piece);
            remember(tree);
            refresh(tree);
          }
          damage(tree, push, (wreck) => {
            if (PLANT_SPECIES[tree.spot.species].isTree) {
              return isLoose ? fellWreck(wreck) : blastWreck(wreck, point, crater.radius, PLANT.rocketHits);
            }
            // no pieces: it is gone
            if (isLoose && wreck.plant) {
              wreck.plant = null;
              drawing.hide(tree);
              refresh(tree);
            }
            return [];
          });
        }
      }
    }
  };
}
