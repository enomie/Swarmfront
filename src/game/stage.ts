import { ACESFilmicToneMapping, PerspectiveCamera, Scene, WebGPURenderer } from 'three/webgpu';
import { VIEW_FOV } from '../shared/config';
import { PLANET_RADIUS } from '../planet/density';

/** The canvas with what every frame is drawn with: renderer, scene and the camera of the soldier. */
export function createStage() {
  const renderer = new WebGPURenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  // the weapon is drawn over the world in the same frame
  renderer.autoClear = false;
  const canvas = renderer.domElement;
  document.body.append(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(VIEW_FOV, 1, 0.1, PLANET_RADIUS * 20);
  scene.add(camera);
  /** further cameras that keep the shape of the window */
  const followers: PerspectiveCamera[] = [];
  const shape = (): void => {
    for (const one of [camera, ...followers]) {
      one.aspect = window.innerWidth / window.innerHeight;
      one.updateProjectionMatrix();
    }
  };
  const resize = (): void => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    shape();
  };
  window.addEventListener('resize', resize);
  resize();

  return {
    renderer, canvas, scene, camera,
    follow(other: PerspectiveCamera): void {
      followers.push(other);
      shape();
    },
  };
}

export type Stage = ReturnType<typeof createStage>;
