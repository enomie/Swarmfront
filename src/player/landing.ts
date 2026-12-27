import { LANDING } from '../shared/config';

export interface Landing {
  /** seconds since touching down */
  time: number;
  /** 0..1 depth of a soft landing */
  strength: number;
  /** true while knocked down and getting up */
  isDown: boolean;
}

/** Offsets of the view; all 0 while standing. */
export interface LandingPose {
  /** eyes below their normal height in meters */
  drop: number;
  pitch: number;
  roll: number;
  /** 0..1, how far the weapon is lowered */
  lower: number;
}

export const createLanding = (): Landing => ({ time: Infinity, strength: 0, isDown: false });

/** `speed` is the downward speed at the moment of touching the ground */
export function land(state: Landing, speed: number): void {
  if (speed < LANDING.soft || state.isDown) return;
  state.time = 0;
  state.isDown = speed >= LANDING.hard;
  state.strength = Math.min(1, speed / LANDING.hard);
}

export function updateLanding(state: Landing, seconds: number): void {
  state.time += seconds;
  if (state.isDown && state.time >= LANDING.downSeconds) {
    state.isDown = false;
    state.strength = 0;
  }
}

const smooth = (from: number, to: number, value: number): number => {
  const k = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return k * k * (3 - 2 * k);
};

/** damped swing that starts at `from` seconds */
const swing = (time: number, from: number): number => {
  const t = time - from;
  return t < 0 ? 0 : Math.exp(-5.5 * t) * Math.sin(t * 28);
};

export function landingPose(state: Landing): LandingPose {
  if (state.isDown) {
    const t = state.time;
    // slams down fast, lies still, gets up in two pushes
    const fallen = smooth(0, 0.28, t) - 0.45 * smooth(1.4, 2, t) - 0.55 * smooth(2.25, LANDING.downSeconds, t);
    // the feet hit first, then the body
    const hit = swing(t, 0) * 0.45 + swing(t, 0.26);
    return {
      drop: 1.25 * fallen + 0.16 * hit,
      pitch: -0.35 * fallen - 0.1 * hit,
      roll: 0.55 * fallen + 0.13 * hit,
      lower: fallen,
    };
  }
  const k = state.time / LANDING.dipSeconds;
  if (k >= 1) return { drop: 0, pitch: 0, roll: 0, lower: 0 };
  // quick knee bend, slower recovery
  const bend = (k < 0.3 ? Math.sin((k / 0.3) * (Math.PI / 2)) : 1 - smooth(0.3, 1, k)) * state.strength;
  return { drop: 0.45 * bend, pitch: -0.09 * bend, roll: 0, lower: 0.3 * bend };
}
