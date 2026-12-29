import { BufferAttribute, BufferGeometry, Group, Mesh, type Material } from 'three/webgpu';
import { BLAST, type LodGrading } from '../shared/config';
import { meter } from '../measure/vendor/meter';
import type { BlastLog, Crater } from '../terrain/blasts';
import { FINE_STEP } from './blasted-density';
import { blockKey, distanceTo, planetBlocks, urgency, type Block } from './blocks';
import type { BlockMesh } from '../terrain/block-mesh-data';
import type { Kept } from './block-mesh';
import type { Position } from './density';
import type { BlockJob } from './planet-worker';

/** how many failed workers are replaced in a match */
const WORKER_RESTARTS = 8;

interface Built {
  block: Block;
  /** null for a block without surface */
  mesh: Mesh | null;
  /** how many craters it was built with */
  craters: number;
  /** what saves work on its next rebuild, for blocks near the viewer */
  kept?: Kept;
}

/** finest blocks this near keep what they are made of, so a crater shows sooner, in meters */
const KEPT_REACH = 48;

/** whether a rebuilt block looks just like the shown one */
const isSame = (a: BufferGeometry, b: BufferGeometry): boolean => ['position', 'sky', 'index'].every((name) => {
  const read = (geometry: BufferGeometry) => (name === 'index' ? geometry.index! : geometry.getAttribute(name)).array;
  const one = read(a), other = read(b);
  return one.length === other.length && one.every((value, at) => value === other[at]);
});

/** whether a crater changes a block, with the margin that smoothing reads beyond its border */
export const reaches = (crater: Crater, block: Block): boolean =>
  block.step <= FINE_STEP && distanceTo(block, [crater.x, crater.y, crater.z]) <= crater.radius + BLAST.craterRoughness + block.step * 8;

/**
 * The craters that reach each block, filed block by block. Craters are only ever added, so each block looks at each of
 * them once, however long the match goes on.
 */
export function createCraterFiles(craters: readonly Crater[]) {
  const files = new Map<string, { seen: number; reaching: Crater[] }>();
  const of = (block: Block): Crater[] => {
    const key = blockKey(block);
    let file = files.get(key);
    if (!file) files.set(key, (file = { seen: 0, reaching: [] }));
    for (; file.seen < craters.length; file.seen++) {
      const crater = craters[file.seen]!;
      if (reaches(crater, block)) file.reaching.push(crater);
    }
    return file.reaching;
  };
  /** for a block that is gone */
  of.forget = (key: string): void => void files.delete(key);
  return of;
}

/**
 * Keeps the blocks around the viewer built. The shown set is only swapped once the next one is
 * complete, so there are never holes while detail changes. Blasted blocks are built ahead of all others
 * and swapped together.
 */
