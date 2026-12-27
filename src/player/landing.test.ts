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
});
