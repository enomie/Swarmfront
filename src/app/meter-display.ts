import { isOverBudget, LIMITS } from '../shared/budgets';
import { MEASURE } from '../shared/config';
import type { Meter } from '../shared/measure';

/** the rows shown, in this order; times in milliseconds */
const ROWS = [
  'frame', 'cpu', 'gpu', 'tick', 'tick.colliders', 'tick.physics', 'tick.walker', 'tick.projectiles',
  'view.soldier', 'view.effects', 'view.world', 'render', 'render.clouds', 'render.world', 'render.scope', 'render.weapon',
  'render.screenDust', 'gpu.clouds', 'gpu.world', 'gpu.scope', 'gpu.weapon', 'gpu.screenDust', 'ticksPerFrame', 'givenUp', 'drawCalls',
  'triangles', 'job.terrain', 'job.plants',
];
const COUNTS = new Set(['ticksPerFrame', 'drawCalls', 'triangles']);

/** The measurements against their budgets, for developing; the key P shows and hides it. */
export function createMeterDisplay(meter: Meter, hasGpuTime: boolean) {
  const root = document.createElement('div');
  root.className = 'meter';
  let waited = Infinity;

  const line = (text: string, isOver = false): HTMLElement => {
    const element = document.createElement('div');
    element.textContent = text;
    if (isOver) element.className = 'over';
    return element;
  };
  const cell = (value: number, name: string): string => (COUNTS.has(name) ? String(Math.round(value)) : value.toFixed(1)).padStart(8);

  const show = (): void => {
    const lines = [line(`${'ms'.padEnd(17)}${['avg', 'p95', 'worst', 'budget'].map((head) => head.padStart(8)).join('')}`)];
    for (const name of ROWS) {
      const stats = meter.stats(name);
      if (!stats) {
        if (name === 'gpu' && !hasGpuTime) lines.push(line(`${name.padEnd(17)}not available`));
        continue;
      }
      const limit = LIMITS[name];
      const values = [stats.average, stats.p95, stats.worst].map((value) => cell(value, name)).join('');
      lines.push(line(`${name.padEnd(17)}${values}${limit === undefined ? '' : cell(limit, name)}`, isOverBudget(name, stats)));
    }
    root.replaceChildren(...lines);
  };

  return {
    root,
    /** called every frame; rewrites the text now and then */
    update(seconds: number): void {
      waited += seconds;
      if (waited < MEASURE.displayEverySeconds) return;
      waited = 0;
      show();
    },
  };
}
