import { rockColor } from './material';
import { placePlants } from './plant-placement';
import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { BufferAttribute, BufferGeometry, Group, type Material } from 'three/webgpu';
import { BLAST, CHUNK_SIZE, COLLIDER_RADIUS, FOOTPRINT, VIEW_RADIUS } from '../shared/config';
import type { BlastLog, ChunkBlasts, Crater } from '../terrain/blasts';
import type { ChunkBuild } from './chunk-build';
import { createDenter } from '../terrain/dents';
import type { MeshJob } from './mesh-worker';
import { printDent, type FootprintLog, type LoggedPrint } from '../world/footprint-log';
import { createChunkRegions } from '../world/chunk-regions';
import { createPlants } from '../world/plants';
import { createProps } from './props';

interface Chunk {
  x: number;
  z: number;
  /** in chunk space; drawn as part of its region */
  geometry: BufferGeometry;
  build: ChunkBuild;
  /** how many blasts of the chunk the meshes contain */
  craterCount: number;
  dentCount: number;
  collider: RAPIER.Collider | null;
  /** the worker that may still hold the samples of this chunk */
  builder?: Worker;
  /** presses further dents into the current mesh */
  denter?: ReturnType<typeof createDenter>;
  /** the drawn mesh with footprints on top, only while the viewer is near */
  prints?: { press: ReturnType<typeof createDenter>; lastId: number; pressed: LoggedPrint[] };
}

