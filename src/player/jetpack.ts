import { JETPACK } from '../shared/config';
import { clamp } from '../shared/math';

export interface Jetpack {
  /** 0 empty, 1 full */
  fuel: number;
  /** how long the jump key has been held */
  held: number;
  isThrusting: boolean;
  /** ran empty while the key was held; it has to be released first */
  isSpent: boolean;
}

export const createJetpack = (): Jetpack => ({ fuel: 1, held: 0, isThrusting: false, isSpent: false });

/** A short press only jumps; holding the key longer burns fuel. Fuel returns while not thrusting. */
export function updateJetpack(state: Jetpack, isKeyHeld: boolean, seconds: number): void {
  state.held = isKeyHeld ? state.held + seconds : 0;
  if (!isKeyHeld) state.isSpent = false;
  state.isThrusting = !state.isSpent && state.held > JETPACK.delaySeconds && state.fuel > 0;
  const change = state.isThrusting ? -seconds / JETPACK.burnSeconds : seconds / JETPACK.rechargeSeconds;
  state.fuel = clamp(state.fuel + change, 0, 1);
  if (state.isThrusting && state.fuel === 0) state.isSpent = true;
}
