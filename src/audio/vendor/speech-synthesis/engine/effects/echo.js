// The echo effect: the voice comes back from the walls of a canyon, each time weaker and duller.
import { createFilter, addTail, limitPeak } from './dsp.js';

const WALL_CUT = 2500; // Hz: what a rock wall throws back

export const echo = {
  settings: [
    { key: 'distance', min: 0.1, max: 0.8, step: 0.05, value: 0.35 }, // seconds until the echo returns
    { key: 'repeats', min: 1, max: 6, step: 1, value: 3 },
    { key: 'level', min: 0, max: 1, step: 0.1, value: 0.5 },
  ],
  apply(input, sampleRate, { distance, repeats, level }) {
    const shift = Math.round(distance * sampleRate);
    const samples = addTail(input, (shift * repeats) / sampleRate, sampleRate);
    let bounce = Float32Array.from(input);
    for (let n = 1, gain = level; n <= repeats; n++, gain *= 0.6) {
      const wall = createFilter('lowpass', WALL_CUT, sampleRate);
      bounce = bounce.map(wall);
      for (let i = 0; i < bounce.length; i++) samples[i + n * shift] += bounce[i] * gain;
    }
    return { samples: limitPeak(samples), delay: 0 };
  },
};
