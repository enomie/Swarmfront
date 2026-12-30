import type { Audio } from '../audio/game-audio';
import { EVENT_GRUNTS } from '../audio/grunts.js';
import { pickTake, TAKES } from '../audio/sounds';
import { createPlayerVoice, type VoiceEvent } from '../audio/vendor/kit/player-voice.js';
import { SOLDIER_VOICE, type WeaponId } from '../shared/config';
import type { SurfaceKind } from '../world/surface';
import { reloadCues } from './reload-motion';

/** What the own soldier makes heard: footfalls, shots and the change of a magazine. */
export function createSoldierSounds(audio: Audio) {
  let wasReloading: WeaponId | null = null;
  let heardUpTo = -1;
  const voice = createPlayerVoice(audio, { grunts: EVENT_GRUNTS, voice: SOLDIER_VOICE });
  voice.prepare().catch((error: unknown) => console.warn('[audio]', error));
  return {
    /** a grunt for what the soldier just did */
    grunt(event: VoiceEvent | null): void {
      if (event) voice.say(event);
    },
    footfall(kind: 'step' | 'land', ground: SurfaceKind): void {
      const material = ground === 'sand' ? 'Sand' : 'Rock';
      const name = kind === 'land' ? `land${material}` : pickTake(TAKES[`step${material}`]);
      audio.play(name, { volume: kind === 'land' ? 1 : 0.5, speed: 0.93 + Math.random() * 0.14 });
    },
    /** the own weapon is right at the ears */
    shot(weapon: WeaponId): void {
      const name = weapon === 'rifle' ? pickTake(TAKES.rifle) : weapon;
      audio.play(name, { volume: 0.7, speed: 0.96 + Math.random() * 0.08 });
    },
    /** `reloading` is the weapon being reloaded, `at` how far along the change of its magazine is, in 0..1 */
    reload(reloading: WeaponId | null, at: number): void {
      if (reloading !== wasReloading) heardUpTo = -1;
      wasReloading = reloading;
      if (!reloading) return;
      for (const cue of reloadCues(heardUpTo, at)) audio.play(cue.sound, { volume: cue.volume, speed: cue.speed });
      heardUpTo = at;
    },
  };
}
