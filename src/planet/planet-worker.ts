import { meshBlock } from './block-mesh';
import { BLOCK_CELLS, type Block } from './blocks';
import { isAllAir, planetDensity } from './density';
import type { Density } from './density-slope';
import { addSkirt } from './skirt';

self.onmessage = ({ data: { origin, step } }: MessageEvent<Block>) => {
  const density: Density = (x, y, z) => planetDensity(x, y, z, step);
  if (step <= 4) density.isAllAir = isAllAir;
  const mesh = meshBlock(origin, BLOCK_CELLS, density, step, true);
  const block = step > 1 ? addSkirt(mesh, step * 2) : mesh;
  self.postMessage(block, { transfer: [block.positions.buffer, block.normals.buffer, block.indices.buffer] });
};

// jobs are only sent once this has arrived, so none is lost while the worker still loads
self.postMessage(null);
