import {
  cameraPosition, cameraViewMatrix, cos, float, Fn, If, length, normalWorldGeometry, positionWorld, sin, smoothstep,
  texture, vec2, vec3, vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import {
  createGrainTexture, FINE_FADE, FINE_STRENGTH, GRAIN_HEIGHT, GRAIN_TILE, LEVEL, RELIEF_FADE, RIPPLE_HEIGHT, WIND_LINES,
} from '../world/ground-look';

/** the wandering wind lines on the flat ground: direction and offset of each */
const [FINE_A, FINE_B, BROAD] = WIND_LINES;
const FINE_LINES = [{ x: 0.99, z: 0.14, phase: 0.4, ...FINE_A }, { x: 0.62, z: 0.78, phase: 1.9, ...FINE_B }] as const;
const BROAD_LINE = { x: 0.91, z: 0.42, phase: 3.2, ...BROAD } as const;
/** length of the patches in which one or the other fine line wins, in meters */
const PATCH = 4.3;

const grainTexture = createGrainTexture();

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
    const near = float(1).sub(smoothstep(RELIEF_FADE.start, RELIEF_FADE.end, distance));
    const amount = near.mul(sand).toVar();
    const grain = sandGrain.toVar();
    // far sand and rock skip the ripples
    If(amount.greaterThan(0), () => {
      const at = positionWorld.xz.mul((2 * Math.PI) / PATCH);
      const patch = sin(at.x.add(sin(at.y.mul(0.7)).mul(2))).mul(sin(at.y.mul(0.83).add(1.7))).mul(0.5).add(0.5).toVar();
      const fine = windLine(FINE_LINES[0]).mul(patch).add(windLine(FINE_LINES[1]).mul(float(1).sub(patch))).mul(FINE_STRENGTH);
      const lines = windLine(BROAD_LINE).add(fine.mul(float(1).sub(smoothstep(FINE_FADE.start, FINE_FADE.end, distance))));
      const level = smoothstep(LEVEL.from, LEVEL.full, normalWorldGeometry.y);
      slope.assign(lines.mul(level.mul(RIPPLE_HEIGHT)).add(grain.yz.sub(0.5).mul(GRAIN_HEIGHT)).mul(amount));
    });
    return normalWorldGeometry.sub(vec3(slope.x, 0, slope.y)).normalize();
  })();
  return cameraViewMatrix.mul(vec4(tilted, 0)).xyz;
}
