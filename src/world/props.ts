import {
  BufferGeometry, Color, ConeGeometry, CylinderGeometry, DodecahedronGeometry, Group, InstancedMesh,
  Matrix4, MeshStandardNodeMaterial, Quaternion, SphereGeometry, Vector3,
} from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BufferAttribute } from 'three/webgpu';
import { CHUNK_SIZE, SEED } from '../shared/config';
import { column } from '../terrain/density';
import { random } from '../terrain/noise';
import type { ChunkMesh } from '../terrain/surface-nets';

const UP = new Vector3(0, 1, 0);

function paint(geometry: BufferGeometry, color: number): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const { r, g, b } = new Color(color);
  const colors = new Float32Array(flat.getAttribute('position').count * 3);
  for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
  flat.setAttribute('color', new BufferAttribute(colors, 3));
  flat.deleteAttribute('uv');
  return flat;
}

/** a tapered twig from `from` towards `direction` */
function twig(from: Vector3, direction: Vector3, length: number, radius: number, color: number): BufferGeometry {
  const geometry = new CylinderGeometry(radius * 0.4, radius, length, 4, 1, true).translate(0, length / 2, 0);
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(UP, direction.clone().normalize()));
  return paint(geometry.translate(from.x, from.y, from.z), color);
}

function branches(seed: number, depth: number, length: number, radius: number, color: number, tip: number | null) {
  const parts: BufferGeometry[] = [];
  let n = 0;
  const next = (): number => random(n++, depth, seed, SEED);
  const grow = (from: Vector3, direction: Vector3, size: number, thickness: number, level: number): void => {
    parts.push(twig(from, direction, size, thickness, color));
    const end = from.clone().addScaledVector(direction.clone().normalize(), size);
    if (level === 0) {
      if (tip === null) return;
      // flower head: a fan of pointed petals
      for (let p = 0; p < 5; p++) {
        const angle = (p / 5) * Math.PI * 2;
        const out = new Vector3(Math.cos(angle) * 0.55, 1, Math.sin(angle) * 0.55).normalize();
        const petal = new ConeGeometry(0.09, 0.6, 4).translate(0, 0.3, 0);
        petal.applyQuaternion(new Quaternion().setFromUnitVectors(UP, out));
        parts.push(paint(petal.translate(end.x, end.y, end.z), tip));
      }
      return;
    }
    for (let c = 0; c < 3; c++) {
      const out = new Vector3(next() - 0.5, next() * 0.6 + 0.3, next() - 0.5).normalize();
      grow(end, out, size * 0.75, thickness * 0.55, level - 1);
    }
  };
  grow(new Vector3(), new Vector3(0, 1, 0), length, radius, depth);
  return mergeGeometries(parts);
}

function boulder(): BufferGeometry {
  const geometry = new DodecahedronGeometry(1, 1);
  const position = geometry.getAttribute('position');
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    // hashed from the position, so shared corners stay together
    point.multiplyScalar(0.75 + random(Math.round(point.x * 50), Math.round(point.y * 50), Math.round(point.z * 50), SEED) * 0.5);
    position.setXYZ(i, point.x, point.y * 0.65, point.z);
  }
  geometry.computeVertexNormals();
  return paint(geometry, 0x8a6a4c);
}

/** Boulders, dry shrubs and red coral trees, placed on the flat parts of a chunk. */
export function createProps() {
  const material = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  const kinds = [
    { geometry: boulder(), share: 0.45, size: [0.3, 1.8] },
    { geometry: branches(1, 2, 0.45, 0.06, 0xa98a5c, null), share: 0.5, size: [0.6, 1.5] },
    { geometry: branches(2, 2, 1.8, 0.28, 0x3b2f2a, 0xb83a2e), share: 0.05, size: [0.8, 1.7] },
    { geometry: paint(new SphereGeometry(0.12, 5, 3), 0x7d6046), share: 0, size: [0.4, 1.4] },
  ] as const;
  /** places tried per chunk */
  const ATTEMPTS = 90;

  return {
    scatter(chunkX: number, chunkZ: number, data: ChunkMesh, isGone: (x: number, y: number, z: number) => boolean): Group {
      const { positions, normals } = data;
      const matrices: Matrix4[][] = kinds.map(() => []);
      const count = positions.length / 3;
      const point = new Vector3(), scale = new Vector3(), turn = new Quaternion();
      for (let n = 0; n < ATTEMPTS && count > 0; n++) {
        const roll = (salt: number): number => random(chunkX, chunkZ, n * 8 + salt, SEED);
        const i = Math.floor(roll(0) * count) * 3;
        point.set(positions[i]!, positions[i + 1]!, positions[i + 2]!);
        if (normals[i + 1]! < 0.85) continue;
        // only on the open ground, never inside caves
        const ground = column(chunkX * CHUNK_SIZE + point.x, chunkZ * CHUNK_SIZE + point.z).height;
        if (Math.abs(point.y - ground) > 2.5) continue;
        let pick = roll(1), kind = 0;
        while (kind < kinds.length - 1 && pick > kinds[kind]!.share) pick -= kinds[kind++]!.share;
        const [min, max] = kinds[kind]!.size;
        // most are small, a few are large
        scale.setScalar(min + (max - min) * roll(2) ** 2);
        turn.setFromAxisAngle(UP, roll(3) * Math.PI * 2);
        // checked last, so the other props stay where they were
        if (isGone(chunkX * CHUNK_SIZE + point.x, point.y, chunkZ * CHUNK_SIZE + point.z)) continue;
        matrices[kind]!.push(new Matrix4().compose(point, turn, scale));
      }
      const group = new Group();
      kinds.forEach(({ geometry }, kind) => {
        const list = matrices[kind]!;
        if (list.length === 0) return;
        const mesh = new InstancedMesh(geometry, material, list.length);
        list.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
      });
      return group;
    },
    release(group: Group): void {
      for (const mesh of group.children) (mesh as InstancedMesh).dispose();
    },
  };
}
