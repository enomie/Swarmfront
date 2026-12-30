import { BoxGeometry, Group, Mesh, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { createGroundShadow } from './ground-shadow';

const block = (x: number): Mesh => {
  const mesh = new Mesh(new BoxGeometry(2, 2, 2).translate(x, 0, 0));
  mesh.userData.block = { origin: [x, 0, 0], step: 1 };
  return mesh;
};

describe('ground shadow', () => {
  const viewer = [0, 0, 0] as const, sun = new Vector3(0, 1, 0);
  const setUp = () => {
    const terrain = new Group().add(block(0), block(10));
    const shadow = createGroundShadow(terrain);
    shadow.update([...viewer], sun);
    const [base, fresh] = shadow.root.children as [Mesh, Mesh];
    /** triangles that still draw something */
    const drawn = (mesh: Mesh): number => {
      const index = mesh.visible ? mesh.geometry.index!.array : [];
      let count = 0;
      for (let i = 0; i < index.length; i += 3) if (index[i] !== index[i + 1]) count++;
      return count;
    };
    return { terrain, shadow, base, fresh, drawn };
  };

  it('keeps the joined ground and only takes out a replaced block, which is cast on its own', () => {
    const { terrain, shadow, base, fresh, drawn } = setUp();
    const joined = base.geometry;
    expect(drawn(base)).toBe(24);
    terrain.remove(terrain.children[1]!);
    terrain.add(block(10));
    shadow.update([...viewer], sun);
    expect(base.geometry).toBe(joined);
    expect(drawn(base)).toBe(12);
    expect(drawn(fresh)).toBe(12);
  });

  it('joins all anew after the viewer has moved', () => {
    const { terrain, shadow, base, fresh, drawn } = setUp();
    terrain.add(block(20));
    shadow.update([20, 0, 0], sun);
    expect(drawn(base)).toBe(36);
    expect(drawn(fresh)).toBe(0);
  });
});
