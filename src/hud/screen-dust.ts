import { Color, MeshBasicNodeMaterial, QuadMesh, type WebGPURenderer } from 'three/webgpu';
import { float, mix, screenUV, smoothstep, texture, uniform, vec2 } from 'three/tsl';
import { dustTexture } from '../world/dust-texture';
import { dustEnvelope } from './dust-envelope';

/** Full screen dust, for the own landing and for the gusts of the storm: four texture reads per pixel, drawn only while visible. */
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

  // the storm: flat streaks that slide across the visor, thin in the middle of the view
  const veil = uniform(0);
  const shift = uniform(0);
  const tilt = uniform(0);
  const veilColor = uniform(new Color());
  const at = screenUV.add(vec2(shift, tilt));
  const wide = texture(dustTexture, at.mul(vec2(0.7, 2.6))).r;
  const thin = texture(dustTexture, at.mul(vec2(1.1, 6.5)).add(vec2(shift.mul(0.7), 0.37))).r;
  const middle = smoothstep(0.1, 0.55, screenUV.sub(0.5).length()).mul(0.7).add(0.3);
  const gusts = smoothstep(0.9, 1.45, wide.add(thin)).mul(middle).mul(veil);
  const landing = cloud.mul(alpha);

  const material = new MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false });
  // darker than the sand, or tone mapping turns it into a white out
  material.colorNode = mix(veilColor, color.mul(fine.mul(0.6).add(0.45)), landing.div(landing.add(gusts).max(0.001)));
  material.opacityNode = landing.max(gusts);
  const quad = new QuadMesh(material);

  let time = 0, duration = 0, peak = 0;

  return {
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
    /** the gust layer: how much it covers and how far it has slid, in screens */
    storm(strength: number, slide: number, lean: number, tint: Color): void {
      veil.value = strength;
      shift.value = slide;
      tilt.value = lean;
      veilColor.value.copy(tint).multiplyScalar(0.75);
    },
    render(renderer: WebGPURenderer): void {
      if (alpha.value > 0.001 || veil.value > 0.001) quad.render(renderer);
    },
  };
}

export type ScreenDust = ReturnType<typeof createScreenDust>;
