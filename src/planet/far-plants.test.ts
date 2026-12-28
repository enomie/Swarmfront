import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PLANT_FAR } from '../shared/config';
import type { PlantSpot } from '../world/plant-spot';
import { facePicture, isSeenFar } from './far-plants';

const spot = (species: PlantSpot['species'], away: number): PlantSpot =>
  ({ id: 'a', species, variant: 0, turn: 0, position: new Vector3(away, 0, 0) });
const viewer = new Vector3();
const intact = { isDamaged: () => false, craters: [] };

describe('far plants', () => {
  it('sees trees to the edge of the ground, low growth less far', () => {
    expect(isSeenFar(spot('greatTree', PLANT_FAR.tree - 1), viewer, intact)).toBe(true);
    expect(isSeenFar(spot('greatTree', PLANT_FAR.tree + 1), viewer, intact)).toBe(false);
    expect(isSeenFar(spot('drySprout', PLANT_FAR.sprout + 1), viewer, intact)).toBe(false);
  });

  it('shows no picture of a plant that is damaged or whose ground is blasted', () => {
    expect(isSeenFar(spot('greatTree', 200), viewer, { ...intact, isDamaged: () => true })).toBe(false);
    const craters = [{ kind: 'crater' as const, x: 200, y: 0, z: 0, radius: 2 }];
    expect(isSeenFar(spot('greatTree', 200), viewer, { ...intact, craters })).toBe(false);
  });

  it('shows no flat picture near the viewer', () => {
    expect(isSeenFar(spot('greatTree', 10), viewer, intact)).toBe(false);
    expect(isSeenFar(spot('greatTree', PLANT_FAR.from + 1), viewer, intact)).toBe(true);
  });

  it('turns the one picture of a plant towards the viewer, upright on the ground', () => {
    const position = new Vector3(0, 7000, 0);
    const eye = new Vector3(300, 7050, 400);
    const turn = facePicture(position, eye, new Quaternion());
    expect(new Vector3(0, 1, 0).applyQuaternion(turn).distanceTo(new Vector3(0, 1, 0))).toBeLessThan(1e-6);
    expect(new Vector3(0, 0, 1).applyQuaternion(turn).distanceTo(new Vector3(0.6, 0, 0.8))).toBeLessThan(1e-6);
  });
});
