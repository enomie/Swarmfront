import { Box3, Sphere, Vector3 } from 'three/webgpu';
import { growPlant, placeLeaves, placeOrgans, type GrownPlant } from '../spider-vendor/plants/core';
import type { FieldPlant } from '../spider-vendor/plants/render/plant-field';
import { PLANT } from '../shared/config';
import { Y_AXIS } from '../shared/up';
import { woodOf, type Wreck } from './plant-damage';
import { PLANT_SPECIES, PLANT_SPECIES_NAMES, type PlantSpeciesName } from './plant-species';

/** growing costs far more than copying, so a few forms of each species are grown once */
function growVariants(name: PlantSpeciesName): GrownPlant[] {
  const { definition, scale } = PLANT_SPECIES[name];
  const mount = { point: new Vector3(), up: Y_AXIS, scale };
  return Array.from({ length: PLANT.variants }, (_, i) => {
    const seed = i + 1;
    const nodes = growPlant(definition, seed, mount);
    return { nodes, leaves: placeLeaves(nodes, definition, seed), organs: placeOrgans(nodes, definition, seed) };
  });
}

export const growForms = (): Record<PlantSpeciesName, GrownPlant[]> =>
  Object.fromEntries(PLANT_SPECIES_NAMES.map((name) => [name, growVariants(name)])) as Record<PlantSpeciesName, GrownPlant[]>;

/** what a plant field draws of a grown plant */
export function fieldPlant(species: PlantSpeciesName, { nodes, leaves, organs }: GrownPlant): FieldPlant {
  const { definition: { settings, shape } } = PLANT_SPECIES[species];
  return {
    nodes, organs: organs ?? [], bark: shape.bark,
    foliage: { leaves, shape: settings.leafShape, droop: settings.leafDroop },
  };
}

/** around all the wood of a wreck */
export function boundsOf(wreck: Wreck): Sphere {
  const box = new Box3();
  for (const { nodes } of woodOf(wreck)) {
    for (const node of nodes) box.expandByPoint(node.position);
  }
  return box.getBoundingSphere(new Sphere());
}
