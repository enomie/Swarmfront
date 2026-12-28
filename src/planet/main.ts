import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ACESFilmicToneMapping, Color, DirectionalLight, HemisphereLight,
  MeshStandardNodeMaterial, PerspectiveCamera, Scene, WebGPURenderer,
} from 'three/webgpu';
import { MAX_HEIGHT, PLANET_RADIUS } from './field';
import { createStreaming } from './streaming';

async function start(): Promise<void> {
  const progress = document.querySelector<HTMLElement>('#progress')!;
  const renderer = new WebGPURenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  await renderer.init();
  document.body.append(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color(0x07080d);
  const camera = new PerspectiveCamera(45, 1, 1, PLANET_RADIUS * 20);
  camera.position.set(0, PLANET_RADIUS * 1.2, PLANET_RADIUS * 3.4);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  // zoom by the height above the ground, so it stays fine near it
  controls.enableZoom = false;
  renderer.domElement.addEventListener('wheel', (event) => {
    event.preventDefault();
    const height = (camera.position.length() - PLANET_RADIUS) * Math.exp(event.deltaY * 0.0015);
    camera.position.setLength(PLANET_RADIUS + Math.min(PLANET_RADIUS * 6, Math.max(MAX_HEIGHT + 20, height)));
  }, { passive: false });

  // the sun travels with the viewer, from the side, so no part of the planet stays dark
  const sun = new DirectionalLight(0xfff0d8, 2.6);
  sun.position.set(-1, 0.8, 0.6);
  camera.add(sun, sun.target);
  sun.target.position.set(0, 0, -1);
  scene.add(camera, new HemisphereLight(0xcfd8ff, 0x8a6a4a, 0.7));

  const resize = (): void => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();
  const streaming = createStreaming(new MeshStandardNodeMaterial({ roughness: 0.95, vertexColors: true }));
  scene.add(streaming.root);

  renderer.setAnimationLoop(() => {
    // the nearer the ground, the slower the turning
    controls.rotateSpeed = Math.min(1, (camera.position.length() - PLANET_RADIUS) / PLANET_RADIUS);
    controls.update();
    streaming.update(camera.position.toArray());
    progress.textContent = streaming.progress < 1 ? `${Math.round(streaming.progress * 100)} %` : '';
    renderer.render(scene, camera);
  });
}

void start();
