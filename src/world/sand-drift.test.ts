import { Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { WIND } from '../shared/config';
import { createSandDrift } from './sand-drift';

const run = (kind: keyof typeof WIND.drift, eyeHeight: number): number => {
  let seed = 1;
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const drift = createSandDrift(WIND.drift[kind], (from, _up, out) => {
    if (from.y > 12) return false;
    out.set(from.x, 0, from.z);
    return true;
  }, random);
  const up = new Vector3(0, 1, 0), eye = new Vector3(0, eyeHeight, 0);
  for (let i = 0; i < 180; i++) drift.update(1 / 60, eye, up, 10, 1, 1);
  return drift.thickness();
};

describe('sand drift', () => {
  it('thicken near the ground', () => {
    for (const kind of ['mote', 'puff'] as const) expect(run(kind, 1.7)).toBeGreaterThan(run(kind, 30) * 1.3);
  });
});
