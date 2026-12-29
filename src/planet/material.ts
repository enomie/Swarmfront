import type { MeshStandardNodeMaterial, Node } from 'three/webgpu';
import {
  abs, cameraPosition, cos, Fn, If, mx_noise_float, normalWorldGeometry, positionWorld, sin, smoothstep,
  texture, transformNormalToView, vec3,
} from 'three/tsl';
import {
  createGrainTexture, createGroundMaterial, FINE_FADE, FINE_STRENGTH, GRAIN_HEIGHT, GRAIN_TILE, layeredRock, layerWarp,
  LEVEL, RELIEF_FADE, RIPPLE_HEIGHT, sandColor, sandShare, sandTone, WARP_HEIGHT, WIND_LINES,
} from '../world/ground-look';
import { PLANET_RADIUS } from './density';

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
  const at = positionWorld;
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

  const away = at.sub(cameraPosition).length();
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
      const patch = mx_noise_float(at.mul(0.23)).mul(1.5).add(0.5).clamp(0, 1);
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
