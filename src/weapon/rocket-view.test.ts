import { Vector3 } from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import type { Audio } from '../audio/game-audio';
import type { Dust } from '../world/dust';
import { createRocketView } from './rocket-view';

/** puffs of a rocket that flies for one second */
function puffsAt(framesPerSecond: number): number {
  const puff = vi.fn();
  const view = createRocketView({ puff } as unknown as Dust, { playAt: () => null } as unknown as Audio);
  view.witness.launched(0, new Vector3(), new Vector3(0, 0, -1));
  for (let frame = 0; frame < framesPerSecond; frame++) view.update(1 / framesPerSecond, 1);
  return puff.mock.calls.length;
}

describe('rocket smoke', () => {
  it('is as thick at a high frame rate as at a usual one', () => {
    expect(puffsAt(144)).toBe(puffsAt(60));
  });
});
