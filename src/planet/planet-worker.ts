import { addSkirt, meshBlock, type BlockMesh } from './block-mesh';
import { BLOCK_CELLS, type Block } from './blocks';
import { planetColors } from './colors';
import { planetDensity } from './field';

export type BuiltBlock = BlockMesh & { colors: Float32Array };

self.onmessage = ({ data: { origin, step } }: MessageEvent<Block>) => {
  const field = (x: number, y: number, z: number): number => planetDensity(x, y, z, step);
  const mesh = addSkirt(meshBlock(origin, BLOCK_CELLS, field, step), step * 2);
  const block: BuiltBlock = { ...mesh, colors: planetColors(mesh.positions, mesh.normals) };
  self.postMessage(block, { transfer: [block.positions.buffer, block.normals.buffer, block.indices.buffer, block.colors.buffer] });
};
