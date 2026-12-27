import { describe, expect, it } from 'vitest';
import { RIFLE } from '../shared/config';
import { createMagazines, reload, updateMagazines } from './magazines';

const run = (state: ReturnType<typeof createMagazines>, isHeld: boolean, seconds: number): number => {
  let fired = 0;
  for (let t = 0; t < seconds; t += 1 / 60) fired += updateMagazines(state, isHeld, 1 / 60);
  return fired;
};

describe('magazines', () => {
  it('fires at the set rate while the trigger is held', () => {
    expect(Math.abs(run(createMagazines(), true, 2) - 2 * RIFLE.roundsPerSecond)).toBeLessThanOrEqual(1);
  });

  it('reloads by itself once the loaded magazine is empty', () => {
    const state = createMagazines();
    state.loaded = 1;
    expect(run(state, true, 0.1)).toBe(1);
    expect(state.reloading).toBeGreaterThan(0);
    run(state, false, RIFLE.reloadSeconds);
    expect(state.loaded).toBe(RIFLE.roundsPerMagazine);
  });

  it('stops when all magazines are empty', () => {
    const state = createMagazines();
    expect(run(state, true, 120)).toBe(RIFLE.roundsPerMagazine * RIFLE.magazines);
    expect(state.loaded).toBe(0);
    expect(state.reloading).toBe(0);
  });

  it('reloads after the reload time and keeps the rest of the old magazine', () => {
    const state = createMagazines();
    state.loaded = 7;
    expect(reload(state)).toBe(true);
    expect(run(state, true, RIFLE.reloadSeconds / 2)).toBe(0);
    run(state, false, RIFLE.reloadSeconds);
    expect(state.loaded).toBe(RIFLE.roundsPerMagazine);
    expect(state.spares).toContain(7);
  });

  it('refuses to reload a full magazine or without ammunition', () => {
    const state = createMagazines();
    expect(reload(state)).toBe(false);
    state.loaded = 0;
    state.spares.fill(0);
    expect(reload(state)).toBe(false);
  });
});
