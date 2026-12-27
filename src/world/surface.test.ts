import { describe, expect, it } from 'vitest';
import { surfaceKind } from './surface';

describe('surfaceKind', () => {
  it('is sand on flat ground and rock on walls and ceilings', () => {
    expect(surfaceKind(1)).toBe('sand');
    expect(surfaceKind(0.3)).toBe('rock');
    expect(surfaceKind(-1)).toBe('rock');
  });
});
