import type { Audio } from '../audio/game-audio';
import type { WeaponId } from '../shared/config';
import type { SurfaceKind } from '../world/surface';

/** What the own soldier makes heard: footfalls, shots and the change of a magazine. */
export function createSoldierSounds(audio: Audio) {
  let wasReloading: WeaponId | null = null;
  return {
    footfall(kind: 'step' | 'land', ground: SurfaceKind): void {
      const material = ground === 'sand' ? 'Sand' : 'Rock';
      const name = kind === 'land' ? `land${material}` : `step${material}${1 + Math.floor(Math.random() * 3)}`;
      audio.play(name, { volume: kind === 'land' ? 1 : 0.5, speed: 0.93 + Math.random() * 0.14 });
    },
    /** the own weapon is right at the ears */
    shot(weapon: WeaponId): void {
      audio.play(weapon, { volume: 0.7, speed: 0.96 + Math.random() * 0.08 });
    },
    /** `reloading` is the weapon being reloaded; one click for the magazine out, one for the new one in */
    reload(reloading: WeaponId | null): void {
      if (reloading !== wasReloading) audio.play('reload', { volume: 0.6 });
      wasReloading = reloading;
    },
  };
}
