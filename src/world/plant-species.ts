import { PLANT_PRESETS, type PlantDefinition, type PlantSettings, type PlantShape } from '../spider-vendor/plants/core';

/** a kind of plant of this world */
export interface PlantSpecies {
  definition: PlantDefinition;
  /** size of the grown plant */
  scale: number;
  /** trees stand alone and far apart, the others are low growth */
  isTree: boolean;
  /** size of the ball at the foot of the stem, if it has one */
  footBall?: number;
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

/** size of the great tree; the other trees are measured against it */
const TREE_SCALE = 5.7;

/** the broadleaf tree of the plant system, withered like an old olive tree: slim, gnarled and finely branched */
const olive = (scale: number, settings: Partial<PlantSettings>, shape: Partial<PlantShape>): PlantSpecies => species(scale, true,
  { height: 0.6, branching: 0.52, gnarl: 0.5, growthDirection: 0.25, branchAngle: 55, thickness: 1.5, ballSize: 1,
    crownStart: 0.25, crownShape: 'round', lignification: 1, ...settings },
  { irregularity: 0.8, isFruitAtTips: true, stemGirth: 3.5, bark: 'sand', ...shape });

/** one kind of tree for each kind of hostile spider, the larger for the larger one */
export const PLANT_SPECIES = {
  /** pale fruits of the largest spider */
  greatTree: { footBall: 1.1, ...olive(TREE_SCALE, { fruitShape: 'orb', fruitColor: '#e6d6a6', fruitDensity: 1 }, { fruitLength: 0.78 }) },
  /** violet-red fruits of the medium spider, on limbs that reach out level */
  mediumTree: {
    footBall: 1.1,
    ...olive(TREE_SCALE * 0.6,
      { fruitShape: 'orb', fruitColor: '#b0486e', fruitDensity: 1, growthDirection: 0, branchAngle: 85, crownShape: 'free', crownStart: 0.35 },
      { fruitLength: 0.55, branchLength: 0.95 }),
  },
  /** blue, squat fruits of the smallest spider */
  smallTree: {
    footBall: 1.1,
    ...olive(TREE_SCALE * 0.35,
      { fruitShape: 'squat', fruitColor: '#5b86d6', fruitDensity: 1, crownStart: 0.65, crownShape: 'umbrella',
        branching: 0.85, branchAngle: 80, growthDirection: 0.05 },
      { fruitLength: 0.6, branchLength: 0.95, bark: 'umber', stemGirth: 2.4 }),
  },
  /** a dry, crooked stick near the ground */
  drySprout: species(0.9, false,
    { height: 0.2, branching: 0.9, gnarl: 0.9, growthDirection: 0.5, branchAngle: 60, thickness: 1.4, crownShape: 'free',
      crownStart: 0, lignification: 1 },
    { minSegments: 2, maxSegments: 4, segmentLength: 0.2, maxOrder: 2, basalBuds: 2, tipRadius: 0.012, bark: 'sand' }),
} as const satisfies Record<string, PlantSpecies>;

export type PlantSpeciesName = keyof typeof PLANT_SPECIES;
export const PLANT_SPECIES_NAMES = Object.keys(PLANT_SPECIES) as PlantSpeciesName[];
