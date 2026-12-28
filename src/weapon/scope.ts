import { type DirectionalLightShadow, PerspectiveCamera, RenderTarget, Vector3, type Scene, type WebGPURenderer } from 'three/webgpu';
import { SCOPE } from '../shared/config';
import { clamp, halfSlope } from '../shared/math';
import type { Optic } from '../player/weapon-models/kit';

/** The magnified picture in the glass of the sight: a second, small rendering of the world, only while aiming. */
export function createScope(sunShadow: DirectionalLightShadow) {
  const target = new RenderTarget(SCOPE.pixels, SCOPE.pixels, { samples: 4 });
  const eye = new PerspectiveCamera(10, 1, 0.5, 600);
  const at = new Vector3();

  return {
    /** call before the weapon is drawn; `aim` is how far aiming has come in, 0..1 */
    render(renderer: WebGPURenderer, world: Scene, view: PerspectiveCamera, over: PerspectiveCamera, optic: Optic, aim: number, direction: PerspectiveCamera['quaternion']): void {
      const amount = clamp((aim - SCOPE.appearsAt) / (0.98 - SCOPE.appearsAt), 0, 1);
      optic.lens.show(target.texture, amount);
      if (amount === 0) return;
      // as much of the world as the glass covers on the screen, magnified
      optic.lens.group.updateWorldMatrix(true, false);
      const distance = -at.setFromMatrixPosition(optic.lens.group.matrixWorld).z;
      const share = (optic.lens.half * optic.lens.group.matrixWorld.getMaxScaleOnAxis()) / distance / halfSlope(over.fov);
      eye.fov = (Math.atan((halfSlope(view.fov) * share) / SCOPE.magnification) * 360) / Math.PI;
      eye.updateProjectionMatrix();
      eye.position.copy(view.position);
      eye.quaternion.copy(direction);
      renderer.setRenderTarget(target);
      renderer.clear();
      // the shadow map of this frame is already there
      sunShadow.autoUpdate = false;
      renderer.render(world, eye);
      sunShadow.autoUpdate = true;
      renderer.setRenderTarget(null);
    },
  };
}
