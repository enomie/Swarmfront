import RAPIER from '@dimforge/rapier3d-simd-compat';
import { ACESFilmicToneMapping, Euler, PerspectiveCamera, PointLight, Quaternion, Scene, Vector3, WebGPURenderer } from 'three/webgpu';
import { getLocale, onLocaleChange, t } from './app/i18n';
import type { MenuContent } from './app/menu';
import { createToolbar } from './app/toolbar';
import { createAudio } from './audio/game-audio';
import { createAtmosphere } from './clouds/vendor/atmosphere.js';
import { createClouds } from './clouds/vendor/clouds.js';
import { createHud } from './hud/hud';
import { createScreenDust } from './hud/screen-dust';
import { createAiming } from './player/aiming';
import { createFootsteps, updateFootsteps } from './player/footsteps';
import { createJetpackSound } from './player/jetpack-sound';
import { createLandingDust } from './player/landing-dust';
import { createShake, startShake, updateShake } from './player/shake';
import { createSoldierSounds } from './player/soldier-sounds';
import { createViewModel } from './player/view-model';
import { createArsenal, cycleWeapon, reloadWeapon, selectWeapon, switchLower, updateArsenal, WEAPON_IDS } from './weapon/arsenal';
import { createRockets } from './weapon/rockets';
import { createScope } from './weapon/scope';
import { createBlastLog, type Crater } from './terrain/blasts';
import { createShots } from './weapon/shots';
import { createDust, DUST_CAVE, DUST_SAND } from './world/dust';
import { createFootprintLog } from './world/footprint-log';
import { createFootprints } from './world/footprints';
import { createPlants } from './world/plants';
import { createImpacts } from './world/impacts';
import { createRockCheck, createSight } from './world/rays';
import { createInput } from './app/input';
import { parseViewLink } from './app/view-link';
import { syncViewLink } from './app/view-link-sync';
import { landingPose } from './player/landing';
import { createWalker } from './player/walker';
import { BLAST, DAY_SECONDS, FOG_COLOR, LAMP_INTENSITY, SKY_COLOR, VIEW_FOV, WEAPONS } from './shared/config';
import { makeWorldRound } from './shared/up';
import { createBlockDents } from './planet/block-dents';
import { createBlockRegions } from './planet/block-regions';
import { createViewAbove } from './planet/controls';
import { advanceTime } from './planet/daytime';
import { createSkyLight } from './planet/sky-light';
import { createFarPlants } from './planet/far-plants';
import { createPlantCells } from './planet/plant-cells';
import { createGroundColliders } from './planet/ground-colliders';
import { PLANET_RADIUS } from './planet/density';
import { createPlanetMaterial, planetRock } from './planet/material';
import { createBoulders } from './planet/boulders';
import { createSky } from './planet/sky';
import { openYaw, planetFooting, startPlace } from './planet/start-place';
import { createStreaming } from './planet/streaming';
import './style.css';

const MENU: MenuContent = {
  controls: [{
    title: 'menu.on-foot',
    rows: [
      ['key.click', 'action.look'],
      ['key.wasd', 'action.walk'],
      ['key.space', 'action.jump'],
      ['key.shift', 'action.run'],
      ['key.left-button', 'action.fire'],
      ['key.right-button', 'action.aim'],
      ['key.weapons', 'action.weapon'],
      ['key.reload', 'action.reload'],
      ['key.lamp', 'action.lamp'],
      ['key.view-above', 'action.view-above'],
      ['key.escape', 'action.free-mouse'],
    ],
  }],
  tips: ['tip.mouse', 'tip.jetpack', 'tip.fall', 'tip.lamp'],
};

