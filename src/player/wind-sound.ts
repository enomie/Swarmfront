import type { GameAudio, Voice } from '../audio/vendor/kit/engine.js';

/** by layer: the sound, how loud it gets, and which loudness of the wind it follows */
const LOOPS = { rumble: ['windRumble', 0.41, 'rumble'], hiss: ['windSand', 0.36, 'hiss'], grit: ['windGrit', 0.16, 'hiss'] } as const;

/** What the storm sounds like to the soldier: a low rumble, a hiss of sand and the ticking of grains, mixed as it blows. */
export function createWindSound(audio: Pick<GameAudio, 'play'>) {
  const voices: Partial<Record<keyof typeof LOOPS, Voice | null>> = {};

  return {
    /** loudness of rumble and hiss, 0..1; the grains go with the hiss */
    update(loudness: Record<'rumble' | 'hiss', number>): void {
      for (const layer of ['rumble', 'hiss', 'grit'] as const) {
        const [name, most, follows] = LOOPS[layer];
        // asked again until it plays: the sounds are rendered while the game already runs
        const voice = (voices[layer] ??= audio.play(name, { volume: 0, loop: true }));
        // howls higher as it gets louder
        voice?.set({ volume: loudness[follows] * most, speed: 0.85 + 0.35 * loudness[follows] });
      }
    },
  };
}
