import { Group, Vector3 } from 'three/webgpu';
import type { Audio } from '../audio/game-audio';
import { createWindSound } from '../player/wind-sound';
import { WIND } from '../shared/config';
import { createSandDrift } from '../world/sand-drift';
import { createSandRibbons, type GroundBelow } from '../world/sand-ribbons';
import { gustAt, windDirection, windLoudness, windSpeed } from '../world/wind';
import type { PlanetWorld } from './planet-world';

interface Viewer {
  eye: Vector3;
  up: Vector3;
  isUnderRock: boolean;
  isOnFoot: boolean;
  daylight: number;
}

/** The storm around the soldier: one gust drives the sand over the ground, the haze and the sound. */
export function createStorm(world: Pick<PlanetWorld, 'setHaze'>, groundBelow: GroundBelow, audio: Audio) {
  const ribbons = createSandRibbons(groundBelow);
  const drift = [WIND.drift.puff, WIND.drift.mote].map((kind) => ({ kind, ...createSandDrift(kind, groundBelow) }));
  const sound = createWindSound(audio);
  const root = new Group();
  root.add(ribbons.mesh, ...drift.map((one) => one.sprite));
  const wind = new Vector3(), moved = new Vector3(), before = new Vector3();
  let time = 0, open = 1, speed = 0;
  let isFirst = true;

  return {
    root,
    update(seconds: number, { eye, up, isUnderRock, isOnFoot, daylight }: Viewer): void {
      if (seconds <= 0) return;
      time += seconds;
      moved.subVectors(eye, before);
      before.copy(eye);
      // a jump of the viewer, as on respawn, is no movement
      if (isFirst || moved.length() > WIND.lostSpeed * seconds) moved.set(0, 0, 0);
      isFirst = false;
      const ease = 1 - Math.exp(-seconds / 0.2);
      speed += (moved.length() / seconds - speed) * ease;
      open += ((isUnderRock ? WIND.shelter : 1) - open) * (1 - Math.exp(-seconds / WIND.shelterSeconds));

      const gust = gustAt(time);
      const blowing = windSpeed(gust);
      windDirection(up, wind);
      const outside = isOnFoot ? open : 0;

      root.visible = isOnFoot;
      ribbons.update(seconds, eye, up, blowing, WIND.ribbonOpacity * (0.45 + 0.55 * gust) * outside, daylight);
      for (const { kind, update } of drift) update(seconds, eye, up, blowing, kind.opacity * (0.4 + 0.6 * gust) * outside, daylight);

      world.setHaze(1 + 1.6 * gust * gust * outside);
      const against = moved.lengthSq() > 0 ? -moved.dot(wind) / moved.length() : 0;
      sound.update(windLoudness(gust, speed, against, isOnFoot ? open : 0));
    },
  };
}
