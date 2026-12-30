import { Vector3 } from 'three/webgpu';
import { WIND } from '../shared/config';
import { clamp } from '../shared/math';

/** How hard it blows, 0..1: slow swells with quicker pushes on them, the same for the same time. */
export function gustAt(seconds: number): number {
  const swell = Math.sin(seconds * 0.23) + 0.6 * Math.sin(seconds * 0.61 + 1.7) + 0.3 * Math.sin(seconds * 1.53 + 4.2);
  return clamp(0.45 + swell * 0.33, 0, 1);
}

export const windSpeed = (gust: number): number => WIND.calm + (WIND.gust - WIND.calm) * gust;

/** how bright blown sand is at this daylight, 0..1: at night a little is still seen */
export const sandLight = (daylight: number): number => 0.15 + 0.85 * daylight;

const axis = new Vector3(...WIND.axis).normalize();

/** Direction of the wind where `up` points: level, around the planet. Calm at the two ends of the axis. */
export const windDirection = (up: Vector3, out: Vector3): Vector3 => out.crossVectors(axis, up).normalize();

/**
 * How loud the wind is to a soldier, both 0..1. Moving makes it louder whichever way, running against it a bit more.
 * `against` is the share of the own speed that goes into the wind.
 */
export function windLoudness(gust: number, speed: number, against: number, open: number): { rumble: number; hiss: number } {
  const moving = clamp(speed / WIND.fullSpeed, 0, 1) * (0.85 + 0.15 * clamp(against, 0, 1));
  return {
    rumble: clamp(0.35 + 0.25 * gust + 0.4 * moving, 0, 1) * open,
    hiss: clamp(0.05 + 0.4 * gust * gust + 0.55 * moving, 0, 1) * open,
  };
}
