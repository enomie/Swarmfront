import { DirectionalLight, HemisphereLight } from 'three/webgpu';
import { SUN } from '../shared/config';

export const SUN_INTENSITY = 3;
export const SKY_LIGHT_INTENSITY = 1.1;

/** The warm sun with shadows around the viewer, and the light the sky gives. */
export function createSun() {
  const sun = new DirectionalLight(SUN.color, SUN_INTENSITY);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.5;
  // soft edges hide the steps of the terrain and of the shadow map
  sun.shadow.radius = 4;
  const size = 70;
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 300 });
  return { sun, skyLight: new HemisphereLight(0xcfd8ea, 0x8a5f3f, SKY_LIGHT_INTENSITY) };
}
