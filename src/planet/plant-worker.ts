import { isBoulderNear } from './boulder-spots';
import type { Cell } from './cells';
import { placeCell } from './plant-spots';

/** cells answered at once, so far plants appear while the rest is still searched */
const BATCH = 40;

export interface FoundCell {
  key: string;
  spots: { id: string; species: string; variant: number; turn: number; x: number; y: number; z: number }[];
}

self.onmessage = ({ data: cells }: MessageEvent<Cell[]>) => {
  for (let from = 0; from < cells.length; from += BATCH) {
    self.postMessage(cells.slice(from, from + BATCH).map((cell): FoundCell => ({
      key: cell.join(),
      spots: placeCell(cell, isBoulderNear).map(({ position: { x, y, z }, ...spot }) => ({ ...spot, x, y, z })),
    })));
  }
};
