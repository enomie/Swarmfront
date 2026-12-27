import type { Dent } from './blasts';
import type { ChunkMesh } from './surface-nets';

/** a dent only moves surfaces that face roughly the same way, never the far side of a thin wall */
const MIN_FACING = 0.2;
/** edges are split until they are this short, as a share of the dent radius */
const EDGE_SHARE = 0.3;

type Point = { x: number; y: number; z: number };

/** how far a point lies from the middle of a dent, 0 in the middle and 1 on the rim or beyond */
function rim(dent: Dent, x: number, y: number, z: number): number {
  const dx = x - dent.x, dy = y - dent.y, dz = z - dent.z;
  const along = dx * dent.nx + dy * dent.ny + dz * dent.nz;
  if (Math.abs(along) >= dent.radius) return 1;
  return Math.min(1, Math.hypot(dx - along * dent.nx, dy - along * dent.ny, dz - along * dent.nz) / dent.radius);
}

/** moves a point on the undented surface down into the dents */
export function sinkIntoDents(point: Point, dents: readonly Dent[]): void {
  for (const dent of dents) {
    const u = rim(dent, point.x, point.y, point.z);
    if (u >= 1) continue;
    const depth = dent.depth * (1 - u * u) ** 2;
    point.x -= dent.nx * depth;
    point.y -= dent.ny * depth;
    point.z -= dent.nz * depth;
  }
}

/**
 * Refines the triangles around each dent and presses them in. Applying dents one after another
 * gives the same mesh as applying them at once. Edges are split by a rule that only looks at the
 * edge itself, so neighbouring triangles and chunks stay closed.
 */
export function dentMesh(mesh: ChunkMesh, originX: number, originZ: number, dents: readonly Dent[]): ChunkMesh {
  if (dents.length === 0 || mesh.indices.length === 0) return mesh;
  const positions = Array.from(mesh.positions);
  const normals = Array.from(mesh.normals);
  const indices = Array.from(mesh.indices);

  /** triangles by the cubic meters they touch */
  const grid = new Map<string, number[]>();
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
          const key = `${x},${y},${z}`;
          const list = grid.get(key);
          if (list) list.push(triangle);
          else grid.set(key, [triangle]);
        }
      }
    }
  };
  for (let t = 0; t < indices.length / 3; t++) file(t);

  for (const dent of dents) {
    const center = [dent.x - originX, dent.y, dent.z - originZ] as const;
    const local: Dent = { ...dent, x: center[0], z: center[2] };
    const nearby = (): Set<number> => {
      const found = new Set<number>();
      const from = center.map((v) => Math.floor(v - dent.radius)), to = center.map((v) => Math.floor(v + dent.radius));
      for (let x = from[0]!; x <= to[0]!; x++) {
        for (let y = from[1]!; y <= to[1]!; y++) {
          for (let z = from[2]!; z <= to[2]!; z++) {
            for (const t of grid.get(`${x},${y},${z}`) ?? []) found.add(t);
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
      if (length <= (dent.radius * EDGE_SHARE) ** 2) return false;
      const t = Math.min(1, Math.max(0, dot / length));
      let distance = 0;
      for (let axis = 0; axis < 3; axis++) {
        const start = positions[a * 3 + axis]!;
        distance += (start + (positions[b * 3 + axis]! - start) * t - center[axis]!) ** 2;
      }
      return distance < dent.radius ** 2;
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
      middles.set(key, vertex);
      return vertex;
    };

    for (let isSplitting = true; isSplitting;) {
      isSplitting = false;
      for (const t of nearby()) {
        let [a, b, c] = [indices[t * 3]!, indices[t * 3 + 1]!, indices[t * 3 + 2]!];
        let split = [isTooLong(a, b), isTooLong(b, c), isTooLong(c, a)];
        const count = split.filter(Boolean).length;
        if (count === 0) continue;
        isSplitting = true;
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
        for (const part of parts.slice(1)) {
          indices.push(...part);
          file(indices.length / 3 - 1);
        }
      }
    }

    const moved = new Set<number>();
    for (const t of nearby()) {
      for (let corner = 0; corner < 3; corner++) {
        const v = indices[t * 3 + corner]!;
        if (moved.has(v)) continue;
        moved.add(v);
        const x = positions[v * 3]!, y = positions[v * 3 + 1]!, z = positions[v * 3 + 2]!;
        const u = rim(local, x, y, z);
        const facing = normals[v * 3]! * dent.nx + normals[v * 3 + 1]! * dent.ny + normals[v * 3 + 2]! * dent.nz;
        if (u >= 1 || facing < MIN_FACING) continue;
        const point = { x, y, z };
        sinkIntoDents(point, [local]);
        positions.splice(v * 3, 3, point.x, point.y, point.z);

        // the slope of the dent tilts the normal towards its middle
        const dx = x - local.x, dy = y - local.y, dz = z - local.z;
        const along = dx * dent.nx + dy * dent.ny + dz * dent.nz;
        const out = [dx - along * dent.nx, dy - along * dent.ny, dz - along * dent.nz] as const;
        const distance = Math.hypot(...out);
        if (distance === 0) continue;
        const slope = (dent.depth * 4 * u * (1 - u * u)) / dent.radius;
        const normal = [0, 1, 2].map((axis) => normals[v * 3 + axis]! - (out[axis]! / distance) * slope);
        const length = Math.hypot(...normal) || 1;
        normals.splice(v * 3, 3, ...normal.map((n) => n / length));
      }
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(indices),
  };
}
