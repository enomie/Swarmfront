import { Vector3 } from 'three';
import { FALL_GRAVITY, JUMP_SPEED, RUN_SPEED, SOLDIER, WALK_SPEED } from '../shared/config';
import type { Field } from './block-mesh';

/** A rock the walker cannot pass, as an ellipsoid. */
export interface Obstacle {
  position: Vector3;
  /** unit vectors and half sizes of its axes */
  axes: readonly [Vector3, Vector3, Vector3];
  half: readonly [number, number, number];
}

export interface Walk {
  /** where the feet are */
  position: Vector3;
  velocity: Vector3;
  /** viewing direction along the ground, at a right angle to up */
  forward: Vector3;
  isGrounded: boolean;
}

export interface Wish {
  /** forwards and to the right, each -1..1 */
  ahead: number;
  side: number;
  isRunning: boolean;
  isJumping: boolean;
}

/** heights of the body spheres above the feet */
const BODY = [SOLDIER.radius, 0.9, 1.45];
const THRUST = 26;
const RISE_SPEED = 9;
const STEP = 1 / 120;

export function createWalk(position: Vector3): Walk {
  const up = position.clone().normalize();
  const forward = new Vector3(0, 0, -1).addScaledVector(up, up.z).normalize();
  return { position: position.clone(), velocity: new Vector3(), forward, isGrounded: false };
}

/** the viewing direction as an angle from the direction a new walker has at this place */
export function yawOf({ position, forward }: Walk): number {
  const reference = createWalk(position).forward;
  const axis = position.clone().normalize();
  return Math.atan2(reference.clone().cross(forward).dot(axis), reference.dot(forward));
}

/** a walker standing at this place, looking `yaw` from the direction of a new one */
export function createWalkAt(position: Vector3, yaw: number): Walk {
  const walk = createWalk(position);
  walk.forward.applyAxisAngle(position.clone().normalize(), yaw);
  return walk;
}

const up = new Vector3(), right = new Vector3(), along = new Vector3(), center = new Vector3(), normal = new Vector3();

/** out of the rock and the obstacles; returns whether something carries the walker */
function collide(walk: Walk, field: Field, obstacles: readonly Obstacle[]): boolean {
  let isCarried = false;
  const push = (distance: number): void => {
    walk.position.addScaledVector(normal, distance);
    const into = walk.velocity.dot(normal);
    if (into < 0) walk.velocity.addScaledVector(normal, -into);
    if (normal.dot(up) > 0.6) isCarried = true;
  };
  for (const height of BODY) {
    center.copy(walk.position).addScaledVector(up, height);
    const { x, y, z } = center;
    const value = field(x, y, z);
    if (value > -SOLDIER.radius * 3) {
      normal.set(
        field(x - 0.25, y, z) - field(x + 0.25, y, z),
        field(x, y - 0.25, z) - field(x, y + 0.25, z),
        field(x, y, z - 0.25) - field(x, y, z + 0.25),
      ).multiplyScalar(2);
      // the field is only roughly a distance, its slope corrects that
      const slope = Math.max(normal.length(), 0.5);
      const depth = value / slope + SOLDIER.radius;
      if (depth > 0) {
        normal.normalize();
        push(Math.min(depth, 0.5));
      }
    }
    for (const { position, axes, half } of obstacles) {
      center.copy(walk.position).addScaledVector(up, height).sub(position);
      if (center.lengthSq() > (Math.max(...half) + SOLDIER.radius) ** 2) continue;
      const local = axes.map((axis, i) => center.dot(axis) / (half[i]! + SOLDIER.radius));
      const inside = Math.hypot(...local);
      if (inside >= 1 || inside === 0) continue;
      normal.set(0, 0, 0);
      axes.forEach((axis, i) => normal.addScaledVector(axis, local[i]! / (half[i]! + SOLDIER.radius)));
      const slope = normal.length();
      normal.normalize();
      push((1 - inside) * inside / slope);
    }
  }
  return isCarried;
}

/** Moves the walker by `seconds`; gravity points to the centre of the planet. */
export function updateWalk(walk: Walk, wish: Wish, seconds: number, field: Field, obstacles: readonly Obstacle[] = []): void {
  for (let left = seconds; left > 1e-6; left -= STEP) {
    const dt = Math.min(left, STEP);
    up.copy(walk.position).normalize();
    // carries the view along as up turns with the way round the planet
    walk.forward.addScaledVector(up, -walk.forward.dot(up)).normalize();
    right.crossVectors(walk.forward, up);

    along.set(0, 0, 0).addScaledVector(walk.forward, wish.ahead).addScaledVector(right, wish.side);
    if (along.lengthSq() > 1) along.normalize();
    along.multiplyScalar(wish.isRunning ? RUN_SPEED : WALK_SPEED);

    let rise = walk.velocity.dot(up);
    if (wish.isJumping && walk.isGrounded) rise = JUMP_SPEED;
    else if (wish.isJumping) rise = Math.min(rise + THRUST * dt, RISE_SPEED);
    rise = Math.max(rise - FALL_GRAVITY * dt, -40);
    walk.velocity.copy(along).addScaledVector(up, rise);

    walk.position.addScaledVector(walk.velocity, dt);
    walk.isGrounded = collide(walk, field, obstacles);
  }
}
