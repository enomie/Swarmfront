import { Vector3 } from 'three';
import { meter } from '../measure/vendor/meter';
import type { PlantSpot } from '../world/plants/plant-spot';
import type { PlantSpeciesName } from '../world/plants/plant-species';
import type { Cell } from './cells';
import type { FoundCell } from './plant-worker';

/**
 * Where the plants of each cell stand, on the unblasted ground. A worker searches them, once per cell, for the full
 * plants and the far pictures alike.
 */
export function createPlantSpotSource() {
  const worker = new Worker(new URL('./plant-worker.ts', import.meta.url), { type: 'module' });
  const found = new Map<string, readonly PlantSpot[]>();
  const asked = new Set<string>();
  /** the jobs in the worker, in the order they were sent, for measuring */
  const jobs: { left: number; since: number }[] = [];
  let version = 0;
  let hasFailed = false;

  worker.onmessage = ({ data }: MessageEvent<FoundCell[]>) => {
    const job = jobs[0];
    if (job && (job.left -= data.length) <= 0) {
      meter.stop('job.plants', job.since);
      jobs.shift();
      // the next one only starts now
      if (jobs[0]) jobs[0].since = meter.start();
    }
    for (const { key, spots } of data) {
      found.set(key, spots.map(({ x, y, z, species, ...spot }) => ({
        ...spot, species: species as PlantSpeciesName, position: new Vector3(x, y, z),
      })));
    }
    version++;
  };
  worker.onerror = (event) => {
    hasFailed = true;
    console.error('plant worker failed', event.message);
  };

  return {
    /** counts the answers */
    get version(): number {
      return version;
    },
    /** searches the cells not asked for before; those given last are searched first */
    ask(cells: readonly Cell[]): void {
      const missing = cells.filter((cell) => !asked.has(cell.join())).reverse();
      if (missing.length === 0) return;
      for (const cell of missing) asked.add(cell.join());
      jobs.push({ left: missing.length, since: meter.start() });
      worker.postMessage(missing);
    },
    /** undefined while a cell is still searched; throws if the places cannot be searched at all */
    get(key: string): readonly PlantSpot[] | undefined {
      if (hasFailed) throw new Error('plant worker failed');
      return found.get(key);
    },
  };
}

export type PlantSpotSource = ReturnType<typeof createPlantSpotSource>;
