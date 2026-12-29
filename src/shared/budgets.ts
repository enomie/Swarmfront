import { BUDGET } from './config';
import type { Stats } from './measure';

const FRAME_MS = 1000 / BUDGET.frameRate;

/** the most a part may reach, by the name it is measured under; parts without a budget are only shown */
export const LIMITS: Readonly<Record<string, number>> = {
  frame: FRAME_MS * BUDGET.intervalSlack,
  cpu: FRAME_MS * (1 - BUDGET.spareShare),
  gpu: FRAME_MS * (1 - BUDGET.spareShare),
  tick: FRAME_MS * BUDGET.tickShare,
  drawCalls: BUDGET.drawCalls,
  givenUp: 0,
};

/** judged by the 95th percentile; draw calls and given up time may not be exceeded even once */
export function isOverBudget(name: string, stats: Stats): boolean {
  const limit = LIMITS[name];
  if (limit === undefined) return false;
  return (name === 'drawCalls' || name === 'givenUp' ? stats.worst : stats.p95) > limit;
}
