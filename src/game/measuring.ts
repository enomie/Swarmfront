import type { Input } from '../app/input';
import { createMeasuring as createKitMeasuring } from '../measure/vendor/three-webgpu';
import { budgets } from '../shared/budgets';
import { createBenchmarkScene, type BenchmarkHost } from './benchmark';
import type { Stage } from './stage';

export { isMeasuringWanted } from '../measure/vendor/three-webgpu';

/** The measurements of the running page, with the benchmark of this game. */
export function createMeasuring({ renderer }: Stage, input: Input, host: Omit<BenchmarkHost, 'input'> & { isBuilt: () => boolean }) {
  return createKitMeasuring({ renderer, budgets, isBuilt: host.isBuilt, setUpScene: createBenchmarkScene({ ...host, input }) });
}
