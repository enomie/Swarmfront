import type { GameAudio, Voice } from '../audio/vendor/kit/engine.js';
import { JETPACK } from '../shared/config';
import type { Jetpack } from './jetpack';

type Phase = 'off' | 'thrust' | 'sputter';

const LOOPS = { thrust: 'jetpackThrust', sputter: 'jetpackSputter' } as const;

/** What the own jetpack sounds like: ignition, thrust, sputtering near empty, cut-out. */
export function createJetpackSound(audio: Pick<GameAudio, 'play'>) {
  let phase: Phase = 'off';
  let loop: Voice | null = null;

  return {
    update(jetpack: Jetpack, isAudible = true): void {
      const next: Phase = !isAudible || !jetpack.isThrusting ? 'off'
        : jetpack.fuel * JETPACK.burnSeconds > JETPACK.sputterSeconds ? 'thrust' : 'sputter';
      if (next !== phase) {
        loop?.stop(JETPACK.soundFadeSeconds);
        loop = null;
        if (phase === 'off') audio.play('jetpackIgnite', { volume: 0.7 });
        if (next === 'off') audio.play('jetpackCutout', { volume: 0.6 });
        phase = next;
      }
      // asked again until it plays: the sounds are rendered while the game already runs
      if (phase !== 'off') loop ??= audio.play(LOOPS[phase], { volume: 0.55, loop: true, fade: JETPACK.soundFadeSeconds });
    },
  };
}
