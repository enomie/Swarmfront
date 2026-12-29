import { MeshBasicNodeMaterial, QuadMesh, Vector2, Vector3, type Node, type PerspectiveCamera, type WebGPURenderer } from 'three/webgpu';
import { float, screenSize, screenUV, smoothstep, uniform, vec2, vec3, vec4, viewportMipTexture } from 'three/tsl';
import { SCOPE } from '../shared/config';
import { clamp, halfSlope } from '../shared/math';
import type { Optic } from '../player/weapon-models/kit';

/** directions of the blur, two rings */
const TAPS = Array.from({ length: 12 }, (_, i) => {
  const angle = (i * Math.PI) / 3 + (i < 6 ? 0 : Math.PI / 6);
  const reach = i < 6 ? 0.5 : 1;
  return [Math.cos(angle) * reach, Math.sin(angle) * reach] as const;
});

/** Where the glass lies on the screen: middle from the top left, `radius` in screen heights. */
export function glassOnScreen(lens: Optic['lens'], camera: PerspectiveCamera, at: Vector2): number {
  lens.group.updateWorldMatrix(true, false);
  const middle = new Vector3().setFromMatrixPosition(lens.group.matrixWorld);
  const slope = halfSlope(camera.fov) * -middle.z;
  at.set(0.5 + middle.x / (slope * camera.aspect) / 2, 0.5 - middle.y / slope / 2);
  return (lens.half * lens.group.matrixWorld.getMaxScaleOnAxis()) / slope / 2;
}

/** What surrounds the glass of the sight is blurred while aiming; the view itself is zoomed by aiming. */
export function createScope() {
  const middle = uniform(new Vector2(0.5, 0.5));
  const radius = uniform(0);
  const amount = uniform(0);

  // the frame as drawn so far, copied once
  const picture = viewportMipTexture(screenUV);
  const shape = vec2(screenSize.x.div(screenSize.y), 1);
  const step = vec2(SCOPE.blur).div(shape);
  let sum: Node<'vec3'> = vec3(0);
  for (const [x, y] of TAPS) {
    const tap = picture.sample(screenUV.add(step.mul(vec2(x, y)))).level(float(2)) as unknown as Node<'vec4'>;
    sum = sum.add(tap.rgb);
  }

  const material = new MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false });
  const away = screenUV.sub(middle).mul(shape).length();
  material.fragmentNode = vec4(sum.div(TAPS.length), smoothstep(radius, radius.mul(1.25), away).mul(amount));
  const quad = new QuadMesh(material);

  return {
    /** draws once, unseen, so it is built before it is first needed */
    warmUp(renderer: WebGPURenderer): void {
      amount.value = 0;
      quad.render(renderer);
    },
    /** call before the weapon is drawn; `aim` is how far aiming has come in, 0..1 */
    render(renderer: WebGPURenderer, over: PerspectiveCamera, optic: Optic, aim: number): void {
      amount.value = clamp((aim - SCOPE.appearsAt) / (0.98 - SCOPE.appearsAt), 0, 1);
      optic.lens.show(amount.value);
      if (amount.value === 0) return;
      radius.value = glassOnScreen(optic.lens, over, middle.value);
      quad.render(renderer);
    },
  };
}
