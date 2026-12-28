import { PLANT_PRESETS, type PlantDefinition } from '../spider-vendor/plants/core';

/** a kind of plant of this world: a definition of the plant system */
function species(preset: PlantDefinition, settings: Partial<PlantDefinition['settings']>): PlantDefinition {
  return { shape: preset.shape, settings: { ...preset.settings, blossomDensity: 0, fruitDensity: 0, ...settings } };
}

/** the kinds that grow for now, until the alien ones exist */
export const PLANT_SPECIES = {
  dryShrub: species(PLANT_PRESETS.shrub, { height: 0.4, gnarl: 0.8, lignification: 1, leafDensity: 0.25, leafSize: 0.6 }),
  dryTuft: species(PLANT_PRESETS.tussock, { height: 0.5, leafDroop: 0.55 }),
} as const;

export type PlantSpeciesName = keyof typeof PLANT_SPECIES;
export const PLANT_SPECIES_NAMES = Object.keys(PLANT_SPECIES) as PlantSpeciesName[];
