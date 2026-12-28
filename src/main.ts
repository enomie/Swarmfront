import RAPIER from '@dimforge/rapier3d-simd-compat';
import { ACESFilmicToneMapping, PerspectiveCamera, PointLight, Scene, Vector3, WebGPURenderer } from 'three/webgpu';
import { createFlyCamera } from './app/fly-camera';
import { getLocale, onLocaleChange, t } from './app/i18n';
import { syncViewLink } from './app/view-link-sync';
import { createToolbar } from './app/toolbar';
import { createAudio } from './audio/game-audio';
import { createJetpackSound } from './player/jetpack-sound';
import { createInput } from './app/input';
import { createViewModel } from './player/view-model';
import { createWalker } from './player/walker';
import { createFootsteps, updateFootsteps } from './player/footsteps';
import { landingPose } from './player/landing';
import { createHud } from './hud/hud';
import { createScreenDust } from './hud/screen-dust';
import { createLandingDust } from './player/landing-dust';
import { createDust, DUST_CAVE, DUST_SAND } from './world/dust';
import { createAiming } from './player/aiming';
import { createSoldierSounds } from './player/soldier-sounds';
import { createScope } from './weapon/scope';
import { LAMP_INTENSITY, VIEW_FOV, WEAPONS } from './shared/config';
import { createArsenal, cycleWeapon, reloadWeapon, selectWeapon, switchLower, updateArsenal, WEAPON_IDS } from './weapon/arsenal';
import { createRockets } from './weapon/rockets';
import { createShake, startShake, updateShake } from './player/shake';
import { createFootprintLog } from './world/footprint-log';
import { createFootprints } from './world/footprints';
import { createImpacts } from './world/impacts';
import { createShots } from './weapon/shots';
import './style.css';
import { createBlastLog } from './terrain/blasts';
import { createChunks } from './world/chunks';
import { createTerrainMaterial } from './world/material';
import { createSky } from './world/sky';
import { aimRay, createSight } from './world/rays';

