import { fromAnchor } from '../shared/anchor';
import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { Quaternion, Vector3 } from 'three/webgpu';
import type { VoiceEvent } from '../audio/vendor/kit/player-voice.js';
import { JETPACK, LANDING, SOLDIER, SOLDIER_FEET } from '../shared/config';
import { surfaceKind, type SurfaceKind } from '../world/surface';
import { createJetpack, updateJetpack } from './jetpack';
import { createLanding, land, updateLanding } from './landing';
import { walkVelocity } from './movement';
import { aimRay } from '../world/rays';
import { Y_AXIS } from '../shared/up';

/** what the walker needs to know about the world it stands on */
export interface Footing {
  /** the direction away from the ground at a place */
  upAt: (position: Vector3, out: Vector3) => Vector3;
  /** where a new soldier appears */
  start: () => Vector3;
  /** fallen out of the world */
  isLost: (position: Vector3) => boolean;
  /** where a lost soldier comes back */
  respawn: (position: Vector3) => Vector3;
}

/** what the walker is told to do; the keyboard in the game, anyone else for a comrade */
interface WalkerControls {
  look: { yaw: number };
  isDown: (code: string) => boolean;
  isShift: () => boolean;
  axis: (positive: string, negative: string) => number;
}

/** how far the ground may drop away and the feet still follow it, in meters */
const SNAP = 0.4;

/** A soldier on foot: a capsule moved by Rapier's character controller. */
export function createWalker(rapier: typeof RAPIER, world: RAPIER.World, input: WalkerControls, isBoulder: (collider: RAPIER.Collider) => boolean, footing: Footing) {
  const { radius, halfHeight, eye } = SOLDIER;
  const controller = world.createCharacterController(0.02);
  controller.setMaxSlopeClimbAngle((52 * Math.PI) / 180);
  controller.setMinSlopeSlideAngle((55 * Math.PI) / 180);
  controller.enableAutostep(0.45, 0.2, false);
  controller.enableSnapToGround(SNAP);
  const body = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased());
  const collider = world.createCollider(rapier.ColliderDesc.capsule(halfHeight, radius), body);
  const position = new Vector3(), bodyAt = new Vector3();
  /** where the soldier was before the last update */
  const previous = new Vector3();
  const down = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  const up = new Vector3(0, 1, 0), nextUp = new Vector3(), fallLine = new Vector3();
  /** turns the soldier's own directions (y up, -z ahead at yaw 0) into those of the world */
  const frame = new Quaternion();
  const turn = new Quaternion(), upright = new Quaternion();
  const moved = new Vector3(), wish = new Vector3();
  /** sensors are rubble, which a soldier walks through */
  const solidOnly = rapier.QueryFilterFlags.EXCLUDE_SENSORS;
  const jetpack = createJetpack();
  const landing = createLanding();
  let wasJumpHeld = false;
  let fall = 0, isGrounded = false, isWaiting = true, speed = 0;

  /** follows the ground: `up` as it is here, the frame carried along with it */
  const settle = (): void => {
    footing.upAt(position, nextUp);
    frame.premultiply(turn.setFromUnitVectors(up, nextUp)).normalize();
    up.copy(nextUp);
    fallLine.copy(up).negate();
    body.setRotation(frame, false);
  };

  /** places the soldier; it hangs there until the ground below has a collider */
  const teleport = (x: number, y: number, z: number): void => {
    position.set(x, y, z);
    previous.copy(position);
    body.setTranslation(fromAnchor(position, bodyAt), false);
    // the frame a place has on arrival, so a view link means the same every time
    footing.upAt(position, up);
    frame.setFromUnitVectors(Y_AXIS, up);
    settle();
    fall = 0;
    isWaiting = true;
  };
  const appear = (at: Vector3): void => teleport(at.x, at.y, at.z);
  appear(footing.start());

  let voiceEvent: VoiceEvent | null = null;

  return {
    teleport,
    collider,
    frame,
    up,
    /** a yaw as seen from the frame a place has on arrival */
    heading(yaw: number): number {
      upright.setFromUnitVectors(Y_AXIS, up).invert().multiply(frame);
      wish.set(0, 0, -1).applyAxisAngle(Y_AXIS, yaw).applyQuaternion(upright);
      return Math.atan2(-wish.x, -wish.z);
    },
    jetpack,
    landing,
    /** what the soldier has to say since the last call */
    takeVoiceEvent(): VoiceEvent | null {
      const event = voiceEvent;
      voiceEvent = null;
      return event;
    },
    position,
    isGrounded: (): boolean => isGrounded,
    /** horizontal speed that was actually reached */
    speed: (): number => speed,
    /** what the feet stand on */
    ground(): SurfaceKind {
      const hit = world.castRayAndGetNormal(aimRay(down, position, fallLine), SOLDIER_FEET + 0.5, true, solidOnly, undefined, collider);
      return hit ? surfaceKind(position, hit.normal, isBoulder(hit.collider)) : 'sand';
    },
    /** `blend` leads from the place before the last update (0) to the one now (1) */
    eyePosition: (out: Vector3, blend = 1): Vector3 => out.lerpVectors(previous, position, blend).addScaledVector(up, eye),
    update(seconds: number): void {
      previous.copy(position);
      if (isWaiting) {
        isWaiting = !world.castRay(aimRay(down, position, fallLine), 100, true, solidOnly, undefined, collider);
        speed = 0;
        return;
      }
      settle();
      controller.setUp(up);
      updateLanding(landing, seconds);
      // lying on the ground: no steps, no jump, no thrust
      const can = landing.isDown ? 0 : 1;
      const isJumpHeld = input.isDown('Space');
      // the raw key counts, so a key held through a fall has to be released first
      updateJetpack(jetpack, isJumpHeld, seconds);
      if (landing.isDown) jetpack.isThrusting = false;
      // a take off from the ground; the thrust of the jetpack alone is none
      const isTakingOff = can === 1 && isJumpHeld && !wasJumpHeld && isGrounded;
      if (isTakingOff) voiceEvent = 'jump';
      const velocity = walkVelocity(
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
      else controller.enableSnapToGround(SNAP);
      wish.set(velocity.x, velocity.y, velocity.z).multiplyScalar(seconds).applyQuaternion(frame);
      controller.computeColliderMovement(collider, wish, solidOnly);
      const step = controller.computedMovement();
      position.add(moved.copy(step));
      // from here on as the soldier sees it: y is up
      moved.applyQuaternion(turn.copy(frame).invert());
      const wasGrounded = isGrounded;
      isGrounded = controller.computedGrounded();
      if (isGrounded && !wasGrounded) {
        land(landing, -velocity.y);
        if (-velocity.y >= LANDING.soft) voiceEvent = -velocity.y >= LANDING.hard ? 'landHard' : 'land';
      }
      // a blocked jump (ceiling) ends the rise
      fall = velocity.y > 0 && moved.y < velocity.y * seconds * 0.5 ? 0 : velocity.y;
      // sliding down a slope is slower than free fall and must not count as one
      if (!isGrounded && fall < 0 && seconds > 0) fall = Math.max(fall, moved.y / seconds);
      speed = seconds > 0 ? Math.hypot(moved.x, moved.z) / seconds : 0;
      body.setTranslation(fromAnchor(position, bodyAt), false);
      if (footing.isLost(position)) appear(footing.respawn(position));
    },
  };
}
