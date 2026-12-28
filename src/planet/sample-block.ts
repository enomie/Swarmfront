import type { Field } from './field-slope';
import { MARGIN, smoothCube } from './smooth-field';
import { thicken, THICKEN_MARGIN } from './thicken';

/**
 * The field at every sample of a block, `width` along each edge and starting `pad` cells before `origin`,
 * with thin walls and tears smoothed and thin lips thickened.
 */
export function sampleBlock(
  [ox, oy, oz]: readonly [number, number, number], width: number, pad: number, field: Field, step: number,
): Float32Array {
  /** thin walls and tears are only fine enough to see with small cells, thin lips only with the finest */
  const smoothing = step <= 4 ? MARGIN : 0;
  const thickening = step === 1 ? THICKEN_MARGIN : 0;
  const margin = smoothing + thickening;
  const wide = width + margin * 2;
  const shift = pad + margin;
  let values: Float32Array = new Float32Array(wide ** 3);
  for (let k = 0, at = 0; k < wide; k++) {
    for (let j = 0; j < wide; j++) {
      for (let i = 0; i < wide; i++, at++) {
        values[at] = field(ox + (i - shift) * step, oy + (j - shift) * step, oz + (k - shift) * step);
      }
    }
  }
  if (smoothing > 0) values = smoothCube(values, wide, [ox - shift * step, oy - shift * step, oz - shift * step], step);
  if (thickening > 0) values = thicken(values, wide, [ox - shift, oy - shift, oz - shift]);
  if (margin === 0) return values;

  const samples = new Float32Array(width ** 3);
  for (let k = 0; k < width; k++) {
    for (let j = 0; j < width; j++) {
      const row = margin + wide * (j + margin + wide * (k + margin));
      samples.set(values.subarray(row, row + width), width * (j + width * k));
    }
  }
  return samples;
}
