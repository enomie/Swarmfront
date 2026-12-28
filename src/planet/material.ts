import { Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshStandardNodeMaterial, RepeatWrapping } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import {
  abs, attribute, cameraPosition, color, cos, float, Fn, If, mix, mx_noise_float, normalWorldGeometry, positionWorld, sin, smoothstep,
  texture, transformNormalToView, vec3,
} from 'three/tsl';
import { CAVE_LIGHT } from '../shared/config';
import { buildGrain, GRAIN_SIZE } from '../world/sand-grain';
import { PLANET_RADIUS } from './density';

/** edge of one grain tile in meters */
const GRAIN_TILE = 5.3;
const RIPPLE_HEIGHT = 0.038;
const GRAIN_HEIGHT = 0.35;

/** the wind lines of the game, with directions in space, so they run round a planet */
const LINES = [
  { direction: [0.93, 0.14, 0.34], across: [-0.34, 0, 0.93], spacing: 0.34, bendLength: 2.3, bend: 2.4, share: 0.34 },
  { direction: [0.3, 0.78, 0.55], across: [-0.88, 0, 0.48], spacing: 0.53, bendLength: 3.7, bend: 2.1, share: 0.3 },
  { direction: [0.55, -0.42, 0.72], across: [-0.8, 0, 0.6], spacing: 1.75, bendLength: 8, bend: 2.2, share: 0.15 },
] as const;

function createGrain(): DataTexture {
  const grain = new DataTexture(buildGrain(), GRAIN_SIZE, GRAIN_SIZE);
  grain.wrapS = grain.wrapT = RepeatWrapping;
  grain.magFilter = LinearFilter;
  grain.minFilter = LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  return grain;
}

/** the layered rock of the game, its layers lying round the centre */
function rockColor(at: Node<'vec3'>, radius: Node<'float'>): Node<'vec3'> {
  const height = radius.add(mx_noise_float(at.mul(0.08)).mul(1.6));
  const broad = sin(height.mul(0.9)).mul(0.5).add(0.5);
  const fine = mx_noise_float(vec3(at.x.mul(0.05), height.mul(1.7), at.z.mul(0.05))).mul(0.5).add(0.5);
  return mix(mix(color(new Color(0x6e4a32)), color(new Color(0xa9774c)), broad), color(new Color(0xc99c69)), smoothstep(0.55, 0.8, fine))
    .mul(mx_noise_float(at.mul(0.9)).mul(0.12).add(1));
}

/** the rock as it looks wherever on the planet `at` is */
export const planetRock = (at: Node<'vec3'>): Node<'vec3'> => rockColor(at, at.length());

/** the sand of the game; `shade` is that of the grain */
function sandColor(at: Node<'vec3'>, shade: Node<'float'>): Node<'vec3'> {
  return mix(color(new Color(0xc98f5c)), color(new Color(0xe2bd85)), mx_noise_float(at.mul(0.03)).mul(0.5).add(0.5))
    .mul(shade.sub(0.5).mul(0.14).add(1));
}

/** The terrain look of the game, with "up" pointing away from the centre of the planet. */
export function createPlanetMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: 0.95 });
  material.shadowSide = DoubleSide;
  const at = positionWorld;
  const radius = at.length();
  const up = at.normalize();
  const flat = smoothstep(0.72, 0.9, normalWorldGeometry.dot(up).add(mx_noise_float(at.mul(0.35)).mul(0.08)));

  // grain seen from three sides, weighted by where up points
  const weight = abs(up).pow(vec3(8));
  const share = weight.div(weight.x.add(weight.y).add(weight.z));
  const map = createGrain();
  const scaled = at.div(GRAIN_TILE);
  const fromX = texture(map, scaled.yz), fromY = texture(map, scaled.xz), fromZ = texture(map, scaled.xy);
  const shade = fromX.x.mul(share.x).add(fromY.x.mul(share.y)).add(fromZ.x.mul(share.z));
  const grainSlope = vec3(0, fromX.y.sub(0.5), fromX.z.sub(0.5)).mul(share.x)
    .add(vec3(fromY.y.sub(0.5), 0, fromY.z.sub(0.5)).mul(share.y))
    .add(vec3(fromZ.y.sub(0.5), fromZ.z.sub(0.5), 0).mul(share.z));

  const away = at.sub(cameraPosition).length();
  const near = smoothstep(12, 45, away).oneMinus();
  const fineNear = smoothstep(5, 18, away).oneMinus();
  const windLine = ({ direction, across, spacing, bendLength, bend }: (typeof LINES)[number]): Node<'vec3'> => {
    const wave = (2 * Math.PI) / spacing, curve = (2 * Math.PI) / bendLength;
    const side = vec3(...across);
    const turn = at.dot(side).mul(curve);
    const arg = at.dot(vec3(...direction)).mul(wave).add(sin(turn).mul(bend));
    return vec3(...direction).mul(wave).add(side.mul(cos(turn).mul(bend * curve))).mul(cos(arg).mul(spacing));
  };
  material.normalNode = Fn(() => {
    // textures are read outside the branch, where their sharpness can be worked out
    const grain = grainSlope.toVar();
    const amount = near.mul(flat).toVar();
    const tilt = vec3(0).toVar();
    // far sand and rock skip the ripples
    If(amount.greaterThan(0), () => {
      const patch = mx_noise_float(at.mul(0.23)).mul(1.5).add(0.5).clamp(0, 1);
      const fine = windLine(LINES[0]).mul(LINES[0].share).mul(patch).add(windLine(LINES[1]).mul(LINES[1].share).mul(patch.oneMinus())).mul(1.6);
      const lines = windLine(LINES[2]).mul(LINES[2].share).add(fine.mul(fineNear));
      const level = smoothstep(0.9, 0.98, normalWorldGeometry.dot(up));
      const slope = lines.mul(level.mul(RIPPLE_HEIGHT)).add(grain.mul(GRAIN_HEIGHT));
      // only the part along the ground tilts the normal
      tilt.assign(slope.sub(up.mul(slope.dot(up))).mul(amount));
    });
    return transformNormalToView(normalWorldGeometry.sub(tilt).normalize());
  })();

  const depth = smoothstep(float(-26), float(-4), radius.sub(PLANET_RADIUS)).mul(0.45).add(0.55);
  material.colorNode = Fn(() => {
    const share = flat.toVar();
    // each colour is only computed where it is seen, its noise is the costly part
    const rock = vec3(0).toVar(), sand = vec3(0).toVar();
    If(share.lessThan(1), () => void rock.assign(rockColor(at, radius)));
    If(share.greaterThan(0), () => void sand.assign(sandColor(at, shade)));
    return mix(rock, sand, share).mul(depth);
  })();
  // sky light only reaches where the sky is seen; sun and lamp are not touched
  material.aoNode = mix(float(CAVE_LIGHT), float(1), attribute('sky', 'float'));
  return material;
}
