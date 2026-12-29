import { Group, Vector3, type Quaternion } from 'three/webgpu';
import type { Audio } from '../audio/game-audio';
import type { ScreenDust } from '../hud/screen-dust';
import { createWindSound } from '../player/wind-sound';
import { WIND } from '../shared/config';
import { DUST_SAND } from '../world/dust';
import { createSandStreaks } from '../world/sand-streaks';
import { gustAt, windDirection, windLoudness, windSpeed } from '../world/wind';
import type { PlanetWorld } from './planet-world';

interface Viewer {
  eye: Vector3;
  look: Quaternion;
  yaw: number;
  pitch: number;
  up: Vector3;
  isUnderRock: boolean;
  isOnFoot: boolean;
  daylight: number;
}

/** The storm around the soldier: one gust drives the sand in the air, the visor, the haze and the sound. */
export function createStorm(world: Pick<PlanetWorld, 'setHaze'>, screenDust: ScreenDust, audio: Audio) {
  const streaks = createSandStreaks();
  const sound = createWindSound(audio);
  const root = new Group();
  root.add(streaks.mesh);
  const wind = new Vector3(), moved = new Vector3(), right = new Vector3(), before = new Vector3();
  const tint = DUST_SAND.clone();
  let time = 0, open = 1, speed = 0, slide = 0;
  let isFirst = true;

  return {
    root,
    update(seconds: number, { eye, look, yaw, pitch, up, isUnderRock, isOnFoot, daylight }: Viewer): void {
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
      streaks.update(eye, wind, up, moved, blowing * seconds, WIND.streakOpacity * (0.45 + 0.55 * gust) * outside, daylight);

      // the veil slides the way the wind crosses the view, and stays in the world while looking around
      right.set(1, 0, 0).applyQuaternion(look);
      slide = (slide + (wind.dot(right) * blowing + 1.5) * seconds * 0.03) % 100;
      tint.copy(DUST_SAND).multiplyScalar(0.15 + 0.85 * daylight);
      screenDust.storm(WIND.veil * gust * gust * outside, yaw * 0.6 - slide, -pitch * 0.5, tint);

      world.setHaze(1 + 1.6 * gust * gust * outside);
      const against = moved.lengthSq() > 0 ? -moved.dot(wind) / moved.length() : 0;
      sound.update(windLoudness(gust, speed, against, isOnFoot ? open : 0));
    },
  };
}
