import { Color, MeshBasicNodeMaterial, QuadMesh, type WebGPURenderer } from 'three/webgpu';
import { float, screenUV, smoothstep, texture, uniform, vec2 } from 'three/tsl';
import { dustTexture } from '../world/dust-texture';
import { dustEnvelope } from './dust-envelope';

/** Full screen dust for the own landing: two texture reads per pixel, drawn only while visible. */
export function createScreenDust() {
  const color = uniform(new Color());
  const alpha = uniform(0);
  const age = uniform(0);

  const coarse = texture(dustTexture, screenUV.mul(vec2(0.9, 0.75)).add(vec2(0, age.mul(0.12)))).r;
  const fine = texture(dustTexture, screenUV.yx.mul(vec2(2.1, 1.7)).add(vec2(age.mul(-0.07), age.mul(0.2)))).r;
  // thick at the bottom and the sides, creeping inwards while it grows
  const reach = float(0.3).add(age.mul(0.2));
  const bottom = smoothstep(float(1).sub(reach), float(1.05), screenUV.y);
  const sides = smoothstep(0.22, 0.55, screenUV.x.sub(0.5).abs()).mul(0.6);
  const cloud = bottom.add(sides).add(coarse.add(fine).sub(1).mul(1.6)).clamp(0, 1);

  const material = new MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false });
  // darker than the sand, or tone mapping turns it into a white out
  material.colorNode = color.mul(fine.mul(0.6).add(0.45));
  material.opacityNode = cloud.mul(alpha);
  const quad = new QuadMesh(material);

  let time = 0, duration = 0, peak = 0;

  return {
    /** draws once, unseen, so it is built before it is first needed */
    warmUp(renderer: WebGPURenderer): void {
      alpha.value = 0;
      quad.render(renderer);
    },
    burst(strength: number, seconds: number, tint: Color): void {
      time = 0;
      duration = seconds;
      peak = strength;
      color.value.copy(tint);
    },
    update(seconds: number): void {
      time += seconds;
      age.value = time;
      alpha.value = peak * dustEnvelope(time, duration);
    },
    render(renderer: WebGPURenderer): void {
      if (alpha.value > 0.001) quad.render(renderer);
    },
  };
}

export type ScreenDust = ReturnType<typeof createScreenDust>;
