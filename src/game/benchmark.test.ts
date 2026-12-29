import { describe, expect, it } from 'vitest';
import { findProblems } from './benchmark';

const clean = { wasHidden: false, wasLoading: false, wasAbove: false, frames: 600, longestStall: 30 };

describe('benchmark', () => {
  it('trusts a run that was seen and built', () => {
    expect(findProblems(clean)).toEqual([]);
  });

  it('names every reason to distrust a run', () => {
    expect(findProblems({ wasHidden: true, wasLoading: true, wasAbove: true, frames: 2, longestStall: 900 })).toHaveLength(5);
  });
});
