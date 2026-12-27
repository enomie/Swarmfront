import RAPIER from '@dimforge/rapier3d-simd-compat';
import { ACESFilmicToneMapping, PerspectiveCamera, Euler, PointLight, Quaternion, Scene, Vector3, WebGPURenderer } from 'three/webgpu';
import { createFlyCamera } from './app/fly-camera';
import { getLocale, onLocaleChange, t } from './app/i18n';
import { formatViewLink, parseViewLink } from './app/view-link';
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
import { createSway, updateSway } from './player/sway';
import { createScope } from './weapon/scope';
import { AIM, LAMP_INTENSITY, SCOPE, scopeGrowth, VIEW_FOV, WEAPONS } from './shared/config';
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
  const walker = createWalker(RAPIER, world, input);
  const flyCamera = createFlyCamera(camera, input);
  const viewModel = createViewModel();
  const arsenal = createArsenal();
  const footsteps = createFootsteps();
  const dust = createDust();
  const impacts = createImpacts(RAPIER, world, dust, blasts, audio);
  const footprints = createFootprints(RAPIER, world, footprintLog);
  const shots = createShots(RAPIER, world, impacts);
  const shake = createShake();
  const rockets = createRockets(RAPIER, world, dust, impacts, audio);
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
  const openViewLink = (): void => {
    const view = parseViewLink(location.hash);
    if (!view) return;
    isFlying = view.isFlying;
    input.look.yaw = view.yaw;
    input.look.pitch = view.pitch;
    if (isFlying) camera.position.set(view.x, view.y, view.z);
    else walker.teleport(view.x, view.y, view.z);
  };
  openViewLink();
  window.addEventListener('hashchange', openViewLink);
  // replacing the entry neither fills the history nor fires hashchange
  setInterval(() => {
    const { x, y, z } = isFlying ? camera.position : walker.position;
    const link = formatViewLink({ x, y, z, yaw: input.look.yaw, pitch: input.look.pitch, isFlying });
    if (link !== location.hash) history.replaceState(null, '', link);
  }, 500);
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
  let wasReloading: string | null = null;
  const eye = new Vector3();
  const tip = new Vector3();
  const sway = createSway();
  const scope = createScope();
  const swayTurn = new Quaternion(), aim = new Quaternion(), angles = new Euler();
  const mark = new Vector3(), guide = new Vector3();
  const sightRay = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
  let aimed = 0, lastYaw = input.look.yaw, lastPitch = input.look.pitch;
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
      const material = walker.ground() === 'sand' ? 'Sand' : 'Rock';
      const name = footfall === 'land' ? `land${material}` : `step${material}${1 + Math.floor(Math.random() * 3)}`;
      audio.play(name, { volume: footfall === 'land' ? 1 : 0.5, speed: 0.93 + Math.random() * 0.14 });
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
    const craters = chunks.update(camera.position.x, camera.position.z);
    sky.update(camera.position);
    audio.follow(camera);
    jetpackSound.update(walker.jetpack, !isFlying);

    const isTriggerHeld = !isFlying && !walker.landing.isDown && input.isFiring();
    const fired = updateArsenal(arsenal, isTriggerHeld, seconds);

    const isAiming = !isFlying && !walker.landing.isDown && input.isAiming()
      && arsenal.switching === 0 && arsenal.magazines[arsenal.current].reloading === 0;
    aimed += (Number(isAiming) - aimed) * (1 - Math.exp(-14 * seconds));
    const optics = AIM[arsenal.shown];
    camera.fov = VIEW_FOV + (optics.fov - VIEW_FOV) * aimed;
    camera.updateProjectionMatrix();
    const zoom = Math.tan((camera.fov * Math.PI) / 360) / Math.tan((VIEW_FOV * Math.PI) / 360);
    input.setSensitivity(1 - aimed * (1 - zoom * (arsenal.shown === 'rifle' ? 0.45 : 0.8)));
    updateSway(sway, {
      turnYaw: input.look.yaw - lastYaw,
      turnPitch: input.look.pitch - lastPitch,
      speed: walker.speed(),
      gait: footsteps.gait,
      isGrounded: walker.isGrounded(),
      aim: aimed,
      weight: optics.sway,
    }, seconds);
    lastYaw = input.look.yaw;
    lastPitch = input.look.pitch;
    swayTurn.setFromEuler(angles.set(sway.pitch, sway.yaw, 0, 'YXZ'));
    aim.copy(camera.quaternion).multiply(swayTurn);
    // where the weapon points on the screen, -1..1 from the middle
    mark.set(0, 0, -1).applyQuaternion(swayTurn);
    const half = Math.tan((camera.fov * Math.PI) / 360);
    mark.set(mark.x / -mark.z / (half * camera.aspect), mark.y / -mark.z / half, 0);
    hud.aim((mark.x * window.innerWidth) / 2, (-mark.y * window.innerHeight) / 2, arsenal.shown, aimed);

    if (fired > 0) viewModel.muzzle(camera, tip);
    for (let i = 0; i < fired; i++) {
      if (arsenal.current === 'launcher') rockets.fire(camera, walker.collider, tip, aim, isAiming);
      else shots.fire(WEAPONS[arsenal.current], camera, walker.collider, tip, aim);
    }
    if (fired > 0) {
      viewModel.shoot(arsenal.current);
      // the own weapon is right at the ears
      audio.play(arsenal.current, { volume: 0.7, speed: 0.96 + Math.random() * 0.08 });
    }
    shots.update(seconds);
    // a guided rocket flies to what the eyes look at
    const isGuiding = isAiming && arsenal.current === 'launcher';
    if (isGuiding) {
      guide.set(0, 0, -1).applyQuaternion(camera.quaternion);
      Object.assign(sightRay.origin, { x: camera.position.x, y: camera.position.y, z: camera.position.z });
      Object.assign(sightRay.dir, { x: guide.x, y: guide.y, z: guide.z });
      const seen = world.castRay(sightRay, WEAPONS.launcher.range, true, undefined, undefined, walker.collider);
      guide.multiplyScalar(seen?.timeOfImpact ?? WEAPONS.launcher.range).add(camera.position);
    }
    rockets.update(seconds, walker.collider, isGuiding ? guide : null);
    const detonation = rockets.takeDetonation();
    if (detonation) startShake(shake, detonation.distanceTo(camera.position));
    impacts.reshape(craters);
    footprints.update(camera.position.x, camera.position.z);
    impacts.update(seconds);
    hud.update(arsenal, walker.jetpack, !isFlying);

    Object.assign(up.origin, walker.eyePosition(eye));
    const isUnderRock = world.castRay(up, 40, true, undefined, undefined, walker.collider) !== null;
    if (!isFlying) landingDust(seconds, walker.landing, walker.position, isUnderRock ? DUST_CAVE : DUST_SAND);
    dust.update(seconds);
    screenDust.update(seconds);
    const magazines = arsenal.magazines[arsenal.shown];
    // one click for the magazine out, one for the new one in
    const reloading = magazines.reloading > 0 ? arsenal.shown : null;
    if (reloading !== wasReloading) audio.play('reload', { volume: 0.6 });
    wasReloading = reloading;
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
        aim: aimed,
        sway: swayTurn,
      },
      camera,
    );
    hint.hidden = chunks.progress() >= 1;

    renderer.clear();
    renderer.render(scene, camera);
    if (!isFlying) {
      renderer.clearDepth();
      renderer.render(viewModel.scene, viewModel.camera);
      if (arsenal.shown === 'rifle' && aimed > SCOPE.appearsAt) {
        scope.render(renderer, scene, camera, viewModel.camera, aim, mark, scopeGrowth(aimed));
      }
      screenDust.render(renderer);
    }
  });

  // lets the console and automated checks jump around
  if (import.meta.env.DEV) Object.assign(window, { debug: { footprintLog, audio, camera, input, walker, arsenal, chunks, blasts, world, RAPIER, dust, screenDust } });
}

void start();
