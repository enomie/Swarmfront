import { MeshBasicMaterial } from 'three/webgpu';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBlastLog } from '../terrain/blasts';
import { blockKey } from './blocks';
import { PLANET_RADIUS } from './density';
import type { BlockJob } from './planet-worker';
import { createCraterFiles, createStreaming } from './streaming';

class FakeWorker {
  static all: FakeWorker[] = [];
  jobs: BlockJob[] = [];
  isTerminated = false;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: { message: string }) => void) | null = null;
  constructor() {
    FakeWorker.all.push(this);
  }
  postMessage(job: BlockJob, transfer: Transferable[] = []): void {
    // as a real worker does: what is transferred is gone on this side
    this.jobs.push(structuredClone(job, { transfer }));
  }
  terminate(): void {
    this.isTerminated = true;
  }
}

afterEach(() => vi.unstubAllGlobals());

describe('streaming', () => {
  it('looks at each crater only once for a block', () => {
    const blasts = createBlastLog();
    const filed = createCraterFiles(blasts.craters);
    const block = { origin: [0, 0, 0] as [number, number, number], step: 1 };
    let reads = 0;
    const shoot = (x: number): void => {
      blasts.add({ kind: 'crater', x, y: 0, z: 0, radius: 3 });
      const crater = blasts.craters.at(-1)!;
      Object.defineProperty(crater, 'x', { get: () => (reads++, x) });
    };
    shoot(1);
    shoot(500);
    expect(filed(block).map((crater) => crater.id)).toEqual([0]);
    reads = 0;
    expect(filed(block)).toHaveLength(1);
    expect(reads).toBe(0);
    shoot(2);
    expect(filed(block).map((crater) => crater.id)).toEqual([0, 2]);
  });

  it('gives the block of a failed worker to a new one', () => {
    FakeWorker.all = [];
    vi.stubGlobal('Worker', FakeWorker);
    vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    createStreaming(new MeshBasicMaterial(), createBlastLog()).update([0, 7010, 0], [0, 0, -1]);
    const [first] = FakeWorker.all as [FakeWorker];
    first.onmessage!({ data: null });
    first.onerror!({ message: 'out of memory' });
    expect(first.isTerminated).toBe(true);
    const second = FakeWorker.all[1]!;
    second.onmessage!({ data: null });
    expect(blockKey(second.jobs[0]!)).toBe(blockKey(first.jobs[0]!));
  });

  it('hands the kept data of a block over to the worker instead of copying it', () => {
    FakeWorker.all = [];
    vi.stubGlobal('Worker', FakeWorker);
    vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
    const blasts = createBlastLog();
    const streaming = createStreaming(new MeshBasicMaterial(), blasts);
    const eye = [0, PLANET_RADIUS + 2, 0] as const, ahead = [0, 0, -1] as const;
    streaming.update(eye, ahead);
    const [worker] = FakeWorker.all as [FakeWorker];
    const returned: Float32Array[] = [];
    worker.onmessage!({ data: null });
    for (let done = 0; done < worker.jobs.length; done++) {
      const kept = worker.jobs[done]!.isKept ? { craters: 0, samples: new Float32Array(8) } : undefined;
      if (kept) returned.push(kept.samples);
      worker.onmessage!({ data: { positions: new Float32Array(), normals: new Float32Array(), indices: new Uint32Array(), kept } });
    }
    const before = worker.jobs.length;
    blasts.add({ kind: 'crater', x: 0, y: PLANET_RADIUS, z: -6, radius: 3 });
    streaming.update(eye, ahead);
    const job = worker.jobs[before]!;
    expect(job.kept?.samples).toHaveLength(8);
    expect(returned.filter((samples) => samples.length === 0)).toHaveLength(1);
  });

  it('shows a crater although further ones keep coming', () => {
    FakeWorker.all = [];
    vi.stubGlobal('Worker', FakeWorker);
    vi.stubGlobal('navigator', { hardwareConcurrency: 9 });
    const blasts = createBlastLog();
    const streaming = createStreaming(new MeshBasicMaterial(), blasts);
    const eye = [0, PLANET_RADIUS + 2, 0] as const, ahead = [0, 0, -1] as const;
    const answered = new Map<FakeWorker, number>();
    const isBusy = (worker: FakeWorker): boolean => worker.jobs.length > (answered.get(worker) ?? 0);
    /** answers the jobs that are out now, not those they lead to */
    const answerRound = (): void => FakeWorker.all.filter(isBusy).forEach((worker) => {
      answered.set(worker, worker.jobs.length);
      worker.onmessage!({ data: { positions: new Float32Array(), normals: new Float32Array(), indices: new Uint32Array() } });
    });
    const shoot = (): void => {
      blasts.add({ kind: 'crater', x: 0, y: PLANET_RADIUS, z: -6, radius: 3 });
      streaming.update(eye, ahead);
    };
    const show = (): number[] => streaming.update(eye, ahead).map((crater) => crater.id!);

    streaming.update(eye, ahead);
    FakeWorker.all.forEach((worker) => worker.onmessage!({ data: null }));
    while (FakeWorker.all.some(isBusy)) answerRound();

    shoot();
    shoot();
    answerRound();
    expect(show()).toEqual([0]);
    shoot();
    answerRound();
    expect(show()).toEqual([1]);
    answerRound();
    expect(show()).toEqual([2]);
  });

  it('keeps the mesh of a block that a crater did not change, so it is not made solid again', () => {
    FakeWorker.all = [];
    vi.stubGlobal('Worker', FakeWorker);
    vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
    const blasts = createBlastLog();
    const streaming = createStreaming(new MeshBasicMaterial(), blasts);
    const eye = [0, PLANET_RADIUS + 2, 0] as const, ahead = [0, 0, -1] as const;
    streaming.update(eye, ahead);
    const [worker] = FakeWorker.all as [FakeWorker];
    const corners = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    let done = 0;
    const answer = (): void => {
      for (; done < worker.jobs.length; done++) {
        worker.onmessage!({ data: { positions: corners.slice(), normals: corners.slice(), sky: new Float32Array(3), indices: new Uint32Array([0, 1, 2]) } });
      }
    };
    worker.onmessage!({ data: null });
    answer();
    streaming.update(eye, ahead);
    const shown = [...streaming.root.children];
    blasts.add({ kind: 'crater', x: 0, y: PLANET_RADIUS, z: -6, radius: 3 });
    streaming.update(eye, ahead);
    answer();
    expect(streaming.update(eye, ahead)).toHaveLength(1);
    expect(streaming.root.children).toEqual(shown);
    expect(streaming.root.children.every((mesh, i) => mesh === shown[i])).toBe(true);
  });

  it('leaves the shown blocks alone while nothing changes', () => {
    FakeWorker.all = [];
    vi.stubGlobal('Worker', FakeWorker);
    vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
    const streaming = createStreaming(new MeshBasicMaterial(), createBlastLog());
    const eye = [0, PLANET_RADIUS + 2, 0] as const, ahead = [0, 0, -1] as const;
    streaming.update(eye, ahead);
    const [worker] = FakeWorker.all as [FakeWorker];
    worker.onmessage!({ data: null });
    const corners = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    for (let done = 0; done < worker.jobs.length; done++) {
      worker.onmessage!({ data: { positions: corners.slice(), normals: corners.slice(), sky: new Float32Array(3), indices: new Uint32Array([0, 1, 2]) } });
    }
    streaming.update(eye, ahead);
    expect(streaming.root.children.length).toBeGreaterThan(0);
    let added = 0;
    streaming.root.addEventListener('childadded', () => added++);
    streaming.update(eye, ahead);
    expect(added).toBe(0);
  });
});
