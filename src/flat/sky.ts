import { Color, Fog, Scene, Vector3 } from 'three/webgpu';
import { color, mix, normalWorldGeometry, smoothstep } from 'three/tsl';
import { CHUNK_SIZE, FOG_COLOR, SKY_COLOR, SUN, VIEW_RADIUS } from '../shared/config';
import { createSun } from '../world/sun';

/** Hazy sky, warm sun with shadows around the viewer, fog that hides the loading edge. */
export function createSky(scene: Scene) {
  const reach = CHUNK_SIZE * VIEW_RADIUS;
  scene.fog = new Fog(FOG_COLOR, reach * 0.3, reach * 0.95);
  scene.backgroundNode = mix(color(new Color(FOG_COLOR)), color(new Color(SKY_COLOR)), smoothstep(0, 0.45, normalWorldGeometry.y));

  const { sun, skyLight } = createSun();
  scene.add(sun, sun.target, skyLight);
  const towardsSun = new Vector3(...SUN.direction).normalize().multiplyScalar(150);

  return {
    /** for further renderings of the same frame, which can reuse the shadow map */
    shadow: sun.shadow,
    update(viewer: Vector3): void {
      sun.target.position.copy(viewer);
      sun.position.copy(viewer).add(towardsSun);
    },
  };
}
