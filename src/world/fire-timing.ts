import { clamp } from '../shared/math';

/** seconds until the fireball has burnt out */
export const FIREBALL_SECONDS = 0.4;

/** 0..1: shoots out at once, then keeps swelling slowly */
export const swell = (progress: number): number => {
  const t = clamp(progress, 0, 1);
  return 0.8 * (1 - (1 - t) ** 6) + 0.2 * t;
};

/** brightness of the light of an explosion: a sharp flash, then flickering embers */
export const blastGlow = (seconds: number): number => {
  if (seconds >= FIREBALL_SECONDS) return 0;
  const left = 1 - seconds / FIREBALL_SECONDS;
  return left ** 3 * (0.85 + 0.15 * Math.sin(seconds * 70));
};
