import { describe, expect, it } from 'vitest';
import { dustEnvelope } from './dust-envelope';

describe('dustEnvelope', () => {
  it('is gone before and after its life and thins out in between', () => {
    expect(dustEnvelope(0, 2)).toBe(0);
    expect(dustEnvelope(2, 2)).toBe(0);
    expect(dustEnvelope(0.2, 2)).toBeGreaterThan(dustEnvelope(1.2, 2));
  });
});
