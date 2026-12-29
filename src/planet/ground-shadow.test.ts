import { BufferAttribute, BufferGeometry, Group, Mesh, PerspectiveCamera, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { createGroundShadow } from './ground-shadow';

const block = (x: number): Mesh => {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([x, 0, 0, x + 1, 0, 0, x, 1, 0]), 3));
  geometry.setIndex(new BufferAttribute(new Uint32Array([0, 1, 2]), 1));
  const mesh = new Mesh(geometry);
  mesh.userData.block = { origin: [x, 0, 0], step: 1 };
  return mesh;
};

const UP = new Vector3(0, 1, 0);

const setUp = (...meshes: Mesh[]) => {
  const terrain = new Group().add(...meshes);
  const shadow = createGroundShadow(terrain);
  const caster = shadow.root.children[0] as Mesh;
  return { terrain, shadow, caster, corners: () => caster.geometry.getAttribute('position')?.count ?? 0 };
};

describe('ground shadow', () => {
  it('casts for all blocks near the viewer with one mesh that only the sun sees', () => {
    const hidden = block(64);
    hidden.visible = false;
    const { shadow, caster, corners } = setUp(block(0), hidden, block(2000));
    shadow.update([0, 0, 0], UP);
    expect(corners()).toBe(6);
    expect([...caster.geometry.getIndex()!.array]).toEqual([0, 1, 2, 3, 4, 5]);
    expect(caster.castShadow).toBe(true);
    const camera = new PerspectiveCamera();
    expect(caster.layers.test(camera.layers)).toBe(false);
    shadow.seenBy(camera);
    expect(caster.layers.test(camera.layers)).toBe(true);
  });

  it('is built anew only when the blocks change or the viewer has gone a way', () => {
    const { terrain, shadow, caster, corners } = setUp(block(0));
    shadow.update([0, 0, 0], UP);
    const built = caster.geometry;
    shadow.update([3, 0, 0], UP);
    expect(caster.geometry).toBe(built);
    shadow.update([40, 0, 0], UP);
    expect(caster.geometry).not.toBe(built);
    terrain.add(block(64));
    shadow.update([40, 0, 0], UP);
    expect(corners()).toBe(6);
    terrain.clear();
    shadow.update([40, 0, 0], UP);
    expect(caster.visible).toBe(false);
  });

  it('leaves out what cannot throw a shadow into the map around the viewer', () => {
    const { shadow, caster } = setUp(block(0), block(150));
    const corners = (): number => caster.geometry.getIndex()!.count;
    shadow.update([0, 0, 0], UP);
    expect(corners()).toBe(3);
    // the sun low in the east: what stands far that way shades the viewer
    shadow.update([0, 0, 0], new Vector3(1, 0, 0));
    expect(corners()).toBe(6);
  });
});
