// Small helpers shared by the effects. Pure code.
import { FILTER_TYPES } from '../synth/frames.js';
import { newFilter, runFilter, setFilter } from '../synth/filters.js';

export const MAX_PEAK = 0.95;

/** A filter as a function of one sample. type: 'lowpass', 'highpass' or 'bandpass'. */
export function createFilter(type, freq, sampleRate, q = Math.SQRT1_2) {
  const f = newFilter();
  setFilter(f, FILTER_TYPES[type], freq, q, sampleRate);
  return (x) => runFilter(f, x);
}

export const measureRms = (data) => Math.sqrt(data.reduce((sum, x) => sum + x * x, 0) / (data.length || 1));

/** Scales the whole sound down if it would clip. */
export function limitPeak(samples) {
  const peak = samples.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
  if (peak > MAX_PEAK) for (let i = 0; i < samples.length; i++) samples[i] *= MAX_PEAK / peak;
  return samples;
}

/** The input followed by `seconds` of silence, for effects that ring on. */
export function addTail(input, seconds, sampleRate) {
  const out = new Float32Array(input.length + Math.round(seconds * sampleRate));
  out.set(input);
  return out;
}
