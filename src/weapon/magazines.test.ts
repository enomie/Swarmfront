import { describe, expect, it } from 'vitest';
import { WEAPONS } from '../shared/config';
import { createMagazines, reload, updateMagazines } from './magazines';

const run = (state: ReturnType<typeof createMagazines>, isHeld: boolean, seconds: number): number => {
  let fired = 0;
  for (let t = 0; t < seconds; t += 1 / 60) fired += updateMagazines(state, WEAPONS.rifle, isHeld, 1 / 60);
  return fired;
};

describe('magazines', () => {
  it('fires at the set rate while the trigger is held', () => {
    expect(Math.abs(run(createMagazines(WEAPONS.rifle), true, 2) - 2 * WEAPONS.rifle.roundsPerSecond)).toBeLessThanOrEqual(1);
  });

  it('reloads by itself once the loaded magazine is empty', () => {
    const state = createMagazines(WEAPONS.rifle);
    state.loaded = 1;
    expect(run(state, true, 0.1)).toBe(1);
    expect(state.reloading).toBeGreaterThan(0);
    run(state, false, WEAPONS.rifle.reloadSeconds);
    expect(state.loaded).toBe(WEAPONS.rifle.roundsPerMagazine);
  });

  it('stops when all magazines are empty', () => {
    const state = createMagazines(WEAPONS.rifle);
    expect(run(state, true, 120)).toBe(WEAPONS.rifle.roundsPerMagazine * WEAPONS.rifle.magazines);
    expect(state.loaded).toBe(0);
    expect(state.reloading).toBe(0);
  });

  it('reloads after the reload time and keeps the rest of the old magazine', () => {
    const state = createMagazines(WEAPONS.rifle);
    state.loaded = 7;
    expect(reload(state, WEAPONS.rifle)).toBe(true);
    expect(run(state, true, WEAPONS.rifle.reloadSeconds / 2)).toBe(0);
    run(state, false, WEAPONS.rifle.reloadSeconds);
    expect(state.loaded).toBe(WEAPONS.rifle.roundsPerMagazine);
    expect(state.spares).toContain(7);
  });

  it('refuses to reload a full magazine or without ammunition', () => {
    const state = createMagazines(WEAPONS.rifle);
    expect(reload(state, WEAPONS.rifle)).toBe(false);
    state.loaded = 0;
    state.spares.fill(0);
    expect(reload(state, WEAPONS.rifle)).toBe(false);
  });

  it('fires a pistol once per press', () => {
    const state = createMagazines(WEAPONS.pistol);
    let fired = 0;
    for (let i = 0; i < 120; i++) fired += updateMagazines(state, WEAPONS.pistol, true, 1 / 60);
    expect(fired).toBe(1);
  });
});
