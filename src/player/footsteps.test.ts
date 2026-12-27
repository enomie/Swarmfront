import { describe, expect, it } from 'vitest';
import { createFootsteps, updateFootsteps } from './footsteps';

const run = (state: ReturnType<typeof createFootsteps>, speed: number, isGrounded: boolean, seconds: number): string[] => {
  const heard: string[] = [];
  for (let t = 0; t < seconds; t += 0.02) {
    const sound = updateFootsteps(state, speed, isGrounded, 0.02);
    if (sound) heard.push(sound);
  }
  return heard;
};

describe('footsteps', () => {
  it('steps while walking, faster when running', () => {
    const walking = run(createFootsteps(), 4, true, 3).length;
    expect(walking).toBeGreaterThan(3);
    expect(run(createFootsteps(), 8, true, 3).length).toBeGreaterThan(walking);
  });
  it('puts a foot down where the weapon bob is lowest', () => {
    const state = createFootsteps();
    for (let i = 0; i < 400; i++) {
      // a step is heard in the frame in which the gait passes a multiple of half a turn
      if (updateFootsteps(state, 4, true, 0.01) === 'step') expect(state.gait % Math.PI).toBeLessThan(0.07);
    }
  });
  it('is silent while standing or in the air', () => {
    expect(run(createFootsteps(), 0, true, 2)).toEqual([]);
    expect(run(createFootsteps(), 6, false, 2)).toEqual([]);
  });
  it('lands once after a jump', () => {
    const state = createFootsteps();
    run(state, 0, false, 0.6);
    expect(run(state, 0, true, 1)).toEqual(['land']);
  });
  it('ignores a flicker of ground contact', () => {
    const state = createFootsteps();
    run(state, 0, false, 0.05);
    expect(run(state, 0, true, 0.5)).toEqual([]);
  });
});
