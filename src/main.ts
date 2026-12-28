import RAPIER from '@dimforge/rapier3d-simd-compat';
import { ACESFilmicToneMapping, PerspectiveCamera, Scene, Vector3, WebGPURenderer } from 'three/webgpu';
import { getLocale, onLocaleChange, t } from './app/i18n';
import type { MenuContent } from './app/menu';
import { createToolbar } from './app/toolbar';
import { formatViewLink, parseViewLink } from './app/view-link';
import { SOLDIER, VIEW_FOV } from './shared/config';
import { createControls } from './planet/controls';
import { createGroundColliders } from './planet/ground-colliders';
import { PLANET_RADIUS, planetDensity } from './planet/density';
import { createPlanetMaterial } from './planet/material';
import { createBoulders } from './planet/boulders';
import { createSky } from './planet/sky';
import { faceOpenSide, startPlace } from './planet/start-place';
import { createStreaming } from './planet/streaming';
import { createWalk, createWalkAt, updateWalk, yawOf } from './planet/walker';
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

const EYE = SOLDIER.radius + SOLDIER.halfHeight + SOLDIER.eye;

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
  const walk = link ? createWalkAt(new Vector3(link.x, link.y, link.z), link.yaw) : createWalk(startPlace());
  if (!link) faceOpenSide(walk);
  // the workers build the ground while the renderer starts up
  const eye = walk.position.clone().setLength(walk.position.length() + EYE);
  streaming.update(eye.toArray(), walk.forward.toArray());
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

  const controls = createControls(canvas, walk, link?.pitch ?? -0.08);
  const { orbit } = controls;
  setInterval(() => {
    const { x, y, z } = walk.position;
    history.replaceState(null, '', formatViewLink({ x, y, z, yaw: yawOf(walk), pitch: controls.pitch, isFlying: false }));
  }, 500);
  window.addEventListener('hashchange', () => location.reload());

  const up = new Vector3(), ahead = new Vector3(), looking = new Vector3();
  let last = performance.now();
  // lets the console and automated checks look at the physics
  if (import.meta.env.DEV) Object.assign(window, { debug: { walk, world, RAPIER } });

  renderer.setAnimationLoop((now: number) => {
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    // nothing moves until the ground is there to see
    const { isAbove, pitch } = controls;
    if (!isAbove && streaming.progress > 0.05) updateWalk(walk, controls.wish(), seconds, planetDensity, boulders.obstacles);
    up.copy(walk.position).normalize();
    camera.position.copy(walk.position).addScaledVector(up, EYE);
    camera.up.copy(up);
    ahead.copy(walk.forward).multiplyScalar(Math.cos(pitch)).addScaledVector(up, Math.sin(pitch));
    camera.lookAt(ahead.add(camera.position));

    const view = isAbove ? orbit : camera;
    if (isAbove) {
      orbit.aspect = camera.aspect;
      orbit.updateProjectionMatrix();
      controls.update();
    } else {
      boulders.update(walk.position, streaming.progress === 1);
    }
    boulders.root.visible = !isAbove;
    sky.update(view.position);
    colliders.update(walk.position.toArray());
    world.step();
    streaming.update(view.position.toArray(), view.getWorldDirection(looking).toArray());
    hint.hidden = streaming.progress >= 1;
    hint.textContent = `${loading} ${Math.round(streaming.progress * 100)} %`;
    renderer.render(scene, view);
  });
}

void start();
