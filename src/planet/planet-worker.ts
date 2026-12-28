import type { Crater } from '../terrain/blasts';
import { blastedDensity } from './blasted-density';
import { meshBlock, type Kept } from './block-mesh';
import { BLOCK_CELLS, type Block } from './blocks';
import { addSkirt } from './skirt';
import { bakeSky, createSkyLight } from './sky-light';

/** coarsest cells whose cave light is baked, in meters */
const BAKED_STEP = 2;

export interface BlockJob extends Block {
  /** those that reach into the block */
  craters: Crater[];
  /** send back what saves work, as this block may be blasted soon */
  isKept: boolean;
  /** what came back of the block before */
  kept?: Kept;
}

self.onmessage = ({ data: { origin, step, craters, isKept, kept: before } }: MessageEvent<BlockJob>) => {
  const kept: Kept | undefined = isKept ? before ?? { craters: 0 } : undefined;
  // read before meshing, which counts the new craters as known
  const old = before?.positions && before.sky ? { positions: before.positions, sky: before.sky } : undefined;
  const fresh = craters.slice(before?.craters ?? 0);
  const mesh = meshBlock(origin, BLOCK_CELLS, blastedDensity(step, craters), step, true, kept, craters);
  // cave light only where blocks are fine enough to show a cave
  if (step <= BAKED_STEP) {
    const half = (BLOCK_CELLS * step) / 2;
    const seen = createSkyLight(craters, [origin[0] + half, origin[1] + half, origin[2] + half]);
    mesh.sky = bakeSky(mesh, origin, seen, old, fresh);
  } else mesh.sky = new Float32Array(mesh.positions.length / 3).fill(1);
  if (kept) {
    // copies, as the mesh itself is handed over
    kept.positions = mesh.positions.slice();
    kept.sky = mesh.sky.slice();
  }
  const block = step > 1 ? addSkirt(mesh, step * 2) : mesh;
  const transfer = [block.positions.buffer, block.normals.buffer, block.indices.buffer, block.sky!.buffer];
  if (kept) transfer.push(...[kept.samples, kept.positions, kept.sky].flatMap((part) => (part ? [part.buffer] : [])));
  self.postMessage({ ...block, kept }, { transfer });
};

// jobs are only sent once this has arrived, so none is lost while the worker still loads
self.postMessage(null);
