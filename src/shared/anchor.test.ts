import { Vector3 } from 'three';
import RAPIER from '@dimforge/rapier3d-simd-compat';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { aimRay } from '../world/rays';
import { anchor, followAnchor, fromAnchor, onAnchorShift, toPlanet } from './anchor';

beforeAll(() => RAPIER.init());
afterEach(() => void anchor.set(0, 0, 0));

describe('anchor', () => {
  it('keeps a place when converted there and back', () => {
    anchor.set(6_371_000, -200, 5);
    const at = { x: 6_371_001.25, y: -198, z: 4.5 };
    expect(toPlanet(fromAnchor(at))).toMatchObject(at);
  });

  it('follows the viewer only once they are far away, and says how far it moved', () => {
    const moves: number[] = [];
    onAnchorShift((delta) => moves.push(delta.x));
    followAnchor(new Vector3(400, 0, 0));
    followAnchor(new Vector3(900.4, 0, 0));
    expect(moves).toEqual([900]);
    expect(anchor.x).toBe(900);
  });

  it('aims rays of planet places into the physics around the anchor', () => {
    anchor.set(0, 6_371_000, 0);
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    world.createCollider(RAPIER.ColliderDesc.cuboid(5, 0.5, 5));
    world.step();
    const ray = aimRay(new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }), { x: 0, y: 6_371_010, z: 0 });
    expect(world.castRay(ray, 20, true)?.timeOfImpact).toBeCloseTo(9.5, 3);
  });
});
