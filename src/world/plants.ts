import { Group, Vector3 } from 'three/webgpu';
import { growPlant, movePlant, placeLeaves, placeOrgans, type GrownPlant } from '../spider-vendor/plants/core';
import { plantFieldSteps, stemMaterials, type FieldPlant, type PlantMesh } from '../spider-vendor/plants/render/plant-field';
import { PLANT } from '../shared/config';
import type { Crater } from '../terrain/blasts';
import type { ChunkMesh } from '../terrain/surface-nets';
import { petrify } from './material';
import { placePlants, type PlantSpot } from './plant-placement';
import { PLANT_SPECIES, PLANT_SPECIES_NAMES, type PlantSpecies, type PlantSpeciesName } from './plant-species';

/** growing costs far more than copying, so a few forms of each species are grown once */
function growVariants(name: PlantSpeciesName): GrownPlant[] {
  const { definition, scale } = PLANT_SPECIES[name];
  const mount = { point: new Vector3(), up: new Vector3(0, 1, 0), scale };
  return Array.from({ length: PLANT.variants }, (_, i) => {
    const seed = i + 1;
    const nodes = growPlant(definition, seed, mount);
    return { nodes, leaves: placeLeaves(nodes, definition, seed), organs: placeOrgans(nodes, definition, seed) };
  });
}

const isBlasted = ({ position }: PlantSpot, craters: readonly Crater[]): boolean =>
  craters.some((c) => Math.hypot(position.x - c.x, position.y - c.y, position.z - c.z) < c.radius + PLANT.room / 2);

/**
 * The plants of all chunks. Those near the viewer share one plant field, so their number costs no draw calls. A change
 * builds the next field over several frames while the old one stays.
 */
export function createPlants() {
  const root = new Group();
  petrify(stemMaterials());
  const variants = Object.fromEntries(PLANT_SPECIES_NAMES.map((name) => [name, growVariants(name)])) as
    Record<PlantSpeciesName, GrownPlant[]>;
  const patches = new Map<string, { x: number; z: number; spots: PlantSpot[] }>();
  let drawn: PlantMesh | null = null;
  let building: ReturnType<typeof plantFieldSteps> | null = null;
  let isDirty = false;
  let drawnX = 0, drawnZ = 0;

  const standing = ({ species, variant, position, turn }: PlantSpot): FieldPlant => {
    const { nodes, leaves, organs } = movePlant(variants[species][variant]!, position, turn);
    const { definition: { settings, shape }, footBall }: PlantSpecies = PLANT_SPECIES[species];
    return { nodes, footBall, organs: organs ?? [], bark: shape.bark, foliage: { leaves, shape: settings.leafShape, droop: settings.leafDroop } };
  };

  const show = (next: PlantMesh | null): void => {
    drawn?.object.removeFromParent();
    drawn?.dispose();
    drawn = next;
    if (next) root.add(next.object);
  };

  return {
    root,
    /** (re)places the plants of a chunk */
    set(
      key: string, x: number, z: number, ground: ChunkMesh,
      boulders: readonly { position: Vector3; reach: number }[], craters: readonly Crater[],
    ): void {
      const spots = placePlants(x, z, ground, boulders).filter((spot) => !isBlasted(spot, craters));
      patches.set(key, { x, z, spots });
      isDirty = true;
    },
    remove(key: string): void {
      if (patches.delete(key)) isDirty = true;
    },
    /** a plant without ground is gone */
    blast(craters: readonly Crater[]): void {
      for (const patch of patches.values()) {
        const left = patch.spots.filter((spot) => !isBlasted(spot, craters));
        if (left.length === patch.spots.length) continue;
        patch.spots = left;
        isDirty = true;
      }
    },
    update(centerX: number, centerZ: number): void {
      if (!building && (isDirty || centerX !== drawnX || centerZ !== drawnZ)) {
        isDirty = false;
        drawnX = centerX;
        drawnZ = centerZ;
        const near = [...patches.values()]
          .filter(({ x, z }) => Math.max(Math.abs(x - centerX), Math.abs(z - centerZ)) <= PLANT.range)
          .flatMap(({ spots }) => spots);
        if (near.length === 0) show(null);
        else building = plantFieldSteps(near.map(standing), { hasBalls: false, sides: PLANT.sides });
      }
      const step = building?.next();
      if (!step?.done) return;
      building = null;
      show(step.value);
    },
  };
}
