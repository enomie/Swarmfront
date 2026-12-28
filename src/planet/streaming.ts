import { BufferAttribute, BufferGeometry, Group, Mesh, type Material } from 'three/webgpu';
import { blockKey, planetBlocks, urgency, type Block } from './blocks';
import type { BlockMesh } from './block-mesh';
import type { Position } from './density';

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
  let isFirst = true;

  const createMesh = (data: BlockMesh, block: Block): Mesh | null => {
    if (data.indices.length === 0) return null;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(data.normals, 3));
    geometry.setIndex(new BufferAttribute(data.indices, 1));
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.block = block;
    return mesh;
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

  const workers = Array.from({ length: Math.max(1, Math.min(12, navigator.hardwareConcurrency - 1)) }, () => {
    const worker = new Worker(new URL('./planet-worker.ts', import.meta.url), { type: 'module' });
    let current: Block | undefined;
    let isReady = false;
    const next = (): void => {
      if (!isReady || current) return;
      current = queue.pop();
      if (current) worker.postMessage(current);
    };
    worker.onmessage = ({ data }: MessageEvent<BlockMesh | null>) => {
      if (!data) {
        isReady = true;
        next();
        return;
      }
      const mesh = createMesh(data, current!);
      built.set(blockKey(current!), mesh);
      // while nothing is shown yet, every block appears as soon as it is ready
      if (isFirst && mesh) root.add(mesh);
      current = undefined;
      if (--missing === 0) {
        isFirst = false;
        swap();
      }
      next();
    };
    worker.onerror = (event) => console.error('planet worker failed', event.message);
    return next;
  });

  return {
    root,
    /** share of the wanted blocks that is ready, in 0..1 */
    get progress(): number {
      return wanted.length === 0 ? 0 : 1 - missing / wanted.length;
    },
    update(eye: Position, ahead: Position): void {
      if (missing > 0) return;
      wanted = planetBlocks(eye);
      queue = wanted.filter((block) => !built.has(blockKey(block)));
      // the queue is taken from its end: the most urgent last
      const waits = new Map(queue.map((block) => [block, urgency(block, eye, ahead)]));
      queue.sort((a, b) => waits.get(b)! - waits.get(a)!);
      missing = queue.length;
      if (missing === 0) swap();
      else workers.forEach((next) => next());
    },
  };
}
