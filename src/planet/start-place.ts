import { Vector3 } from 'three';
import { ground, MAX_HEIGHT, PLANET_RADIUS, planetDensity } from './density';
import type { Walk } from './walker';

/** a place on open sand, found along a few directions near the pole */
export function startPlace(): Vector3 {
  const direction = new Vector3();
  const isSand = (x: number, z: number): boolean => ground(x, PLANET_RADIUS, z).rock < 0.05;
  for (let n = 0; n < 4000; n++) {
    const x = Math.sin(n * 2.4) * n * 0.25, z = Math.cos(n * 2.4) * n * 0.25;
    // open sand all around, so the start is not wedged against rock
    if (![[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]].every(([dx, dz]) => isSand(x + dx!, z + dz!))) continue;
    direction.set(x, PLANET_RADIUS, z).normalize();
    let r = PLANET_RADIUS + MAX_HEIGHT;
    while (r > PLANET_RADIUS - 8 && planetDensity(direction.x * r, direction.y * r, direction.z * r) <= 0) r -= 0.5;
    if (Math.abs(r - PLANET_RADIUS) < 3) return direction.multiplyScalar(r + 0.5);
  }
  return new Vector3(0, PLANET_RADIUS + MAX_HEIGHT, 0);
}

/** turns the walker to where the ground ahead is lowest, so the start looks into the open */
export function faceOpenSide(walk: Walk): void {
  const up = walk.position.clone().normalize();
  const turned = walk.forward.clone(), point = new Vector3(), best = walk.forward.clone();
  let lowest = Infinity;
  for (let n = 0; n < 24; n++) {
    let height = 0;
    for (let away = 8; away <= 64; away += 8) {
      point.copy(walk.position).addScaledVector(turned, away).setLength(PLANET_RADIUS);
      height += Math.max(0, ground(point.x, point.y, point.z).height - (walk.position.length() - PLANET_RADIUS));
    }
    if (height < lowest) {
      lowest = height;
      best.copy(turned);
    }
    turned.applyAxisAngle(up, Math.PI / 12);
  }
  walk.forward.copy(best);
}
