import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three/webgpu';
import {
  cameraPosition, cameraViewMatrix, cos, float, Fn, If, length, normalWorldGeometry, positionWorld, sin, smoothstep,
  texture, vec2, vec3, vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import { buildGrain, GRAIN_SIZE } from '../world/sand-grain';

/** relief and grain fade out between these distances, in meters */
const FADE = { start: 12, end: 45 } as const;
/** ripples lie only where the ground is this level (y of the normal) */
const LEVEL = { from: 0.9, full: 0.98 } as const;
/** height of the ripples and of the grain, as a factor of their slope */
const RIPPLE_HEIGHT = 0.038;
const GRAIN_HEIGHT = 0.35;
/** edge of one grain tile in meters */
const GRAIN_TILE = 5.3;

/** the fine lines are gone sooner, far away they only look like hatching */
const FINE_FADE = { start: 5, end: 18 } as const;

/** wandering wind lines: direction, spacing, bend length and bend, offset, share; lengths in meters */
const FINE_LINES = [
  { x: 0.99, z: 0.14, spacing: 0.34, bendLength: 2.3, bend: 2.4, phase: 0.4, share: 0.34 },
  { x: 0.62, z: 0.78, spacing: 0.53, bendLength: 3.7, bend: 2.1, phase: 1.9, share: 0.3 },
] as const;
const BROAD_LINE = { x: 0.91, z: 0.42, spacing: 1.75, bendLength: 8, bend: 2.2, phase: 3.2, share: 0.15 } as const;
/** length of the patches in which one or the other fine line wins, in meters */
const PATCH = 4.3;

const grainTexture = new DataTexture(buildGrain(), GRAIN_SIZE, GRAIN_SIZE);
grainTexture.wrapS = grainTexture.wrapT = RepeatWrapping;
grainTexture.magFilter = LinearFilter;
grainTexture.minFilter = LinearMipmapLinearFilter;
grainTexture.generateMipmaps = true;
grainTexture.needsUpdate = true;

/** shade, slope x and slope z of the grain at this place, each 0..1 */
export const sandGrain = texture(grainTexture, positionWorld.xz.div(GRAIN_TILE));

/** Slope in x and z of one wind line, exact, so no neighbours have to be sampled. */
function windLine({ x, z, spacing, bendLength, bend, phase, share }: (typeof FINE_LINES)[number] | typeof BROAD_LINE): Node<'vec2'> {
  const wave = (2 * Math.PI) / spacing, curve = (2 * Math.PI) / bendLength;
  const at = positionWorld.xz;
  const across = at.x.mul(-z * curve).add(at.y.mul(x * curve)).add(phase);
  // a second bend of unrelated length keeps the first from repeating
  const second = across.mul(2.31).add(at.x.mul(x * curve * 0.73)).add(at.y.mul(z * curve * 0.73));
  const arg = at.x.mul(x * wave).add(at.y.mul(z * wave)).add(sin(across).mul(bend)).add(sin(second).mul(bend * 0.35));
  const bendSlope = cos(across).mul(bend * curve);
  const secondSlope = cos(second).mul(bend * 0.35 * curve);
  const c = cos(arg).mul(share * spacing);
  return vec2(
    c.mul(bendSlope.mul(-z).add(secondSlope.mul(-z * 2.31 + x * 0.73)).add(x * wave)),
    c.mul(bendSlope.mul(x).add(secondSlope.mul(x * 2.31 + z * 0.73)).add(z * wave)),
  );
}

/** Terrain normal in view space, with wind ripples and grain on near sand; `sand` is 1 on sand, 0 on rock. */
export function sandNormal(sand: Node<'float'>): Node<'vec3'> {
  const tilted = Fn(() => {
    const slope = vec2(0, 0).toVar();
    const distance = length(positionWorld.xz.sub(cameraPosition.xz));
    const near = float(1).sub(smoothstep(FADE.start, FADE.end, distance));
    const amount = near.mul(sand).toVar();
    const grain = sandGrain.toVar();
    // far sand and rock skip the ripples
    If(amount.greaterThan(0), () => {
      const at = positionWorld.xz.mul((2 * Math.PI) / PATCH);
      const patch = sin(at.x.add(sin(at.y.mul(0.7)).mul(2))).mul(sin(at.y.mul(0.83).add(1.7))).mul(0.5).add(0.5).toVar();
      const fine = windLine(FINE_LINES[0]).mul(patch).add(windLine(FINE_LINES[1]).mul(float(1).sub(patch))).mul(1.6);
      const lines = windLine(BROAD_LINE).add(fine.mul(float(1).sub(smoothstep(FINE_FADE.start, FINE_FADE.end, distance))));
      const level = smoothstep(LEVEL.from, LEVEL.full, normalWorldGeometry.y);
      slope.assign(lines.mul(level.mul(RIPPLE_HEIGHT)).add(grain.yz.sub(0.5).mul(GRAIN_HEIGHT)).mul(amount));
    });
    return normalWorldGeometry.sub(vec3(slope.x, 0, slope.y)).normalize();
  })();
  return cameraViewMatrix.mul(vec4(tilted, 0)).xyz;
}