export function createStreaming(material: Material, blasts: BlastLog) {
  const root = new Group();
  const built = new Map<string, Built>();
  let wanted: Block[] = [];
  let queue: Block[] = [];
  let missing = 0;
  let isFirst = true;
  let grading: LodGrading = 'coarse';
  let viewer: Position = [0, 0, 0];
  /** blasted blocks: waiting, in a worker, and built but not shown yet */
  let urgent: Block[] = [];
  const rebuilding = new Set<string>();
  const rebuilt = new Map<string, Built>();
  let seenCraters = 0;
  /** how many craters the blocks in the workers are being rebuilt for */
  let ordered = 0;
  let restartsLeft = WORKER_RESTARTS;
  /** those shown since the last update */
  const applied: Crater[] = [];
  const shown = new Set<number>();

  const cratersOf = createCraterFiles(blasts.craters);

  const createMesh = (data: BlockMesh, block: Block): Mesh | null => {
    if (data.indices.length === 0) return null;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(data.normals, 3));
    geometry.setAttribute('sky', new BufferAttribute(data.sky!, 1));
    geometry.setIndex(new BufferAttribute(data.indices, 1));
    const mesh = new Mesh(geometry, material);
    // its shadow is cast by the ground shadow, together with that of the others
    mesh.receiveShadow = true;
    mesh.userData.block = block;
    return mesh;
  };

  const drop = (mesh: Mesh | null): void => {
    if (!mesh) return;
    root.remove(mesh);
    mesh.geometry.dispose();
  };

  const swap = (): void => {
    const keys = new Set(wanted.map(blockKey));
    for (const [key, { mesh }] of built) {
      if (keys.has(key)) {
        // adding a shown block again would tell every listener that the ground has changed
        if (mesh && mesh.parent !== root) root.add(mesh);
        continue;
      }
      drop(mesh);
      built.delete(key);
      cratersOf.forget(key);
    }
  };

  /** puts all rebuilt blocks in place at once, so no seam opens between them */
  const showRebuilt = (): void => {
    for (const [key, next] of rebuilt) {
      const old = built.get(key);
      if (!old) {
        next.mesh?.geometry.dispose();
        continue;
      }
      // unchanged ground stays as it is: making it solid again costs a lot
      if (old.mesh && next.mesh && isSame(old.mesh.geometry, next.mesh.geometry)) {
        next.mesh.geometry.dispose();
        built.set(key, { ...next, mesh: old.mesh });
        continue;
      }
      const isShown = !old.mesh || old.mesh.parent === root;
      drop(old.mesh);
      if (next.mesh) {
        // its ground has to be solid right away
        next.mesh.userData.isBlasted = true;
        if (isShown) root.add(next.mesh);
      }
      built.set(key, next);
    }
    rebuilt.clear();
    for (const blast of blasts.craters.slice(0, ordered)) {
      if (shown.has(blast.id!)) continue;
      shown.add(blast.id!);
      applied.push(blast);
    }
  };

  /**
   * Orders every block that lacks a crater. Not while others are still being rebuilt: more shots would keep adding to
   * them, and none would be seen before the shooting stops.
   */
  const rebuildStale = (): void => {
    if (rebuilding.size > 0) return;
    ordered = blasts.craters.length;
    for (const [key, { block, craters }] of built) {
      if (cratersOf(block).length === craters) continue;
      rebuilding.add(key);
      urgent.push(block);
    }
    // nothing to rebuild: the craters are in the air or out of sight
    if (rebuilding.size === 0) showRebuilt();
  };

  const workers = Array.from({ length: Math.max(1, Math.min(12, navigator.hardwareConcurrency - 1)) }, () => {
    let worker: Worker;
    let current: { block: Block; craters: number; isUrgent: boolean; since: number } | undefined;
    let isReady = false;
    const next = (): void => {
      if (!isReady || current) return;
      const isUrgent = urgent.length > 0;
      const block = isUrgent ? urgent.shift() : queue.pop();
      if (!block) return;
      const craters = cratersOf(block);
      current = { block, craters: craters.length, isUrgent, since: meter.start() };
      const isKept = block.step === 1 && distanceTo(block, viewer) <= KEPT_REACH;
      const old = built.get(blockKey(block));
      const kept = isKept ? old?.kept : undefined;
      // handed over, not copied: it comes back with the result, and after a failed worker it is computed anew
      if (old) old.kept = undefined;
      const buffers = [kept?.samples, kept?.positions, kept?.sky].flatMap((part) => (part ? [part.buffer] : []));
      worker.postMessage({ ...block, craters, isKept, kept } satisfies BlockJob, buffers);
    };
    const receive = ({ data }: MessageEvent<(BlockMesh & { kept?: Kept }) | null>): void => {
      if (!data) {
        isReady = true;
        next();
        return;
      }
      const { block, craters, isUrgent, since } = current!;
      // the way there and back, seen from here: the job itself plus the wait for a free main thread
      meter.stop('job.terrain', since);
      const key = blockKey(block);
      const result: Built = { block, craters, mesh: createMesh(data, block), kept: data.kept };
      current = undefined;
      if (isUrgent) {
        rebuilding.delete(key);
        rebuilt.set(key, result);
        if (rebuilding.size === 0) {
          showRebuilt();
          // further craters may have come in the meantime
          rebuildStale();
          workers.forEach((other) => other());
        }
      } else {
        built.set(key, result);
        // while nothing is shown yet, every block appears as soon as it is ready
        if (isFirst && result.mesh) root.add(result.mesh);
        if (--missing === 0) {
          isFirst = false;
          swap();
        }
        // a crater may have come while it was built
        rebuildStale();
      }
      next();
    };
    /** a failed worker is replaced, and its block is built again */
    const fail = (event: ErrorEvent): void => {
      console.error('planet worker failed', event.message);
      worker.terminate();
      isReady = false;
      if (current) {
        const { block, isUrgent } = current;
        if (isUrgent) urgent.unshift(block);
        else queue.push(block);
        current = undefined;
      }
      // a worker that keeps failing must not be started for ever
      if (restartsLeft > 0) {
        restartsLeft--;
        start();
      }
      workers.forEach((other) => other());
    };
    const start = (): void => {
      worker = new Worker(new URL('./planet-worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = receive;
      worker.onerror = fail;
    };
    start();
    return next;
  });

  return {
    root,
    /** takes effect with the next set of blocks */
    get grading(): LodGrading {
      return grading;
    },
    set grading(next: LodGrading) {
      grading = next;
    },
    /** share of the wanted blocks that is ready, in 0..1 */
    get progress(): number {
      return wanted.length === 0 ? 0 : 1 - missing / wanted.length;
    },
    /** returns the craters that have appeared in the ground */
    update(eye: Position, ahead: Position): Crater[] {
      viewer = eye;
      if (blasts.craters.length !== seenCraters) {
        seenCraters = blasts.craters.length;
        rebuildStale();
        workers.forEach((next) => next());
      }
      const fresh = applied.splice(0);
      if (missing > 0) return fresh;
      wanted = planetBlocks(eye, grading);
      queue = wanted.filter((block) => !built.has(blockKey(block)));
      // the queue is taken from its end: the most urgent last
      const waits = new Map(queue.map((block) => [block, urgency(block, eye, ahead)]));
      queue.sort((a, b) => waits.get(b)! - waits.get(a)!);
      missing = queue.length;
      if (missing === 0) swap();
      else workers.forEach((next) => next());
      return fresh;
    },
  };
}
