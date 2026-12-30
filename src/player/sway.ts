import { clamp } from '../shared/math';
import { strideShare } from './footsteps';

/** How far the weapon points off the middle of the view, in radians. */
interface Sway {
  yaw: number;
  pitch: number;
  yawSpeed: number;
  pitchSpeed: number;
  time: number;
  wasGrounded: boolean;
}

interface SwayInput {
  /** turn of the view since the last step */
  turnYaw: number;
  turnPitch: number;
  speed: number;
  /** of the footsteps */
  gait: number;
  isGrounded: boolean;
  /** 0 from the hip, 1 aiming */
  aim: number;
  /** of the weapon, 1 for the rifle */
  weight: number;
}

const LIMIT = 0.12;
const LAG = 0.45;

export const createSway = (): Sway => ({ yaw: 0, pitch: 0, yawSpeed: 0, pitchSpeed: 0, time: 0, wasGrounded: true });

/** A damped spring: the weapon stays behind a turn, swings back and a little past the middle. */
export function updateSway(sway: Sway, input: SwayInput, seconds: number): void {
  const steady = 1 - 0.75 * input.aim;
  const loose = input.weight * steady;
  const walk = input.isGrounded ? strideShare(input.speed) : 0;
  sway.time += seconds;
  // breathing, and the swing of the steps
  const restYaw = (Math.sin(sway.time * 0.9) * 0.0035 + Math.sin(input.gait) * 0.022 * walk) * loose;
  const restPitch = (Math.sin(sway.time * 1.7) * 0.0045 - Math.abs(Math.cos(input.gait)) * 0.018 * walk) * loose;

  sway.yaw -= input.turnYaw * LAG * loose;
  sway.pitch -= input.turnPitch * LAG * loose;
  if (input.isGrounded && !sway.wasGrounded) sway.pitchSpeed -= 0.9 * loose;
  sway.wasGrounded = input.isGrounded;

  // heavier weapons swing back more slowly
  const stiffness = 110 / input.weight;
  const damping = 1.1 * Math.sqrt(stiffness);
  sway.yawSpeed += ((restYaw - sway.yaw) * stiffness - sway.yawSpeed * damping) * seconds;
  sway.pitchSpeed += ((restPitch - sway.pitch) * stiffness - sway.pitchSpeed * damping) * seconds;
  sway.yaw = clamp(sway.yaw + sway.yawSpeed * seconds, -LIMIT * loose, LIMIT * loose);
  sway.pitch = clamp(sway.pitch + sway.pitchSpeed * seconds, -LIMIT * loose, LIMIT * loose);
}
