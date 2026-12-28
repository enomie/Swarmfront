import { MeshBasicMaterial } from 'three/webgpu';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBlastLog } from '../terrain/blasts';
import { blockKey } from './blocks';
import type { BlockJob } from './planet-worker';
import { createStreaming } from './streaming';

class FakeWorker {
  static all: FakeWorker[] = [];
  jobs: BlockJob[] = [];
  isTerminated = false;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: { message: string }) => void) | null = null;
  constructor() {
    FakeWorker.all.push(this);
  }
  postMessage(job: BlockJob): void {
    this.jobs.push(job);
  }
  terminate(): void {
    this.isTerminated = true;
  }
}

afterEach(() => vi.unstubAllGlobals());

describe('streaming', () => {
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
});
