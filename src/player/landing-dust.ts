import { Quaternion, Vector3, type Color } from 'three/webgpu';
import type { ScreenDust } from '../hud/screen-dust';
import { SOLDIER } from '../shared/config';
import { frameAt, upAt } from '../shared/up';
import type { Dust } from '../world/dust';
import type { Landing } from './landing';

/** seconds after the feet until the body hits the ground in a fall */
const BODY_HIT = 0.26;

/** Raises dust when a soldier touches down: a ring on the ground, and in the own visor. */
export function createLandingDust(dust: Dust, screen: ScreenDust) {
  let bodyHit = Infinity;
  const feet = new Vector3(), at = new Vector3(), velocity = new Vector3();
  const up = new Vector3(), frame = new Quaternion();

  const ring = (count: number, power: number, color: Color): void => {
    for (let i = 0; i < count; i++) {
      const angle = ((i + Math.random() * 0.6) / count) * Math.PI * 2;
      const out = (1.5 + Math.random() * 2.5) * (0.5 + power);
      velocity.set(Math.cos(angle) * out, 0.3 + Math.random() * 1.2 * power, Math.sin(angle) * out).applyQuaternion(frame);
      at.set(Math.cos(angle) * 1.3, 0.1, Math.sin(angle) * 1.3).applyQuaternion(frame).add(feet);
      dust.puff({ at, velocity, size: [0.3, 0.8 + power * 1.6], life: 0.8 + power * 1.4, opacity: 0.2 + power * 0.2, color });
    }
  };

  return (seconds: number, landing: Landing, position: Vector3, color: Color): void => {
    frameAt(position, frame);
    feet.copy(position).addScaledVector(upAt(position, up), -(SOLDIER.halfHeight + SOLDIER.radius));
    // `time` is exactly 0 in the frame of the touchdown
    if (landing.time === 0) {
      ring(landing.isDown ? 14 : 10, landing.isDown ? 0.6 : landing.strength * 0.4, color);
      if (landing.isDown) screen.burst(0.35, 0.9, color);
      else screen.burst(landing.strength * 0.25, 0.7, color);
      bodyHit = landing.isDown ? BODY_HIT : Infinity;
      return;
    }
    bodyHit -= seconds;
    if (bodyHit > 0) return;
    bodyHit = Infinity;
    ring(20, 1, color);
    screen.burst(0.7, 2.4, color);
  };
}
