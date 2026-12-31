import type { Dent } from './blasts';
import { rim, shoeAxes, sinking, sinkIntoDents } from './dent-shape';
import { toMesh, type BlockMesh } from './block-mesh-data';
import { clamp } from '../shared/math';
import { cubeKey } from '../shared/spatial-index';

/** a dent only moves surfaces that face roughly the same way, never the far side of a thin wall */
const MIN_FACING = 0.2;
/** edges are split until they are this short, as a share of the dent radius */
const EDGE_SHARE = 0.3;
/** the narrow outline of a boot needs finer ones, or its rim looks torn */
const SHOE_EDGE_SHARE = 0.24;
/**
 * A dent in the middle of a large triangle touches none of its edges. Edges therefore also split when the
 * dent is this close, as a share of their length.
 */
const LENGTH_REACH = 0.35;
/** covers that extra distance for the longest terrain edges */
const SEARCH_PAD = 1;

/**
 * Refines the triangles around each dent and presses them in. Applying dents one after another
 * gives the same mesh as applying them at once. Edges are split by a rule that only looks at the
 * edge itself, so neighbouring triangles and blocks stay closed.
 *
 * Keeps the refined mesh and its lookup, so a further dent costs only what lies around it.
 */
export function createDenter(mesh: BlockMesh, origin: readonly [number, number, number] = [0, 0, 0]) {
  // worked on as places of the planet, which dents are; the mesh counts from `origin`
  const positions = Array.from(mesh.positions, (value, at) => value + origin[at % 3]!);
  const normals = Array.from(mesh.normals);
  const indices = Array.from(mesh.indices);
  const sky = mesh.sky && Array.from(mesh.sky);

  /** triangles by the cubic meters they touch */
  const grid = new Map<number, number[]>();
  /** every cube of whole meters between two corners */
  const eachCube = (min: readonly number[], max: readonly number[], visit: (key: number) => void): void => {
    for (let x = Math.floor(min[0]!); x <= Math.floor(max[0]!); x++) {
      for (let y = Math.floor(min[1]!); y <= Math.floor(max[1]!); y++) {
        for (let z = Math.floor(min[2]!); z <= Math.floor(max[2]!); z++) visit(cubeKey(x, y, z));
      }
    }
  };
  const file = (triangle: number): void => {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let corner = 0; corner < 3; corner++) {
      for (let axis = 0; axis < 3; axis++) {
        const value = positions[indices[triangle * 3 + corner]! * 3 + axis]!;
        min[axis] = Math.min(min[axis]!, value);
        max[axis] = Math.max(max[axis]!, value);
      }
    }
    eachCube(min, max, (key) => {
      const list = grid.get(key);
      if (list) list.push(triangle);
      else grid.set(key, [triangle]);
    });
  };
  for (let t = 0; t < indices.length / 3; t++) file(t);

  const press = (dent: Dent): void => {
    const center = [dent.x, dent.y, dent.z] as const;
    const nearby = (pad: number): Set<number> => {
      const found = new Set<number>();
      const range = dent.radius + pad;
      eachCube(center.map((v) => v - range), center.map((v) => v + range), (key) => {
        for (const t of grid.get(key) ?? []) found.add(t);
      });
      return found;
    };

    const isTooLong = (a: number, b: number): boolean => {
      let length = 0, dot = 0;
      for (let axis = 0; axis < 3; axis++) {
        const edge = positions[b * 3 + axis]! - positions[a * 3 + axis]!;
        length += edge * edge;
        dot += (center[axis]! - positions[a * 3 + axis]!) * edge;
      }
      if (length <= (dent.radius * (dent.shoe ? SHOE_EDGE_SHARE : EDGE_SHARE)) ** 2) return false;
      const t = clamp(dot / length, 0, 1);
      let distance = 0;
      for (let axis = 0; axis < 3; axis++) {
        const start = positions[a * 3 + axis]!;
        distance += (start + (positions[b * 3 + axis]! - start) * t - center[axis]!) ** 2;
      }
      return distance < (dent.radius + Math.sqrt(length) * LENGTH_REACH) ** 2;
    };

    const middles = new Map<string, number>();
    const middle = (a: number, b: number): number => {
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      let vertex = middles.get(key);
      if (vertex !== undefined) return vertex;
      vertex = positions.length / 3;
      for (let axis = 0; axis < 3; axis++) {
        positions.push((positions[a * 3 + axis]! + positions[b * 3 + axis]!) / 2);
        normals.push(normals[a * 3 + axis]! + normals[b * 3 + axis]!);
      }
      const length = Math.hypot(normals[vertex * 3]!, normals[vertex * 3 + 1]!, normals[vertex * 3 + 2]!) || 1;
      for (let axis = 0; axis < 3; axis++) normals[vertex * 3 + axis] = normals[vertex * 3 + axis]! / length;
      sky?.push((sky[a]! + sky[b]!) / 2);
      middles.set(key, vertex);
      return vertex;
    };

    // one pass: a split triangle and its new parts queue up again, nothing else can have changed
    const queue = [...nearby(SEARCH_PAD)];
    for (let next = 0; next < queue.length; next++) {
      const t = queue[next]!;
      let [a, b, c] = [indices[t * 3]!, indices[t * 3 + 1]!, indices[t * 3 + 2]!];
      let split = [isTooLong(a, b), isTooLong(b, c), isTooLong(c, a)];
      const count = split.filter(Boolean).length;
      if (count === 0) continue;
      // turn the triangle so that the split edges come first
      while (!split[0] || (count === 2 && !split[1])) {
        [a, b, c] = [b, c, a];
        split = [split[1]!, split[2]!, split[0]!];
      }
      const ab = middle(a, b);
      let parts: number[][];
      if (count === 1) parts = [[a, ab, c], [ab, b, c]];
      else {
        const bc = middle(b, c);
        if (count === 2) parts = [[ab, b, bc], [a, ab, bc], [a, bc, c]];
        else {
          const ca = middle(c, a);
          parts = [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]];
        }
      }
      indices.splice(t * 3, 3, ...parts[0]!);
      queue.push(t);
      for (const part of parts.slice(1)) {
        indices.push(...part);
        file(indices.length / 3 - 1);
        queue.push(indices.length / 3 - 1);
      }
    }

    const moved = new Set<number>();
    for (const t of nearby(0)) {
      for (let corner = 0; corner < 3; corner++) {
        const v = indices[t * 3 + corner]!;
        if (moved.has(v)) continue;
        moved.add(v);
        const x = positions[v * 3]!, y = positions[v * 3 + 1]!, z = positions[v * 3 + 2]!;
        const u = rim(dent, x, y, z);
        const facing = normals[v * 3]! * dent.nx + normals[v * 3 + 1]! * dent.ny + normals[v * 3 + 2]! * dent.nz;
        if (facing < MIN_FACING || sinking(dent, x, y, z) === 0) continue;
        const point = { x, y, z };
        sinkIntoDents(point, [dent]);
        positions.splice(v * 3, 3, point.x, point.y, point.z);

        // the slope of the dent tilts the normal towards its middle
        const dx = x - dent.x, dy = y - dent.y, dz = z - dent.z;
        const along = dx * dent.nx + dy * dent.ny + dz * dent.nz;
        const out = [dx - along * dent.nx, dy - along * dent.ny, dz - along * dent.nz] as const;
        const distance = Math.hypot(...out);
        let tilt: number[];
        if (dent.shoe) {
          // the outline is no circle, so the slope is read from the profile itself
          const step = 0.02;
          const { right, ahead } = shoeAxes(dent, dent.shoe.yaw);
          // copied, as reading the depth uses the same vectors
          const directions = [right.clone(), ahead.clone()];
          tilt = [0, 0, 0];
          for (const way of directions) {
            const slope = (sinking(dent, x + way.x * step, y + way.y * step, z + way.z * step)
              - sinking(dent, x - way.x * step, y - way.y * step, z - way.z * step)) / (2 * step);
            tilt = [tilt[0]! + way.x * slope, tilt[1]! + way.y * slope, tilt[2]! + way.z * slope];
          }
        } else {
          if (distance === 0) continue;
          const slope = (dent.depth * 4 * u * (1 - u * u)) / dent.radius;
          tilt = out.map((value) => (-value / distance) * slope);
        }
        const normal = [0, 1, 2].map((axis) => normals[v * 3 + axis]! + tilt[axis]!);
        const length = Math.hypot(...normal) || 1;
        normals.splice(v * 3, 3, ...normal.map((n) => n / length));
      }
    }
  };

  return (dents: readonly Dent[]): BlockMesh => {
    for (const dent of dents) press(dent);
    return toMesh(positions.map((value, at) => value - origin[at % 3]!), normals, indices, sky);
  };
}
