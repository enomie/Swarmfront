import { Color, Matrix4, Quaternion, Vector3, type InstancedMesh } from 'three/webgpu';
import type { PlantLeaf, PlantOrgan } from '../core';
import { ORGAN_AXIS } from './organ-geometry';
import type { FieldPlant, Foliage } from './plant-field';

/** How the leaves, blossoms and fruits of a plant field are grouped into meshes and written into them. */

const UP = new Vector3(0, 1, 0);

/** the run of instances each plant takes in a mesh filled plant by plant */
export function rangesOf(plants: readonly FieldPlant[], countOf: (plant: FieldPlant) => number) {
  let first = 0;
  return new Map(
    plants.map((plant) => {
      const range = { first, count: countOf(plant) };
      first += range.count;
      return [plant, range];
    }),
  );
}

/** leaves that can share one geometry */
export function groupFoliage(plants: readonly FieldPlant[]): (Foliage & { key: string })[] {
  const groups = new Map<string, Foliage & { key: string; leaves: PlantLeaf[] }>();
  for (const { foliage } of plants) {
    if (!foliage || foliage.leaves.length === 0) continue;
    const key = `${foliage.shape}:${foliage.droop}`;
    const group = groups.get(key) ?? { key, shape: foliage.shape, droop: foliage.droop, leaves: [] };
    for (const leaf of foliage.leaves) group.leaves.push(leaf);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export function groupOrgans(plants: readonly FieldPlant[]): Map<PlantOrgan['shape'], PlantOrgan[]> {
  const groups = new Map<PlantOrgan['shape'], PlantOrgan[]>();
  for (const { organs = [] } of plants) {
    for (const organ of organs) {
      const group = groups.get(organ.shape);
      if (group) group.push(organ);
      else groups.set(organ.shape, [organ]);
    }
  }
  return groups;
}

export function fillOrgans(mesh: InstancedMesh, organs: readonly PlantOrgan[], first: number, end: number): void {
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const roll = new Quaternion();
  const size = new Vector3();
  const color = new Color();
  for (let index = first; index < end; index++) {
    const organ = organs[index]!;
    turn.setFromUnitVectors(ORGAN_AXIS, organ.direction).multiply(roll.setFromAxisAngle(ORGAN_AXIS, organ.roll));
    mesh.setMatrixAt(index, matrix.compose(organ.position, turn, size.setScalar(organ.size)));
    mesh.setColorAt(index, color.set(organ.color).multiplyScalar(0.85 + 0.3 * organ.tint));
  }
}

export function fillLeaves(mesh: InstancedMesh, leaves: readonly PlantLeaf[], first: number, end: number): void {
  const basis = new Matrix4();
  const tint = new Color();
  const up = new Vector3();
  const across = new Vector3();
  const size = new Vector3();
  for (let index = first; index < end; index++) {
    const leaf = leaves[index]!;
    // upper side toward the sky, so the droop pulls toward the ground on every stem
    const forward = leaf.direction;
    up.copy(UP).addScaledVector(forward, -forward.y);
    if (up.lengthSq() < 1e-6) up.copy(leaf.along).addScaledVector(forward, -forward.dot(leaf.along));
    up.normalize();
    if (leaf.roll) up.applyAxisAngle(forward, leaf.roll);
    basis.makeBasis(across.crossVectors(up, forward), up, forward);
    basis.scale(size.setScalar(leaf.size)).setPosition(leaf.position);
    mesh.setMatrixAt(index, basis);
    mesh.setColorAt(index, tint.setScalar(0.85 + 0.3 * leaf.tint));
  }
}
