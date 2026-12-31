import { planetPosition } from '../world/planet-position';
import {
  Color, Data3DTexture, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshStandardNodeMaterial, RedFormat,
  RepeatWrapping,
} from 'three/webgpu';
import type { Node } from 'three/webgpu';
import {
  abs, attribute, cameraPosition, color, cos, float, Fn, If, mix, normalWorldGeometry, positionWorld, sin, smoothstep,
  texture, texture3D, transformNormalToView, vec3,
} from 'three/tsl';
import { CAVE_LIGHT } from '../shared/config';
import { buildGrain, GRAIN_SIZE } from '../world/sand-grain';
import { buildTileNoise, NOISE_CELLS, NOISE_TEXELS } from '../world/tile-noise';
import { PLANET_RADIUS } from './density';

/** edge of one grain tile in meters */
const GRAIN_TILE = 5.3;
/** height of the ripples and of the grain, as a factor of their slope */
const RIPPLE_HEIGHT = 0.038;
const GRAIN_HEIGHT = 0.35;
/** relief and grain fade out between these distances, in meters */
const RELIEF_FADE = { start: 12, end: 45 } as const;
/** the fine lines are gone sooner, far away they only look like hatching */
const FINE_FADE = { start: 5, end: 18 } as const;
/** ripples lie only where the ground is this level (up part of the normal) */
const LEVEL = { from: 0.9, full: 0.98 } as const;
/** strength of the fine lines against the broad one */
const FINE_STRENGTH = 1.6;
/** the wind lines, two fine and one broad: spacing, bend length and bend, share; lengths in meters */
const WIND_LINES = [
  { spacing: 0.34, bendLength: 2.3, bend: 2.4, share: 0.34 },
  { spacing: 0.53, bendLength: 3.7, bend: 2.1, share: 0.3 },
  { spacing: 1.75, bendLength: 8, bend: 2.2, share: 0.15 },
] as const;

function createGrainTexture(): DataTexture {
  const grain = new DataTexture(buildGrain(), GRAIN_SIZE, GRAIN_SIZE);
  grain.wrapS = grain.wrapT = RepeatWrapping;
  grain.magFilter = LinearFilter;
  // its grains are single texels, so far away they have to be averaged
  grain.minFilter = LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  return grain;
}

function createNoiseTexture(): Data3DTexture {
  const noise = new Data3DTexture(buildTileNoise(), NOISE_TEXELS, NOISE_TEXELS, NOISE_TEXELS);
  noise.format = RedFormat;
  noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping;
  noise.magFilter = noise.minFilter = LinearFilter;
  noise.needsUpdate = true;
  return noise;
}

let tileNoise: Data3DTexture | undefined;

/** smooth noise of about -1..1 at `at`, one shape to a unit, read from the baked tile */
function noiseAt(at: Node<'vec3'>): Node<'float'> {
  tileNoise ??= createNoiseTexture();
  // the level is given, so it can be read inside a branch
  return texture3D(tileNoise, at.div(NOISE_CELLS), 0).r.mul(2).sub(1);
}

/** the layered rock of this world; `height` is the warped height of the layers at `at` */
function layeredRock(at: Node<'vec3'>, height: Node<'float'>): Node<'vec3'> {
  const broad = sin(height.mul(0.9)).mul(0.5).add(0.5);
  const fine = noiseAt(vec3(at.x.mul(0.05), height.mul(1.7), at.z.mul(0.05))).mul(0.5).add(0.5);
  return mix(mix(color(new Color(0x6e4a32)), color(new Color(0xa9774c)), broad), color(new Color(0xc99c69)), smoothstep(0.55, 0.8, fine))
    .mul(noiseAt(at.mul(0.9)).mul(0.12).add(1));
}

/** how far the layers of rock are bent up and down at a place */
const layerWarp = (at: Node<'vec3'>): Node<'float'> => noiseAt(at.mul(0.08));
const WARP_HEIGHT = 1.6;

/** which of the two sand colors lies at a place, 0..1 */
const sandTone = (at: Node<'vec3'>): Node<'float'> => noiseAt(at.mul(0.03));

/** the sand of this world; `tone` as of `sandTone` moved to 0..1, `shade` is that of the grain */
function sandColor(tone: Node<'float'>, shade: Node<'float'>): Node<'vec3'> {
  return mix(color(new Color(0xc98f5c)), color(new Color(0xe2bd85)), tone).mul(shade.sub(0.5).mul(0.14).add(1));
}

/** how much of a place is sand, by the up part of its normal */
const sandShare = (at: Node<'vec3'>, level: Node<'float'>): Node<'float'> =>
  smoothstep(0.72, 0.9, level.add(noiseAt(at.mul(0.35)).mul(0.08)));

