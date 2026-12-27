import { describe, expect, it } from 'vitest';
import { blastGlow, FIREBALL_SECONDS, swell } from './fire-timing';

describe('fire timing', () => {
  it('expands mostly at the start and never shrinks', () => {
    expect(swell(0)).toBe(0);
    expect(swell(0.25)).toBeGreaterThan(0.65);
    expect(swell(1)).toBeCloseTo(1);
    expect(swell(0.6)).toBeGreaterThan(swell(0.5));
  });

  it('glows brightest at once and goes dark', () => {
    expect(blastGlow(0)).toBeGreaterThan(blastGlow(0.5));
    expect(blastGlow(FIREBALL_SECONDS)).toBe(0);
  });
});
