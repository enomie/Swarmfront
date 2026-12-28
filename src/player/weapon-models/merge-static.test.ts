import { BoxGeometry, Group, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { mergeStatic } from './merge-static';

const box = (material: MeshStandardNodeMaterial, x = 0): Mesh => {
  const mesh = new Mesh(new BoxGeometry(1, 1, 1), material);
  mesh.position.x = x;
  return mesh;
};

describe('merging the still parts of a model', () => {
  const steel = new MeshStandardNodeMaterial();
  const glow = new MeshStandardNodeMaterial();

  it('leaves one mesh per material and group, with every part where it was', () => {
    const root = new Group(), hand = new Group();
    hand.add(box(steel, 5), box(steel, 7));
    root.add(box(steel, -2), box(steel, 2), box(glow), hand);

    mergeStatic(root);

    expect(root.children.filter((child) => child instanceof Mesh)).toHaveLength(2);
    expect(hand.children).toHaveLength(1);
    const merged = hand.children[0] as Mesh;
    merged.geometry.computeBoundingBox();
    expect(merged.geometry.boundingBox!.min.x).toBeCloseTo(4.5);
    expect(merged.geometry.boundingBox!.max.x).toBeCloseTo(7.5);
  });

  it('keeps parts that change while playing', () => {
    const light = box(glow);
    light.userData.isLive = true;
    const root = new Group().add(light, box(glow, 2), box(glow, 4));

    mergeStatic(root);

    expect(root.children).toContain(light);
    expect(root.children).toHaveLength(2);
  });
});
