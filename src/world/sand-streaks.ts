import { Color, DoubleSide, InstancedMesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3 } from 'three/webgpu';
import {
  cameraPosition, cross, float, hash, instanceIndex, normalize, positionGeometry, sin, smoothstep, texture, uniform, uv, vec2, vec3,
} from 'three/tsl';
import { WIND } from '../shared/config';
import { dustTexture } from './dust-texture';

const SAND = new Color(0xdcb884);

/**
 * Veils of sand racing past on the wind, in a box that travels with the viewer. They are placed on the GPU and drawn
 * in one draw call; the CPU only says how far the box has been blown through.
 */
export function createSandStreaks() {
  const box = new Vector3(...WIND.box);
  const centre = uniform(new Vector3()), along = uniform(new Vector3(1, 0, 0)), up = uniform(new Vector3(0, 1, 0));
  const side = uniform(new Vector3(0, 0, 1));
  const scroll = uniform(new Vector3()), strength = uniform(0), light = uniform(1);

  const seed = vec3(hash(instanceIndex), hash(instanceIndex.add(7919)), hash(instanceIndex.add(15013)));
  const size = hash(instanceIndex.add(331)).add(0.5);
  /** within the box, -0.5..0.5 along the wind, up and across */
  const share = seed.add(scroll.div(uniform(box))).fract().sub(0.5);
  const local = share.mul(uniform(box));
  const flutter = sin(local.x.mul(0.35).add(seed.z.mul(40))).mul(0.25);
  const middle = centre.add(along.mul(local.x)).add(up.mul(local.y.add(flutter))).add(side.mul(local.z));
  // long along the wind, the narrow side turned to the viewer
  const across = normalize(cross(along, cameraPosition.sub(middle)));

  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  material.positionNode = middle
    .add(along.mul(positionGeometry.x.mul(size).mul(WIND.streakLength)))
    .add(across.mul(positionGeometry.y.mul(size).mul(WIND.streakWidth)));
  material.colorNode = uniform(SAND).mul(light);
  // gone before it jumps to the other side of the box, and before it fills the view
  const edge = float(1).sub(smoothstep(0.35, 0.5, share.abs()));
  const near = smoothstep(1.5, 5, cameraPosition.sub(middle).length());
  const grain = texture(dustTexture, uv().mul(vec2(1.5, 1)).add(seed.xy)).r;
  material.opacityNode = texture(dustTexture, uv()).a.mul(grain).mul(edge.x).mul(edge.y).mul(edge.z).mul(near).mul(strength);

  const mesh = new InstancedMesh(new PlaneGeometry(1, 1), material, WIND.streaks);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;

  const wrap = (value: number, length: number): number => ((value % length) + length) % length;

  return {
    mesh,
    /** `moved` is how far the viewer came since the last frame, `travelled` how far the wind did */
    update(eye: Vector3, wind: Vector3, upward: Vector3, moved: Vector3, travelled: number, opacity: number, daylight: number): void {
      centre.value.copy(eye);
      along.value.copy(wind);
      up.value.copy(upward);
      side.value.crossVectors(wind, upward);
      const at = scroll.value;
      at.set(
        wrap(at.x + travelled - moved.dot(wind), box.x),
        wrap(at.y - moved.dot(upward), box.y),
        wrap(at.z - moved.dot(side.value), box.z),
      );
      strength.value = opacity;
      light.value = 0.15 + 0.85 * daylight;
    },
  };
}
