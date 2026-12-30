import type { WeaponSpec } from '../shared/config';

/** Ammunition of one weapon. Magazines keep what is left in them. */
export interface Magazines {
  loaded: number;
  spares: number[];
  /** seconds left of a running reload, 0 otherwise */
  reloading: number;
  /** seconds until the next round can leave */
  cooldown: number;
  wasTriggerHeld: boolean;
}

export const createMagazines = (spec: WeaponSpec): Magazines => ({
  loaded: spec.roundsPerMagazine,
  spares: Array.from({ length: spec.magazines - 1 }, () => spec.roundsPerMagazine),
  reloading: 0,
  cooldown: 0,
  wasTriggerHeld: false,
});

export const isOutOfAmmo = ({ loaded, spares }: Magazines): boolean => loaded === 0 && spares.every((rounds) => rounds === 0);

/** Starts a reload if a spare holds more than the loaded magazine. */
export function reload(state: Magazines, spec: WeaponSpec): boolean {
  if (state.reloading > 0 || !state.spares.some((rounds) => rounds > state.loaded)) return false;
  state.reloading = spec.reloadSeconds;
  return true;
}

/** Advances time; returns how many rounds were fired in this step. */
export function updateMagazines(state: Magazines, spec: WeaponSpec, isTriggerHeld: boolean, seconds: number): number {
  const isPulled = isTriggerHeld && (spec.isAutomatic || !state.wasTriggerHeld);
  state.wasTriggerHeld = isTriggerHeld;
  if (state.reloading > 0) {
    state.reloading = Math.max(0, state.reloading - seconds);
    if (state.reloading === 0) {
      const best = state.spares.indexOf(Math.max(...state.spares));
      const fresh = state.spares[best]!;
      state.spares[best] = state.loaded;
      state.loaded = fresh;
    }
    return 0;
  }
  state.cooldown -= seconds;
  let fired = 0;
  while (isPulled && state.cooldown <= 0 && state.loaded > 0) {
    state.loaded--;
    fired++;
    state.cooldown += 1 / spec.roundsPerSecond;
    if (!spec.isAutomatic) break;
  }
  state.cooldown = Math.max(0, state.cooldown);
  if (state.loaded === 0) reload(state, spec);
  return fired;
}
