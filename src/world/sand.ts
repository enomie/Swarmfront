import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three/webgpu';
import {
  cameraPosition, cameraViewMatrix, cos, float, Fn, If, length, normalWorldGeometry, positionWorld, sin, smoothstep,
  texture, vec2, vec3, vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import { buildGrain, GRAIN_SIZE } from './sand-grain';

/** relief and grain fade out between these distances, in meters */
const FADE = { start: 12, end: 45 } as const;
/** ripples lie only where the ground is this level (y of the normal) */
const LEVEL = { from: 0.9, full: 0.98 } as const;
/** height of the ripples and of the grain, as a factor of their slope */
const RIPPLE_HEIGHT = 0.038;
const GRAIN_HEIGHT = 0.35;
/** edge of one grain tile in meters */
const GRAIN_TILE = 2.6;

/** curved wind lines: direction, spacing, bend length and bend, offset, share; lengths in meters */
const LINES = [
  { x: 0.88, z: 0.47, spacing: 0.32, bendLength: 4.8, bend: 1.35, phase: 0.4, share: 0.52 },
  { x: 0.76, z: 0.65, spacing: 0.54, bendLength: 7.2, bend: 0.95, phase: 1.9, share: 0.33 },
  { x: 0.91, z: 0.42, spacing: 1.75, bendLength: 14, bend: 1.1, phase: 3.2, share: 0.15 },
] as const;

const grainTexture = new DataTexture(buildGrain(), GRAIN_SIZE, GRAIN_SIZE);
grainTexture.wrapS = grainTexture.wrapT = RepeatWrapping;
grainTexture.magFilter = LinearFilter;
grainTexture.minFilter = LinearMipmapLinearFilter;
grainTexture.generateMipmaps = true;
grainTexture.needsUpdate = true;

/** shade, slope x and slope z of the grain at this place, each 0..1 */
export const sandGrain = texture(grainTexture, positionWorld.xz.div(GRAIN_TILE));

/** Height, slope x and slope z of one wind line, exact, so no neighbours have to be sampled. */
function windLine({ x, z, spacing, bendLength, bend, phase, share }: (typeof LINES)[number]): Node<'vec3'> {
  const wave = (2 * Math.PI) / spacing, curve = (2 * Math.PI) / bendLength;
  const at = positionWorld.xz;
  const across = at.x.mul(-z * curve).add(at.y.mul(x * curve)).add(phase);
  const arg = at.x.mul(x * wave).add(at.y.mul(z * wave)).add(sin(across).mul(bend));
  const bendSlope = cos(across).mul(bend * curve);
  const c = cos(arg).mul(share * spacing);
  return vec3(sin(arg).mul(share * spacing), c.mul(bendSlope.mul(-z).add(x * wave)), c.mul(bendSlope.mul(x).add(z * wave)));
}

/** Terrain normal in view space, with wind ripples and grain on near sand; `sand` is 1 on sand, 0 on rock. */
export function sandNormal(sand: Node<'float'>): Node<'vec3'> {
  const tilted = Fn(() => {
    const slope = vec2(0, 0).toVar();
    const near = float(1).sub(smoothstep(FADE.start, FADE.end, length(positionWorld.xz.sub(cameraPosition.xz))));
    const amount = near.mul(sand).toVar();
    const grain = sandGrain.toVar();
    // far sand and rock skip the ripples
    If(amount.greaterThan(0), () => {
      const lines = windLine(LINES[0]).add(windLine(LINES[1])).add(windLine(LINES[2])).toVar();
      const level = smoothstep(LEVEL.from, LEVEL.full, normalWorldGeometry.y);
      slope.assign(lines.yz.mul(level.mul(RIPPLE_HEIGHT)).add(grain.yz.sub(0.5).mul(GRAIN_HEIGHT)).mul(amount));
    });
    return normalWorldGeometry.sub(vec3(slope.x, 0, slope.y)).normalize();
  })();
  return cameraViewMatrix.mul(vec4(tilted, 0)).xyz;
}
