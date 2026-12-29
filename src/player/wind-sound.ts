import type { GameAudio, Voice } from '../audio/vendor/kit/engine.js';

const LOOPS = { rumble: ['windRumble', 0.45], hiss: ['windSand', 0.4] } as const;

/** What the storm sounds like to the soldier: a low rumble and a hiss of sand, mixed as it blows. */
export function createWindSound(audio: Pick<GameAudio, 'play'>) {
  const voices: Partial<Record<keyof typeof LOOPS, Voice | null>> = {};

  return {
    /** loudness of the two layers, 0..1 */
    update(loudness: Record<keyof typeof LOOPS, number>): void {
      for (const layer of ['rumble', 'hiss'] as const) {
        const [name, most] = LOOPS[layer];
        // asked again until it plays: the sounds are rendered while the game already runs
        const voice = (voices[layer] ??= audio.play(name, { volume: 0, loop: true }));
        // howls higher as it gets louder
        voice?.set({ volume: loudness[layer] * most, speed: 0.85 + 0.35 * loudness[layer] });
      }
    },
  };
}
