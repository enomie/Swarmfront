import type { Vector3 } from 'three/webgpu';
import type { PlantSpeciesName } from './plant-species';

/** where a plant stands */
export interface PlantSpot {
  /** names it for the whole match, whatever its damage is filed under */
  id: string;
  species: PlantSpeciesName;
  /** which of the grown variants of the species */
  variant: number;
  /** of its foot */
  position: Vector3;
  /** about the vertical, radians */
  turn: number;
}
