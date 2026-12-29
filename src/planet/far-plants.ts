import { Group, Object3D, Quaternion, Vector3, type WebGPURenderer } from 'three/webgpu';
import { createImpostorAtlas } from '../spider-vendor/plants/render/impostor';
import { PLANT, PLANT_FAR } from '../shared/config';
import { meter } from '../measure/vendor/meter';
import type { Crater } from '../terrain/blasts';
import { createInstanceBatch } from '../world/instance-batch';
import type { PlantSpot } from '../world/plant-spot';
import { PLANT_SPECIES, PLANT_SPECIES_NAMES, type PlantSpeciesName } from '../world/plant-species';
import { reaches, type Plants } from '../world/plants';
import { cellsAround, type Cell } from './cells';
import { PLANT_CELL } from './plant-spots';
import type { FoundCell } from './plant-worker';

const CAPACITY = 4000;
/** tint and brightness of the pictures, matched by eye to the full plants of this world, which shade themselves */
const SHADE = [0.62, 0.56, 0.5] as const;
/** far ground is drawn coarser and may lie lower: pictures sink by up to this, in meters */
const SINK = 0.6;
/** from here on the coarser ground begins to matter */
const SINK_FROM = 150;
const UP = new Vector3(0, 1, 0);

const ground = new Quaternion(), spin = new Quaternion(), toViewer = new Vector3();

/** how the picture of a plant stands: upright on the ground, its face towards the viewer */
export function facePicture(position: Vector3, viewer: Vector3, out: Quaternion): Quaternion {
  out.setFromUnitVectors(UP, toViewer.copy(position).normalize());
  toViewer.copy(viewer).sub(position).applyQuaternion(ground.copy(out).invert());
  return out.multiply(spin.setFromAxisAngle(UP, Math.atan2(toViewer.x, toViewer.z)));
}

/** those whose ground none of the craters has taken */
export const standing = (spots: PlantSpot[], craters: readonly Crater[]): PlantSpot[] =>
  spots.filter(({ position }) => !craters.some((crater) => reaches(position, crater)));

/** whether a plant shows as a picture: far enough, near enough for its size, and not damaged */
export function isSeenFar(
  { id, species, position }: PlantSpot, viewer: Vector3, isDamaged: (id: string) => boolean,
): boolean {
  const reach = PLANT_SPECIES[species].isTree ? PLANT_FAR.tree : PLANT_FAR.sprout;
  const away = position.distanceTo(viewer);
  return away >= PLANT_FAR.from && away <= reach && !isDamaged(id);
}

/**
 * The plants beyond those that stand in full, as pictures of them, all in one draw call. Their places are
 * searched by a worker; they are the same the full plants get.
 */
export function createFarPlants(
  renderer: WebGPURenderer, plants: Pick<Plants, 'portraits' | 'isDamaged'>,
  near: { readonly version: number; shows: (key: string) => boolean },
) {
  const atlas = createImpostorAtlas(renderer, plants.portraits());
  atlas.material.color.setRGB(...SHADE);
  // of the two crossed pictures only the first is drawn, turned to the viewer
  atlas.geometry.setDrawRange(0, 6);
  const batch = createInstanceBatch(atlas.geometry, atlas.material, CAPACITY, { picture: 1 });
  const worker = new Worker(new URL('./plant-worker.ts', import.meta.url), { type: 'module' });
  const found = new Map<string, PlantSpot[]>();
  const asked = new Set<string>();
  let wanted: Cell[] = [];
  const lookedFrom = new Vector3(), drawnFrom = new Vector3();
  const craters: Crater[] = [];
  let isStale = true;
  let seenVersion = -1;

  /** the jobs in the worker, in the order they were sent, for measuring */
  const jobs: { left: number; since: number }[] = [];

  worker.onmessage = ({ data }: MessageEvent<FoundCell[]>) => {
    const job = jobs[0];
    if (job && (job.left -= data.length) <= 0) {
      meter.stop('job.plants', job.since);
      jobs.shift();
      // the next one only starts now
      if (jobs[0]) jobs[0].since = meter.start();
    }
    for (const { key, spots } of data) {
      found.set(key, standing(spots.map(({ x, y, z, species, ...spot }) => ({
        ...spot, species: species as PlantSpeciesName, position: new Vector3(x, y, z),
      })), craters));
    }
    isStale = true;
  };
  let hasFailed = false;
  worker.onerror = (event) => {
    hasFailed = true;
    console.error('plant worker failed', event.message);
  };

  const body = new Object3D(), up = new Vector3();
  const draw = (viewer: Vector3): void => {
    let count = 0;
    for (const cell of wanted) {
      const key = cell.join();
      if (near.shows(key)) continue;
      for (const spot of found.get(key) ?? []) {
        if (count >= CAPACITY || !isSeenFar(spot, viewer, plants.isDamaged)) continue;
        const picture = PLANT_SPECIES_NAMES.indexOf(spot.species) * PLANT.variants + spot.variant;
        const { half, bottom, top } = atlas.sizes[picture]!;
        const sink = SINK * Math.min(1, Math.max(0, spot.position.distanceTo(viewer) - SINK_FROM) / SINK_FROM);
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
    /** the pictures around the viewer are drawn; throws if their places cannot be searched */
    get isComplete(): boolean {
      if (hasFailed) throw new Error('plant worker failed');
      return !isStale && wanted.length > 0 && wanted.every((cell) => found.has(cell.join()));
    },
    update(viewer: Vector3): void {
      if (wanted.length === 0 || lookedFrom.distanceTo(viewer) >= 25) {
        lookedFrom.copy(viewer);
        wanted = cellsAround(viewer, PLANT_CELL, PLANT_FAR.tree);
        const missing = wanted.filter((cell) => !asked.has(cell.join())).reverse();
        for (const cell of missing) asked.add(cell.join());
        if (missing.length > 0) {
          jobs.push({ left: missing.length, since: meter.start() });
          worker.postMessage(missing);
        }
        isStale = true;
      }
      if (!isStale && near.version === seenVersion && drawnFrom.distanceTo(viewer) < 10) return;
      isStale = false;
      seenVersion = near.version;
      drawnFrom.copy(viewer);
      draw(viewer);
    },
    blast(fresh: readonly Crater[]): void {
      if (fresh.length === 0) return;
      craters.push(...fresh);
      for (const [key, spots] of found) found.set(key, standing(spots, fresh));
      isStale = true;
    },
  };
}
