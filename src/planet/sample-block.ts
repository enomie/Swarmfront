import type { Field } from './field-slope';
import { MARGIN, smoothCube } from './smooth-field';

/**
 * The field at every sample of a block, `width` along each edge and starting `pad` cells before `origin`,
 * with thin walls and tears smoothed.
 */
export function sampleBlock(
  [ox, oy, oz]: readonly [number, number, number], width: number, pad: number, field: Field, step: number,
): Float32Array {
  /** thin walls and tears are only fine enough to see with small cells */
  const margin = step <= 4 ? MARGIN : 0;
  const wide = width + margin * 2;
  const raw = new Float32Array(wide ** 3);
  for (let k = 0, at = 0; k < wide; k++) {
    for (let j = 0; j < wide; j++) {
      for (let i = 0; i < wide; i++, at++) {
        const shift = pad + margin;
        raw[at] = field(ox + (i - shift) * step, oy + (j - shift) * step, oz + (k - shift) * step);
      }
    }
  }
  let samples = raw;
  if (margin > 0) {
    const smoothed = smoothCube(raw, wide);
    samples = new Float32Array(width ** 3);
    for (let k = 0; k < width; k++) {
      for (let j = 0; j < width; j++) {
        const row = margin + wide * (j + margin + wide * (k + margin));
        samples.set(smoothed.subarray(row, row + width), width * (j + width * k));
      }
    }
  }
  return samples;
}
