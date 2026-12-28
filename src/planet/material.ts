import { Color, MeshStandardNodeMaterial } from 'three/webgpu';
import {
  color, float, mix, mx_noise_float, mx_noise_vec3, normalGeometry, normalize, positionView, positionWorld, sin,
  smoothstep, transformNormalToView, vec3,
} from 'three/tsl';
import { PLANET_RADIUS } from './field';

/**
 * Sand where the ground is level as seen from the centre, layered rock elsewhere, caves darker. All of it
 * per pixel, so it stays sharp however near the viewer is.
 */
export function createPlanetMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: 0.95 });
  const at = positionWorld;
  const distance = at.length();
  const up = normalGeometry.dot(at.normalize()).add(mx_noise_float(at.mul(0.35)).mul(0.08));
  const flat = smoothstep(0.72, 0.9, up);
  /** fine detail fades out before it would flicker */
  const near = smoothstep(float(60), float(350), positionView.z.negate()).oneMinus();

  const height = distance.add(mx_noise_float(at.mul(0.08)).mul(1.6));
  const broad = sin(height.mul(0.9)).mul(0.5).add(0.5);
  const fine = mx_noise_float(vec3(distance.mul(1.7), at.x.mul(0.05), at.z.mul(0.05))).mul(0.5).add(0.5);
  const rock = mix(mix(color(new Color(0x6e4a32)), color(new Color(0xa9774c)), broad), color(new Color(0xc99c69)), smoothstep(0.55, 0.8, fine));
  const sand = mix(color(new Color(0xc98f5c)), color(new Color(0xe2bd85)), mx_noise_float(at.mul(0.03)).mul(0.5).add(0.5));
  const grain = mx_noise_float(at.mul(6)).mul(0.12).add(mx_noise_float(at.mul(1.3)).mul(0.1)).mul(near).add(1);
  const depth = smoothstep(float(-26), float(-4), distance.sub(PLANET_RADIUS)).mul(0.55).add(0.45);
  material.colorNode = mix(rock, sand, flat).mul(grain).mul(depth);

  // rough rock, gentle sand
  const bumps = mx_noise_vec3(at.mul(2.5)).mul(0.6).add(mx_noise_vec3(at.mul(0.7)))
    .mul(mix(float(0.3), float(0.08), flat)).mul(near);
  material.normalNode = transformNormalToView(normalize(normalGeometry.add(bumps)));
  return material;
}
