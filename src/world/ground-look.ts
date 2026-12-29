import { Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshStandardNodeMaterial, RepeatWrapping } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { attribute, color, float, Fn, If, mix, mx_noise_float, sin, smoothstep, vec3 } from 'three/tsl';
import { CAVE_LIGHT } from '../shared/config';
import { buildGrain, GRAIN_SIZE } from './sand-grain';

/** how sand and rock look, in the game and in the flat demo; which way is up each of them knows itself */

/** edge of one grain tile in meters */
export const GRAIN_TILE = 5.3;
/** height of the ripples and of the grain, as a factor of their slope */
export const RIPPLE_HEIGHT = 0.038;
export const GRAIN_HEIGHT = 0.35;
/** relief and grain fade out between these distances, in meters */
export const RELIEF_FADE = { start: 12, end: 45 } as const;
/** the fine lines are gone sooner, far away they only look like hatching */
export const FINE_FADE = { start: 5, end: 18 } as const;
/** ripples lie only where the ground is this level (up part of the normal) */
export const LEVEL = { from: 0.9, full: 0.98 } as const;
/** strength of the fine lines against the broad one */
export const FINE_STRENGTH = 1.6;
/** the wind lines, two fine and one broad: spacing, bend length and bend, share; lengths in meters */
export const WIND_LINES = [
  { spacing: 0.34, bendLength: 2.3, bend: 2.4, share: 0.34 },
  { spacing: 0.53, bendLength: 3.7, bend: 2.1, share: 0.3 },
  { spacing: 1.75, bendLength: 8, bend: 2.2, share: 0.15 },
] as const;

export function createGrainTexture(): DataTexture {
  const grain = new DataTexture(buildGrain(), GRAIN_SIZE, GRAIN_SIZE);
  grain.wrapS = grain.wrapT = RepeatWrapping;
  grain.magFilter = LinearFilter;
  grain.minFilter = LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  return grain;
}

/** the layered rock of this world; `height` is the warped height of the layers at `at` */
export function layeredRock(at: Node<'vec3'>, height: Node<'float'>): Node<'vec3'> {
  const broad = sin(height.mul(0.9)).mul(0.5).add(0.5);
  const fine = mx_noise_float(vec3(at.x.mul(0.05), height.mul(1.7), at.z.mul(0.05))).mul(0.5).add(0.5);
  return mix(mix(color(new Color(0x6e4a32)), color(new Color(0xa9774c)), broad), color(new Color(0xc99c69)), smoothstep(0.55, 0.8, fine))
    .mul(mx_noise_float(at.mul(0.9)).mul(0.12).add(1));
}

/** how far the layers of rock are bent up and down at a place */
export const layerWarp = (at: Node<'vec3'>): Node<'float'> => mx_noise_float(at.mul(0.08));
export const WARP_HEIGHT = 1.6;

/** which of the two sand colors lies at a place, 0..1 */
export const sandTone = (at: Node<'vec3'>): Node<'float'> => mx_noise_float(at.mul(0.03));

/** the sand of this world; `tone` as of `sandTone` moved to 0..1, `shade` is that of the grain */
export function sandColor(tone: Node<'float'>, shade: Node<'float'>): Node<'vec3'> {
  return mix(color(new Color(0xc98f5c)), color(new Color(0xe2bd85)), tone).mul(shade.sub(0.5).mul(0.14).add(1));
}

/** how much of a place is sand, by the up part of its normal */
export const sandShare = (at: Node<'vec3'>, level: Node<'float'>): Node<'float'> =>
  smoothstep(0.72, 0.9, level.add(mx_noise_float(at.mul(0.35)).mul(0.08)));

/**
 * The material of the ground: `share` of sand, the rest rock, darker the deeper below `height` 0 (cave light:
 * less sky light arrives). The normal is left to the caller.
 */
export function createGroundMaterial(
  share: Node<'float'>, height: Node<'float'>, rock: () => Node<'vec3'>, sand: () => Node<'vec3'>,
): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: 0.95 });
  material.shadowSide = DoubleSide;
  const depth = smoothstep(float(-26), float(-4), height).mul(0.45).add(0.55);
  material.colorNode = Fn(() => {
    const amount = share.toVar();
    // each colour is only computed where it is seen, its noise is the costly part
    const rockPart = vec3(0).toVar(), sandPart = vec3(0).toVar();
    If(amount.lessThan(1), () => void rockPart.assign(rock()));
    If(amount.greaterThan(0), () => void sandPart.assign(sand()));
    return mix(rockPart, sandPart, amount).mul(depth);
  })();
  // sky light only reaches where the sky is seen; sun and lamp are not touched
  material.aoNode = mix(float(CAVE_LIGHT), float(1), attribute('sky', 'float'));
  return material;
}
