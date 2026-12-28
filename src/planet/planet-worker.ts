import { addSkirt, meshBlock, type BlockMesh } from './block-mesh';
import { BLOCK_CELLS, type Block } from './blocks';
import { planetDensity } from './field';

export type BuiltBlock = BlockMesh;

self.onmessage = ({ data: { origin, step } }: MessageEvent<Block>) => {
  const field = (x: number, y: number, z: number): number => planetDensity(x, y, z, step);
  const block: BuiltBlock = addSkirt(meshBlock(origin, BLOCK_CELLS, field, step), step * 2);
  self.postMessage(block, { transfer: [block.positions.buffer, block.normals.buffer, block.indices.buffer] });
};

// jobs are only sent once this has arrived, so none is lost while the worker still loads
self.postMessage(null);
