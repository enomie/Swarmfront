import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { Vector3 } from 'three/webgpu';
import type { Input } from '../app/input';
import { JETPACK, MIN_Y, SOLDIER, SPAWN } from '../shared/config';
import { column } from '../terrain/density';
import { surfaceKind, type SurfaceKind } from '../world/surface';
import { createJetpack, updateJetpack } from './jetpack';
import { createLanding, land, updateLanding } from './landing';
import { steer } from './movement';
import { aimRay } from '../world/rays';

/** A soldier on foot: a capsule moved by Rapier's character controller. */
export function createWalker(rapier: typeof RAPIER, world: RAPIER.World, input: Input, isBoulder: (collider: RAPIER.Collider) => boolean) {
  const { radius, halfHeight, eye } = SOLDIER;
  const controller = world.createCharacterController(0.02);
  controller.setMaxSlopeClimbAngle((52 * Math.PI) / 180);
  controller.setMinSlopeSlideAngle((55 * Math.PI) / 180);
  controller.enableAutostep(0.45, 0.2, false);
  controller.enableSnapToGround(0.4);
  const body = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased());
  const collider = world.createCollider(rapier.ColliderDesc.capsule(halfHeight, radius), body);
  const position = new Vector3();
  const down = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  /** sensors are rubble, which a soldier walks through */
  const solidOnly = rapier.QueryFilterFlags.EXCLUDE_SENSORS;
  const jetpack = createJetpack();
  const landing = createLanding();
  let wasJumpHeld = false;
  let fall = 0, isGrounded = false, isWaiting = true, speed = 0;

  /** places the soldier; it hangs there until the ground below has a collider */
  const teleport = (x: number, y: number, z: number): void => {
    position.set(x, y, z);
    body.setTranslation(position, false);
    fall = 0;
    isWaiting = true;
  };
  const spawn = (x: number, z: number): void => teleport(x, column(x, z).height + 2, z);
  spawn(SPAWN.x, SPAWN.z);

  return {
    teleport,
    collider,
    jetpack,
    landing,
    position,
    isGrounded: (): boolean => isGrounded,
    /** horizontal speed that was actually reached */
    speed: (): number => speed,
    /** what the feet stand on */
    ground(): SurfaceKind {
      const hit = world.castRayAndGetNormal(aimRay(down, position), halfHeight + radius + 0.5, true, solidOnly, undefined, collider);
      return surfaceKind(hit?.normal.y ?? 1, hit !== null && isBoulder(hit.collider));
    },
    eyePosition: (out: Vector3): Vector3 => out.copy(position).setY(position.y + eye),
    update(seconds: number): void {
      if (isWaiting) {
        isWaiting = !world.castRay(aimRay(down, position), 100, true, solidOnly, undefined, collider);
        speed = 0;
        return;
      }
      updateLanding(landing, seconds);
      // lying on the ground: no steps, no jump, no thrust
      const can = landing.isDown ? 0 : 1;
      const isJumpHeld = input.isDown('Space');
      // the raw key counts, so a key held through a fall has to be released first
      updateJetpack(jetpack, isJumpHeld, seconds);
      if (landing.isDown) jetpack.isThrusting = false;
      const velocity = steer(
        {
          forward: can * input.axis('KeyW', 'KeyS'),
          right: can * input.axis('KeyD', 'KeyA'),
          isRunning: input.isShift(),
          isJumping: can === 1 && isJumpHeld && !wasJumpHeld,
        },
        input.look.yaw,
        isGrounded,
        fall,
        seconds,
      );
      wasJumpHeld = isJumpHeld;
      if (jetpack.isThrusting) velocity.y = Math.min(JETPACK.riseSpeed, fall + JETPACK.acceleration * seconds);
      // no snapping while rising, or the jump is pulled back to the ground
      if (velocity.y > 0) controller.disableSnapToGround();
      else controller.enableSnapToGround(0.4);
      controller.computeColliderMovement(collider, {
        x: velocity.x * seconds,
        y: velocity.y * seconds,
        z: velocity.z * seconds,
      }, solidOnly);
      const moved = controller.computedMovement();
      const wasGrounded = isGrounded;
      isGrounded = controller.computedGrounded();
      if (isGrounded && !wasGrounded) land(landing, -velocity.y);
      // a blocked jump (ceiling) ends the rise
      fall = velocity.y > 0 && moved.y < velocity.y * seconds * 0.5 ? 0 : velocity.y;
      // sliding down a slope is slower than free fall and must not count as one
      if (!isGrounded && fall < 0 && seconds > 0) fall = Math.max(fall, moved.y / seconds);
      speed = seconds > 0 ? Math.hypot(moved.x, moved.z) / seconds : 0;
      position.set(position.x + moved.x, position.y + moved.y, position.z + moved.z);
      body.setTranslation(position, false);
      if (position.y < MIN_Y) spawn(position.x, position.z);
    },
  };
}