async function start(): Promise<void> {
  makeWorldRound();
  const hint = document.querySelector<HTMLElement>('#hint')!;
  let loading = '';
  onLocaleChange(() => {
    document.title = t('app.title');
    loading = t('app.loading');
    document.documentElement.lang = getLocale();
  });
  createToolbar(MENU);
  const audio = createAudio();
  const jetpackSound = createJetpackSound(audio);
  const material = createPlanetMaterial();
  const blasts = createBlastLog();
  const streaming = createStreaming(material, blasts);
  // the address holds the view, as in the game, so the same sight can be opened again
  const link = parseViewLink(location.hash);
  const start = link ? new Vector3(link.x, link.y, link.z) : startPlace();
  const yaw = link ? link.yaw : openYaw(start);
  // the workers build the ground while the renderer starts up
  const frame = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), start.clone().normalize());
  streaming.update(start.toArray(), new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).applyQuaternion(frame).toArray());
  const renderer = new WebGPURenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  const canvas = renderer.domElement;
  document.body.append(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(VIEW_FOV, 1, 0.1, PLANET_RADIUS * 20);
  const atmosphere = createAtmosphere({
    radius: PLANET_RADIUS, horizonColor: FOG_COLOR, zenithColor: SKY_COLOR,
  });
  const sky = createSky(scene, atmosphere);
  const boulders = createBoulders(material);
  const regions = createBlockRegions(material, streaming.root);
  scene.add(streaming.root, regions.root, boulders.root);
  await Promise.all([renderer.init(), RAPIER.init()]);
  const clouds = createClouds(renderer, { radius: PLANET_RADIUS, atmosphere, groundColor: FOG_COLOR });
  scene.add(clouds.mesh);
  // no gravity of its own: down is different everywhere on a planet
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  const colliders = createGroundColliders(RAPIER, world, streaming.root);

  const plants = createPlants(RAPIER, world, planetRock);
  const plantCells = createPlantCells(plants);
  const farPlants = createFarPlants(renderer, plants, plantCells);
  scene.add(plants.root, farPlants.root);
  /** hard like rock: boulders and the petrified wood of plants */
  const isHard = (collider: RAPIER.Collider): boolean => colliders.isBoulder(collider) || plants.isPlant(collider);

  let viewCamera: PerspectiveCamera | undefined;
  const resize = (): void => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    if (!viewCamera) return;
    viewCamera.aspect = camera.aspect;
    viewCamera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  const above = createViewAbove(canvas, start);
  const input = createInput(canvas, () => !above.isOn);
  input.look.yaw = yaw;
  input.look.pitch = link?.pitch ?? -0.08;
  const footprintLog = createFootprintLog();
  const walker = createWalker(RAPIER, world, input, isHard, planetFooting(start));
  const clock = { timeOfDay: link?.timeOfDay ?? 0 };
  syncViewLink({ input, camera, walker, isFlying: () => false, setFlying: () => {}, clock });
  const lamp = new PointLight(0xffd9a0, LAMP_INTENSITY, 40, 1.6);
  camera.add(lamp);
  scene.add(camera);
  let isLampOn = true;

  const viewModel = createViewModel();
  viewModel.prepare(renderer);
  viewCamera = viewModel.camera;
  resize();
  const arsenal = createArsenal();
  const footsteps = createFootsteps();
  const dust = createDust();
  const impacts = createImpacts(RAPIER, world, dust, blasts, audio, isHard);
  const footprints = createFootprints(RAPIER, world, footprintLog, isHard, (x, y, z, nx, ny, nz) =>
    createSkyLight(blasts.craters, [x, y, z])(x, y, z, nx, ny, nz));
  const shots = createShots(RAPIER, world, impacts, plants);
  const shake = createShake();
  const dents = createBlockDents(streaming.root, blasts, footprintLog);
  /** craters that appeared in the ground in the last frame */
  let craters: Crater[] = [];
  const rockets = createRockets(RAPIER, world, dust, impacts, audio, plants);
  scene.add(shots.root, rockets.root, impacts.root, footprints.root, dust.root);
  const screenDust = createScreenDust();
  const landingDust = createLandingDust(dust, screenDust);
  const hud = createHud();
  const aiming = createAiming(camera, input);
  const scope = createScope(sky.shadow);
  const sight = createSight(RAPIER, world);
  const checkRock = createRockCheck(RAPIER, world, plants.isNotPlant);
  const sounds = createSoldierSounds(audio);
  input.onPress((code) => {
    // switched off by its intensity: hiding a light would compile all shaders anew
    if (code === 'KeyL') isLampOn = !isLampOn;
    if (above.isOn || walker.landing.isDown) return;
    if (code === 'KeyR') reloadWeapon(arsenal);
    const id = WEAPON_IDS[['Digit1', 'Digit2', 'Digit3'].indexOf(code)];
    if (id) selectWeapon(arsenal, id);
  });
  // to compare the two levels of detail at the same place
  if (import.meta.env.DEV) {
    input.onPress((code) => {
      if (code !== 'KeyK') return;
      streaming.grading = streaming.grading === 'fine' ? 'coarse' : 'fine';
    });
  }
  input.onWheel((step) => {
    if (!above.isOn && !walker.landing.isDown) cycleWeapon(arsenal, step);
  });
  renderer.autoClear = false;

  const look = new Euler(0, 0, 0, 'YXZ'), turn = new Quaternion(), looking = new Vector3();
  const eye = new Vector3(), tip = new Vector3(), guide = new Vector3();
  let last = performance.now();
  // lets the console and automated checks look at the physics
  if (import.meta.env.DEV) Object.assign(window, { debug: { walker, input, world, RAPIER, blasts, streaming, plants, plantCells, farPlants, boulders, arsenal, footprintLog, camera, clouds, renderer } });

  /** the weapon and hands, drawn over the world */
  const renderViewModel = (): void => {
    const optic = viewModel.optic();
    if (optic) scope.render(renderer, scene, camera, viewModel.camera, optic, aiming.amount, aiming.direction);
    renderer.clearDepth();
    renderer.render(viewModel.scene, viewModel.camera);
    screenDust.render(renderer);
  };

  renderer.setAnimationLoop((now: number) => {
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    colliders.update(walker.position.toArray(), boulders.obstacles);
    world.step();
    // what lies around a crater settles once its new ground is solid
    impacts.reshape(craters);
    for (const { position, reach } of boulders.blast(craters)) footprintLog.erase(position, reach * 1.3);
    plantCells.blast(craters);
    farPlants.blast(craters);
    for (const crater of craters) footprintLog.erase(crater, crater.radius + BLAST.craterRoughness);
    const isOnFoot = !above.isOn;
    if (isOnFoot) walker.update(seconds);
    const stance = landingPose(walker.landing);
    const footfall = isOnFoot ? updateFootsteps(footsteps, walker.speed(), walker.isGrounded(), seconds) : null;
    if (footfall) {
      footprints.add(walker.position, walker.heading(input.look.yaw), footfall, footsteps.isLeft, walker.collider);
      sounds.footfall(footfall, walker.ground());
    }
    sounds.grunt(walker.takeVoiceEvent());
    const jolt = updateShake(shake, seconds);
    walker.eyePosition(camera.position).addScaledVector(walker.up, -stance.drop);
    look.set(input.look.pitch + stance.pitch + jolt.pitch, input.look.yaw + jolt.yaw, stance.roll + jolt.roll);
    camera.quaternion.copy(walker.frame).multiply(turn.setFromEuler(look));
    audio.follow(camera);
    jetpackSound.update(walker.jetpack, isOnFoot);

    const canAct = isOnFoot && !walker.landing.isDown;
    const fired = updateArsenal(arsenal, canAct && input.isFiring(), seconds);
    const isAiming = canAct && input.isAiming()
      && arsenal.switching === 0 && arsenal.magazines[arsenal.current].reloading === 0;
    aiming.update({
      isAiming, weapon: arsenal.shown, speed: walker.speed(), gait: footsteps.gait, isGrounded: walker.isGrounded(),
    }, seconds);
    const { amount, mark, direction } = aiming;
    hud.aim((mark.x * window.innerWidth) / 2, (-mark.y * window.innerHeight) / 2, arsenal.shown, amount);
    if (fired > 0) {
      viewModel.muzzle(camera, tip);
      for (let i = 0; i < fired; i++) {
        if (arsenal.current === 'launcher') rockets.fire(camera, walker.collider, tip, direction, isAiming);
        else shots.fire(WEAPONS[arsenal.current], camera, walker.collider, tip, direction);
      }
      viewModel.shoot(arsenal.current);
      sounds.shot(arsenal.current);
    }
    shots.update(seconds);
    // a guided rocket flies to what the eyes look at
    const isGuiding = isAiming && arsenal.current === 'launcher';
    if (isGuiding) sight(camera.position, camera.quaternion, WEAPONS.launcher.range, walker.collider, guide);
    rockets.update(seconds, walker.collider, isGuiding ? guide : null);
    const detonation = rockets.takeDetonation();
    if (detonation) startShake(shake, detonation.distanceTo(camera.position));
    dents.update(camera.position);
    regions.update(camera.position.toArray());
    footprints.update(camera.position);
    impacts.update(seconds);
    hud.update(arsenal, walker.jetpack, isOnFoot);

    const isUnderRock = checkRock(walker.eyePosition(eye), walker.up, walker.collider);
    if (isOnFoot) landingDust(seconds, walker.landing, walker.position, isUnderRock ? DUST_CAVE : DUST_SAND);
    dust.update(seconds);
    screenDust.update(seconds);
    const magazines = arsenal.magazines[arsenal.shown];
    sounds.reload(magazines.reloading > 0 ? arsenal.shown : null);
    viewModel.update(
      seconds,
      {
        speed: walker.isGrounded() ? walker.speed() : 0,
        gait: footsteps.gait,
        yaw: input.look.yaw,
        pitch: input.look.pitch,
        isUnderRock,
        towardsSun: sky.towardsSun,
        daylight: sky.daylight,
        weapon: arsenal.shown,
        loaded: magazines.loaded,
        lower: Math.min(1, stance.lower + switchLower(arsenal)),
        reload: magazines.reloading > 0 ? 1 - magazines.reloading / WEAPONS[arsenal.shown].reloadSeconds : 0,
        aim: amount,
        sway: aiming.turn,
      },
      camera,
    );

    const view = above.isOn ? above.camera : camera;
    if (above.isOn) {
      above.camera.aspect = camera.aspect;
      above.camera.updateProjectionMatrix();
      above.update();
    } else {
      boulders.update(walker.position, streaming.progress === 1);
    }
    plantCells.update(walker.position, streaming.progress === 1 && boulders.isComplete, seconds);
    farPlants.update(walker.position);
    boulders.root.visible = plants.root.visible = farPlants.root.visible = !above.isOn;
    clock.timeOfDay = advanceTime(clock.timeOfDay, seconds, DAY_SECONDS);
    sky.update(view.position, clock.timeOfDay);
    // lying on the ground, the lamp would burn out the sand right in front of it
    lamp.intensity = isLampOn && !above.isOn ? LAMP_INTENSITY * (1 - stance.lower) ** 2 : 0;
    craters = streaming.update(view.position.toArray(), view.getWorldDirection(looking).toArray());
    const isBuilt = streaming.progress >= 1;
    // while developing, the other grading is named so the two are not mixed up
    const grading = import.meta.env.DEV && streaming.grading === 'fine' ? 'LOD fine' : '';
    clouds.sunDirection.copy(sky.towardsSun);
    clouds.render(view);
    renderer.clear();
    renderer.render(scene, view);
    if (!above.isOn) renderViewModel();
    // while developing, the draw calls of the whole frame are shown against the budget
    const draws = import.meta.env.DEV ? `${renderer.info.render.drawCalls} draws` : '';
    hint.hidden = isBuilt && !grading && !draws;
    hint.textContent = [isBuilt ? '' : `${loading} ${Math.round(streaming.progress * 100)} %`, grading, draws].join(' ').trim();
  });
}

void start();
