import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshBasicNodeMaterial, Vector3 } from 'three/webgpu';
import { attribute, materialOpacity, texture, uv } from 'three/tsl';
import type { Crater } from '../terrain/blasts';
import { dustTexture } from './dust-texture';
import { coverMark, fateOfMark, trimMark } from './mark-cover';
import { aimRay } from './rays';

const FADE_SECONDS = 3;
/** distance above the surface, against flickering */
const LIFT = 0.025;

/** Marks on the terrain. A grid is draped over the surface, so large ones follow dunes and walls. */
export function createDecals(
  rapier: typeof RAPIER, world: RAPIER.World, pool: number, segments: number, life: number,
  /** moves a point of the collision surface onto the drawn one */
  settle: (point: Vector3) => void = () => {},
  /** blasts logged so far */
  blastCount: () => number = () => 0,
) {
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
    // 0 where a corner has no ground to lie on
    geometry.setAttribute('cover', new BufferAttribute(new Float32Array(side * side), 1));
    geometry.setIndex(indices);
    const material = new MeshBasicNodeMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2,
    });
    // fades out towards an edge of the ground
    material.opacityNode = shape.mul(2.2).clamp(0, 1).mul(materialOpacity).mul(attribute('cover', 'float'));
    const mesh = new Mesh(geometry, material);
    mesh.visible = false;
    mesh.frustumCulled = false;
    root.add(mesh);
    return { mesh, material, age: 0, opacity: 0, at: new Vector3(), normal: new Vector3(), size: 0, born: 0, isCut: false };
  });
  let next = 0;

  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  const right = new Vector3(), up = new Vector3(), point = new Vector3();

  const drape = (mark: (typeof marks)[number]): void => {
    const { at, normal, size } = mark;
    right.set(Math.abs(normal.y) > 0.9 ? 1 : 0, Math.abs(normal.y) > 0.9 ? 0 : 1, 0).cross(normal).normalize();
    up.crossVectors(normal, right);
    const position = mark.mesh.geometry.getAttribute('position') as BufferAttribute;
    const cover = mark.mesh.geometry.getAttribute('cover') as BufferAttribute;
    const inwards = { x: -normal.x, y: -normal.y, z: -normal.z };
    const depths: (number | null)[] = [];
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        point.copy(at)
          .addScaledVector(right, (i / segments - 0.5) * size)
          .addScaledVector(up, (j / segments - 0.5) * size)
          .addScaledVector(normal, size * 0.5);
        // the terrain only, never a soldier
        const hit = world.castRay(aimRay(ray, point, inwards), size, false, rapier.QueryFilterFlags.ONLY_FIXED);
        depths.push(hit ? hit.timeOfImpact : null);
        point.addScaledVector(normal, -(hit ? hit.timeOfImpact : size * 0.5));
        settle(point);
        point.addScaledVector(normal, LIFT);
        position.setXYZ(j * side + i, point.x, point.y, point.z);
      }
    }
    const trimmed = trimMark(coverMark(depths, side, size / segments), indices);
    cover.array.set(trimmed.fade);
    mark.mesh.geometry.setIndex(trimmed.indices);
    position.needsUpdate = true;
    cover.needsUpdate = true;
  };

  return {
    root,
    add(at: Vector3, normal: Vector3, size: number, color: number, opacity: number): void {
      const mark = marks[next++ % pool]!;
      mark.at.copy(at);
      mark.normal.copy(normal);
      mark.size = size;
      mark.born = blastCount();
      mark.isCut = false;
      drape(mark);
      mark.material.color.setHex(color);
      mark.age = 0;
      mark.opacity = opacity;
      mark.mesh.visible = true;
    },
    /** takes the marks off removed ground and lays those of the blast itself into its hollow */
    reshape(crater: Crater, reach: number): void {
      for (const mark of marks) {
        if (!mark.mesh.visible) continue;
        const { x, y, z } = mark.at;
        const fate = fateOfMark({ x, y, z, size: mark.size, born: mark.born }, crater, reach);
        if (fate === 'hide') mark.mesh.visible = false;
        // a cut mark is never draped again, or it would slide into the hole
        if (fate === 'drape' && !mark.isCut) drape(mark);
        if (fate !== 'cut') continue;
        mark.isCut = true;
        const position = mark.mesh.geometry.getAttribute('position') as BufferAttribute;
        const cover = mark.mesh.geometry.getAttribute('cover') as BufferAttribute;
        for (let i = 0; i < position.count; i++) {
          point.fromBufferAttribute(position, i);
          if (Math.hypot(point.x - crater.x, point.y - crater.y, point.z - crater.z) < reach) cover.setX(i, 0);
        }
        cover.needsUpdate = true;
      }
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
