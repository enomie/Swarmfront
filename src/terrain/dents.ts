import { Quaternion, Vector3 } from 'three';
import { frameAt, upAt } from '../shared/up';
import type { Dent } from './blasts';
import { shoeProfile } from './shoe';
import type { ChunkMesh } from './chunk-mesh';
import { clamp } from '../shared/math';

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

type Point = { x: number; y: number; z: number };

const offset = new Vector3(), frame = new Quaternion();
const axes = { right: new Vector3(), ahead: new Vector3(), up: new Vector3() };

/** the directions of a boot print on the ground of its place */
function shoeAxes(dent: Dent, yaw: number): typeof axes {
  frameAt(dent, frame);
  axes.right.set(Math.cos(yaw), 0, -Math.sin(yaw)).applyQuaternion(frame);
  axes.ahead.set(-Math.sin(yaw), 0, -Math.cos(yaw)).applyQuaternion(frame);
  upAt(dent, axes.up);
  return axes;
}

/** how far a point lies from the middle of a dent, 0 in the middle and 1 on the rim or beyond */
function rim(dent: Dent, x: number, y: number, z: number): number {
  const dx = x - dent.x, dy = y - dent.y, dz = z - dent.z;
  const along = dx * dent.nx + dy * dent.ny + dz * dent.nz;
  if (Math.abs(along) >= dent.radius) return 1;
  return Math.min(1, Math.hypot(dx - along * dent.nx, dy - along * dent.ny, dz - along * dent.nz) / dent.radius);
}

/** how far a dent moves a point against its normal */
function sinking(dent: Dent, x: number, y: number, z: number): number {
  if (dent.isGone) return 0;
  if (!dent.shoe) {
    const u = rim(dent, x, y, z);
    return dent.depth * (1 - u * u) ** 2;
  }
  const { right, ahead, up } = shoeAxes(dent, dent.shoe.yaw);
  offset.set(x - dent.x, y - dent.y, z - dent.z);
  if (Math.abs(offset.dot(up)) >= dent.radius) return 0;
  const across = offset.dot(right), along = offset.dot(ahead);
  return dent.depth * shoeProfile(across / dent.shoe.halfWidth, along / dent.radius);
}

/** moves a point on the undented surface down into the dents */
export function sinkIntoDents(point: Point, dents: readonly Dent[]): void {
  for (const dent of dents) {
    const depth = sinking(dent, point.x, point.y, point.z);
    if (depth === 0) continue;
    point.x -= dent.nx * depth;
    point.y -= dent.ny * depth;
    point.z -= dent.nz * depth;
  }
}

/**
 * Refines the triangles around each dent and presses them in. Applying dents one after another
 * gives the same mesh as applying them at once. Edges are split by a rule that only looks at the
 * edge itself, so neighbouring triangles and chunks stay closed.
 *
 * Keeps the refined mesh and its lookup, so a further dent costs only what lies around it.
 */
export function createDenter(mesh: ChunkMesh, originX: number, originZ: number) {
  const positions = Array.from(mesh.positions);
  const normals = Array.from(mesh.normals);
  const indices = Array.from(mesh.indices);
  const sky = mesh.sky && Array.from(mesh.sky);

  /** triangles by the cubic meters they touch */
  const grid = new Map<number, number[]>();
  const cube = (x: number, y: number, z: number): number => ((x + 4096) * 8192 + y + 4096) * 8192 + z + 4096;
  const file = (triangle: number): void => {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let corner = 0; corner < 3; corner++) {
      for (let axis = 0; axis < 3; axis++) {
        const value = positions[indices[triangle * 3 + corner]! * 3 + axis]!;
        min[axis] = Math.min(min[axis]!, value);
        max[axis] = Math.max(max[axis]!, value);
      }
    }
    for (let x = Math.floor(min[0]!); x <= Math.floor(max[0]!); x++) {
      for (let y = Math.floor(min[1]!); y <= Math.floor(max[1]!); y++) {
        for (let z = Math.floor(min[2]!); z <= Math.floor(max[2]!); z++) {
          const key = cube(x, y, z);
          const list = grid.get(key);
          if (list) list.push(triangle);
          else grid.set(key, [triangle]);
        }
      }
    }
  };
  for (let t = 0; t < indices.length / 3; t++) file(t);

  const press = (dent: Dent): void => {
    const center = [dent.x - originX, dent.y, dent.z - originZ] as const;
    const local: Dent = { ...dent, x: center[0], z: center[2] };
    const nearby = (pad: number): Set<number> => {
      const found = new Set<number>();
      const range = dent.radius + pad;
      const from = center.map((v) => Math.floor(v - range)), to = center.map((v) => Math.floor(v + range));
      for (let x = from[0]!; x <= to[0]!; x++) {
        for (let y = from[1]!; y <= to[1]!; y++) {
          for (let z = from[2]!; z <= to[2]!; z++) {
            for (const t of grid.get(cube(x, y, z)) ?? []) found.add(t);
          }
        }
      }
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
        const u = rim(local, x, y, z);
        const facing = normals[v * 3]! * dent.nx + normals[v * 3 + 1]! * dent.ny + normals[v * 3 + 2]! * dent.nz;
        if (facing < MIN_FACING || sinking(local, x, y, z) === 0) continue;
        const point = { x, y, z };
        sinkIntoDents(point, [local]);
        positions.splice(v * 3, 3, point.x, point.y, point.z);

        // the slope of the dent tilts the normal towards its middle
        const dx = x - local.x, dy = y - local.y, dz = z - local.z;
        const along = dx * dent.nx + dy * dent.ny + dz * dent.nz;
        const out = [dx - along * dent.nx, dy - along * dent.ny, dz - along * dent.nz] as const;
        const distance = Math.hypot(...out);
        let tilt: number[];
        if (dent.shoe) {
          // the outline is no circle, so the slope is read from the profile itself
          const step = 0.02;
          const { right, ahead } = shoeAxes(local, dent.shoe.yaw);
          // copied, as reading the depth uses the same vectors
          const directions = [right.clone(), ahead.clone()];
          tilt = [0, 0, 0];
          for (const way of directions) {
            const slope = (sinking(local, x + way.x * step, y + way.y * step, z + way.z * step)
              - sinking(local, x - way.x * step, y - way.y * step, z - way.z * step)) / (2 * step);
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

  return (dents: readonly Dent[]): ChunkMesh => {
    for (const dent of dents) press(dent);
    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      indices: new Uint32Array(indices),
      sky: sky && new Float32Array(sky),
    };
  };
}

export function dentMesh(mesh: ChunkMesh, originX: number, originZ: number, dents: readonly Dent[]): ChunkMesh {
  if (dents.length === 0 || mesh.indices.length === 0) return mesh;
  return createDenter(mesh, originX, originZ)(dents);
}
