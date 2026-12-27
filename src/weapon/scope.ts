import {
  CircleGeometry, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, RenderTarget, Scene, Vector3,
  type Quaternion, type WebGPURenderer,
} from 'three/webgpu';
import { SCOPE } from '../shared/config';
import { halfSlope } from '../shared/math';

/** distance of the lens from the eye of the view model camera */
const DEPTH = 0.3;

/** The magnified picture in the lens: a second, small rendering of the world, only while aiming through it. */
export function createScope() {
  const target = new RenderTarget(SCOPE.pixels, SCOPE.pixels, { samples: 4 });
  const eye = new PerspectiveCamera(10, 1, 0.5, 600);
  const glass = new CircleGeometry(1, 8, Math.PI / 8);
  // a rendered texture starts at the top, the disc expects it at the bottom
  const uv = glass.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  const lens = new Mesh(glass, new MeshBasicNodeMaterial({ map: target.texture, depthTest: false }));
  const overlay = new Scene();
  overlay.add(lens);

  return {
    /** draws the lens over the finished frame; `aim` is the direction in world space */
    render(renderer: WebGPURenderer, world: Scene, view: PerspectiveCamera, over: PerspectiveCamera, aim: Quaternion, at: Vector3, growth: number): void {
      const half = halfSlope(view.fov);
      eye.fov = (Math.atan((half * SCOPE.size) / SCOPE.magnification) * 360) / Math.PI;
      eye.updateProjectionMatrix();
      eye.position.copy(view.position);
      eye.quaternion.copy(aim);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(world, eye);
      renderer.setRenderTarget(null);
      const height = DEPTH * halfSlope(over.fov);
      lens.position.set(at.x * height * over.aspect, at.y * height, -DEPTH);
      lens.scale.setScalar(height * SCOPE.size * growth);
      renderer.clearDepth();
      renderer.render(overlay, over);
    },
  };
}
