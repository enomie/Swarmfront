import { BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { createBlockRegions } from './block-regions';

const material = new MeshBasicNodeMaterial();

const block = (x: number, step = 1): Mesh => {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([x, 0, 0, x + 1, 0, 0, x, 1, 0]), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(9), 3));
  geometry.setAttribute('sky', new BufferAttribute(new Float32Array(3), 1));
  geometry.setIndex(new BufferAttribute(new Uint32Array([0, 1, 2]), 1));
  const mesh = new Mesh(geometry, material);
  mesh.userData.block = { origin: [x, 0, 0], step };
  return mesh;
};

const setUp = (...meshes: Mesh[]) => {
  const terrain = new Group();
  terrain.add(...meshes);
  const regions = createBlockRegions(material, terrain);
  return { terrain, regions, update: (x: number) => { for (let n = 0; n < 8; n++) regions.update([x, 0, 0]); } };
};

describe('block regions', () => {
  it('draws far neighbours as one mesh, keeping the blocks as ground', () => {
    const { terrain, regions, update } = setUp(block(256), block(320));
    update(0);
    expect(terrain.children.map((mesh) => mesh.visible)).toEqual([false, false]);
    const [joined] = regions.root.children as Mesh[];
    expect(regions.root.children).toHaveLength(1);
    expect(joined!.geometry.getAttribute('position').count).toBe(6);
    expect([...joined!.geometry.getIndex()!.array]).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('leaves the blocks around the viewer on their own', () => {
    const { terrain, regions, update } = setUp(block(256), block(320));
    update(0);
    update(300);
    expect(terrain.children.map((mesh) => mesh.visible)).toEqual([true, true]);
    expect(regions.root.children).toHaveLength(0);
  });

  it('joins anew when a block changes, and lets go of blocks that are gone', () => {
    const first = block(256), second = block(320);
    const { terrain, regions, update } = setUp(first, second);
    update(0);
    const before = (regions.root.children[0] as Mesh).geometry;
    const old = first.geometry;
    first.geometry = old.clone();
    old.dispose();
    update(0);
    expect((regions.root.children[0] as Mesh).geometry).not.toBe(before);
    terrain.remove(second);
    update(0);
    expect(regions.root.children).toHaveLength(0);
    expect(first.visible).toBe(true);
  });

  it('looks through the blocks only after a change or a few steps', () => {
    const mesh = block(256);
    let reads = 0;
    const place = mesh.userData.block;
    Object.defineProperty(mesh.userData, 'block', { get: () => (reads++, place) });
    const { terrain, regions, update } = setUp(mesh, block(320));
    update(0);
    reads = 0;
    update(0);
    regions.update([0.5, 0, 0]);
    expect(reads).toBe(0);
    regions.update([8, 0, 0]);
    expect(reads).toBeGreaterThan(0);
    reads = 0;
    terrain.add(block(384));
    regions.update([8, 0, 0]);
    expect(reads).toBeGreaterThan(0);
  });
});
