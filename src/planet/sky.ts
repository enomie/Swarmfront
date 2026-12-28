import { Color, DirectionalLight, Fog, HemisphereLight, Scene, Vector3 } from 'three/webgpu';
import { color, mix, normalWorldGeometry, smoothstep, uniform } from 'three/tsl';
import { FOG_COLOR, SKY_COLOR, SUN } from '../shared/config';
import { viewLimit } from './blocks';
import { daylight, sunDirection } from './daytime';
import { PLANET_RADIUS } from './density';

const NIGHT_FOG = 0x0d1020;
const NIGHT_SKY = 0x05070f;
/** share of the sky light left at night */
const NIGHT_LIGHT = 0.14;

/**
 * The game's hazy sky and warm sun, turned to the viewer's up; high above the ground it becomes space. The sun
 * circles the planet, so there is day and night.
 */
export function createSky(scene: Scene) {
  const reach = viewLimit(0);
  const up = uniform(new Vector3(0, 1, 0));
  const air = uniform(1);
  /** how much of the day is left where the viewer is */
  const day = uniform(1);
  const dayFog = new Color(FOG_COLOR), nightFog = new Color(NIGHT_FOG);
  const fog = new Fog(FOG_COLOR, reach * 0.3, reach * 0.95);
  scene.fog = fog;
  const haze = mix(
    mix(color(nightFog), color(dayFog), day),
    mix(color(new Color(NIGHT_SKY)), color(new Color(SKY_COLOR)), day),
    smoothstep(0, 0.45, normalWorldGeometry.dot(up)),
  );
  scene.backgroundNode = mix(color(new Color(0x07080d)), haze, air);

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
      return day.value;
    },
    update(viewer: Vector3, timeOfDay: number): void {
      const height = Math.max(0, viewer.length() - PLANET_RADIUS - 40);
      up.value.copy(viewer).normalize();
      skyLight.position.copy(up.value);
      sunDirection(timeOfDay, towardsSun);
      day.value = daylight(up.value, towardsSun);
      // seen from space, the sun lights one half of the planet by itself
      const inSpace = Math.min(1, height / 600);
      sun.intensity = 3 * (day.value + (1 - day.value) * inSpace);
      skyLight.intensity = 1.1 * (NIGHT_LIGHT + (1 - NIGHT_LIGHT) * day.value);
      fog.color.copy(nightFog).lerp(dayFog, day.value);
      air.value = Math.max(0, 1 - height / 600);
      fog.near = reach * 0.3 + height * 6;
      fog.far = reach * 0.95 + height * 20;
      sun.target.position.copy(viewer);
      sun.position.copy(viewer).addScaledVector(towardsSun, 150);
    },
  };
}
