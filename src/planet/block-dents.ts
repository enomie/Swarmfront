import { BufferAttribute, Vector3, type BufferGeometry, type Mesh, type Object3D } from 'three';
import { FOOTPRINT } from '../shared/config';
import type { BlastLog, Dent } from '../terrain/blasts';
import { createDenter } from '../terrain/dents';
import { printDent, type FootprintLog, type LoggedPrint } from '../world/footprint-log';
import { distanceTo, type Block } from './blocks';

interface Dented {
  press?: ReturnType<typeof createDenter>;
  /** blasts of the log it has seen */
  seen: number;
  prints: LoggedPrint[];
}

/** how far the viewer goes before prints are looked for again, in meters */
const LOOK_AGAIN = 1;

/**
 * Presses the holes of shots and the near footprints into the finest drawn blocks. A block that is built
 * anew gets its holes again. Nothing is done until there are
 * new blasts, prints or blocks, or the viewer has moved.
 */
export function createBlockDents(terrain: Object3D, blasts: BlastLog, footprints: FootprintLog) {
  const blocks = new Map<Mesh, Dented>();

  const press = (mesh: Mesh, state: Dented, dents: Dent[]): void => {
    const old = mesh.geometry;
    state.press ??= createDenter({
      positions: old.getAttribute('position').array as Float32Array,
      normals: old.getAttribute('normal').array as Float32Array,
      indices: old.index!.array as Uint32Array,
      sky: old.getAttribute('sky')?.array as Float32Array | undefined,
    }, 0, 0);
    const { positions, normals, indices, sky } = state.press(dents);
    const geometry = old.clone() as BufferGeometry;
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(normals, 3));
    if (sky) geometry.setAttribute('sky', new BufferAttribute(sky, 1));
    geometry.setIndex(new BufferAttribute(indices, 1));
    geometry.boundingSphere = geometry.boundingBox = null;
    mesh.geometry = geometry;
    old.dispose();
  };

  let isStale = true;
  const markStale = (): void => {
    isStale = true;
  };
  terrain.addEventListener('childadded', markStale);
  terrain.addEventListener('childremoved', markStale);
  let seenBlasts = 0, seenPrints = -1;
  const lookedFrom = new Vector3();

  return {
    update(viewer: Vector3): void {
      const isNothingNew = !isStale && blasts.all.length === seenBlasts && footprints.version() === seenPrints;
      if (isNothingNew && lookedFrom.distanceTo(viewer) < LOOK_AGAIN) return;
      lookedFrom.copy(viewer);
      seenBlasts = blasts.all.length;
      const drawn = new Set(terrain.children as Mesh[]);
      for (const [mesh, { prints }] of blocks) {
        if (drawn.has(mesh)) continue;
        // its prints are flat marks again until they are pressed into the new ground
        for (const print of prints) print.isPressed = false;
        if (prints.length > 0) footprints.touch();
        blocks.delete(mesh);
      }
      const near = footprints.within(viewer, FOOTPRINT.pressRange)
        .filter((print) => print.isSoft && !print.isPressed).slice(0, FOOTPRINT.pressPerFrame);
      const taken = new Set<LoggedPrint>();
      for (const mesh of drawn) {
        const block = mesh.userData.block as Block;
        if (block.step !== 1) continue;
        const state = blocks.get(mesh) ?? { seen: 0, prints: [] };
        blocks.set(mesh, state);
        const reaches = ({ x, y, z, radius }: Dent): boolean => distanceTo(block, [x, y, z]) <= radius + 1;
        const dents = blasts.all.slice(state.seen).filter((blast): blast is Dent => blast.kind === 'dent' && reaches(blast));
        state.seen = blasts.all.length;
        for (const print of near) {
          const dent = printDent(print);
          if (!reaches(dent)) continue;
          dents.push(dent);
          state.prints.push(print);
          taken.add(print);
        }
        if (dents.length > 0) press(mesh, state, dents);
      }
      for (const print of taken) print.isPressed = true;
      if (taken.size > 0) footprints.touch();
      seenPrints = footprints.version();
      // more prints were waiting than are pressed at once
      isStale = taken.size > 0 && near.length === FOOTPRINT.pressPerFrame;
    },
  };
}
