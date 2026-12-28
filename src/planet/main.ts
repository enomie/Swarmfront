import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ACESFilmicToneMapping, BufferAttribute, BufferGeometry, Color, DirectionalLight, HemisphereLight,
  Mesh, MeshStandardNodeMaterial, PerspectiveCamera, Scene, WebGPURenderer,
} from 'three/webgpu';
import { planetBlocks } from './blocks';
import { PLANET_RADIUS } from './field';
import type { BuiltBlock } from './planet-worker';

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
  controls.minDistance = PLANET_RADIUS * 1.4;
  controls.maxDistance = PLANET_RADIUS * 8;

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
  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });

  const material = new MeshStandardNodeMaterial({ roughness: 0.95, vertexColors: true });
  const blocks = planetBlocks();
  const total = blocks.length;
  let done = 0;
  for (let n = Math.max(1, Math.min(8, navigator.hardwareConcurrency - 1)); n > 0; n--) {
    const worker = new Worker(new URL('./planet-worker.ts', import.meta.url), { type: 'module' });
    const next = (): void => {
      const origin = blocks.pop();
      if (origin) worker.postMessage(origin);
      else worker.terminate();
    };
    worker.onmessage = ({ data }: MessageEvent<BuiltBlock>) => {
      if (data.indices.length > 0) {
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
        geometry.setAttribute('normal', new BufferAttribute(data.normals, 3));
        geometry.setAttribute('color', new BufferAttribute(data.colors, 3));
        geometry.setIndex(new BufferAttribute(data.indices, 1));
        scene.add(new Mesh(geometry, material));
      }
      done++;
      progress.textContent = done < total ? `${Math.round((done / total) * 100)} %` : '';
      next();
    };
    next();
  }
}

void start();
