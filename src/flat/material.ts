import type { MeshStandardNodeMaterial } from 'three/webgpu';
import { normalWorldGeometry, positionWorld } from 'three/tsl';
import { createGroundMaterial, layeredRock, layerWarp, sandColor, sandShare, sandTone, WARP_HEIGHT } from '../world/ground-look';
import { sandGrain, sandNormal } from './sand';

/** the layered rock of this world at a place */
export function rockColor(at: typeof positionWorld) {
  // wider than several vertices are apart, so computing it per vertex looks the same
  return layeredRock(at, at.y.add(layerWarp(at).toVarying().mul(WARP_HEIGHT)));
}

/** Sand on flat ground, layered rock on walls and ceilings, darker under ground. */
export function createTerrainMaterial(): MeshStandardNodeMaterial {
  const at = positionWorld;
  const flat = sandShare(at, normalWorldGeometry.y);
  const material = createGroundMaterial(
    flat, at.y,
    () => rockColor(at), () => sandColor(sandTone(at).toVarying().mul(0.5).add(0.5), sandGrain.x),
  );
  material.normalNode = sandNormal(flat);
  return material;
}
