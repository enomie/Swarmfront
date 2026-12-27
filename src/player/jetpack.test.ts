import { describe, expect, it } from 'vitest';
import { JETPACK } from '../shared/config';
import { createJetpack, updateJetpack, type Jetpack } from './jetpack';

/** returns the seconds of thrust */
const run = (state: Jetpack, isHeld: boolean, seconds: number): number => {
  let thrust = 0;
  for (let i = 0; i < Math.round(seconds * 100); i++) {
    updateJetpack(state, isHeld, 0.01);
    if (state.isThrusting) thrust += 0.01;
  }
  return thrust;
};

describe('jetpack', () => {
  it('stays off for a short press', () => {
    expect(run(createJetpack(), true, JETPACK.delaySeconds / 2)).toBe(0);
  });

  it('lasts as long as its fuel', () => {
    const state = createJetpack();
    const thrust = run(state, true, JETPACK.burnSeconds + JETPACK.delaySeconds);
    expect(thrust).toBeCloseTo(JETPACK.burnSeconds, 1);
  });

  it('is full again after the recharge time', () => {
    const state = createJetpack();
    state.fuel = 0;
    run(state, false, JETPACK.rechargeSeconds / 2);
    expect(state.fuel).toBeCloseTo(0.5);
    run(state, false, JETPACK.rechargeSeconds / 2);
    expect(state.fuel).toBeCloseTo(1);
  });

  it('stays off after running empty until the key is pressed again', () => {
    const state = createJetpack();
    run(state, true, JETPACK.burnSeconds + 1);
    expect(run(state, true, 3)).toBe(0);
    run(state, false, 0.1);
    expect(run(state, true, 1)).toBeGreaterThan(0);
  });
});
