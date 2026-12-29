import { Vector3, type Sprite } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { createCraterCover } from './crater-cover';

const UP = new Vector3(0, 1, 0);
const crater = { kind: 'crater' as const, x: 1, y: 2, z: 3, radius: 3 };

const setUp = () => {
  const cover = createCraterCover();
  const sprite = cover.root.children[0] as Sprite & { count: number };
  const run = (seconds: number): number => {
    for (let t = 0; t < seconds; t += 0.05) cover.update(0.05);
    return sprite.visible ? sprite.count : 0;
  };
  return { cover, run };
};

describe('the cloud over a new crater', () => {
  it('stays as long as the crater is not in the ground', () => {
    const { cover, run } = setUp();
    cover.hide(crater, UP);
    expect(run(3)).toBeGreaterThan(0);
  });

  it('dies away once the crater shows', () => {
    const { cover, run } = setUp();
    cover.hide(crater, UP);
    run(1);
    cover.reveal(crater);
    expect(run(0.2)).toBeGreaterThan(0);
    expect(run(3)).toBe(0);
  });

  it('does not stay for good if the crater never shows', () => {
    const { cover, run } = setUp();
    cover.hide(crater, UP);
    expect(run(12)).toBe(0);
  });
});
