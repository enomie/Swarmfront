import { FOOTPRINT } from '../shared/config';
import { createSpatialIndex } from '../shared/spatial-index';
import type { Dent } from '../terrain/blasts';

interface Print {
  x: number;
  y: number;
  z: number;
  /** surface normal under the sole */
  nx: number;
  ny: number;
  nz: number;
  /** direction of the toes */
  yaw: number;
  scale: number;
  /** sand takes a dent, other ground only a mark */
  isSoft: boolean;
  /** how much sky the spot sees */
  sky: number;
}

export interface LoggedPrint extends Print {
  /** rises with every print, in the order they were made */
  id: number;
  /** the drawn terrain has the dent of this print */
  isPressed: boolean;
}

/** meters of the squares that prints are filed under for drawing */
const CELL = 8;

export const printDent = ({ x, y, z, nx, ny, nz, yaw, scale }: Print): Dent => ({
  kind: 'dent', x, y, z, nx, ny, nz,
  radius: (FOOTPRINT.length / 2) * scale, depth: FOOTPRINT.depth * scale,
  shoe: { yaw, halfWidth: (FOOTPRINT.width / 2) * scale },
});

/** Every footprint of a match, of all soldiers. Only places are kept, shapes are made when seen. */
export function createFootprintLog() {
  const prints = createSpatialIndex<LoggedPrint>(CELL);
  let lastId = 0, version = 0;

  return {
    /** changes whenever something has to be drawn anew */
    version: (): number => version,
    touch(): void {
      version++;
    },
    add(print: Print): void {
      prints.add({ ...print, id: ++lastId, isPressed: false });
      version++;
    },
    within: prints.within,
    /** removes the prints where the ground has been blasted away */
    erase(center: { x: number; y: number; z: number }, radius: number): void {
      prints.erase(center, radius);
      version++;
    },
  };
}

export type FootprintLog = ReturnType<typeof createFootprintLog>;