/** Loads chunks around the viewer, unloads far ones, and keeps colliders close by. */
export function createChunks(rapier: typeof RAPIER, world: RAPIER.World, material: Material, blasts: BlastLog, footprints: FootprintLog,) {
  const root = new Group();
  const props = createProps(rapier, world, material);
  const regions = createChunkRegions(material);
  const plants = createPlants(rapier, world, rockColor);
  root.add(props.root, regions.root, plants.root);
  const chunks = new Map<string, Chunk>();
  const pending = new Set<string>();
  let centerX = 0, centerZ = 0;
  /** chunks came or went or the viewer changed chunks, so there may be work on the whole set */
  let isDirty = true;
  /** a chunk may miss dents that were logged while it was built */
  let areDentsStale = false;
  let seenBlasts = 0;
  let ready = 0;
  let isFirst = true;

  const offsets: [number, number][] = [];
  for (let x = -VIEW_RADIUS; x <= VIEW_RADIUS; x++) {
    for (let z = -VIEW_RADIUS; z <= VIEW_RADIUS; z++) {
      if (Math.hypot(x, z) <= VIEW_RADIUS) offsets.push([x, z]);
    }
  }
  offsets.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));

  const isFar = (x: number, z: number): boolean => Math.hypot(x - centerX, z - centerZ) > VIEW_RADIUS + 1;

  const createGeometry = ({ positions, normals, indices, sky }: ChunkBuild['mesh']): BufferGeometry => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(normals, 3));
    geometry.setAttribute('sky', new BufferAttribute(sky ?? new Float32Array(positions.length / 3).fill(1), 1));
    geometry.setIndex(new BufferAttribute(indices, 1));
    geometry.computeBoundingSphere();
    return geometry;
  };

  /** a large boulder may stand in a chunk that the crater which took it does not change */

  const add = (x: number, z: number, build: ChunkBuild, built: ChunkBlasts): void => {
    isDirty = areDentsStale = true;
    const geometry = createGeometry(build.mesh);
    regions.set(x, z, geometry);
    const boulders = props.set(`${x},${z}`, x, z, build.base, blasts.craters);
    plants.add(`${x},${z}`, x, z, placePlants(x, z, build.base, boulders), blasts.craters);
    chunks.set(`${x},${z}`, {
      x, z, geometry, build, craterCount: built.craters.length, dentCount: built.dents.length, collider: null,
    });
  };

  /** forgets the footprint dents; the caller redraws or drops the chunk */
  const release = (chunk: Chunk): void => {
    if (!chunk.prints) return;
    for (const print of chunk.prints.pressed) print.isPressed = false;
    chunk.prints = undefined;
    footprints.touch();
  };

  const remove = (key: string, chunk: Chunk): void => {
    release(chunk);
    if (chunk.collider) world.removeCollider(chunk.collider, false);
    chunk.geometry.dispose();
    regions.remove(chunk.x, chunk.z);
    props.remove(key);
    plants.remove(key);
    chunks.delete(key);
  };

  const createCollider = (chunk: Chunk): RAPIER.Collider | null => {
    const { positions, indices } = chunk.build.solid;
    if (indices.length === 0) return null;
    const desc = rapier.ColliderDesc.trimesh(positions, indices);
    return world.createCollider(desc.setTranslation(chunk.x * CHUNK_SIZE, 0, chunk.z * CHUNK_SIZE));
  };

  const redraw = (chunk: Chunk, shape = chunk.build.mesh): void => {
    chunk.geometry.dispose();
    chunk.geometry = createGeometry(shape);
    regions.set(chunk.x, chunk.z, chunk.geometry);
  };

  /** craters that reached the collision since the last update */
  let carved: Crater[] = [];

  /** swaps in the new shape; the old one stayed until now, so nobody falls through */
  const replace = (chunk: Chunk, build: ChunkBuild, built: ChunkBlasts): void => {
    isDirty = areDentsStale = true;
    const { craters } = built;
    const fresh = craters.slice(chunk.craterCount);
    carved.push(...fresh);
    for (const crater of fresh) footprints.erase(crater, crater.radius + BLAST.craterRoughness);
    release(chunk);
    chunk.build = build;
    chunk.denter = undefined;
    chunk.craterCount = craters.length;
    chunk.dentCount = built.dents.length;
    redraw(chunk);
    if (!chunk.collider) return;
    world.removeCollider(chunk.collider, false);
    chunk.collider = createCollider(chunk);
  };

  /** dents are small enough to be pressed in right away */
  const updateDents = (): void => {
    for (const chunk of chunks.values()) {
      const { dents } = blasts.forChunk(chunk.x, chunk.z);
      if (dents.length === chunk.dentCount) continue;
      chunk.denter ??= createDenter(chunk.build.mesh, chunk.x * CHUNK_SIZE, chunk.z * CHUNK_SIZE);
      const added = dents.slice(chunk.dentCount);
      chunk.build = { ...chunk.build, mesh: chunk.denter(added) };
      chunk.dentCount = dents.length;
      redraw(chunk, chunk.prints?.press(added));
    }
  };

  /** real footprint dents only where the viewer can tell them from marks */
  const updatePrints = (x: number, z: number): void => {
    let budget: number = FOOTPRINT.pressPerFrame;
    for (const chunk of chunks.values()) {
      const distance = Math.hypot(
        Math.max(0, chunk.x * CHUNK_SIZE - x, x - (chunk.x + 1) * CHUNK_SIZE),
        Math.max(0, chunk.z * CHUNK_SIZE - z, z - (chunk.z + 1) * CHUNK_SIZE),
      );
      if (distance > FOOTPRINT.releaseRange && chunk.prints) {
        release(chunk);
        redraw(chunk);
      }
      if (distance > FOOTPRINT.pressRange || budget === 0) continue;
      const all = footprints.forChunk(chunk.x, chunk.z);
      let from = all.length;
      while (from > 0 && all[from - 1]!.id > (chunk.prints?.lastId ?? 0)) from--;
      if (from === all.length) continue;
      const added = all.slice(from, from + budget);
      budget -= added.length;
      chunk.prints ??= {
        press: createDenter(chunk.build.mesh, chunk.x * CHUNK_SIZE, chunk.z * CHUNK_SIZE), lastId: 0, pressed: [],
      };
      redraw(chunk, chunk.prints.press(added.map(printDent)));
      chunk.prints.lastId = added[added.length - 1]!.id;
      chunk.prints.pressed.push(...added);
      for (const print of added) print.isPressed = true;
      footprints.touch();
    }
  };

  const idle: Worker[] = [];
  const workerCount = Math.max(1, Math.min(6, navigator.hardwareConcurrency - 2));

  const send = (x: number, z: number, base?: MeshJob['base'], preferred?: Worker): void => {
    pending.add(`${x},${z}`);
    const job: MeshJob = { x, z, blasts: blasts.forChunk(x, z), base };
    const at = preferred ? idle.indexOf(preferred) : -1;
    const [worker] = idle.splice(at < 0 ? idle.length - 1 : at, 1);
    worker!.postMessage(job);
  };

  const dispatch = (): void => {
    // blasted chunks first
    for (const [key, chunk] of chunks) {
      if (idle.length === 0) return;
      if (!pending.has(key) && blasts.forChunk(chunk.x, chunk.z).craters.length !== chunk.craterCount) {
        send(chunk.x, chunk.z, chunk.build.base, chunk.builder);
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
    const worker = new Worker(new URL('./mesh-worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<{ x: number; z: number; blasts: ChunkBlasts; build: ChunkBuild }>) => {
      const { x, z, blasts: built, build } = event.data;
      const key = `${x},${z}`;
      pending.delete(key);
      const chunk = chunks.get(key);
      if (chunk) {
        chunk.builder = worker;
        replace(chunk, build, built);
      }
      else if (!isFar(x, z)) add(x, z, build, built);
      idle.push(worker);
      dispatch();
    };
    idle.push(worker);
  }

  /** builds at most one collider per call, nearest first; true if it built one */
  const updateColliders = (): boolean => {
    for (const chunk of chunks.values()) {
      // kept one ring longer, so walking to and fro on a border does not rebuild them
      const isNear = Math.max(Math.abs(chunk.x - centerX), Math.abs(chunk.z - centerZ)) <= COLLIDER_RADIUS + 1;
      if (!isNear && chunk.collider) {
        world.removeCollider(chunk.collider, false);
        chunk.collider = null;
      }
      if (!isNear) {
        props.setSolid(`${chunk.x},${chunk.z}`, false);
        plants.setSolid(`${chunk.x},${chunk.z}`, false);
      }
    }
    for (const [dx, dz] of offsets) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) > COLLIDER_RADIUS) continue;
      const chunk = chunks.get(`${centerX + dx},${centerZ + dz}`);
      // the boulders of a chunk are solid from the same frame on as its ground
      if (chunk) {
        props.setSolid(`${chunk.x},${chunk.z}`, true);
        plants.setSolid(`${chunk.x},${chunk.z}`, true);
      }
      if (!chunk || chunk.collider || chunk.build.solid.indices.length === 0) continue;
      chunk.collider = createCollider(chunk);
      return true;
    }
    return false;
  };

  return {
    root,
    isBoulder: props.isBoulder,
    /** hard like rock: boulders and the petrified wood of plants */
    isHard: (collider: RAPIER.Collider): boolean => props.isBoulder(collider) || plants.isPlant(collider),
    plants,
    /** returns the craters that changed the collision, so effects can settle on the new surface */
    update(x: number, z: number, seconds: number): Crater[] {
      const nextX = Math.floor(x / CHUNK_SIZE), nextZ = Math.floor(z / CHUNK_SIZE);
      const hasMoved = nextX !== centerX || nextZ !== centerZ;
      const hasNewBlasts = blasts.all.length !== seenBlasts;
      centerX = nextX;
      centerZ = nextZ;
      if (hasNewBlasts) {
        const fresh = blasts.all.slice(seenBlasts).filter((blast) => blast.kind === 'crater');
        // prints on a boulder that is gone would hang in the air
        for (const { position, reach } of props.blast(fresh)) footprints.erase(position, reach * 1.3);
        plants.blast(fresh);
      }
      seenBlasts = blasts.all.length;
      if (isDirty || hasMoved) {
        for (const [key, chunk] of chunks) if (isFar(chunk.x, chunk.z)) remove(key, chunk);
        ready = offsets.filter(([dx, dz]) => chunks.has(`${centerX + dx},${centerZ + dz}`)).length / offsets.length;
        // one collider per frame, so stay dirty while there are more to build
        isDirty = updateColliders();
      }
      props.update(centerX, centerZ);
      plants.update(centerX, centerZ, seconds);
      world.step();
      if (areDentsStale || hasNewBlasts) updateDents();
      areDentsStale = false;
      updatePrints(x, z);
      // a finished worker takes its next job by itself
      if (hasMoved || hasNewBlasts || isFirst) dispatch();
      isFirst = false;
      regions.flush();
      const changed = carved;
      carved = [];
      return changed;
    },
    /** share of the visible chunks that are ready */
    progress: (): number => ready,
  };
}
