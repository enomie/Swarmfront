import { Color } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { flashColorFor } from './fire';

describe('the flash of a hit', () => {
  it('keeps the hue of what was hit, and is bright enough to glow', () => {
    const blue = flashColorFor(new Color(0x5b86d6));
    expect(blue.b).toBeGreaterThan(blue.g);
    expect(blue.g).toBeGreaterThan(blue.r);
    expect(blue.b).toBeGreaterThan(1);
  });
});
