import { Box3, Line3, Sphere, Vector3 } from 'three/webgpu';
import { hitOrgan, hitPlant, type GrownPlant, type PlantOrgan } from '../spider-vendor/plants/core';
import { woodOf } from './plant-damage';
import type { Patch, Tree } from './plant-tree';

/** how much wider than grown the wood can be hit */
const MARGIN = 0.03;
/** how far a fruit can hang beyond the wood */
export const FRUIT_REACH = 1;

/** what a shot meets first, in plant space: a fruit, or wood of a standing or lying part */
type Met = { distance: number; point: Vector3; tree: Tree } &
  ({ organ: PlantOrgan; part?: undefined } | { organ?: undefined; part: GrownPlant; node: number });

const corner = new Vector3(), axis = new Line3(), onAxis = new Vector3(), end = new Vector3();

const around = (trees: readonly Tree[]): Sphere => {
  const box = new Box3();
  for (const { bounds: { center, radius } } of trees) {
    // a tree with no wood left has an empty sphere
    if (radius < 0) continue;
    box.expandByPoint(corner.copy(center).addScalar(radius));
    box.expandByPoint(corner.copy(center).addScalar(-radius));
  }
  return box.getBoundingSphere(new Sphere());
};

const passes = ({ center, radius }: Sphere): boolean =>
  axis.closestPointToPoint(center, true, onAxis).distanceTo(center) > radius + FRUIT_REACH;

export function firstHit(patches: Iterable<Patch>, start: Vector3, way: Vector3, length: number): Met | null {
  let best: Met | null = null;
  axis.set(start, end.copy(start).addScaledVector(way, length));
  for (const patch of patches) {
    const group = (patch.bounds ??= around(patch.trees));
    if (group.radius < 0 || passes(group)) continue;
    for (const tree of patch.trees) {
      if (passes(tree.bounds)) continue;
      const { plant } = tree.wreck;
      const fruit = plant && hitOrgan(plant.organs ?? [], start, way, MARGIN);
      if (fruit && fruit.distance <= length && (!best || fruit.distance < best.distance)) {
        best = { distance: fruit.distance, point: fruit.point, tree, organ: fruit.organ };
      }
      for (const part of woodOf(tree.wreck)) {
        const hit = hitPlant(part.nodes, start, way, MARGIN);
        if (!hit || hit.distance > length || (best && hit.distance >= best.distance)) continue;
        best = { distance: hit.distance, point: hit.point, tree, part, node: hit.node };
      }
    }
  }
  return best;
}
