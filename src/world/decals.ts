import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshBasicNodeMaterial, Vector3 } from 'three/webgpu';
import { materialOpacity, texture, uv } from 'three/tsl';
import { dustTexture } from './dust-texture';

const FADE_SECONDS = 3;
/** distance above the surface, against flickering */
const LIFT = 0.025;

/** Marks on the terrain. A grid is draped over the surface, so large ones follow dunes and walls. */
export function createDecals(rapier: typeof RAPIER, world: RAPIER.World, pool: number, segments: number, life: number) {
  const root = new Group();
  const side = segments + 1;
  const indices: number[] = [];
  const uvs = new Float32Array(side * side * 2);
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      uvs.set([i / segments, j / segments], (j * side + i) * 2);
      if (i === segments || j === segments) continue;
      const a = j * side + i;
      indices.push(a, a + 1, a + side, a + 1, a + side + 1, a + side);
    }
  }
  const shape = texture(dustTexture, uv()).a;
  const marks = Array.from({ length: pool }, () => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(side * side * 3), 3));
    geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    const material = new MeshBasicNodeMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2,
    });
    material.opacityNode = shape.mul(2.2).clamp(0, 1).mul(materialOpacity);
    const mesh = new Mesh(geometry, material);
    mesh.visible = false;
    mesh.frustumCulled = false;
    root.add(mesh);
    return { mesh, material, age: 0, opacity: 0 };
  });
  let next = 0;

  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  const right = new Vector3(), up = new Vector3(), point = new Vector3();

  return {
    root,
    add(at: Vector3, normal: Vector3, size: number, color: number, opacity: number): void {
      const mark = marks[next++ % pool]!;
      right.set(Math.abs(normal.y) > 0.9 ? 1 : 0, Math.abs(normal.y) > 0.9 ? 0 : 1, 0).cross(normal).normalize();
      up.crossVectors(normal, right);
      const position = mark.mesh.geometry.getAttribute('position') as BufferAttribute;
      Object.assign(ray.dir, { x: -normal.x, y: -normal.y, z: -normal.z });
      for (let j = 0; j < side; j++) {
        for (let i = 0; i < side; i++) {
          point.copy(at)
            .addScaledVector(right, (i / segments - 0.5) * size)
            .addScaledVector(up, (j / segments - 0.5) * size)
            .addScaledVector(normal, size * 0.5);
          Object.assign(ray.origin, { x: point.x, y: point.y, z: point.z });
          const hit = world.castRay(ray, size, false);
          // without a surface below, stay in the plane of the hit
          point.addScaledVector(normal, -(hit ? hit.timeOfImpact : size * 0.5) + LIFT);
          position.setXYZ(j * side + i, point.x, point.y, point.z);
        }
      }
      position.needsUpdate = true;
      mark.material.color.setHex(color);
      mark.age = 0;
      mark.opacity = opacity;
      mark.mesh.visible = true;
    },
    update(seconds: number): void {
      for (const mark of marks) {
        if (!mark.mesh.visible) continue;
        mark.age += seconds;
        mark.material.opacity = mark.opacity * Math.min(1, (life - mark.age) / FADE_SECONDS);
        if (mark.age >= life) mark.mesh.visible = false;
      }
    },
  };
}
