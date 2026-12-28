import { DirectionalLight, HemisphereLight, Scene, Vector3 } from 'three/webgpu';
import type { Atmosphere } from '../clouds/vendor/atmosphere.js';
import { SUN } from '../shared/config';
import { viewLimit } from './blocks';
import { daylight, sunDirection } from './daytime';
import { PLANET_RADIUS } from './density';

/** share of the sky light left at night */
const NIGHT_LIGHT = 0.14;

/**
 * The game's hazy sky and warm sun, turned to the viewer's up; high above the ground it becomes space. The sun
 * circles the planet, so there is day and night.
 */
export function createSky(scene: Scene, atmosphere: Atmosphere) {
  const reach = viewLimit(0);
  const up = new Vector3();
  /** how much of the day is left where the viewer is */
  let day = 1;
  scene.fogNode = atmosphere.fogNode;
  scene.backgroundNode = atmosphere.backgroundNode;

  const sun = new DirectionalLight(SUN.color, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.5;
  sun.shadow.radius = 4;
  const size = 70;
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 300 });
  const skyLight = new HemisphereLight(0xcfd8ea, 0x8a5f3f, 1.1);
  scene.add(sun, sun.target, skyLight);
  const towardsSun = new Vector3();

  return {
    shadow: sun.shadow,
    towardsSun,
    get daylight(): number {
      return day;
    },
    update(viewer: Vector3, timeOfDay: number): void {
      const height = Math.max(0, viewer.length() - PLANET_RADIUS - 40);
      up.copy(viewer).normalize();
      skyLight.position.copy(up);
      sunDirection(timeOfDay, towardsSun);
      day = daylight(up, towardsSun);
      // seen from space, the sun lights one half of the planet by itself
      const inSpace = Math.min(1, height / 600);
      sun.intensity = 3 * (day + (1 - day) * inSpace);
      skyLight.intensity = 1.1 * (NIGHT_LIGHT + (1 - NIGHT_LIGHT) * day);
      atmosphere.update(viewer, day, reach * 0.3 + height * 6, reach * 0.95 + height * 20);
      sun.target.position.copy(viewer);
      sun.position.copy(viewer).addScaledVector(towardsSun, 150);
    },
  };
}
