// The helmet effect: the voice heard from inside a closed helmet (dull, boxy, very short reflections).
import { createFilter, measureRms, addTail, limitPeak } from './dsp.js';

const CUT = { open: 8000, closed: 2200 }; // Hz lowpass at muffle 0 and 1
const BOX = { freq: 700, q: 1.6, level: 0.8 }; // the resonance of the shell
const REFLECTIONS = [[0.0021, 0.6], [0.0034, -0.45], [0.0053, 0.35], [0.0081, -0.2]]; // [seconds, gain]
const TAIL_SECONDS = 0.05;

export const helmet = {
  settings: [
    { key: 'muffle', min: 0, max: 1, step: 0.1, value: 0.4 },
    { key: 'closeness', min: 0, max: 1, step: 0.1, value: 0.6 },
  ],
  apply(input, sampleRate, { muffle, closeness }) {
    const samples = addTail(input, TAIL_SECONDS, sampleRate), dry = samples.slice();
    const cut = CUT.open * (CUT.closed / CUT.open) ** muffle;
    const box = createFilter('bandpass', BOX.freq, sampleRate, BOX.q), lowpass = createFilter('lowpass', cut, sampleRate);
    for (const [seconds, gain] of REFLECTIONS) {
      const shift = Math.round(seconds * sampleRate);
      for (let i = shift; i < samples.length; i++) samples[i] += dry[i - shift] * gain * closeness;
    }
    for (let i = 0; i < samples.length; i++) samples[i] = lowpass(samples[i] + box(samples[i]) * BOX.level * closeness);
    const level = measureRms(samples);
    if (level) for (let i = 0, gain = measureRms(dry) / level; i < samples.length; i++) samples[i] *= gain;
    return { samples: limitPeak(samples), delay: 0 };
  },
};
