// The weather map, baked once on the GPU: a marble flow carries large noise, round holes are cut into it.
// The map holds the cloud value and its square, so its mipmaps tell how far the values lie round the mean.
import {
  Data3DTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NodeMaterial, QuadMesh, RedFormat,
  RenderTarget, RepeatWrapping, UnsignedByteType, Vector4,
} from 'three/webgpu';
import {
  Fn, If, Loop, asin, atan, clamp, cos, cross, dot, exp, float, floor, fract, max, mix, normalize, screenUV, sin,
  smoothstep, texture, texture3D, uniformArray, vec2, vec3, vec4,
} from 'three/tsl';
import { createEddies, randomVolume, soften } from './noise.js';

export const NOISE_SIZE = 128;
const EDDIES = 90;
const FLOW_STEPS = 24;
/** the size of a large hole in the space the pattern is computed in; `holeSize` is mapped onto it */
const PATTERN_HOLE = 350000;
const SMALL_HOLE = 90000;
/** share of the marble flow that drags the holes along */
const CARRY = 0.35;

export function createNoiseTexture(bytes) {
  const volume = new Data3DTexture(bytes, NOISE_SIZE, NOISE_SIZE, NOISE_SIZE);
  volume.format = RedFormat;
  volume.type = UnsignedByteType;
  volume.wrapS = volume.wrapT = volume.wrapR = RepeatWrapping;
  volume.magFilter = volume.minFilter = LinearFilter;
  volume.needsUpdate = true;
  return volume;
}

function directionOf(at) {
  const angle = at.sub(0.5).mul(vec2(Math.PI * 2, -Math.PI));
  return vec3(cos(angle.y).mul(sin(angle.x)), sin(angle.y), cos(angle.y).mul(cos(angle.x)));
}

/** round noise with one look, turned against the axes; a shape is about one cell wide */
export function roundNoise(volume, p, cell) {
  const turned = vec3(dot(p, vec3(0.36, 0.48, -0.8)), dot(p, vec3(-0.8, 0.6, 0)), dot(p, vec3(0.48, 0.64, 0.6))).div(cell);
  return texture3D(volume, turned.mul(2.5 / NOISE_SIZE), 0).r.sub(0.5);
}

function createPass(target, fragment, renderer) {
  const material = new NodeMaterial();
  material.fragmentNode = fragment;
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  new QuadMesh(material).render(renderer);
  renderer.setRenderTarget(previous);
  material.dispose();
}

