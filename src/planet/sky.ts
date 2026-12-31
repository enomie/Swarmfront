import { anchor, fromAnchor } from '../shared/anchor';
import { Color, Scene, Vector3, type Node } from 'three/webgpu';
import { cameraPosition, fog, normalize, positionWorld, vertexStage } from 'three/tsl';
import type { Atmosphere } from '../clouds/vendor/atmosphere.js';
import { HAZE_PER_VERTEX } from '../shared/config';
import { createSun, SKY_LIGHT_INTENSITY, SUN_INTENSITY } from '../world/sun';
import { viewLimit } from './blocks';
import { daylight, morningShare, starTurn, sunDirection } from './daytime';
import { PLANET_RADIUS } from './density';

/** share of the sky light left at night */
const NIGHT_LIGHT = 0.14;

/**
 * The game's hazy sky and warm sun, turned to the viewer's up; high above the ground it becomes space. The sun
 * circles the planet, so there is day and night.
 */
export function createSky(scene: Scene, atmosphere: Atmosphere) {
  const reach = viewLimit(0);
  const up = new Vector3(), seenFrom = new Vector3();
  /** how much of the day is left where the viewer is */
  let day = 1;
  scene.fogNode = HAZE_PER_VERTEX
    ? fog(
      vertexStage(atmosphere.colorToward(normalize(positionWorld.sub(cameraPosition))) as Node<'vec3'>),
      vertexStage(atmosphere.amount(cameraPosition, positionWorld) as Node<'float'>),
    )
    : atmosphere.fogNode;
  scene.backgroundNode = atmosphere.backgroundNode;

  const { sun, skyLight } = createSun();
  scene.add(sun, sun.target, skyLight);
  const towardsSun = new Vector3();
  const sunColor = new Color().copy(sun.color), skyColor = new Color().copy(skyLight.color);

  return {
    shadow: sun.shadow,
    towardsSun,
    /** what a low sun multiplies the sun light by */
    sunTint: atmosphere.sunTint,
    get daylight(): number {
      return day;
    },
    update(viewer: Vector3, timeOfDay: number): void {
      const height = Math.max(0, viewer.length() - PLANET_RADIUS - 40);
      up.copy(viewer).normalize();
      // its light comes from where it stands, as the scene sees it
      skyLight.position.copy(anchor).add(up);
      sunDirection(timeOfDay, towardsSun);
      day = daylight(up, towardsSun);
      starTurn(timeOfDay, atmosphere.starTurn);
      // seen from space, the sun lights one half of the planet by itself
      const inSpace = Math.min(1, height / 600);
      sun.intensity = SUN_INTENSITY * (day + (1 - day) * inSpace);
      skyLight.intensity = SKY_LIGHT_INTENSITY * (NIGHT_LIGHT + (1 - NIGHT_LIGHT) * day);
      atmosphere.update(fromAnchor(viewer, seenFrom), day, reach * 0.3 + height * 6, reach * 0.95 + height * 20, towardsSun, morningShare(up, towardsSun));
      sun.color.copy(sunColor).multiply(atmosphere.sunTint);
      skyLight.color.copy(skyColor).multiply(atmosphere.skyTint);
      sun.target.position.copy(viewer);
      sun.position.copy(viewer).addScaledVector(towardsSun, 150);
    },
  };
}
