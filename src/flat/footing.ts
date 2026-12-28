import { Vector3 } from 'three/webgpu';
import type { Footing } from '../player/walker';
import { MIN_Y, SPAWN } from '../shared/config';
import { column } from './density';

const above = (x: number, z: number): Vector3 => new Vector3(x, column(x, z).height + 2, z);

/** the flat ground of the demo: up is always up */
export const flatFooting: Footing = {
  upAt: (_, out) => out.set(0, 1, 0),
  start: () => above(SPAWN.x, SPAWN.z),
  isLost: (position) => position.y < MIN_Y,
  respawn: (position) => above(position.x, position.z),
};
