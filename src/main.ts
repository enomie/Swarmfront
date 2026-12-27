import RAPIER from '@dimforge/rapier3d-simd-compat';
import { ACESFilmicToneMapping, PerspectiveCamera, PointLight, Scene, WebGPURenderer } from 'three/webgpu';
import { createFlyCamera } from './app/fly-camera';
import { t } from './app/i18n';
import './style.css';
import { createChunks } from './world/chunks';
import { createTerrainMaterial } from './world/material';
import { createSky } from './world/sky';

async function start(): Promise<void> {
  document.title = t('title');
  const hint = document.querySelector<HTMLElement>('#hint')!;
  await RAPIER.init();
  const renderer = new WebGPURenderer({ antialias: true });
  await renderer.init();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  document.body.append(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(70, 1, 0.1, 600);
  camera.position.set(0, 9, 12);
  const lamp = new PointLight(0xffd9a0, 60, 40, 1.6);
  camera.add(lamp);
  scene.add(camera);

  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const chunks = createChunks(RAPIER, world, createTerrainMaterial());
  scene.add(chunks.root);
  const sky = createSky(scene);
  const flyCamera = createFlyCamera(camera, renderer.domElement, () => (lamp.visible = !lamp.visible));

  const resize = (): void => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  let last = performance.now();
  renderer.setAnimationLoop((now: number) => {
    flyCamera.update(Math.min(0.1, (now - last) / 1000));
    last = now;
    chunks.update(camera.position.x, camera.position.z);
    sky.update(camera.position);
    hint.textContent = chunks.progress() < 1 ? t('loading') : t('controls');
    renderer.render(scene, camera);
  });

  // lets the console and automated checks jump around
  if (import.meta.env.DEV) Object.assign(window, { debug: { camera, flyCamera, chunks, world, RAPIER } });
}

void start();
