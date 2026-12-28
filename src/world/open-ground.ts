import { SPAWN } from '../shared/config';
import { column, START_TUNNEL } from '../terrain/density';

/**
 * Whether something that reaches `reach` around `point` may stand there: on the surface rather than in a cave, and
 * clear of the start and the door of its tunnel.
 */
export function isOpenGround({ x, y, z }: { x: number; y: number; z: number }, reach: number): boolean {
  if (Math.abs(y - column(x, z).height) > 2.5) return false;
  if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < SPAWN.clearance + reach) return false;
  const [doorX, , doorZ] = START_TUNNEL.from;
  return Math.hypot(x - doorX, z - doorZ) >= START_TUNNEL.radius + reach;
}
