/** samples from the top to the bottom of a thin slab after thickening, as in the game */
const MIN_THICKNESS = 3;
/** how many samples around it a thickened sample depends on */
export const THICKEN_MARGIN = 4;

/**
 * Extends thin slabs and lips of rock towards the centre of the planet, so their top stays where it is.
 * `values` is a cube with `width` samples along each edge, its first sample at `origin`, one meter apart.
 * Only samples at least `THICKEN_MARGIN` inside the cube are changed.
 */
export function thicken(values: Float32Array, width: number, [ox, oy, oz]: readonly [number, number, number]): Float32Array {
  const layer = width * width;
  /** steps in the sample index that lead 0, 1, 2 … meters away from the centre */
  const upward = (i: number, j: number, k: number): number[] => {
    const x = ox + i, y = oy + j, z = oz + k;
    const length = Math.hypot(x, y, z) || 1;
    return [-2, -1, 0, 1, 2, 3].map((n) =>
      Math.round((x / length) * n) + width * Math.round((y / length) * n) + layer * Math.round((z / length) * n));
  };

  /** samples of a thin slab and those it grows into */
  const isThin = new Uint8Array(values.length);
  for (let k = THICKEN_MARGIN - 1; k <= width - THICKEN_MARGIN; k++) {
    for (let j = THICKEN_MARGIN - 1; j <= width - THICKEN_MARGIN; j++) {
      for (let i = THICKEN_MARGIN - 1; i <= width - THICKEN_MARGIN; i++) {
        const at = i + width * j + layer * k;
        const [down2, down1, , up1, up2, up3] = upward(i, j, k) as [number, number, number, number, number, number];
        // is this sample, or one of the two above it, the top of a slab with air close below?
        const isTop = (top: number, above: number, below: number, deeper: number): boolean =>
          values[top]! > 0 && values[above]! <= 0 && (values[below]! <= 0 || values[deeper]! <= 0);
        if (
          isTop(at, at + up1, at + down1, at + down2) ||
          isTop(at + up1, at + up2, at, at + down1) ||
          isTop(at + up2, at + up3, at + up1, at)
        ) isThin[at] = 1;
      }
    }
  }

  const thickened = values.slice();
  for (let k = THICKEN_MARGIN; k < width - THICKEN_MARGIN; k++) {
    for (let j = THICKEN_MARGIN; j < width - THICKEN_MARGIN; j++) {
      for (let i = THICKEN_MARGIN; i < width - THICKEN_MARGIN; i++) {
        const at = i + width * j + layer * k;
        let thin = 0;
        for (let c = -layer; c <= layer; c += layer) {
          for (let b = -width; b <= width; b += width) thin += isThin[at + c + b - 1]! + isThin[at + c + b]! + isThin[at + c + b + 1]!;
        }
        if (thin === 0) continue;
        const up = upward(i, j, k);
        let deepest = values[at]!;
        for (let n = 1; n < MIN_THICKNESS; n++) deepest = Math.max(deepest, values[at + up[n + 2]!]!);
        // averaged with the neighbours, or single thin spots would hang down like icicles
        thickened[at] = values[at]! + Math.min(1, thin / 9) * (deepest - values[at]!);
      }
    }
  }
  return thickened;
}
