import type RAPIER from '@dimforge/rapier3d-simd-compat';
import type { Sphere, Vector3 } from 'three/webgpu';
import type { Wreck } from './plant-damage';
import type { PlantSpot } from './plant-spot';

/** a plant of a patch */
export interface Tree {
  spot: PlantSpot;
  /** of its foot, in plant space */
  foot: Vector3;
  wreck: Wreck;
  /** around all its wood, for quick misses */
  bounds: Sphere;
  colliders: RAPIER.Collider[];
}

export interface Patch {
  trees: Tree[];
  isSolid: boolean;
  /** around all its trees, for quick misses; worked out when first asked for after a change */
  bounds: Sphere | null;
}
