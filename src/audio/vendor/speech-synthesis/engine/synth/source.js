// The shapes of the voice source: the glottal pulse.
export const PULSE = { open: 0.4, close: 0.16 }; // the shared glottal pulse: opening and closing share of the period

/** The pulse `amount` of the way from the shared one to a voice's own (0 = shared, 1 = own; above 1 exaggerates). */
export function blendPulse(own, amount) {
  if (!own || !amount) return PULSE;
  return { open: PULSE.open + (own.open - PULSE.open) * amount, close: PULSE.close + (own.close - PULSE.close) * amount };
}

/** Derivative of the glottal flow at phase 0..1 of a period, scaled so the closing peak is 1. */
export function glottalPulse(phase, { open, close } = PULSE) {
  if (phase < open) return (close / open) * Math.sin(Math.PI * phase / open);
  if (phase < open + close) return -Math.sin(Math.PI * (phase - open) / (2 * close));
  return 0;
}

/** Loudness of the breath noise at phase 0..1: depth 0 = steady, 1 = in time with the folds, loudest where they close. The mean power stays the same. */
export function breathEnvelope(phase, depth, { open, close } = PULSE) {
  const wave = Math.cos(2 * Math.PI * (phase - open - close));
  return (1 + depth * wave) / Math.sqrt(1 + depth * depth / 2);
}
