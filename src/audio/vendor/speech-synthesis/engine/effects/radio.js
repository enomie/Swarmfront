// The radio effect: a finished render sounds as if sent over a two-way radio.
import { createFilter, measureRms, MAX_PEAK } from './dsp.js';

const LOW_CUT = 300; // Hz
const HIGH_CUT = { narrow: 2600, open: 6000 }; // Hz at clarity 0 and 1
const DRIVE = 4; // how hard the signal is clipped at distortion 1
const LEVEL = 0.13; // loudness (RMS) of the sent voice, so that all messages are equally loud
const HISS = 0.03; // constant noise under the voice at noise 1
const CLICK = { seconds: 0.05, level: 0.2 };
const SQUELCH = { seconds: 0.14, level: 0.12 };

function createBand(high, sampleRate) {
  const filters = [['highpass', LOW_CUT], ['highpass', LOW_CUT], ['lowpass', high], ['lowpass', high]]
    .map(([type, freq]) => createFilter(type, freq, sampleRate));
  return (x) => filters.reduce((y, filter) => filter(y), x);
}

export const radio = {
  settings: [
    { key: 'clarity', min: 0, max: 1, step: 0.1, value: 0.6 },
    { key: 'distortion', min: 0, max: 1, step: 0.1, value: 0.3 },
    { key: 'noise', min: 0, max: 1, step: 0.1, value: 0.3 },
  ],
  /** delay = seconds the voice now starts later (the click). */
  apply(input, sampleRate, { clarity, distortion, noise }, random) {
    const high = HIGH_CUT.narrow + (HIGH_CUT.open - HIGH_CUT.narrow) * clarity;
    const lead = Math.round(CLICK.seconds * sampleRate), tail = Math.round(SQUELCH.seconds * sampleRate);
    const samples = new Float32Array(lead + input.length + tail);
    const voiceBand = createBand(high, sampleRate), noiseBand = createBand(high, sampleRate);
    const gain = LEVEL / (measureRms(input) || 1), drive = DRIVE * distortion;
    const voice = samples.subarray(lead, lead + input.length);
    for (let i = 0; i < input.length; i++) {
      const x = voiceBand(input[i]) * gain;
      voice[i] = drive ? Math.tanh(x * drive) / drive : x;
    }
    const level = measureRms(voice);
    if (level) for (let i = 0; i < voice.length; i++) voice[i] *= LEVEL / level;
    for (let i = 0; i < samples.length; i++) {
      let amount = HISS * noise;
      if (i < lead) amount += CLICK.level * (1 - i / lead) ** 3;
      if (i >= lead + input.length) amount += SQUELCH.level * Math.min(1, (samples.length - i) / (tail * 0.3));
      samples[i] = Math.max(-MAX_PEAK, Math.min(MAX_PEAK, samples[i] + amount * noiseBand(random() * 2 - 1) * 2));
    }
    return { samples, delay: lead / sampleRate };
  },
};
