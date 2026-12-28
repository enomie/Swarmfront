import RAPIER from '@dimforge/rapier3d-simd-compat';
import { ACESFilmicToneMapping, Euler, PerspectiveCamera, Quaternion, Scene, Vector3, WebGPURenderer } from 'three/webgpu';
import { getLocale, onLocaleChange, t } from './app/i18n';
import type { MenuContent } from './app/menu';
import { createToolbar } from './app/toolbar';
import { createInput } from './app/input';
import { parseViewLink } from './app/view-link';
import { syncViewLink } from './app/view-link-sync';
import { landingPose } from './player/landing';
import { createWalker } from './player/walker';
import { VIEW_FOV } from './shared/config';
import { createViewAbove } from './planet/controls';
import { createGroundColliders } from './planet/ground-colliders';
import { PLANET_RADIUS } from './planet/density';
import { createPlanetMaterial } from './planet/material';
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
      ['key.view-above', 'action.view-above'],
      ['key.escape', 'action.free-mouse'],
    ],
  }],
  tips: ['tip.mouse'],
};

async function start(): Promise<void> {
  const hint = document.querySelector<HTMLElement>('#hint')!;
  let loading = '';
  onLocaleChange(() => {
    document.title = t('app.title');
    loading = t('app.loading');
    document.documentElement.lang = getLocale();
  });
  createToolbar(MENU);
  const material = createPlanetMaterial();
  const streaming = createStreaming(material);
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
  const sky = createSky(scene);
  const boulders = createBoulders(material, streaming.root);
  scene.add(streaming.root, boulders.root);
  await Promise.all([renderer.init(), RAPIER.init()]);
  // no gravity of its own: down is different everywhere on a planet
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  const colliders = createGroundColliders(RAPIER, world, streaming.root);

  const resize = (): void => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  const above = createViewAbove(canvas, start);
  const input = createInput(canvas, () => !above.isOn);
  input.look.yaw = yaw;
  input.look.pitch = link?.pitch ?? -0.08;
  // boulders are no special ground to a soldier here: rock is what is not level
  const walker = createWalker(RAPIER, world, input, () => false, planetFooting(start));
  syncViewLink({ input, camera, walker, isFlying: () => false, setFlying: () => {} });

  const look = new Euler(0, 0, 0, 'YXZ'), turn = new Quaternion(), looking = new Vector3();
  let last = performance.now();
  // lets the console and automated checks look at the physics
  if (import.meta.env.DEV) Object.assign(window, { debug: { walker, input, world, RAPIER } });

  renderer.setAnimationLoop((now: number) => {
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    colliders.update(walker.position.toArray(), boulders.obstacles);
    world.step();
    if (!above.isOn) walker.update(seconds);
    const stance = landingPose(walker.landing);
    walker.eyePosition(camera.position).addScaledVector(walker.up, -stance.drop);
    look.set(input.look.pitch + stance.pitch, input.look.yaw, stance.roll);
    camera.quaternion.copy(walker.frame).multiply(turn.setFromEuler(look));

    const view = above.isOn ? above.camera : camera;
    if (above.isOn) {
      above.camera.aspect = camera.aspect;
      above.camera.updateProjectionMatrix();
      above.update();
    } else {
      boulders.update(walker.position, streaming.progress === 1);
    }
    boulders.root.visible = !above.isOn;
    sky.update(view.position);
    streaming.update(view.position.toArray(), view.getWorldDirection(looking).toArray());
    hint.hidden = streaming.progress >= 1;
    hint.textContent = `${loading} ${Math.round(streaming.progress * 100)} %`;
    renderer.render(scene, view);
  });
}

void start();
