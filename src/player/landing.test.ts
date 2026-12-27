import { describe, expect, it } from 'vitest';
import { LANDING } from '../shared/config';
import { createLanding, land, landingPose, updateLanding } from './landing';

describe('landing', () => {
  it('ignores tiny steps', () => {
    const state = createLanding();
    land(state, LANDING.soft / 2);
    expect(landingPose(state).drop).toBe(0);
  });

  it('only dips after a normal jump', () => {
    const state = createLanding();
    land(state, 6);
    updateLanding(state, LANDING.dipSeconds * 0.3);
    expect(state.isDown).toBe(false);
    expect(landingPose(state).drop).toBeGreaterThan(0);
  });

  it('knocks the soldier down after a high fall, until they got up', () => {
    const state = createLanding();
    land(state, LANDING.hard + 1);
    updateLanding(state, LANDING.downSeconds / 2);
    expect(state.isDown).toBe(true);
    updateLanding(state, LANDING.downSeconds / 2);
    expect(state.isDown).toBe(false);
    expect(landingPose(state).drop).toBeCloseTo(0);
  });

  it('shakes back and forth when the body hits the ground', () => {
    const state = createLanding();
    land(state, LANDING.hard);
    const rolls: number[] = [];
    for (let i = 0; i < 40; i++) {
      updateLanding(state, 0.02);
      if (state.time > 0.3) rolls.push(landingPose(state).roll);
    }
    const turns = rolls.filter((roll, i) => i > 1 && (roll - rolls[i - 1]!) * (rolls[i - 1]! - rolls[i - 2]!) < 0);
    expect(turns.length).toBeGreaterThanOrEqual(3);
  });
});
