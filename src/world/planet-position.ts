import { positionWorld, uniform } from 'three/tsl';
import { anchor } from '../shared/anchor';

/** where the drawn point lies on the planet, for patterns that stay with the ground; the scene counts from the anchor */
export const planetPosition = positionWorld.add(uniform(anchor));