async function start(): Promise<void> {
  const hint = document.querySelector<HTMLElement>('#hint')!;
  onLocaleChange(() => {
    document.title = t('app.title');
    hint.textContent = t('app.loading');
    document.documentElement.lang = getLocale();
  });
  createToolbar();
  const audio = createAudio();
  const jetpackSound = createJetpackSound(audio);
  await RAPIER.init();
  const renderer = new WebGPURenderer({ antialias: true });
  await renderer.init();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  document.body.append(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(VIEW_FOV, 1, 0.1, 600);
  camera.rotation.order = 'YXZ';
  const lamp = new PointLight(0xffd9a0, LAMP_INTENSITY, 40, 1.6);
  camera.add(lamp);
  scene.add(camera);

  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const blasts = createBlastLog();
  const footprintLog = createFootprintLog();
  const chunks = createChunks(RAPIER, world, createTerrainMaterial(), blasts, footprintLog);
  scene.add(chunks.root);
  const sky = createSky(scene);
  const input = createInput(renderer.domElement);
  const walker = createWalker(RAPIER, world, input, chunks.isHard);
  const flyCamera = createFlyCamera(camera, input);
  const viewModel = createViewModel();
  viewModel.prepare(renderer);
  const arsenal = createArsenal();
  const footsteps = createFootsteps();
  const dust = createDust();
  const impacts = createImpacts(RAPIER, world, dust, blasts, audio, chunks.isBoulder);
  const footprints = createFootprints(RAPIER, world, footprintLog, chunks.isHard);
  const shots = createShots(RAPIER, world, impacts, chunks.plants);
  const shake = createShake();
  const rockets = createRockets(RAPIER, world, dust, impacts, audio, chunks.plants);
  scene.add(shots.root, rockets.root, impacts.root, footprints.root, dust.root);
  const screenDust = createScreenDust();
  const landingDust = createLandingDust(dust, screenDust);
  const hud = createHud();
  let isFlying = false;
  input.onPress((code) => {
    if (code === 'KeyL') lamp.visible = !lamp.visible;
    if (code === 'KeyR' && !isFlying && !walker.landing.isDown) reloadWeapon(arsenal);
    const id = WEAPON_IDS[['Digit1', 'Digit2', 'Digit3'].indexOf(code)];
    if (id && !walker.landing.isDown) selectWeapon(arsenal, id);
    if (code !== 'KeyF') return;
    isFlying = !isFlying;
    // the soldier lands where the flight ended
    if (!isFlying) walker.teleport(camera.position.x, camera.position.y, camera.position.z);
  });
  syncViewLink({ input, camera, walker, isFlying: () => isFlying, setFlying: (next) => (isFlying = next) });
  input.onWheel((step) => {
    if (!walker.landing.isDown) cycleWeapon(arsenal, step);
  });
  const up = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
  renderer.autoClear = false;

  const resize = (): void => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    viewModel.camera.aspect = camera.aspect;
    viewModel.camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  let last = performance.now();
  const eye = new Vector3(), tip = new Vector3(), guide = new Vector3();
  const aiming = createAiming(camera, input);
  const scope = createScope(sky.shadow);
  const sight = createSight(RAPIER, world);
  const sounds = createSoldierSounds(audio);
  renderer.setAnimationLoop((now: number) => {
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    camera.rotation.set(input.look.pitch, input.look.yaw, 0);
    if (isFlying) flyCamera.update(seconds);
    else {
      walker.update(seconds);
      walker.eyePosition(camera.position);
    }
    const stance = landingPose(walker.landing);
    const footfall = isFlying ? null : updateFootsteps(footsteps, walker.speed(), walker.isGrounded(), seconds);
    if (footfall) {
      footprints.add(walker.position, input.look.yaw, footfall, footsteps.isLeft, walker.collider);
      sounds.footfall(footfall, walker.ground());
    }
    // lying on the ground, the lamp would burn out the sand right in front of it
    lamp.intensity = LAMP_INTENSITY * (isFlying ? 1 : 1 - stance.lower) ** 2;
    if (!isFlying) {
      camera.position.y -= stance.drop;
      camera.rotation.x += stance.pitch;
    }
    const jolt = updateShake(shake, seconds);
    camera.rotation.x += jolt.pitch;
    camera.rotation.y += jolt.yaw;
    camera.rotation.z = (isFlying ? 0 : stance.roll) + jolt.roll;
    const craters = chunks.update(camera.position.x, camera.position.z, seconds);
    sky.update(camera.position);
    audio.follow(camera);
    jetpackSound.update(walker.jetpack, !isFlying);

    const canAct = !isFlying && !walker.landing.isDown;
    const isTriggerHeld = canAct && input.isFiring();
    const fired = updateArsenal(arsenal, isTriggerHeld, seconds);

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
    impacts.reshape(craters);
    footprints.update(camera.position.x, camera.position.z);
    impacts.update(seconds);
    hud.update(arsenal, walker.jetpack, !isFlying);

    const isUnderRock = world.castRay(aimRay(up, walker.eyePosition(eye)), 40, true, undefined, undefined, walker.collider, undefined, chunks.plants.isNotPlant) !== null;
    if (!isFlying) landingDust(seconds, walker.landing, walker.position, isUnderRock ? DUST_CAVE : DUST_SAND);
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
        weapon: arsenal.shown,
        loaded: magazines.loaded,
        lower: Math.min(1, stance.lower + switchLower(arsenal)),
        reload: magazines.reloading > 0 ? 1 - magazines.reloading / WEAPONS[arsenal.shown].reloadSeconds : 0,
        aim: amount,
        sway: aiming.turn,
      },
      camera,
    );
    hint.hidden = chunks.progress() >= 1;

    renderer.clear();
    renderer.render(scene, camera);
    if (!isFlying) {
      const optic = viewModel.optic();
      if (optic) scope.render(renderer, scene, camera, viewModel.camera, optic, amount, direction);
      renderer.clearDepth();
      renderer.render(viewModel.scene, viewModel.camera);
      screenDust.render(renderer);
    }
  });

  // lets the console and automated checks jump around
  if (import.meta.env.DEV) Object.assign(window, { debug: { footprintLog, audio, camera, input, walker, arsenal, chunks, blasts, world, RAPIER, dust, screenDust } });
}

void start();
