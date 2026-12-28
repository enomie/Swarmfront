// The reverb effect: a room or hall, from parallel feedback delays followed by two all-pass stages.
import { createFilter, addTail, limitPeak } from './dsp.js';

const COMBS = [0.0297, 0.0371, 0.0411, 0.0437]; // seconds
const ALLPASSES = [0.005, 0.0017]; // seconds
const ALLPASS_GAIN = 0.7;
const DECAY = { small: 0.3, large: 2.8 }; // seconds to fade away at size 0 and 1
const DAMPING_CUT = 4000; // Hz

export const reverb = {
  settings: [
    { key: 'size', min: 0, max: 1, step: 0.1, value: 0.5 },
    { key: 'level', min: 0, max: 1, step: 0.1, value: 0.4 },
  ],
  apply(input, sampleRate, { size, level }) {
    const decay = DECAY.small + (DECAY.large - DECAY.small) * size;
    const samples = addTail(input, decay, sampleRate), wet = new Float32Array(samples.length);
    for (const seconds of COMBS) {
      const length = Math.round(seconds * sampleRate), line = new Float32Array(length);
      const feedback = 10 ** ((-3 * seconds) / decay), damp = createFilter('lowpass', DAMPING_CUT, sampleRate, 0.5);
      for (let i = 0; i < samples.length; i++) {
        const out = line[i % length];
        line[i % length] = samples[i] + damp(out) * feedback;
        wet[i] += out / COMBS.length;
      }
    }
    for (const seconds of ALLPASSES) {
      const length = Math.round(seconds * sampleRate), line = new Float32Array(length);
      for (let i = 0; i < wet.length; i++) {
        const delayed = line[i % length], x = wet[i] + delayed * ALLPASS_GAIN;
        line[i % length] = x;
        wet[i] = delayed - x * ALLPASS_GAIN;
      }
    }
    for (let i = 0; i < samples.length; i++) samples[i] += wet[i] * level * 1.5;
    return { samples: limitPeak(samples), delay: 0 };
  },
};
