import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { BufferAttribute, BufferGeometry, Group, Mesh, type Material } from 'three/webgpu';
import { CHUNK_SIZE, COLLIDER_RADIUS, VIEW_RADIUS } from '../shared/config';
import type { BlastLog, ChunkBlasts, Crater } from '../terrain/blasts';
import type { ChunkBuild } from '../terrain/chunk-build';
import { dentMesh } from '../terrain/dents';
import type { MeshJob } from '../terrain/mesh-worker';
import { createProps } from './props';

interface Chunk {
  x: number;
  z: number;
  group: Group;
  build: ChunkBuild;
  /** how many blasts of the chunk the meshes contain */
  craterCount: number;
  dentCount: number;
  collider: RAPIER.Collider | null;
}

/** Loads chunks around the viewer, unloads far ones, and keeps colliders close by. */
export function createChunks(rapier: typeof RAPIER, world: RAPIER.World, material: Material, blasts: BlastLog) {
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

  const createGeometry = ({ positions, normals, indices }: ChunkBuild['mesh']): BufferGeometry => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(normals, 3));
    geometry.setIndex(new BufferAttribute(indices, 1));
    geometry.computeBoundingSphere();
    return geometry;
  };

  /** props whose ground was blasted away are gone */
  const scatterProps = (x: number, z: number, build: ChunkBuild, craters: Crater[]): Group =>
    props.scatter(x, z, build.base, (px, py, pz) => craters.some((c) => Math.hypot(px - c.x, py - c.y, pz - c.z) < c.radius));

  const add = (x: number, z: number, build: ChunkBuild, built: ChunkBlasts): void => {
    const mesh = new Mesh(createGeometry(build.mesh), material);
    mesh.castShadow = mesh.receiveShadow = true;
    const group = new Group();
    group.position.set(x * CHUNK_SIZE, 0, z * CHUNK_SIZE);
    group.add(mesh, scatterProps(x, z, build, built.craters));
    root.add(group);
    chunks.set(`${x},${z}`, {
      x, z, group, build, craterCount: built.craters.length, dentCount: built.dents.length, collider: null,
    });
  };

  const remove = (key: string, chunk: Chunk): void => {
    if (chunk.collider) world.removeCollider(chunk.collider, false);
    (chunk.group.children[0] as Mesh).geometry.dispose();
    props.release(chunk.group.children[1] as Group);
    root.remove(chunk.group);
    chunks.delete(key);
  };

  const createCollider = (chunk: Chunk): RAPIER.Collider | null => {
    const { positions, indices } = chunk.build.solid;
    if (indices.length === 0) return null;
    const desc = rapier.ColliderDesc.trimesh(positions, indices);
    return world.createCollider(desc.setTranslation(chunk.x * CHUNK_SIZE, 0, chunk.z * CHUNK_SIZE));
  };

  const redraw = (chunk: Chunk): void => {
    const mesh = chunk.group.children[0] as Mesh;
    mesh.geometry.dispose();
    mesh.geometry = createGeometry(chunk.build.mesh);
  };

  /** craters that reached the collision since the last update */
  let carved: Crater[] = [];

  /** swaps in the new shape; the old one stayed until now, so nobody falls through */
  const replace = (chunk: Chunk, build: ChunkBuild, built: ChunkBlasts): void => {
    const { craters } = built;
    carved.push(...craters.slice(chunk.craterCount));
    chunk.build = build;
    chunk.craterCount = craters.length;
    chunk.dentCount = built.dents.length;
    redraw(chunk);
    props.release(chunk.group.children[1] as Group);
    chunk.group.remove(chunk.group.children[1]!);
    chunk.group.add(scatterProps(chunk.x, chunk.z, build, craters));
    if (!chunk.collider) return;
    world.removeCollider(chunk.collider, false);
    chunk.collider = createCollider(chunk);
  };

  /** dents are small enough to be pressed in right away */
  const updateDents = (): void => {
    for (const chunk of chunks.values()) {
      const { dents } = blasts.forChunk(chunk.x, chunk.z);
      if (dents.length === chunk.dentCount) continue;
      const mesh = dentMesh(chunk.build.mesh, chunk.x * CHUNK_SIZE, chunk.z * CHUNK_SIZE, dents.slice(chunk.dentCount));
      chunk.build = { ...chunk.build, mesh };
      chunk.dentCount = dents.length;
      redraw(chunk);
    }
  };

  const idle: Worker[] = [];
  const workerCount = Math.max(1, Math.min(6, navigator.hardwareConcurrency - 2));

  const send = (x: number, z: number, base?: MeshJob['base']): void => {
    pending.add(`${x},${z}`);
    const job: MeshJob = { x, z, blasts: blasts.forChunk(x, z), base };
    idle.pop()!.postMessage(job);
  };

  const dispatch = (): void => {
    // blasted chunks first
    for (const [key, chunk] of chunks) {
      if (idle.length === 0) return;
      if (!pending.has(key) && blasts.forChunk(chunk.x, chunk.z).craters.length !== chunk.craterCount) {
        send(chunk.x, chunk.z, chunk.build.base);
      }
    }
    for (const [dx, dz] of offsets) {
      if (idle.length === 0) return;
      const x = centerX + dx, z = centerZ + dz;
      const key = `${x},${z}`;
      if (!chunks.has(key) && !pending.has(key)) send(x, z);
    }
  };

  for (let n = 0; n < workerCount; n++) {
    const worker = new Worker(new URL('../terrain/mesh-worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<{ x: number; z: number; blasts: ChunkBlasts; build: ChunkBuild }>) => {
      const { x, z, blasts: built, build } = event.data;
      const key = `${x},${z}`;
      pending.delete(key);
      const chunk = chunks.get(key);
      if (chunk) replace(chunk, build, built);
      else if (!isFar(x, z)) add(x, z, build, built);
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
      if (!chunk || chunk.collider || chunk.build.solid.indices.length === 0) continue;
      chunk.collider = createCollider(chunk);
      return;
    }
  };

  return {
    root,
    /** returns the craters that changed the collision, so effects can settle on the new surface */
    update(x: number, z: number): Crater[] {
      centerX = Math.floor(x / CHUNK_SIZE);
      centerZ = Math.floor(z / CHUNK_SIZE);
      for (const [key, chunk] of chunks) if (isFar(chunk.x, chunk.z)) remove(key, chunk);
      updateColliders();
      world.step();
      updateDents();
      dispatch();
      const changed = carved;
      carved = [];
      return changed;
    },
    /** share of the visible chunks that are ready */
    progress: (): number => offsets.filter(([x, z]) => chunks.has(`${centerX + x},${centerZ + z}`)).length / offsets.length,
  };
}
