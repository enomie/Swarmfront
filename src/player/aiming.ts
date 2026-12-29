import { Euler, PerspectiveCamera, Quaternion, Vector3 } from 'three/webgpu';
import type { Input } from '../app/input';
import { AIM, SCOPE, VIEW_FOV, type WeaponId } from '../shared/config';
import { halfSlope } from '../shared/math';
import { createSway, updateSway } from './sway';

export interface AimState {
  isAiming: boolean;
  weapon: WeaponId;
  speed: number;
  gait: number;
  isGrounded: boolean;
}

/** Aiming and sway: how far the view has zoomed in and where the weapon points. */
export function createAiming(camera: PerspectiveCamera, input: Input) {
  const sway = createSway();
  const angles = new Euler();
  let lastYaw = input.look.yaw, lastPitch = input.look.pitch;
  const state = {
    /** 0 from the hip, 1 aiming */
    amount: 0,
    /** direction the weapon points, relative to the view */
    turn: new Quaternion(),
    /** the same in world space */
    direction: new Quaternion(),
    /** where the weapon points on the screen, -1..1 from the middle */
    mark: new Vector3(),
    update({ isAiming, weapon, speed, gait, isGrounded }: AimState, seconds: number): void {
      state.amount += (Number(isAiming) - state.amount) * (1 - Math.exp(-14 * seconds));
      const optics = AIM[weapon];
      camera.fov = VIEW_FOV + (optics.fov - VIEW_FOV) * state.amount;
      camera.updateProjectionMatrix();
      const half = halfSlope(camera.fov);
      const zoom = half / halfSlope(VIEW_FOV);
      input.setSensitivity(1 - state.amount * (1 - zoom * (weapon === 'rifle' ? 0.45 * SCOPE.magnification : 0.8)));
      updateSway(sway, {
        turnYaw: input.look.yaw - lastYaw,
        turnPitch: input.look.pitch - lastPitch,
        speed,
        gait,
        isGrounded,
        aim: state.amount,
        weight: optics.sway,
      }, seconds);
      lastYaw = input.look.yaw;
      lastPitch = input.look.pitch;
      state.turn.setFromEuler(angles.set(sway.pitch, sway.yaw, 0, 'YXZ'));
      state.direction.copy(camera.quaternion).multiply(state.turn);
      const { mark } = state;
      mark.set(0, 0, -1).applyQuaternion(state.turn);
      mark.set(mark.x / -mark.z / (half * camera.aspect), mark.y / -mark.z / half, 0);
    },
  };
  return state;
}
