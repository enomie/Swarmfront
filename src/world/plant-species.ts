import { PLANT_PRESETS, type PlantDefinition, type PlantSettings, type PlantShape } from '../spider-vendor/plants/core';

/** a kind of plant of this world */
export interface PlantSpecies {
  definition: PlantDefinition;
  /** size of the grown plant */
  scale: number;
  /** trees stand alone and far apart, the others are low growth */
  isTree: boolean;
}

/** no alien kind has leaves or blossoms: knobs, discs and whips are what it shows */
function species(
  scale: number, isTree: boolean, settings: Partial<PlantSettings>, shape: Partial<PlantShape>,
): PlantSpecies {
  const base = PLANT_PRESETS.broadleaf;
  return {
    scale,
    isTree,
    definition: {
      settings: { ...base.settings, leafDensity: 0, blossomDensity: 0, fruitDensity: 0, ...settings },
      shape: { ...base.shape, basalBuds: 0, irregularity: 0.7, ...shape },
    },
  };
}

export const PLANT_SPECIES = {
  /** a gnarled trunk of swellings with orange knobs */
  knobTree: species(3, true,
    { height: 0.6, branching: 0.95, gnarl: 0.45, growthDirection: 0.25, branchAngle: 80, thickness: 1.5, ballSize: 2.2,
      crownStart: 0.3, crownShape: 'umbrella', lignification: 1, fruitShape: 'round', fruitColor: '#d0803a', fruitDensity: 0.8, fruitSize: 2 },
    { minSegments: 5, maxSegments: 9, segmentLength: 0.3, branchLength: 1.1, maxOrder: 2, tipRadius: 0.028, leafReach: 1.3, fruitLength: 0.14, bark: 'rust' }),
  /** a bare trunk that carries broad fleshy discs */
  discTree: species(3, true,
    { height: 0.6, branching: 0.75, gnarl: 0.3, growthDirection: 0.25, branchAngle: 65, thickness: 1.8, ballSize: 1.1,
      crownStart: 0.6, crownShape: 'umbrella', lignification: 1, fruitShape: 'disc', fruitColor: '#c583ae', fruitDensity: 1, fruitSize: 2 },
    { minSegments: 6, maxSegments: 10, segmentLength: 0.34, branchLength: 0.45, maxOrder: 2, tipRadius: 0.022, leafReach: 1.2, fruitLength: 0.4, bark: 'violet' }),
  /** long hanging whips with bright tips */
  whipTree: species(2.6, true,
    { height: 0.6, branching: 0.82, gnarl: 0.2, growthDirection: -0.95, branchAngle: 45, thickness: 1.7, ballSize: 1.05,
      crownStart: 0.45, crownShape: 'round', lignification: 1, fruitShape: 'round', fruitColor: '#4fd0b8', fruitDensity: 1, fruitSize: 1.8 },
    { minSegments: 7, maxSegments: 11, segmentLength: 0.4, branchLength: 0.6, maxOrder: 2, isFruitAtTips: true, tipRadius: 0.01, leafReach: 2, irregularity: 0.2,
      directedOrder: 2, directedSegments: 8, basalBuds: 0, fruitLength: 0.12, bark: 'slate' }),
  /** a low clump of swellings */
  knobSprout: species(0.8, false,
    { height: 0.2, branching: 0.8, gnarl: 0.6, growthDirection: 0.6, branchAngle: 60, thickness: 2, ballSize: 2.6,
      crownStart: 0, crownShape: 'free', lignification: 1 },
    { minSegments: 2, maxSegments: 4, segmentLength: 0.2, maxOrder: 2, basalBuds: 2, tipRadius: 0.025, bark: 'rust' }),
} as const satisfies Record<string, PlantSpecies>;

export type PlantSpeciesName = keyof typeof PLANT_SPECIES;
export const PLANT_SPECIES_NAMES = Object.keys(PLANT_SPECIES) as PlantSpeciesName[];
