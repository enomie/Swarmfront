import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { BufferAttribute, BufferGeometry, Group, Mesh, type Material } from 'three/webgpu';
import { CHUNK_SIZE, COLLIDER_RADIUS, VIEW_RADIUS } from '../shared/config';
import type { ChunkMesh } from '../terrain/surface-nets';
import { createProps } from './props';

interface Chunk {
  x: number;
  z: number;
  group: Group;
  data: ChunkMesh;
  collider: RAPIER.Collider | null;
}

/** Loads chunks around the viewer, unloads far ones, and keeps colliders close by. */
export function createChunks(rapier: typeof RAPIER, world: RAPIER.World, material: Material) {
  const root = new Group();
  const props = createProps();
  const chunks = new Map<string, Chunk>();
  const pending = new Set<string>();
  let centerX = 0, centerZ = 0;

  const offsets: [number, number][] = [];
  for (let x = -VIEW_RADIUS; x <= VIEW_RADIUS; x++) {
    for (let z = -VIEW_RADIUS; z <= VIEW_RADIUS; z++) {
      if (Math.hypot(x, z) <= VIEW_RADIUS) offsets.push([x, z]);
    }
  }
  offsets.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));

  const isFar = (x: number, z: number): boolean => Math.hypot(x - centerX, z - centerZ) > VIEW_RADIUS + 1;

  const add = (x: number, z: number, data: ChunkMesh): void => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(data.normals, 3));
    geometry.setIndex(new BufferAttribute(data.indices, 1));
    geometry.computeBoundingSphere();
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    const group = new Group();
    group.position.set(x * CHUNK_SIZE, 0, z * CHUNK_SIZE);
    group.add(mesh, props.scatter(x, z, data));
    root.add(group);
    chunks.set(`${x},${z}`, { x, z, group, data, collider: null });
  };

  const remove = (key: string, chunk: Chunk): void => {
    if (chunk.collider) world.removeCollider(chunk.collider, false);
    (chunk.group.children[0] as Mesh).geometry.dispose();
    props.release(chunk.group.children[1] as Group);
    root.remove(chunk.group);
    chunks.delete(key);
  };

  const idle: Worker[] = [];
  const workerCount = Math.max(1, Math.min(6, navigator.hardwareConcurrency - 2));

  const dispatch = (): void => {
    for (const [dx, dz] of offsets) {
      if (idle.length === 0) return;
      const x = centerX + dx, z = centerZ + dz;
      const key = `${x},${z}`;
      if (chunks.has(key) || pending.has(key)) continue;
      pending.add(key);
      idle.pop()!.postMessage({ x, z });
    }
  };

  for (let n = 0; n < workerCount; n++) {
    const worker = new Worker(new URL('../terrain/mesh-worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<{ x: number; z: number; mesh: ChunkMesh }>) => {
      const { x, z, mesh } = event.data;
      pending.delete(`${x},${z}`);
      if (!isFar(x, z)) add(x, z, mesh);
      idle.push(worker);
      dispatch();
    };
    idle.push(worker);
  }

  /** builds at most one collider per call, nearest first */
  const updateColliders = (): void => {
    for (const chunk of chunks.values()) {
      const isNear = Math.max(Math.abs(chunk.x - centerX), Math.abs(chunk.z - centerZ)) <= COLLIDER_RADIUS;
      if (!isNear && chunk.collider) {
        world.removeCollider(chunk.collider, false);
        chunk.collider = null;
      }
    }
    for (const [dx, dz] of offsets) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) > COLLIDER_RADIUS) continue;
      const chunk = chunks.get(`${centerX + dx},${centerZ + dz}`);
      if (!chunk || chunk.collider || chunk.data.indices.length === 0) continue;
      const desc = rapier.ColliderDesc.trimesh(chunk.data.positions, chunk.data.indices);
      chunk.collider = world.createCollider(desc.setTranslation(chunk.x * CHUNK_SIZE, 0, chunk.z * CHUNK_SIZE));
      return;
    }
  };

  return {
    root,
    update(x: number, z: number): void {
      centerX = Math.floor(x / CHUNK_SIZE);
      centerZ = Math.floor(z / CHUNK_SIZE);
      for (const [key, chunk] of chunks) if (isFar(chunk.x, chunk.z)) remove(key, chunk);
      updateColliders();
      world.step();
      dispatch();
    },
    /** share of the visible chunks that are ready */
    progress: (): number => offsets.filter(([x, z]) => chunks.has(`${centerX + x},${centerZ + z}`)).length / offsets.length,
  };
}
