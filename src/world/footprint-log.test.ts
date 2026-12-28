import { describe, expect, it } from 'vitest';
import { CHUNK_SIZE } from '../shared/config';
import { createFootprintLog } from './footprint-log';

const print = (x: number, z: number) => ({ x, y: 0, z, nx: 0, ny: 1, nz: 0, yaw: 0, scale: 1, isSoft: true, sky: 1 });

describe('footprint log', () => {
  it('files a soft print under every chunk it reaches', () => {
    const log = createFootprintLog();
    log.add(print(CHUNK_SIZE - 0.05, 4));
    expect(log.forChunk(0, 0)).toHaveLength(1);
    expect(log.forChunk(1, 0)).toHaveLength(1);
  });

  it('keeps hard ground out of the chunks, it is never pressed', () => {
    const log = createFootprintLog();
    log.add({ ...print(4, 4), isSoft: false });
    expect(log.forChunk(0, 0)).toHaveLength(0);
    expect(log.within({ x: 4, y: 0, z: 4 }, 1)).toHaveLength(1);
  });

  it('finds prints by distance and forgets blasted ones', () => {
    const log = createFootprintLog();
    log.add(print(4, 4));
    log.add(print(300, 4));
    expect(log.within({ x: 0, y: 0, z: 0 }, 50)).toHaveLength(1);
    log.erase({ x: 4, y: 0, z: 4 }, 2);
    expect(log.within({ x: 0, y: 0, z: 0 }, 50)).toHaveLength(0);
    expect(log.forChunk(0, 0)).toHaveLength(0);
  });
});
