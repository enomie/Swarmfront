import { Group, Object3D, Quaternion, Vector3, type WebGPURenderer } from 'three/webgpu';
import { createImpostorAtlas } from '../plants/render/impostor';
import { PLANT, PLANT_FAR } from '../shared/config';
import type { Crater } from '../terrain/blasts';
import { createInstanceBatch } from '../world/instance-batch';
import type { PlantSpot } from '../world/plants/plant-spot';
import { PLANT_SPECIES, PLANT_SPECIES_NAMES } from '../world/plants/plant-species';
import { reaches } from '../world/plants/plant-blast';
import type { Plants } from '../world/plants/plants';
import { createCellsNearby, type Cell } from './cells';
import type { PlantSpotSource } from './plant-spot-source';
import { PLANT_CELL } from './plant-spots';
import { Y_AXIS } from '../shared/up';
import { clamp } from '../shared/math';

const CAPACITY = 4000;
/** tint and brightness of the pictures, matched by eye to the full plants of this world, which shade themselves */
const SHADE = [0.62, 0.56, 0.5] as const;
/** far ground is drawn coarser and may lie lower: pictures sink by up to this, in meters */
const SINK = 0.6;
/** from here on the coarser ground begins to matter */
const SINK_FROM = 150;

const ground = new Quaternion(), spin = new Quaternion(), toViewer = new Vector3();

/** how the picture of a plant stands: upright on the ground, its face towards the viewer */
function facePicture(position: Vector3, viewer: Vector3, out: Quaternion): Quaternion {
  out.setFromUnitVectors(Y_AXIS, toViewer.copy(position).normalize());
  toViewer.copy(viewer).sub(position).applyQuaternion(ground.copy(out).invert());
  return out.multiply(spin.setFromAxisAngle(Y_AXIS, Math.atan2(toViewer.x, toViewer.z)));
}

/** whether a plant shows as a picture: far enough, near enough for its size, and not damaged */
function isSeenFar(
  { id, species, position }: PlantSpot, viewer: Vector3, isDamaged: (id: string) => boolean,
): boolean {
  const reach = PLANT_SPECIES[species].isTree ? PLANT_FAR.tree : PLANT_FAR.sprout;
  const away = position.distanceTo(viewer);
  return away >= PLANT_FAR.from && away <= reach && !isDamaged(id);
}

/**
 * The plants beyond those that stand in full, as pictures of them, all in one draw call. Their places are the same
 * the full plants get.
 */
export function createFarPlants(
  renderer: WebGPURenderer, plants: Pick<Plants, 'portraits' | 'isDamaged'>, source: PlantSpotSource,
  near: { readonly version: number; shows: (key: string) => boolean },
) {
  const atlas = createImpostorAtlas(renderer, plants.portraits());
  atlas.material.color.setRGB(...SHADE);
  // of the two crossed pictures only the first is drawn, turned to the viewer
  atlas.geometry.setDrawRange(0, 6);
  const batch = createInstanceBatch(atlas.geometry, atlas.material, CAPACITY, { picture: 1 });
  let wanted: Cell[] = [];
  const drawnFrom = new Vector3();
  const nearby = createCellsNearby(PLANT_CELL, PLANT_FAR.tree);
  const craters: Crater[] = [];
  /** plants whose ground a crater has taken */
  const gone = new Set<string>();
  /** the cells whose plants have been held against the craters */
  const checked = new Set<string>();
  const check = (spots: readonly PlantSpot[], fresh: readonly Crater[]): void => {
    for (const { id, position } of spots) if (fresh.some((crater) => reaches(position, crater))) gone.add(id);
  };
  let isStale = true;
  let seenVersion = -1, seenAnswers = -1;

  const body = new Object3D(), up = new Vector3();
  const draw = (viewer: Vector3): void => {
    let count = 0;
    for (const cell of wanted) {
      const key = cell.join();
      if (near.shows(key)) continue;
      const spots = source.get(key);
      if (!spots) continue;
      if (!checked.has(key)) {
        checked.add(key);
        check(spots, craters);
      }
      for (const spot of spots) {
        if (count >= CAPACITY || gone.has(spot.id) || !isSeenFar(spot, viewer, plants.isDamaged)) continue;
        const picture = PLANT_SPECIES_NAMES.indexOf(spot.species) * PLANT.variants + spot.variant;
        const { half, bottom, top } = atlas.sizes[picture]!;
        const sink = SINK * clamp((spot.position.distanceTo(viewer) - SINK_FROM) / SINK_FROM, 0, 1);
        up.copy(spot.position).normalize();
        body.position.copy(spot.position).addScaledVector(up, bottom - sink);
        facePicture(spot.position, viewer, body.quaternion);
        body.scale.set(half, top - bottom, half);
        batch.values.picture.setX(batch.add(body), picture);
        count++;
      }
    }
    batch.show();
  };

  return {
    root: new Group().add(batch.mesh),
    /** the pictures around the viewer are drawn */
    get isComplete(): boolean {
      return !isStale && wanted.length > 0 && wanted.every((cell) => source.get(cell.join()));
    },
    update(viewer: Vector3): void {
      const fresh = nearby(viewer, wanted.length === 0);
      if (fresh) {
        wanted = fresh;
        source.ask(wanted);
        isStale = true;
      }
      if (source.version !== seenAnswers) isStale = true;
      if (!isStale && near.version === seenVersion && drawnFrom.distanceTo(viewer) < 10) return;
      isStale = false;
      seenVersion = near.version;
      seenAnswers = source.version;
      drawnFrom.copy(viewer);
      draw(viewer);
    },
    blast(fresh: readonly Crater[]): void {
      if (fresh.length === 0) return;
      craters.push(...fresh);
      for (const key of checked) check(source.get(key)!, fresh);
      isStale = true;
    },
  };
}
