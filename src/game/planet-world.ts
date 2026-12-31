import { anchor, followAnchor, onAnchorShift } from '../shared/anchor';
import RAPIER from '@dimforge/rapier3d-simd-compat';
import { Vector3 } from 'three/webgpu';
import type { Audio } from '../audio/game-audio';
import { createAtmosphere } from '../clouds/vendor/atmosphere.js';
import { createClouds } from '../clouds/vendor/clouds.js';
import { createBlockDents } from '../planet/block-dents';
import { createBlockRegions } from '../planet/block-regions';
import { createBoulderColliders } from '../planet/boulder-colliders';
import { createBoulders } from '../planet/boulders';
import { advanceTime, isSunSet } from '../planet/daytime';
import { MAX_DEPTH, PLANET_RADIUS } from '../planet/density';
import { createFarPlants } from '../planet/far-plants';
import { createGroundColliders } from '../planet/ground-colliders';
import { createGroundShadow } from '../planet/ground-shadow';
import { planetRock } from '../planet/material';
import { createPlantCells } from '../planet/plant-cells';
import { createPlantSpotSource } from '../planet/plant-spot-source';
import { createSky } from '../planet/sky';
import { createSkyLight } from '../planet/sky-light';
import { createGodRays } from '../sun/god-rays';
import { createSunDisc } from '../sun/sun-disc';
import { BLAST, CLOUD_LAYER, DAY_SECONDS, DUSK, FOG_COLOR, SKY_COLOR, STARS, SUN, SUN_SHINE, TICK_SECONDS } from '../shared/config';
import { meter } from '../measure/vendor/meter';
import type { Crater } from '../terrain/blasts';
import { createDust } from '../world/dust';
import { createFootprintLog } from '../world/footprint-log';
import { createFootprints } from '../world/footprints';
import { createImpacts } from '../world/impacts';
import { createPlants } from '../world/plants/plants';
import { clamp } from '../shared/math';
import type { Ground } from './ground';
import { revealAll } from './reveal';
import type { Stage } from './stage';

