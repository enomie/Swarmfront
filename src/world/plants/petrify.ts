import { planetPosition } from '../planet-position';
import { Color, type MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { attribute, color, mix, positionWorld, vec3 } from 'three/tsl';
import { BARKS } from '../../plants/render/bark';

/** the layered rock of a world at a place */
export type RockColor = (at: typeof positionWorld) => Node<'vec3'>;

/** wood that has turned to the stone around it: stems of plants take the look of the rock */
export function petrify(materials: readonly MeshStandardNodeMaterial[], rock: RockColor): void {
  // with a touch of the sand around it
  const stone = mix(rock(planetPosition), color(new Color(0xe2bd85)), 0.5);
  for (const material of materials) {
    material.roughness = 0.95;
    // the darker the bark of a plant, the darker its stone
    material.colorNode = stone.mul(attribute<'vec3'>('barkLight', 'vec3').div(vec3(...BARKS.sand.light.toArray())).toVarying());
    // smooth like stone, without the furrows of bark
    material.normalNode = (material.userData.plainNormal as typeof material.normalNode | undefined) ?? null;
  }
}
