import { InstancedMesh, MeshBasicNodeMaterial } from 'three/webgpu';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBoulders } from './boulders';
import { startPlace } from './start-place';

afterEach(() => vi.restoreAllMocks());

describe('boulders', () => {
  it('writes each boulder once while they are placed bit by bit', { timeout: 30_000 }, () => {
    const boulders = createBoulders(new MeshBasicNodeMaterial());
    const start = startPlace();
    const writes = vi.spyOn(InstancedMesh.prototype, 'setMatrixAt');
    // one cell for each call
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (now += 2));
    do boulders.update(start, true);
    while (!boulders.isComplete);
    const drawn = (boulders.root.children as InstancedMesh[]).reduce((sum, mesh) => sum + mesh.count, 0);
    expect(drawn).toBeGreaterThan(0);
    expect(writes).toHaveBeenCalledTimes(drawn);
  });
});
