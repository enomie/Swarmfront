import { describe, expect, it } from 'vitest';
import { isOverBudget, LIMITS } from './budgets';

const stats = (p95: number, worst = p95) => ({ count: 100, average: 0, p95, worst });

describe('budgets', () => {
  it('judges times by what nearly all samples stay under, so one outlier does not count', () => {
    expect(isOverBudget('cpu', stats(LIMITS.cpu!, LIMITS.cpu! * 9))).toBe(false);
    expect(isOverBudget('cpu', stats(LIMITS.cpu! + 0.1))).toBe(true);
  });

  it('allows no frame over the draw call limit and no given up time', () => {
    expect(isOverBudget('drawCalls', stats(1, LIMITS.drawCalls! + 1))).toBe(true);
    expect(isOverBudget('givenUp', stats(0, 1))).toBe(true);
  });

  it('leaves parts without a budget alone', () => {
    expect(isOverBudget('render', stats(1000))).toBe(false);
  });
});
