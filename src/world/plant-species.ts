import { PLANT_PRESETS, type PlantDefinition, type PlantSettings, type PlantShape } from '../spider-vendor/plants/core';

/** a kind of plant of this world */
export interface PlantSpecies {
  definition: PlantDefinition;
  /** size of the grown plant */
  scale: number;
  /** trees stand alone and far apart, the others are low growth */
  isTree: boolean;
}

/** no alien kind has leaves or blossoms: bare wood and glowing fruits are what it shows */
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

/** size of the trees */
const TREE_SCALE = 6.5;

/** the broadleaf tree of the plant system, withered like an old olive tree: slim, gnarled and finely branched */
const olive = (settings: Partial<PlantSettings>, shape: Partial<PlantShape>): PlantSpecies => species(TREE_SCALE, true,
  { height: 0.6, branching: 0.95, gnarl: 0.5, growthDirection: 0.25, branchAngle: 55, thickness: 1.1, ballSize: 1,
    crownStart: 0.25, crownShape: 'round', lignification: 1, ...settings },
  { irregularity: 0.8, isFruitAtTips: true, bark: 'sand', ...shape });

export const PLANT_SPECIES = {
  /** a few large glowing balls */
  orbTree: olive({ fruitShape: 'orb', fruitColor: '#e8ad5c', fruitDensity: 0.1 }, { fruitLength: 0.2 }),
  /** many small ones */
  beadTree: olive({ fruitShape: 'orb', fruitColor: '#e6d392', fruitDensity: 0.5 }, { fruitLength: 0.06 }),
  /** thin pointed thorns that glow */
  thornTree: olive({ growthDirection: 0.45, fruitShape: 'spike', fruitColor: '#e08a55', fruitDensity: 0.35 }, { fruitLength: 0.22 }),
  /** a dry, crooked stick near the ground */
  drySprout: species(0.9, false,
    { height: 0.2, branching: 0.9, gnarl: 0.9, growthDirection: 0.5, branchAngle: 60, thickness: 1.4, crownShape: 'free',
      crownStart: 0, lignification: 1 },
    { minSegments: 2, maxSegments: 4, segmentLength: 0.2, maxOrder: 2, basalBuds: 2, tipRadius: 0.012, bark: 'sand' }),
} as const satisfies Record<string, PlantSpecies>;

export type PlantSpeciesName = keyof typeof PLANT_SPECIES;
export const PLANT_SPECIES_NAMES = Object.keys(PLANT_SPECIES) as PlantSpeciesName[];
