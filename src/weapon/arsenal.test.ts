import { describe, expect, it } from 'vitest';
import { WEAPONS } from '../shared/config';
import { createArsenal, cycleWeapon, selectWeapon, SWITCH_SECONDS, updateArsenal } from './arsenal';

describe('arsenal', () => {
  it('cycles through all weapons and wraps around', () => {
    const state = createArsenal();
    cycleWeapon(state, -1);
    expect(state.current).toBe('pistol');
    cycleWeapon(state, -1);
    expect(state.current).toBe('launcher');
    cycleWeapon(state, 1);
    expect(state.current).toBe('pistol');
  });

  it('does not fire while switching', () => {
    const state = createArsenal();
    selectWeapon(state, 'pistol');
    expect(updateArsenal(state, true, SWITCH_SECONDS / 2)).toBe(0);
    updateArsenal(state, false, SWITCH_SECONDS);
    expect(updateArsenal(state, true, 0.01)).toBe(1);
  });

  it('keeps the ammunition of each weapon apart', () => {
    const state = createArsenal();
    updateArsenal(state, true, 0.01);
    expect(state.magazines.rifle.loaded).toBe(WEAPONS.rifle.roundsPerMagazine - 1);
    expect(state.magazines.pistol.loaded).toBe(WEAPONS.pistol.roundsPerMagazine);
  });
});
