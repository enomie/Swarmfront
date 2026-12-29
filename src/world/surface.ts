import { Vector3 } from 'three';
import { upAt } from '../shared/up';

export type SurfaceKind = 'sand' | 'rock';

type Point = { x: number; y: number; z: number };

const up = new Vector3(), at = new Vector3();

/** level ground is covered by sand, walls and ceilings are bare rock (matches the terrain material) */
export function surfaceKind(point: Point, normal: Point, isHard = false): SurfaceKind {
  upAt(at.set(point.x, point.y, point.z), up);
  return !isHard && normal.x * up.x + normal.y * up.y + normal.z * up.z > 0.8 ? 'sand' : 'rock';
}
