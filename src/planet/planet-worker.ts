import type { Crater } from '../terrain/blasts';
import { blastedDensity } from './blasted-density';
import { meshBlock } from './block-mesh';
import { BLOCK_CELLS, type Block } from './blocks';
import { addSkirt } from './skirt';

export interface BlockJob extends Block {
  /** those that reach into the block */
  craters: Crater[];
}

self.onmessage = ({ data: { origin, step, craters } }: MessageEvent<BlockJob>) => {
  const mesh = meshBlock(origin, BLOCK_CELLS, blastedDensity(step, craters), step, true);
  const block = step > 1 ? addSkirt(mesh, step * 2) : mesh;
  self.postMessage(block, { transfer: [block.positions.buffer, block.normals.buffer, block.indices.buffer] });
};

// jobs are only sent once this has arrived, so none is lost while the worker still loads
self.postMessage(null);
