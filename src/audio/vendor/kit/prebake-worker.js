// Renders the sound list of a game off the main thread, one sound after the other.
// Imports from the copied sources: this file only runs inside a game (src/audio/vendor/kit/).
import { battleSound } from '../beat-studio/audio/battle.js';
import { SYNTH_PRESETS } from '../beat-studio/audio/presets.js';
import { Synth } from '../beat-studio/synth2/dsp.js';
import { createVoice } from '../speech-synthesis/engine/voice.js';
import { renderGrunt, renderLayers, renderPreset } from './render.js';

const voice = createVoice(null); // rendering needs no audio environment

onmessage = ({ data: { sounds, rate } }) => {
  for (const [name, entry] of Object.entries(sounds)) {
    try {
      let result;
      if (entry.grunt) result = renderGrunt(voice, entry, rate);
      else if (entry.battle) {
        const sound = battleSound(entry.battle);
        if (!sound) throw new Error(`unknown battle sound "${entry.battle}"`);
        result = renderLayers(Synth, sound, rate);
      } else {
        const preset = SYNTH_PRESETS.find((p) => p.id === entry.preset);
        if (!preset) throw new Error(`unknown preset "${entry.preset}"`);
        result = renderPreset(Synth, preset, entry, rate);
      }
      if (!result) throw new Error('nothing to render');
      postMessage({ name, ...result }, result.channels.map((c) => c.buffer));
    } catch (error) {
      postMessage({ name, error: String(error) });
    }
  }
  postMessage({ isDone: true });
};
