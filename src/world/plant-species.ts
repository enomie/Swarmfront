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
const TREE_SCALE = 13;

/** an old, withered olive tree: short twisted trunk, a few heavy crooked limbs */
const olive = (settings: Partial<PlantSettings>, shape: Partial<PlantShape>): PlantSpecies => species(TREE_SCALE, true,
  { height: 0.45, branching: 0.7, gnarl: 0.8, growthDirection: 0.2, branchAngle: 65, thickness: 2.3, ballSize: 1,
    crownStart: 0.3, crownShape: 'free', lignification: 1, fruitDensity: 1, ...settings },
  { minSegments: 9, maxSegments: 13, segmentLength: 0.2, branchLength: 1.1, maxOrder: 2, tipRadius: 0.018,
    leafReach: 1.3, irregularity: 0.9, isFruitAtTips: true, bark: 'sand', ...shape });

export const PLANT_SPECIES = {
  /** a few large glowing balls */
  orbTree: olive({ branching: 0.8, fruitShape: 'orb', fruitColor: '#e8ad5c', fruitSize: 1 }, { fruitLength: 0.14 }),
  /** many small ones */
  beadTree: olive({ branching: 0.95, fruitShape: 'orb', fruitColor: '#e6d392', fruitSize: 1 },
    { maxOrder: 3, fruitLength: 0.03, isFruitAtTips: false, leafReach: 1.6 }),
  /** thin pointed thorns that glow */
  thornTree: olive({ branching: 0.85, growthDirection: 0.45, fruitShape: 'spike', fruitColor: '#e08a55', fruitSize: 1 },
    { fruitLength: 0.2, isFruitAtTips: false }),
  /** a dry, crooked stick near the ground */
  drySprout: species(0.9, false,
    { height: 0.2, branching: 0.9, gnarl: 0.9, growthDirection: 0.5, branchAngle: 60, thickness: 1.4, crownShape: 'free',
      crownStart: 0, lignification: 1 },
    { minSegments: 2, maxSegments: 4, segmentLength: 0.2, maxOrder: 2, basalBuds: 2, tipRadius: 0.012, bark: 'sand' }),
} as const satisfies Record<string, PlantSpecies>;

export type PlantSpeciesName = keyof typeof PLANT_SPECIES;
export const PLANT_SPECIES_NAMES = Object.keys(PLANT_SPECIES) as PlantSpeciesName[];
