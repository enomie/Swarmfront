import { Ray, Triangle, Vector3, type BufferGeometry, type Mesh, type Object3D } from 'three';

/** edge of the cells the triangles of a mesh are sorted into */
const CELL = 3;

export interface GroundHit {
  point: Vector3;
  /** of the face that was hit */
  normal: Vector3;
}

const key = (x: number, y: number, z: number): string => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`;

/** built once per mesh, when it is first asked for */
const sorted = new WeakMap<BufferGeometry, Map<string, number[]>>();

function cellsOf(geometry: BufferGeometry): Map<string, number[]> {
  let cells = sorted.get(geometry);
  if (cells) return cells;
  sorted.set(geometry, (cells = new Map()));
  const position = geometry.getAttribute('position').array, index = geometry.index!.array;
  for (let t = 0; t < index.length; t += 3) {
    const corners = [index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3];
    const [low, high] = [Math.min, Math.max].map((pick) =>
      [0, 1, 2].map((a) => Math.floor(pick(...corners.map((c) => position[c + a]!)) / CELL)));
    for (let x = low![0]!; x <= high![0]!; x++) {
      for (let y = low![1]!; y <= high![1]!; y++) {
        for (let z = low![2]!; z <= high![2]!; z++) {
          const at = `${x},${y},${z}`;
          const list = cells.get(at);
          if (list) list.push(t);
          else cells.set(at, [t]);
        }
      }
    }
  }
  return cells;
}

const ray = new Ray(), triangle = new Triangle(), point = new Vector3(), closest = new Vector3();

/** The first ground within `far` meters below `from`, `down` being a unit vector. */
export function groundBelow(terrain: Object3D, from: Vector3, down: Vector3, far: number): GroundHit | null {
  ray.set(from, down);
  let best: GroundHit | null = null, nearest = far;
  for (const child of terrain.children) {
    const geometry = (child as Mesh).geometry;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const { center, radius } = geometry.boundingSphere!;
    ray.closestPointToPoint(center, closest);
    if (closest.distanceTo(center) > radius || center.distanceTo(from) > radius + far) continue;
    const cells = cellsOf(geometry);
    const position = geometry.getAttribute('position'), index = geometry.index!.array;
    const seen = new Set<string>();
    for (let along = 0; along <= far; along++) {
      ray.at(along, point);
      const at = key(point.x, point.y, point.z);
      if (seen.has(at)) continue;
      seen.add(at);
      for (const t of cells.get(at) ?? []) {
        triangle.a.fromBufferAttribute(position, index[t]!);
        triangle.b.fromBufferAttribute(position, index[t + 1]!);
        triangle.c.fromBufferAttribute(position, index[t + 2]!);
        const hit = ray.intersectTriangle(triangle.a, triangle.b, triangle.c, false, new Vector3());
        if (!hit || hit.distanceTo(from) >= nearest) continue;
        nearest = hit.distanceTo(from);
        best = { point: hit, normal: triangle.getNormal(new Vector3()) };
      }
    }
  }
  return best;
}
