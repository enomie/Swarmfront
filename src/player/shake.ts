/** how far an explosion is felt, in meters */
const REACH = 40;
const SECONDS = 0.9;

export interface Shake {
  age: number;
  strength: number;
}

export const createShake = (): Shake => ({ age: SECONDS, strength: 0 });

/** A blast at `distance`; a weaker one does not replace a running stronger one. */
export function startShake(state: Shake, distance: number): void {
  const strength = Math.max(0, 1 - distance / REACH) ** 1.5;
  if (strength <= state.strength * Math.max(0, 1 - state.age / SECONDS)) return;
  state.strength = strength;
  state.age = 0;
}

/** advances time and returns the offsets of the view in radians */
export function updateShake(state: Shake, seconds: number): { pitch: number; yaw: number; roll: number } {
  state.age += seconds;
  const left = Math.max(0, 1 - state.age / SECONDS) ** 2 * state.strength;
  return {
    pitch: Math.sin(state.age * 47) * 0.05 * left,
    yaw: Math.sin(state.age * 31) * 0.028 * left,
    roll: Math.sin(state.age * 39) * 0.06 * left,
  };
}
