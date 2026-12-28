import { Color, DoubleSide, MeshStandardNodeMaterial } from 'three/webgpu';
import { CAVE_LIGHT } from '../shared/config';
import { attribute, color, float, Fn, If, mix, mx_noise_float, normalWorldGeometry, positionWorld, sin, smoothstep, vec3 } from 'three/tsl';
import { BARKS } from '../spider-vendor/plants/render/bark';
import { sandGrain, sandNormal } from './sand';

/** the layered rock of this world at a place */
function rockColor(at: typeof positionWorld) {
  // wider than several vertices are apart, so computing it per vertex looks the same
  const warp = mx_noise_float(at.mul(0.08)).toVarying().mul(1.6);
  const height = at.y.add(warp);
  const broad = sin(height.mul(0.9)).mul(0.5).add(0.5);
  const fine = mx_noise_float(vec3(at.x.mul(0.05), height.mul(1.7), at.z.mul(0.05))).mul(0.5).add(0.5);
  return mix(mix(color(new Color(0x6e4a32)), color(new Color(0xa9774c)), broad), color(new Color(0xc99c69)), smoothstep(0.55, 0.8, fine))
    .mul(mx_noise_float(at.mul(0.9)).mul(0.12).add(1));
}

/** the sand of this world at a place */
function sandColor(at: typeof positionWorld) {
  const tone = mx_noise_float(at.mul(0.03)).toVarying().mul(0.5).add(0.5);
  return mix(color(new Color(0xc98f5c)), color(new Color(0xe2bd85)), tone).mul(sandGrain.x.sub(0.5).mul(0.14).add(1));
}

/** wood that has turned to the stone around it: stems of plants take the look of the rock */
export function petrify(materials: readonly MeshStandardNodeMaterial[], rock: typeof rockColor = rockColor): void {
  // with a touch of the sand around it
  const stone = mix(rock(positionWorld), color(new Color(0xe2bd85)), 0.5);
  for (const material of materials) {
    material.roughness = 0.95;
    // the darker the bark of a plant, the darker its stone
    material.colorNode = stone.mul(attribute<'vec3'>('barkLight', 'vec3').div(vec3(...BARKS.sand.light.toArray())).toVarying());
    // smooth like stone, without the furrows of bark
    material.normalNode = (material.userData.plainNormal as typeof material.normalNode | undefined) ?? null;
  }
}

/** Sand on flat ground, layered rock on walls and ceilings, darker under ground. */
export function createTerrainMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: 0.95 });
  material.shadowSide = DoubleSide;
  const at = positionWorld;

  const flat = smoothstep(0.72, 0.9, normalWorldGeometry.y.add(mx_noise_float(at.mul(0.35)).mul(0.08)));
  material.normalNode = sandNormal(flat);
  // cave light: the deeper, the less sky light arrives
  const depth = smoothstep(float(-26), float(-4), at.y).mul(0.45).add(0.55);
  material.colorNode = Fn(() => {
    const share = flat.toVar();
    // each colour is only computed where it is seen, its noise is the costly part
    const rock = vec3(0).toVar(), sand = vec3(0).toVar();
    If(share.lessThan(1), () => void rock.assign(rockColor(at)));
    If(share.greaterThan(0), () => void sand.assign(sandColor(at)));
    return mix(rock, sand, share).mul(depth);
  })();
  // sky light only reaches where the sky is seen; sun and lamp are not touched
  material.aoNode = mix(float(CAVE_LIGHT), float(1), attribute('sky', 'float'));
  return material;
}
