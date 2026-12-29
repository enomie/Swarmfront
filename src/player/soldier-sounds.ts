import type { Audio } from '../audio/game-audio';
import { EVENT_GRUNTS } from '../audio/grunts.js';
import { createPlayerVoice, type VoiceEvent } from '../audio/vendor/kit/player-voice.js';
import { SOLDIER_VOICE, type WeaponId } from '../shared/config';
import type { SurfaceKind } from '../world/surface';

/** What the own soldier makes heard: footfalls, shots and the change of a magazine. */
export function createSoldierSounds(audio: Audio) {
  let wasReloading: WeaponId | null = null;
  const voice = createPlayerVoice(audio, { grunts: EVENT_GRUNTS, voice: SOLDIER_VOICE });
  voice.prepare().catch((error: unknown) => console.warn('[audio]', error));
  return {
    /** a grunt for what the soldier just did */
    grunt(event: VoiceEvent | null): void {
      if (event) voice.say(event);
    },
    footfall(kind: 'step' | 'land', ground: SurfaceKind): void {
      const material = ground === 'sand' ? 'Sand' : 'Rock';
      const name = kind === 'land' ? `land${material}` : `step${material}${1 + Math.floor(Math.random() * 3)}`;
      audio.play(name, { volume: kind === 'land' ? 1 : 0.5, speed: 0.93 + Math.random() * 0.14 });
    },
    /** the own weapon is right at the ears */
    shot(weapon: WeaponId): void {
      const name = weapon === 'rifle' ? `rifle${1 + Math.floor(Math.random() * 3)}` : weapon;
      audio.play(name, { volume: 0.7, speed: 0.96 + Math.random() * 0.08 });
    },
    /** `reloading` is the weapon being reloaded; one click for the magazine out, one for the new one in */
    reload(reloading: WeaponId | null): void {
      if (reloading !== wasReloading) audio.play('reload', { volume: 0.6 });
      wasReloading = reloading;
    },
  };
}
