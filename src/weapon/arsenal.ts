import { WEAPONS, type WeaponId } from '../shared/config';
import { createMagazines, reload, updateMagazines, type Magazines } from './magazines';

export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
/** seconds to lower one weapon and raise the next */
export const SWITCH_SECONDS = 0.45;

export interface Arsenal {
  current: WeaponId;
  /** the weapon in the hands; follows `current` halfway through a switch */
  shown: WeaponId;
  switching: number;
  magazines: Record<WeaponId, Magazines>;
}

export const createArsenal = (): Arsenal => ({
  current: WEAPON_IDS[0]!,
  shown: WEAPON_IDS[0]!,
  switching: 0,
  magazines: Object.fromEntries(WEAPON_IDS.map((id) => [id, createMagazines(WEAPONS[id])])) as Record<WeaponId, Magazines>,
});

export function selectWeapon(state: Arsenal, id: WeaponId): void {
  if (id === state.current) return;
  // a running reload is lost
  state.magazines[state.current].reloading = 0;
  state.current = id;
  state.switching = SWITCH_SECONDS;
}

/** next (1) or previous (-1) weapon */
export function cycleWeapon(state: Arsenal, step: number): void {
  const index = WEAPON_IDS.indexOf(state.current) + step + WEAPON_IDS.length;
  selectWeapon(state, WEAPON_IDS[index % WEAPON_IDS.length]!);
}

export const reloadWeapon = (state: Arsenal): void => {
  if (state.switching === 0) reload(state.magazines[state.current], WEAPONS[state.current]);
};

/** returns the rounds fired by the current weapon in this step */
export function updateArsenal(state: Arsenal, isTriggerHeld: boolean, seconds: number): number {
  state.switching = Math.max(0, state.switching - seconds);
  if (state.switching <= SWITCH_SECONDS / 2) state.shown = state.current;
  const isReady = state.switching === 0;
  const fired = updateMagazines(state.magazines[state.current], WEAPONS[state.current], isTriggerHeld && isReady, isReady ? seconds : 0);
  return fired;
}

/** 0 weapon up, 1 fully lowered */
export const switchLower = (state: Arsenal): number => 1 - Math.abs((state.switching / SWITCH_SECONDS) * 2 - 1);
