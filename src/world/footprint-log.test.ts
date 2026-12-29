import { describe, expect, it } from 'vitest';
import { createFootprintLog } from './footprint-log';

const print = (x: number, z: number) => ({ x, y: 0, z, nx: 0, ny: 1, nz: 0, yaw: 0, scale: 1, isSoft: true, sky: 1 });

describe('footprint log', () => {
  it('finds prints by distance and forgets blasted ones', () => {
    const log = createFootprintLog();
    log.add(print(4, 4));
    log.add(print(300, 4));
    expect(log.within({ x: 0, y: 0, z: 0 }, 50)).toHaveLength(1);
    log.erase({ x: 4, y: 0, z: 4 }, 2);
    expect(log.within({ x: 0, y: 0, z: 0 }, 50)).toHaveLength(0);
  });
});
