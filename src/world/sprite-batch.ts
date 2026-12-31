import { anchor } from '../shared/anchor';
import {
  Color, DynamicDrawUsage, InstancedBufferAttribute, Sprite, SpriteNodeMaterial, Vector3, type Blending,
} from 'three/webgpu';
import { instancedDynamicBufferAttribute, texture, uv } from 'three/tsl';
import { dustTexture } from './dust-texture';

/** Puffs facing the viewer, filled anew each frame and drawn in one draw call. */
export function createSpriteBatch(capacity: number, blending?: Blending) {
  const attribute = (size: number): InstancedBufferAttribute =>
    new InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
  const centers = attribute(3), tints = attribute(4), shapes = attribute(2);
  const material = new SpriteNodeMaterial({ transparent: true, depthWrite: false });
  if (blending !== undefined) material.blending = blending;
  const tint = instancedDynamicBufferAttribute<'vec4'>(tints, 'vec4');
  const shape = instancedDynamicBufferAttribute<'vec2'>(shapes, 'vec2');
  material.positionNode = instancedDynamicBufferAttribute<'vec3'>(centers, 'vec3');
  material.scaleNode = shape.x;
  material.rotationNode = shape.y;
  material.colorNode = tint.rgb;
  material.opacityNode = texture(dustTexture, uv()).a.mul(tint.a);
  const sprite = new Sprite(material);
  sprite.frustumCulled = false;
  sprite.count = 0;
  sprite.visible = false;
  let count = 0;

  return {
    sprite,
    add(at: Vector3, size: number, rotation: number, color: Color, opacity: number): void {
      sprite.position.copy(anchor);
      centers.setXYZ(count, at.x - anchor.x, at.y - anchor.y, at.z - anchor.z);
      tints.setXYZW(count, color.r, color.g, color.b, opacity);
      shapes.setXY(count, size, rotation);
      count++;
    },
    /** call once all puffs of the frame are added */
    show(): void {
      // a single puff would take a shader of its own, built in the middle of the match: one without size goes with it
      if (count === 1) {
        shapes.setXY(1, 0, 0);
        tints.setXYZW(1, 0, 0, 0, 0);
        count = 2;
      }
      sprite.count = count;
      sprite.visible = count > 0;
      if (count > 0) centers.needsUpdate = tints.needsUpdate = shapes.needsUpdate = true;
      count = 0;
    },
  };
}