/** The planet with all that lies, grows and flies on it, apart from the soldier. */
export async function createPlanetWorld({ renderer, scene, camera }: Stage, ground: Ground, audio: Audio) {
  const { material, blasts, streaming, link } = ground;
  const atmosphere = createAtmosphere({
    radius: PLANET_RADIUS, horizonColor: FOG_COLOR, zenithColor: SKY_COLOR, stars: STARS, dusk: DUSK,
  });
  const sky = createSky(scene, atmosphere);
  const boulders = createBoulders(material);
  const regions = createBlockRegions(material, streaming.root);
  const groundShadow = createGroundShadow(streaming.root);
  groundShadow.seenBy(sky.shadow.camera);
  scene.add(streaming.root, regions.root, groundShadow.root, boulders.root);
  await Promise.all([renderer.init(), RAPIER.init()]);
  const clouds = createClouds(renderer, { radius: PLANET_RADIUS, solidRadius: PLANET_RADIUS - MAX_DEPTH, isGroundBelow: true, atmosphere, groundColor: FOG_COLOR, ...CLOUD_LAYER });
  scene.add(clouds.mesh);
  // drawn before the clouds, so they cover it; the rock hides it by depth
  const sunDisc = createSunDisc({ sunDirection: sky.towardsSun, color: SUN.color, ...SUN_SHINE });
  scene.add(sunDisc.object);
  const godRays = createGodRays({
    renderer, scene, camera, sunDirection: sky.towardsSun, strength: SUN_SHINE.godRayStrength, cover: clouds.coverNode,
  });
  // no gravity of its own: down is different everywhere on a planet
  const physics = new RAPIER.World({ x: 0, y: 0, z: 0 });
  physics.timestep = TICK_SECONDS;
  onAnchorShift((delta) => {
    // everything the scene holds keeps its place on the planet, the scene as a whole moves
    scene.position.copy(anchor).negate();
    scene.updateMatrixWorld(true);
    atmosphere.centre.copy(anchor).negate();
    clouds.centre.copy(anchor).negate();
    const shift = (body: RAPIER.RigidBody | RAPIER.Collider): void => {
      const { x, y, z } = body.translation();
      body.setTranslation({ x: x - delta.x, y: y - delta.y, z: z - delta.z }, false);
    };
    physics.forEachRigidBody(shift);
    // those of a body go with it
    physics.forEachCollider((collider) => void (collider.parent() ?? shift(collider)));
  });
  const groundColliders = createGroundColliders(RAPIER, physics, streaming.root);
  const boulderColliders = createBoulderColliders(RAPIER, physics);

  // a larger fruit sounds deeper
  const plants = createPlants(RAPIER, physics, planetRock, (sound, point, size) => {
    audio.playAt(sound, point, { speed: clamp((0.8 / size) ** 0.35, 0.75, 1.3) });
  });
  const plantSpots = createPlantSpotSource();
  const plantCells = createPlantCells(plants, plantSpots);
  const farPlants = createFarPlants(renderer, plants, plantSpots, plantCells);
  // the places around the spawn point are searched first; their plants stand before the match begins
  plantCells.update(ground.start, false, 0);
  /** hard like rock: boulders and the petrified wood of plants */
  const isHard = (collider: RAPIER.Collider): boolean => boulderColliders.isBoulder(collider) || plants.isPlant(collider);

  const footprintLog = createFootprintLog();
  const dust = createDust();
  const impacts = createImpacts(RAPIER, physics, dust, blasts, audio, isHard);
  const footprints = createFootprints(RAPIER, physics, footprintLog, isHard, (x, y, z, nx, ny, nz) =>
    createSkyLight(blasts.craters, [x, y, z])(x, y, z, nx, ny, nz));
  const dents = createBlockDents(streaming.root, blasts, footprintLog);
  scene.add(plants.root, farPlants.root, impacts.root, footprints.root, dust.root);

  const clock = { timeOfDay: link?.timeOfDay ?? 0 };
  const looking = new Vector3();
  /** the god rays have drawn once, so their shaders are ready */
  let isWarm = false;

  /** what new craters do to all that lies and grows around them; the boulders are gone already */
  const settleCraters = (fresh: Crater[], gone: ReturnType<typeof boulders.blast>): void => {
    impacts.reshape(fresh, gone);
    for (const { position, reach } of gone) footprintLog.erase(position, reach * 1.3);
    for (const crater of fresh) footprintLog.erase(crater, crater.radius + BLAST.craterRoughness);
    plantCells.blast(fresh);
    farPlants.blast(fresh);
  };

  return {
    physics, sky, clouds, clock, streaming, blasts, boulders, plants, plantCells, farPlants,
    footprintLog, footprints, dust, impacts, isHard,
    /** share of the surroundings of the start that is built, in 0..1 */
    get prepared(): number {
      if (streaming.progress < 1) return streaming.progress * 0.9;
      const isReady = boulders.isComplete && plantCells.isComplete && plants.isSettled && farPlants.isComplete && regions.isComplete && groundShadow.isComplete;
      return isReady ? 1 : 0.9;
    },
    /** draws everything once, also what is still hidden, so nothing is built for the first time in the match */
    warmUp(): void {
      const restore = revealAll(scene);
      godRays.render();
      // drawn straight to the screen at night, which takes other shaders
      renderer.render(scene, camera);
      restore();
    },
    /** first of a tick: the collisions around the soldier, and what the last new craters do */
    tick(walkerPosition: Vector3): void {
      // first, so that all of this tick is placed from the same anchor
      followAnchor(walkerPosition);
      const viewer = walkerPosition.toArray();
      // blasted ground is made solid block by block, and shown once all of it is
      const waiting = streaming.waiting;
      let at = meter.start();
      if (waiting && groundColliders.prepare(viewer, waiting)) streaming.commit();
      if (waiting) meter.stop('tick.crater.ground', at);
      const fresh = streaming.takeApplied();
      at = meter.start();
      // first, so that nothing becomes solid or settles onto a boulder that is gone
      const gone = boulders.blast(fresh);
      if (fresh.length > 0) meter.stop('tick.crater.boulders', at);
      at = meter.start();
      groundColliders.update(viewer);
      boulderColliders.update(viewer, boulders);
      plantCells.solidify(walkerPosition);
      meter.stop('tick.colliders', at);
      at = meter.start();
      physics.step();
      meter.stop('tick.physics', at);
      // once the new ground is solid
      at = meter.start();
      settleCraters(fresh, gone);
      if (fresh.length > 0) meter.stop('tick.crater.settle', at);
    },
    /** marks and effects, after the soldier has moved and fired */
    update(seconds: number, eye: Vector3): void {
      dents.update(eye);
      regions.update(eye.toArray());
      // not while the first blocks arrive one by one, each of which would build it anew
      const at = meter.start();
      if (streaming.progress === 1) groundShadow.update(eye.toArray(), sky.towardsSun);
      meter.stop('view.shadow', at);
      footprints.update(eye);
      impacts.update(seconds);
      dust.update(seconds);
    },
    /** gusts of dust thicken the air */
    setHaze(times: number): void {
      atmosphere.haze.value = times;
    },
    /** only for comparing what the clouds cost; they are on in the game */
    setClouds(isOn: boolean): void {
      clouds.mesh.visible = isOn;
      clouds.strength = isOn ? 1 : 0;
    },
    /** draws the world; with god rays unless the planet hides the sun */
    draw(): void {
      // behind the planet the sun casts no rays, wherever one looks
      if (!(isWarm && isSunSet(camera.position, sky.towardsSun))) {
        godRays.render();
        isWarm = true;
      } else renderer.render(scene, camera);
    },
    /** the time of day goes on, also while the map is open */
    pass(seconds: number): void {
      clock.timeOfDay = advanceTime(clock.timeOfDay, seconds, DAY_SECONDS);
    },
    /** last of a frame: what the soldier sees, and the ground built for it */
    show(walkerPosition: Vector3, seconds: number): void {
      boulders.update(walkerPosition, streaming.progress === 1);
      plantCells.update(walkerPosition, streaming.progress === 1 && boulders.isComplete, seconds);
      farPlants.update(walkerPosition);
      sky.update(camera.position, clock.timeOfDay);
      plants.lookFrom(walkerPosition, sky.towardsSun);
      streaming.update(camera.position.toArray(), camera.getWorldDirection(looking).toArray());
      clouds.sunDirection.copy(sky.towardsSun);
      if (clouds.mesh.visible) meter.pass('clouds', () => clouds.render(camera));
    },
  };
}

export type PlanetWorld = Awaited<ReturnType<typeof createPlanetWorld>>;
