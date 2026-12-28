import { meshBlock, type BlockMesh } from './block-mesh';
import { BLOCK_SIZE, type Origin } from './blocks';
import { planetColors } from './colors';
import { planetDensity } from './field';

export type BuiltBlock = BlockMesh & { colors: Float32Array };

self.onmessage = ({ data: origin }: MessageEvent<Origin>) => {
  const mesh = meshBlock(origin, BLOCK_SIZE, planetDensity);
  const block: BuiltBlock = { ...mesh, colors: planetColors(mesh.positions, mesh.normals) };
  self.postMessage(block, { transfer: [block.positions.buffer, block.normals.buffer, block.indices.buffer, block.colors.buffer] });
};
