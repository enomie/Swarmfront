import { Quaternion, Vector3 } from 'three';
import { SOLDIER } from '../shared/config';
import type { Footing } from '../player/walker';
import { ground, MAX_DEPTH, MAX_HEIGHT, PLANET_RADIUS, planetDensity } from './density';

/** from the feet to the middle of a soldier */
const FEET = SOLDIER.halfHeight + SOLDIER.radius;

/** where a soldier stands on the highest ground along a direction from the centre */
function standingPlace(direction: Vector3): Vector3 {
  let r = PLANET_RADIUS + MAX_HEIGHT;
  while (r > PLANET_RADIUS - 8 && planetDensity(direction.x * r, direction.y * r, direction.z * r) <= 0) r -= 0.5;
  return direction.clone().multiplyScalar(r + 0.5 + FEET);
}

/** a place on open sand, found along a few directions near the pole */
export function startPlace(): Vector3 {
  const direction = new Vector3();
  const isSand = (x: number, z: number): boolean => ground(x, PLANET_RADIUS, z).rock < 0.05;
  for (let n = 0; n < 4000; n++) {
    const x = Math.sin(n * 2.4) * n * 0.25, z = Math.cos(n * 2.4) * n * 0.25;
    // open sand all around, so the start is not wedged against rock
    if (![[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]].every(([dx, dz]) => isSand(x + dx!, z + dz!))) continue;
    const place = standingPlace(direction.set(x, PLANET_RADIUS, z).normalize());
    if (Math.abs(place.length() - PLANET_RADIUS) < 4) return place;
  }
  return standingPlace(direction.set(0, 1, 0));
}

/** the yaw towards which the ground ahead is lowest, so the start looks into the open */
export function openYaw(position: Vector3): number {
  const up = position.clone().normalize();
  const frame = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), up);
  const ahead = new Vector3(), point = new Vector3();
  let best = 0, lowest = Infinity;
  for (let n = 0; n < 24; n++) {
    const yaw = (n * Math.PI) / 12;
    ahead.set(-Math.sin(yaw), 0, -Math.cos(yaw)).applyQuaternion(frame);
    let height = 0;
    for (let away = 8; away <= 64; away += 8) {
      point.copy(position).addScaledVector(ahead, away).setLength(PLANET_RADIUS);
      height += Math.max(0, ground(point.x, point.y, point.z).height - (position.length() - FEET - PLANET_RADIUS));
    }
    if (height < lowest) {
      lowest = height;
      best = yaw;
    }
  }
  return best;
}

/** the planet as ground for a soldier: down is towards the centre */
export function planetFooting(start: Vector3): Footing {
  return {
    upAt: (position, out) => out.copy(position).normalize(),
    start: () => start,
    isLost: (position) => position.length() < PLANET_RADIUS - MAX_DEPTH - 10,
    respawn: (position) => standingPlace(position.clone().normalize()),
  };
}
