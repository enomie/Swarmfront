import { Color, DirectionalLight, Fog, HemisphereLight, Scene, Vector3 } from 'three/webgpu';
import { color, mix, normalWorldGeometry, smoothstep } from 'three/tsl';
import { CHUNK_SIZE, FOG_COLOR, SKY_COLOR, SUN, VIEW_RADIUS } from '../shared/config';

/** Hazy sky, warm sun with shadows around the viewer, fog that hides the loading edge. */
export function createSky(scene: Scene) {
  const reach = CHUNK_SIZE * VIEW_RADIUS;
  scene.fog = new Fog(FOG_COLOR, reach * 0.3, reach * 0.95);
  scene.backgroundNode = mix(color(new Color(FOG_COLOR)), color(new Color(SKY_COLOR)), smoothstep(0, 0.45, normalWorldGeometry.y));

  const sun = new DirectionalLight(SUN.color, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.5;
  // soft edges hide the steps of the terrain and of the shadow map
  sun.shadow.radius = 4;
  const size = 70;
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 300 });
  scene.add(sun, sun.target, new HemisphereLight(0xcfd8ea, 0x8a5f3f, 1.1));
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
