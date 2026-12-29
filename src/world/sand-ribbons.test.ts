import { Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { WIND } from '../shared/config';
import { createSandRibbons } from './sand-ribbons';

describe('sand ribbons', () => {
  it('lie just over the ground and bend with it', () => {
    const height = (x: number): number => Math.sin(x * 0.2) * 2;
    const ribbons = createSandRibbons((from, _up, out) => {
      out.set(from.x, height(from.x), from.z);
      return true;
    });
    const up = new Vector3(0, 1, 0), eye = new Vector3(0, 6, 0);
    for (let i = 0; i < 120; i++) ribbons.update(1 / 30, eye, up, 12, 1, 1);
    const position = ribbons.mesh.geometry.getAttribute('position'), alpha = ribbons.mesh.geometry.getAttribute('alpha');
    let seen = 0, lowest = Infinity, highest = -Infinity;
    for (let v = 0; v < position.count; v++) {
      if (alpha.getX(v) === 0) continue;
      const lift = position.getY(v) - height(position.getX(v));
      lowest = Math.min(lowest, lift);
      highest = Math.max(highest, lift);
      seen++;
    }
    expect(seen).toBeGreaterThan(100);
    expect(lowest).toBeGreaterThan(-0.8);
    expect(highest).toBeLessThan(WIND.ribbon.height + 1);
  });

  it('glide: nothing jumps from one frame to the next', () => {
    let seed = 1;
    const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ribbons = createSandRibbons((from, _up, out) => {
      out.set(from.x, Math.sin(from.x * 0.2) * 2, from.z);
      return true;
    }, random);
    const up = new Vector3(0, 1, 0), eye = new Vector3(0, 6, 0);
    const { geometry } = ribbons.mesh;
    const read = () => ['position', 'uv', 'alpha'].map((name) => Float32Array.from(geometry.getAttribute(name).array));
    for (let i = 0; i < 90; i++) ribbons.update(1 / 60, eye, up, 12, 1, 1);
    let before = read(), farthest = 0, slid = 0;
    for (let frame = 0; frame < 60; frame++) {
      ribbons.update(1 / 60, eye, up, 12, 1, 1);
      const now = read();
      for (let v = 0; v < now[2]!.length; v++) {
        // what is hardly seen may be placed anew
        if (Math.min(before[2]![v]!, now[2]![v]!) < 0.2) continue;
        const move = [0, 1, 2].map((a) => now[0]![v * 3 + a]! - before[0]![v * 3 + a]!);
        farthest = Math.max(farthest, Math.hypot(...move));
        slid = Math.max(slid, Math.abs(now[1]![v * 2]! - before[1]![v * 2]!));
      }
      before = now;
    }
    // a little more than the fastest ribbon goes in a frame
    expect(farthest).toBeLessThan(0.35);
    expect(slid).toBeLessThan(0.001);
  });
});
