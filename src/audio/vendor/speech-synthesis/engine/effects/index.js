// All effects of the voice. A new effect is one file, added to this list (UI texts in locales/: effects.<name>.*).
import { radio } from './radio.js';
import { helmet } from './helmet.js';
import { echo } from './echo.js';
import { reverb } from './reverb.js';

export const EFFECTS = { radio, helmet, echo, reverb };

/**
 * effect: { name, ...settings }; missing settings take their default. No name (or an unknown one) = the voice as it is.
 * Returns { samples, delay }.
 */
export function applyEffect(input, sampleRate, effect, random = Math.random) {
  const found = effect && EFFECTS[effect.name];
  if (!found) return { samples: input, delay: 0 };
  const settings = Object.fromEntries(found.settings.map(({ key, value }) => [key, effect[key] ?? value]));
  return found.apply(input, sampleRate, settings, random);
}
