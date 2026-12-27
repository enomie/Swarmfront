import { JETPACK } from '../shared/config';

export interface Jetpack {
  /** 0 empty, 1 full */
  fuel: number;
  /** how long the jump key has been held */
  held: number;
  isThrusting: boolean;
}

export const createJetpack = (): Jetpack => ({ fuel: 1, held: 0, isThrusting: false });

/** A short press only jumps; holding the key longer burns fuel. Fuel returns while not thrusting. */
export function updateJetpack(state: Jetpack, isKeyHeld: boolean, seconds: number): void {
  state.held = isKeyHeld ? state.held + seconds : 0;
  state.isThrusting = state.held > JETPACK.delaySeconds && state.fuel > 0;
  const change = state.isThrusting ? -seconds / JETPACK.burnSeconds : seconds / JETPACK.rechargeSeconds;
  state.fuel = Math.min(1, Math.max(0, state.fuel + change));
}
