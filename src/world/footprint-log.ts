import { FOOTPRINT } from '../shared/config';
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
const NONE: LoggedPrint[] = [];

export const printDent = ({ x, y, z, nx, ny, nz, yaw, scale }: Print): Dent => ({
  kind: 'dent', x, y, z, nx, ny, nz,
  radius: (FOOTPRINT.length / 2) * scale, depth: FOOTPRINT.depth * scale,
  shoe: { yaw, halfWidth: (FOOTPRINT.width / 2) * scale },
});

function file(lists: Map<string, LoggedPrint[]>, key: string, print: LoggedPrint): void {
  const list = lists.get(key);
  if (list) list.push(print);
  else lists.set(key, [print]);
}

/** Every footprint of a match, of all soldiers. Only places are kept, shapes are made when seen. */
export function createFootprintLog() {
  const cells = new Map<string, LoggedPrint[]>();
  const cellOf = (value: number): number => Math.floor(value / CELL);
  let lastId = 0, version = 0;

  return {
    /** changes whenever something has to be drawn anew */
    version: (): number => version,
    touch(): void {
      version++;
    },
    add(print: Print): void {
      const logged = { ...print, id: ++lastId, isPressed: false };
      file(cells, `${cellOf(print.x)},${cellOf(print.y)},${cellOf(print.z)}`, logged);
      version++;
    },
    within({ x, y, z }: { x: number; y: number; z: number }, range: number): LoggedPrint[] {
      const found: LoggedPrint[] = [];
      for (let i = cellOf(x - range); i <= cellOf(x + range); i++) {
        for (let j = cellOf(y - range); j <= cellOf(y + range); j++) {
          for (let k = cellOf(z - range); k <= cellOf(z + range); k++) {
            for (const print of cells.get(`${i},${j},${k}`) ?? NONE) {
              if (Math.hypot(print.x - x, print.y - y, print.z - z) <= range) found.push(print);
            }
          }
        }
      }
      return found;
    },
    /** removes the prints where the ground has been blasted away */
    erase(center: { x: number; y: number; z: number }, radius: number): void {
      for (const [key, list] of cells) {
        cells.set(key, list.filter((p) => Math.hypot(p.x - center.x, p.y - center.y, p.z - center.z) >= radius));
      }
      version++;
    },
  };
}

export type FootprintLog = ReturnType<typeof createFootprintLog>;