/**
 * The material of the ground: `share` of sand, the rest rock, darker the deeper below `height` 0 (cave light:
 * less sky light arrives). The normal is left to the caller.
 */
function createGroundMaterial(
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

/** the wind lines of the game, with directions in space, so they run round a planet */
const DIRECTIONS = [
  { direction: [0.93, 0.14, 0.34], across: [-0.34, 0, 0.93] },
  { direction: [0.3, 0.78, 0.55], across: [-0.88, 0, 0.48] },
  { direction: [0.55, -0.42, 0.72], across: [-0.8, 0, 0.6] },
] as const;
const LINES = DIRECTIONS.map((line, i) => ({ ...line, ...WIND_LINES[i]! }));

/** the layered rock of the game, its layers lying round the centre */
const rockColor = (at: Node<'vec3'>, radius: Node<'float'>): Node<'vec3'> =>
  layeredRock(at, radius.add(layerWarp(at).mul(WARP_HEIGHT)));

/** the rock as it looks wherever on the planet `at` is */
export const planetRock = (at: Node<'vec3'>): Node<'vec3'> => rockColor(at, at.length());

/** The terrain look of the game, with "up" pointing away from the centre of the planet. */
export function createPlanetMaterial(): MeshStandardNodeMaterial {
  const at = planetPosition;
  const radius = at.length();
  const up = at.normalize();
  const flat = sandShare(at, normalWorldGeometry.dot(up));

  // grain seen from three sides, weighted by where up points
  const weight = abs(up).pow(vec3(8));
  const share = weight.div(weight.x.add(weight.y).add(weight.z));
  const map = createGrainTexture();
  const scaled = at.div(GRAIN_TILE);
  const fromX = texture(map, scaled.yz), fromY = texture(map, scaled.xz), fromZ = texture(map, scaled.xy);
  const shade = fromX.x.mul(share.x).add(fromY.x.mul(share.y)).add(fromZ.x.mul(share.z));
  const grainSlope = vec3(0, fromX.y.sub(0.5), fromX.z.sub(0.5)).mul(share.x)
    .add(vec3(fromY.y.sub(0.5), 0, fromY.z.sub(0.5)).mul(share.y))
    .add(vec3(fromZ.y.sub(0.5), fromZ.z.sub(0.5), 0).mul(share.z));

  const away = positionWorld.sub(cameraPosition).length();
  const near = smoothstep(RELIEF_FADE.start, RELIEF_FADE.end, away).oneMinus();
  const fineNear = smoothstep(FINE_FADE.start, FINE_FADE.end, away).oneMinus();
  const windLine = ({ direction, across, spacing, bendLength, bend }: (typeof LINES)[number]): Node<'vec3'> => {
    const wave = (2 * Math.PI) / spacing, curve = (2 * Math.PI) / bendLength;
    const side = vec3(...across);
    const turn = at.dot(side).mul(curve);
    const arg = at.dot(vec3(...direction)).mul(wave).add(sin(turn).mul(bend));
    return vec3(...direction).mul(wave).add(side.mul(cos(turn).mul(bend * curve))).mul(cos(arg).mul(spacing));
  };
  // the shade is that of the grain
  const material = createGroundMaterial(
    flat, radius.sub(PLANET_RADIUS),
    () => rockColor(at, radius), () => sandColor(sandTone(at).mul(0.5).add(0.5), shade),
  );
  material.normalNode = Fn(() => {
    // textures are read outside the branch, where their sharpness can be worked out
    const grain = grainSlope.toVar();
    const amount = near.mul(flat).toVar();
    const tilt = vec3(0).toVar();
    // far sand and rock skip the ripples
    If(amount.greaterThan(0), () => {
      const patch = noiseAt(at.mul(0.23)).mul(1.5).add(0.5).clamp(0, 1);
      const fine = windLine(LINES[0]).mul(LINES[0].share).mul(patch).add(windLine(LINES[1]).mul(LINES[1].share).mul(patch.oneMinus())).mul(FINE_STRENGTH);
      const lines = windLine(LINES[2]).mul(LINES[2].share).add(fine.mul(fineNear));
      const level = smoothstep(LEVEL.from, LEVEL.full, normalWorldGeometry.dot(up));
      const slope = lines.mul(level.mul(RIPPLE_HEIGHT)).add(grain.mul(GRAIN_HEIGHT));
      // only the part along the ground tilts the normal
      tilt.assign(slope.sub(up.mul(slope.dot(up))).mul(amount));
    });
    return transformNormalToView(normalWorldGeometry.sub(tilt).normalize());
  })();

  return material;
}
