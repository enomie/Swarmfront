import type { Crater } from '../terrain/blasts';
import { blastedDensity } from './blasted-density';
import { meshBlock } from './block-mesh';
import { BLOCK_CELLS, type Block } from './blocks';
import { addSkirt } from './skirt';
import { createSkyLight } from './sky-light';

/** coarsest cells whose cave light is baked, in meters */
const BAKED_STEP = 2;

export interface BlockJob extends Block {
  /** those that reach into the block */
  craters: Crater[];
  /** send the unchanged ground back, as this block may be blasted soon */
  isKept: boolean;
  /** the unchanged ground, if it came back before */
  plain?: Float32Array;
}

self.onmessage = ({ data: { origin, step, craters, isKept, plain } }: MessageEvent<BlockJob>) => {
  const kept = isKept ? { plain } : undefined;
  const mesh = meshBlock(origin, BLOCK_CELLS, blastedDensity(step, craters), step, true, kept);
  // cave light only where blocks are fine enough to show a cave
  mesh.sky = new Float32Array(mesh.positions.length / 3).fill(1);
  if (step <= BAKED_STEP) {
    const half = (BLOCK_CELLS * step) / 2;
    const seen = createSkyLight(craters, [origin[0] + half, origin[1] + half, origin[2] + half]);
    const { positions: p, normals: n } = mesh;
    for (let v = 0; v < mesh.sky.length; v++) {
      mesh.sky[v] = seen(p[v * 3]!, p[v * 3 + 1]!, p[v * 3 + 2]!, n[v * 3]!, n[v * 3 + 1]!, n[v * 3 + 2]!);
    }
  }
  const block = step > 1 ? addSkirt(mesh, step * 2) : mesh;
  const transfer = [block.positions.buffer, block.normals.buffer, block.indices.buffer, block.sky!.buffer];
  // a block that needed no samples has nothing to keep
  if (kept?.plain) transfer.push(kept.plain.buffer);
  self.postMessage({ ...block, plain: kept?.plain }, { transfer });
};

// jobs are only sent once this has arrived, so none is lost while the worker still loads
self.postMessage(null);
