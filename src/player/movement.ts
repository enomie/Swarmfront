import { FALL_GRAVITY, JUMP_SPEED, RUN_SPEED, WALK_SPEED } from '../shared/config';

export interface Intent {
  /** 1 forward, -1 backward */
  forward: number;
  /** 1 right, -1 left */
  right: number;
  isRunning: boolean;
  isJumping: boolean;
}

export interface Velocity {
  x: number;
  y: number;
  z: number;
}

/** Velocity of a soldier for this step; `yaw` 0 looks towards -z. */
export function steer(intent: Intent, yaw: number, isGrounded: boolean, fall: number, seconds: number): Velocity {
  const length = Math.hypot(intent.forward, intent.right);
  const speed = length === 0 ? 0 : (intent.isRunning ? RUN_SPEED : WALK_SPEED) / length;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  let y = isGrounded ? 0 : fall;
  if (isGrounded && intent.isJumping) y = JUMP_SPEED;
  return {
    x: (-sin * intent.forward + cos * intent.right) * speed,
    y: y - FALL_GRAVITY * seconds,
    z: (-cos * intent.forward - sin * intent.right) * speed,
  };
}
