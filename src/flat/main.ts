import RAPIER from '@dimforge/rapier3d-simd-compat';
import { ACESFilmicToneMapping, PerspectiveCamera, PointLight, Scene, Vector3, WebGPURenderer } from 'three/webgpu';
import { createFlyCamera } from './fly-camera';
import { getLocale, onLocaleChange, t } from '../app/i18n';
import { syncViewLink } from '../app/view-link-sync';
import type { MenuContent } from '../app/menu';
import { createToolbar } from '../app/toolbar';
import { createAudio } from '../audio/game-audio';
import { createJetpackSound } from '../player/jetpack-sound';
import { createInput } from '../app/input';
import { createWalker } from '../player/walker';
import { createFootsteps, updateFootsteps } from '../player/footsteps';
import { landingPose } from '../player/landing';
import { createScreenDust } from '../hud/screen-dust';
import { createLandingDust } from '../player/landing-dust';
import { createDust, DUST_CAVE, DUST_SAND } from '../world/dust';
import { createSoldierSounds } from '../player/soldier-sounds';
import { createFootprintLog } from '../world/footprint-log';
import { createFootprints } from '../world/footprints';
import { LAMP_INTENSITY, VIEW_FOV } from '../shared/config';
import '../style.css';
import { flatFooting } from './footing';
import { createFlatSky } from './footprint-sky';
import { createRockCheck } from '../world/rays';
import { createBlastLog } from '../terrain/blasts';
import { createChunks } from './chunks';
import { createTerrainMaterial } from './material';
import { createSky } from './sky';

/** walking and looking only, so the menu lists nothing else */
const MENU: MenuContent = {
  page: 'flat',
  controls: [
    {
      title: 'menu.on-foot',
      rows: [
        ['key.click', 'action.look'],
        ['key.wasd', 'action.walk'],
        ['key.space', 'action.jump'],
        ['key.shift', 'action.run'],
        ['key.lamp', 'action.lamp'],
        ['key.fly', 'action.fly'],
        ['key.escape', 'action.free-mouse'],
      ],
    },
    {
      title: 'menu.flying',
      rows: [
        ['key.wasd', 'action.fly-move'],
        ['key.up-down', 'action.up-down'],
        ['key.shift', 'action.faster'],
        ['key.fly', 'action.land'],
      ],
    },
  ],
  tips: ['tip.mouse', 'tip.jetpack', 'tip.fall', 'tip.lamp'],
};

const UP = { x: 0, y: 1, z: 0 };

async function start(): Promise<void> {
  const hint = document.querySelector<HTMLElement>('#hint')!;
  onLocaleChange(() => {
    document.title = t('app.title');
    hint.textContent = t('app.loading');
    document.documentElement.lang = getLocale();
  });
  createToolbar(MENU);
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
  const walker = createWalker(RAPIER, world, input, chunks.isHard, flatFooting);
  const flyCamera = createFlyCamera(camera, input);
  const footsteps = createFootsteps();
  const dust = createDust();
  const footprints = createFootprints(RAPIER, world, footprintLog, chunks.isHard, createFlatSky());
  scene.add(footprints.root, dust.root);
  const screenDust = createScreenDust();
  const landingDust = createLandingDust(dust, screenDust);
  let isFlying = false;
  input.onPress((code) => {
    if (code === 'KeyL') lamp.visible = !lamp.visible;
    if (code !== 'KeyF') return;
    isFlying = !isFlying;
    // the soldier lands where the flight ended
    if (!isFlying) walker.teleport(camera.position.x, camera.position.y, camera.position.z);
  });
  syncViewLink({ input, camera, walker, isFlying: () => isFlying, setFlying: (next) => (isFlying = next) });
  const checkRock = createRockCheck(RAPIER, world, chunks.plants.isNotPlant);
  renderer.autoClear = false;

  const resize = (): void => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  let last = performance.now();
  const eye = new Vector3();
  const sounds = createSoldierSounds(audio);
  renderer.setAnimationLoop((now: number) => {
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    camera.rotation.set(input.look.pitch, input.look.yaw, 0);
    if (isFlying) flyCamera.update(seconds);
    else {
      walker.update(seconds);
      // the demo has no ticks; each frame sees its taps once
      input.endTick();
      walker.eyePosition(camera.position);
    }
    const stance = landingPose(walker.landing);
    const footfall = isFlying ? null : updateFootsteps(footsteps, walker.speed(), walker.isGrounded(), seconds);
    if (footfall) {
      footprints.add(walker.position, walker.heading(input.look.yaw), footfall, footsteps.isLeft, walker.collider);
      sounds.footfall(footfall, walker.ground());
    }
    sounds.grunt(walker.takeVoiceEvent());
    // lying on the ground, the lamp would burn out the sand right in front of it
    lamp.intensity = LAMP_INTENSITY * (isFlying ? 1 : 1 - stance.lower) ** 2;
    if (!isFlying) {
      camera.position.y -= stance.drop;
      camera.rotation.x += stance.pitch;
    }
    camera.rotation.z = isFlying ? 0 : stance.roll;
    chunks.update(camera.position.x, camera.position.z, seconds);
    sky.update(camera.position);
    audio.follow(camera);
    jetpackSound.update(walker.jetpack, !isFlying);

    footprints.update(camera.position);

    const isUnderRock = checkRock(walker.eyePosition(eye), UP, walker.collider);
    if (!isFlying) landingDust(seconds, walker.landing, walker.position, isUnderRock ? DUST_CAVE : DUST_SAND);
    dust.update(seconds);
    screenDust.update(seconds);
    hint.hidden = chunks.progress() >= 1;

    renderer.clear();
    renderer.render(scene, camera);
    if (!isFlying) screenDust.render(renderer);
  });

  // lets the console and automated checks jump around
  if (import.meta.env.DEV) Object.assign(window, { debug: { footprintLog, audio, camera, input, walker, chunks, blasts, world, RAPIER, dust, screenDust } });
}

void start();
