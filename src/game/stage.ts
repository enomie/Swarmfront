import {
  ACESFilmicToneMapping, HalfFloatType, LinearSRGBColorSpace, NodeMaterial, NoToneMapping, PerspectiveCamera, QuadMesh,
  RenderTarget, Scene, SRGBColorSpace, Vector2, WebGPURenderer,
} from 'three/webgpu';
import { renderOutput, texture } from 'three/tsl';
import { VIEW_FOV } from '../shared/config';
import { PLANET_RADIUS } from '../planet/density';

/** The canvas with what every frame is drawn with: renderer, scene and the camera of the soldier. */
export function createStage() {
  const renderer = new WebGPURenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  // everything is drawn into `frame`, and `present` puts it on screen once; left to itself the renderer would
  // convert the whole picture again after every single drawing
  renderer.toneMapping = NoToneMapping;
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true;
  // the weapon is drawn over the world in the same frame
  renderer.autoClear = false;
  const canvas = renderer.domElement;
  document.body.append(canvas);

  const frame = new RenderTarget(1, 1, { type: HalfFloatType, samples: renderer.samples });
  renderer.setRenderTarget(frame);
  const output = new NodeMaterial();
  output.fragmentNode = renderOutput(texture(frame.texture), ACESFilmicToneMapping, SRGBColorSpace);
  const screen = new QuadMesh(output);
  const size = new Vector2();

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
    renderer.getDrawingBufferSize(size);
    frame.setSize(size.x, size.y);
    shape();
  };
  window.addEventListener('resize', resize);
  resize();

  return {
    renderer, canvas, scene, camera,
    /** last of a frame: what was drawn goes on screen */
    present(): void {
      renderer.setRenderTarget(null);
      screen.render(renderer);
      renderer.setRenderTarget(frame);
    },
    follow(other: PerspectiveCamera): void {
      followers.push(other);
      shape();
    },
  };
}

export type Stage = ReturnType<typeof createStage>;