export function bakeWeather(renderer, { seed, width, holeSize, radius, coverage, swirl }) {
  const raw = createNoiseTexture(randomVolume(NOISE_SIZE, seed));
  const round = createNoiseTexture(soften(randomVolume(NOISE_SIZE, seed), NOISE_SIZE));
  const eddies = createEddies(EDDIES, seed + 1);
  const centres = uniformArray(eddies.map(({ centre, radius: size }) => new Vector4(...centre, size)));
  const turns = uniformArray(eddies.map(({ turn }) => new Vector4(turn, 0, 0, 0)));

  const noise = (p, cell, offset) => {
    const q = p.div(cell).add(offset);
    const f = fract(q);
    const w = f.mul(f).mul(f).mul(f.mul(f.mul(6).sub(15)).add(10));
    return texture3D(raw, floor(q).add(w).add(0.5).div(NOISE_SIZE), 0).r.mul(2).sub(1);
  };
  const stream = (p) => noise(p, 0.2, 3).add(noise(p, 0.09, 17).mul(0.45)).add(noise(p, 0.043, 41).mul(0.2));
  const flow = (p) => {
    const e = 0.01;
    const slope = vec3(
      stream(p.add(vec3(e, 0, 0))).sub(stream(p.sub(vec3(e, 0, 0)))),
      stream(p.add(vec3(0, e, 0))).sub(stream(p.sub(vec3(0, e, 0)))),
      stream(p.add(vec3(0, 0, e))).sub(stream(p.sub(vec3(0, 0, e)))),
    ).div(2 * e);
    const v = cross(vec3(0, 1, 0), p).mul(sin(asin(clamp(p.y, -1, 1)).mul(7)).mul(0.16))
      .add(cross(p, slope).mul(0.009)).toVar();
    Loop(EDDIES, ({ i }) => {
      const eddy = centres.element(i);
      const q = p.sub(eddy.xyz);
      const r2 = dot(q, q).div(eddy.w.mul(eddy.w));
      If(r2.lessThan(6), () => {
        v.addAssign(cross(eddy.xyz, p).mul(turns.element(i).x)
          .add(eddy.xyz.sub(p.mul(dot(p, eddy.xyz))).mul(0.15)).mul(exp(r2.mul(-0.9))));
      });
    });
    return v;
  };

  // xyz: where the air came from, w: the paint it carried along
  const marble = new RenderTarget(512, 256, { type: HalfFloatType, depthBuffer: false });
  marble.texture.wrapS = RepeatWrapping;
  createPass(marble, Fn(() => {
    const start = directionOf(screenUV);
    const p = start.toVar();
    Loop(FLOW_STEPS, () => {
      const middle = normalize(p.sub(flow(p).mul(0.5 / FLOW_STEPS)));
      p.assign(normalize(p.sub(flow(middle).div(FLOW_STEPS))));
    });
    const paint = cos(asin(clamp(p.y, -1, 1)).mul(7)).mul(0.05).toVar();
    Loop(EDDIES, ({ i }) => {
      const eddy = centres.element(i);
      const q = p.sub(eddy.xyz).div(eddy.w);
      const r2 = dot(q, q);
      If(r2.lessThan(8), () => {
        const east = normalize(cross(vec3(0, 1, 0), eddy.xyz));
        const angle = atan(dot(q, cross(eddy.xyz, east)), dot(q, east));
        paint.addAssign(exp(r2.mul(-0.5)).mul(0.05).mul(cos(angle.mul(2)).add(0.35)));
      });
    });
    return vec4(p.sub(start), paint);
  })(), renderer);

  const virtualRadius = (radius * PATTERN_HOLE) / holeSize;
  const map = new RenderTarget(width, width / 2, { type: HalfFloatType, depthBuffer: false, generateMipmaps: true });
  map.texture.wrapS = RepeatWrapping;
  map.texture.minFilter = LinearMipmapLinearFilter;
  map.texture.generateMipmaps = true;
  createPass(map, Fn(() => {
    const off = directionOf(screenUV).mul(virtualRadius);
    const m = texture(marble.texture, screenUV).mul(swirl);
    const calm = noise(off, 2 ** 21, 5).add(noise(off, 2 ** 20, 11).mul(0.5));
    const cover = noise(off, 2 ** 22, 23).add(noise(off, 2 ** 20, 31).mul(0.5));
    const carried = off.add(m.xyz.mul(virtualRadius).mul(clamp(calm.mul(1.5).add(0.9), 0.3, 1.4)));
    const value = noise(carried, 2 ** 20, 47).mul(0.45).add(noise(carried, 2 ** 17, 53).mul(0.35))
      .add(noise(carried, 2 ** 17, 61).mul(0.3)).add(noise(carried, 2 ** 16, 67).mul(0.23))
      .add(noise(off, 2 ** 15, 71).mul(0.18)).add(noise(off, 2 ** 14, 79).mul(0.14))
      .add(m.w).add(clamp(cover.add(coverage - 0.04), -0.45, 0.18 + Math.max(0, coverage)));
    // large holes, and small ones only where a second large noise, taken elsewhere, picks them
    const at = off.add(m.xyz.mul(virtualRadius).mul(CARRY));
    const holes = (n) => float(1).sub(smoothstep(-0.17, -0.01, n));
    const pick = holes(roundNoise(round, at.add(vec3(7.1e6, -3.3e6, 5.2e6)), PATTERN_HOLE));
    const open = float(1).sub(float(1).sub(holes(roundNoise(round, at, PATTERN_HOLE)))
      .mul(float(1).sub(pick.mul(holes(roundNoise(round, at, SMALL_HOLE))))));
    const cloud = smoothstep(-0.04, 0.42, mix(value, float(-0.2), max(open, 0)));
    return vec4(cloud, cloud.mul(cloud), 0, 1);
  })(), renderer);

  marble.dispose();
  raw.dispose();
  return { map, round };
}
