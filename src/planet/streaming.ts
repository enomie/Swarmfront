import { BufferAttribute, BufferGeometry, Group, Mesh, type Material } from 'three/webgpu';
import { blockKey, planetBlocks, type Block } from './blocks';
import type { BuiltBlock } from './planet-worker';

/**
 * Keeps the blocks around the viewer built. The shown set is only swapped once the next one is
 * complete, so there are never holes while detail changes.
 */
export function createStreaming(material: Material) {
  const root = new Group();
  /** null for a block without surface */
  const built = new Map<string, Mesh | null>();
  let wanted: Block[] = [];
  let queue: Block[] = [];
  let missing = 0;

  const createMesh = (data: BuiltBlock): Mesh | null => {
    if (data.indices.length === 0) return null;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(data.normals, 3));
    geometry.setAttribute('color', new BufferAttribute(data.colors, 3));
    geometry.setIndex(new BufferAttribute(data.indices, 1));
    return new Mesh(geometry, material);
  };

  const swap = (): void => {
    const keys = new Set(wanted.map(blockKey));
    for (const [key, mesh] of built) {
      if (keys.has(key)) {
        if (mesh) root.add(mesh);
        continue;
      }
      if (mesh) {
        root.remove(mesh);
        mesh.geometry.dispose();
      }
      built.delete(key);
    }
  };

  const workers = Array.from({ length: Math.max(1, Math.min(8, navigator.hardwareConcurrency - 1)) }, () => {
    const worker = new Worker(new URL('./planet-worker.ts', import.meta.url), { type: 'module' });
    let current: Block | undefined;
    const next = (): void => {
      if (current) return;
      current = queue.pop();
      if (current) worker.postMessage(current);
    };
    worker.onmessage = ({ data }: MessageEvent<BuiltBlock>) => {
      built.set(blockKey(current!), createMesh(data));
      current = undefined;
      if (--missing === 0) swap();
      next();
    };
    return next;
  });

  return {
    root,
    /** share of the wanted blocks that is ready, in 0..1 */
    get progress(): number {
      return wanted.length === 0 ? 0 : 1 - missing / wanted.length;
    },
    update(eye: readonly [number, number, number]): void {
      if (missing > 0) return;
      wanted = planetBlocks(eye);
      queue = wanted.filter((block) => !built.has(blockKey(block)));
      // the queue is taken from its end: coarse blocks first
      queue.sort((a, b) => a.step - b.step);
      missing = queue.length;
      if (missing === 0) swap();
      else workers.forEach((next) => next());
    },
  };
}
