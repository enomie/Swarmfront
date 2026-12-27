import {
  BufferGeometry, Color, DodecahedronGeometry, Group, InstancedMesh,
  Matrix4, MeshStandardNodeMaterial, Quaternion, Vector3,
} from 'three/webgpu';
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

/** Boulders, placed on the flat parts of a chunk. */
export function createProps() {
  const material = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  const geometry = boulder();
  /** places tried per chunk */
  const ATTEMPTS = 90;
  /** part of the places that gets a boulder */
  const BOULDER_SHARE = 0.45;
  const MIN_SIZE = 0.3, MAX_SIZE = 1.8;

  return {
    scatter(chunkX: number, chunkZ: number, data: ChunkMesh, isGone: (x: number, y: number, z: number) => boolean): Group {
      const { positions, normals } = data;
      const matrices: Matrix4[] = [];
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
        if (roll(1) > BOULDER_SHARE) continue;
        // most are small, a few are large
        scale.setScalar(MIN_SIZE + (MAX_SIZE - MIN_SIZE) * roll(2) ** 2);
        turn.setFromAxisAngle(UP, roll(3) * Math.PI * 2);
        // checked last, so the other boulders stay where they were
        if (isGone(chunkX * CHUNK_SIZE + point.x, point.y, chunkZ * CHUNK_SIZE + point.z)) continue;
        matrices.push(new Matrix4().compose(point, turn, scale));
      }
      const group = new Group();
      if (matrices.length > 0) {
        const mesh = new InstancedMesh(geometry, material, matrices.length);
        matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
      }
      return group;
    },
    release(group: Group): void {
      for (const mesh of group.children) (mesh as InstancedMesh).dispose();
    },
  };
}
