import type { Group, Vector3 } from 'three/webgpu';
import type { PlantOrgan } from '../spider-vendor/plants/core';
import type { FieldPlant, PlantMesh } from '../spider-vendor/plants/render/plant-field';
import { groupedFieldSteps, type Viewpoint } from './plant-field-groups';
import { fieldPlant } from './plant-forms';
import type { Patch } from './plant-tree';

/** the plants are grouped anew after this way, in meters, and this turn of the sun, as the cosine of the angle */
const MOVED = 16, TURNED = Math.cos(Math.PI / 60);

/**
 * What the plants look like: one field for all of them. A change builds the next field over several frames while the
 * old one stays; meanwhile the changed plant is drawn on its own. A plant or a lying piece is told apart by its `key`.
 */
export function createPlantDrawing(root: Group, patches: ReadonlyMap<string, Patch>) {
  let drawn: PlantMesh | null = null;
  /** the groups the drawn field and the one being built have */
  let drawnPatches = new Set<Patch>(), buildingPatches = new Set<Patch>();
  let fieldsShown = 0;
  /** what each plant of the drawn field and of the one being built stands for */
  let drawnKeys: object[] = [], buildingKeys: object[] = [];
  let building: ReturnType<typeof groupedFieldSteps> | null = null;
  let builds = 0;
  let isDirty = false;
  let viewpoint: Viewpoint | null = null;
  /** changed since the drawn field was begun: not to be shown by it, until the build of this number */
  const hidden = new Map<object, number>();
  /** plants drawn on their own until a field that has them is shown */
  let standIns: { owner: object; mesh: PlantMesh; object: Group; until: number }[] = [];
  /** fruits burst since the drawn field was begun, hidden again in the field of this build */
  let burstOrgans: { key: object; organ: PlantOrgan; until: number }[] = [];

  const dropStandIns = (test: (standIn: (typeof standIns)[number]) => boolean): void => {
    standIns = standIns.filter((standIn) => {
      if (!test(standIn)) return true;
      standIn.object.removeFromParent();
      standIn.mesh.dispose();
      return false;
    });
  };

  const show = (next: PlantMesh | null, keys: object[], shownPatches: Set<Patch>): void => {
    drawnPatches = shownPatches;
    fieldsShown++;
    drawn?.object.removeFromParent();
    drawn?.dispose();
    drawn = next;
    drawnKeys = keys;
    for (const [key, until] of hidden) {
      if (until <= builds) hidden.delete(key);
      else if (keys.includes(key)) next?.hide(keys.indexOf(key));
    }
    burstOrgans = burstOrgans.filter(({ until }) => until > builds);
    for (const { key, organ } of burstOrgans) next?.hideOrgan(keys.indexOf(key), organ);
    dropStandIns((standIn) => standIn.until <= builds);
    if (next) root.add(next.object);
  };

  const rebuild = (): void => {
    isDirty = false;
    builds++;
    const list: FieldPlant[] = [];
    buildingKeys = [];
    buildingPatches = new Set(patches.values());
    for (const { trees } of patches.values()) {
      for (const tree of trees) {
        const { plant, pieces } = tree.wreck;
        if (plant) {
          list.push(fieldPlant(tree.spot.species, plant));
          buildingKeys.push(tree);
        }
        for (const piece of pieces) {
          list.push(fieldPlant(tree.spot.species, piece.plant));
          buildingKeys.push(piece);
        }
      }
    }
    if (list.length === 0) show(null, [], buildingPatches);
    else building = groupedFieldSteps(list, viewpoint);
  };

  return {
    /** no field is being built or waiting to be */
    get isSettled(): boolean {
      return !building && !isDirty;
    },
    /** counts the fields put on show */
    get fieldsShown(): number {
      return fieldsShown;
    },
    has: (patch: Patch): boolean => drawnPatches.has(patch),
    /** from where the plants are seen and where the sun stands, both in plant space */
    lookFrom(at: Vector3, sun: Vector3): void {
      if (viewpoint && viewpoint.at.distanceTo(at) < MOVED && viewpoint.sun.dot(sun) > TURNED) return;
      viewpoint = { at: at.clone(), sun: sun.clone() };
      isDirty = true;
    },
    /** the next field has to differ */
    change(): void {
      isDirty = true;
    },
    hide(key: object): void {
      hidden.set(key, builds + 1);
      const at = drawnKeys.indexOf(key);
      if (at >= 0) drawn?.hide(at);
      dropStandIns((standIn) => standIn.owner === key);
      isDirty = true;
    },
    hideOrgan(key: object, organ: PlantOrgan): void {
      drawn?.hideOrgan(drawnKeys.indexOf(key), organ);
      for (const standIn of standIns) if (standIn.owner === key) standIn.mesh.hideOrgan(0, organ);
      burstOrgans.push({ key, organ, until: builds + 1 });
    },
    /** draws `mesh` on its own until a field has it */
    standIn(owner: object, mesh: PlantMesh, object: Group = mesh.object): void {
      root.add(object);
      standIns.push({ owner, mesh, object, until: builds + 1 });
      isDirty = true;
    },
    update(): void {
      if (!building && isDirty) rebuild();
      const step = building?.next();
      if (!step?.done) return;
      building = null;
      show(step.value, buildingKeys, buildingPatches);
    },
    /** drops everything on show */
    clear(): void {
      dropStandIns(() => true);
      building = null;
      hidden.clear();
      burstOrgans = [];
      viewpoint = null;
      show(null, [], new Set());
    },
  };
}
