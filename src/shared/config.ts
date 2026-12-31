import type { VoiceName } from '../audio/vendor/kit/engine.js';

/** app-wide settings */
export const SEED = 1337;

/** how far the ground of the planet is seen from near the ground, in meters */
export const VIEW_DISTANCE = 500;
/**
 * Levels of detail of the planet: a block is split while the viewer is nearer than this many of its edges.
 * Two gradings to compare.
 */
export const LOD_GRADINGS = { fine: 1.8, coarse: 1 } as const;
export type LodGrading = keyof typeof LOD_GRADINGS;

/** bottom layer of the planet that no blast removes, in meters above the deepest ground */
export const BEDROCK_HEIGHT = 2;

/** holes in the terrain, in meters */
export const BLAST = {
  craterRadius: 2.93,
  /** how far the wall of a crater deviates from a sphere */
  craterRoughness: 0.35,
  /** the hole of a shot */
  shotRadius: 1.2,
  /** how far behind the face that was hit its middle lies */
  shotSink: 0.5,
  /** shots this close to the first hit of a spot count for its hole, as they scatter */
  shotSpot: 1,
  /** radius of the dark mark of a shot */
  markRadius: 0.25,
} as const;

/**
 * from where and how far pictures of plants are seen, in meters; nearer stand only full plants, and low growth
 * is too small to show as far as the ground
 */
export const PLANT_FAR = { from: 90, tree: VIEW_DISTANCE, sprout: 350 } as const;

/** plants, lengths in meters */
export const PLANT = {
  /** places tried per cell, and the part of them that gets one */
  places: 8,
  share: 0.4 / 3,
  /** part of the cells with a tree, and what it keeps free */
  treeShare: 0.12,
  treeRoom: 7,
  /** ground at least this level */
  flatness: 0.85,
  /** kept free around the foot */
  room: 1,
  /** wood at least this thick is solid; thinner wood is walked through */
  solidRadius: 0.16,
  /** a fallen piece lies on wood at least this thick, as a share of its thickest; thinner wood sinks into the ground */
  bearing: 0.6,
  /** hits a blast counts on the wood it reaches */
  rocketHits: 14,
  /** broken pieces falling at once; each costs draw calls of its own, further ones lie down at once */
  falling: 5,
  /** pieces of fewer nodes are only splinters */
  pieceNodes: 5,
  splinterColor: 0xc99c69,
  /** fruit bursts heard at once, and how many of them come back per second */
  burstVoices: 4,
  burstVoicesPerSecond: 16,
  /** grown forms of each species */
  variants: 3,
  salt: 9000,
} as const;

export const FOG_COLOR = 0xd9b48a;
export const SKY_COLOR = 0x8fa7c4;
/** dawn and dusk, warm: copper to the low sun, violet opposite, a rosier and hazier morning */
export const DUSK = {
  glow: 0xd8703a, opposite: 0x6a5478, sun: 0xff9a55, skyLight: 0xb9a6d0,
  dawn: { glow: 0xe08a70, opposite: 0x66668c, sun: 0xffa880, skyLight: 0xaaaad8, haze: 1.6 },
} as const;
/** brightness of the stars */
export const STARS = 0.9;
/** the haze is worked out at the corners of the triangles instead of for every pixel; false: the exact way */
export const HAZE_PER_VERTEX = true;

/** the clouds: a thin layer (heights over the planet) with soft rims; fewer looks and a smaller picture than the kit, for speed */
export const CLOUD_LAYER = { base: 120, top: 160, softness: 0.8, steps: 32, resolution: 0.4 } as const;

/**
 * the map view: pixels and mesh cells along a side of the globe's cube, its ground colors (dark, light), heights
 * of the camera as shares of the planet's radius
 */
export const MAP = {
  sidePixels: 512,
  segments: 64,
  sand: [0xc08a58, 0xdfba82],
  rock: [0x6e4a32, 0xa9774c],
  /** size of the patches of lighter and darker ground, in meters */
  toneSize: 400,
  /** brightening per meter of ground height */
  relief: 0.006,
  cloudOpacity: 0.85,
  nightLight: 0.12,
  stars: 2.5,
  near: 10,
  opening: 2.4,
  lowest: 0.05,
  highest: 7,
  zoomSpeed: 0.004,
} as const;

/** the storm: speeds in meters per second */
export const WIND = {
  /** speed of the wind between gusts and at the height of one */
  calm: 7,
  gust: 18,
  /** the planet axis it blows around */
  axis: [0.25, 1, 0.1],
  /** share of the wind left under rock, and the seconds in which shelter takes hold */
  shelter: 0.12,
  shelterSeconds: 0.8,
  /** speed of the soldier at which the sound has all it gets from moving, and speeds above it are a respawn */
  fullSpeed: 9,
  lostSpeed: 40,
  /**
   * the sand ribbons: how many, their nodes and the meters between two, their width, the highest they ride and how
   * far around the eye they are; `reach` is how far above itself a ribbon looks for the ground
   */
  ribbon: { count: 140, nodes: 16, spacing: 0.7, width: 0.9, height: 1.2, range: 32, reach: 6 },
  ribbonOpacity: 0.51,
  /**
   * what drifts close around the player, as small motes like snow and as soft puffs: how many, how far around the
   * eye, their size, the height over the ground below which they thicken, `lift` the height they are kept above it,
   * `look` the meters between two looks at the ground, `settle` how fast they are drawn down to it, `grow` how much
   * larger they get near it, `turn` their rolling, `clear` the distance from the eye where they begin and how soon
   * they are whole, `thin` the share of their strength left high above the ground
   */
  drift: {
    mote: { count: 1400, range: 10, size: [0.035, 0.11], thick: 2.2, lift: 0.15, look: 3, reach: 6, settle: 0.7, grow: 0, turn: 0, clear: [0.6, 1.2], thin: 0.5, opacity: 0.8 },
    puff: { count: 130, range: 10, size: [0.7, 2.2], thick: 2.5, lift: 0.25, look: 1.2, reach: 6, settle: 0, grow: 0.4, turn: 0.4, clear: [1.2, 2.5], thin: 0.3, opacity: 0.3 },
  },
} as const;

export const LOOK_SPEED = 0.0025;

export const WALK_SPEED = 4.5;
export const RUN_SPEED = 8.5;
export const JUMP_SPEED = 6;
export const FALL_GRAVITY = 16;
/** the rules of the match run in steps of one length, however fast the screen draws */
export const TICK_SECONDS = 1 / 30;
/** ticks one frame may run to catch up */
export const MAX_TICKS = 3;

/** time between two puffs of a rocket trail, so it is as thick at every frame rate */
export const SMOKE_SECONDS = TICK_SECONDS / 2;

/** what a frame may cost: docs/performance.md */
export const BUDGET = {
  /** frames per second the game is built for */
  frameRate: 60,
  /** part of a frame that stays free */
  spareShare: 0.3,
  /** part of a frame one tick may take, as it lands in one frame */
  tickShare: 0.25,
  /** a frame interval longer than the frame by this factor counts as missed; below it is jitter */
  intervalSlack: 1.2,
  drawCalls: 100,
} as const;

/** how long long work on the main thread may take per frame, in milliseconds */
export const SLICE_MS = { boulders: 3, plants: 3, marks: 1, shadow: 2 } as const;

/** this game's benchmark; how is measured: src/measure/vendor/config.ts */
export const MEASURE = {
  /** how fast the soldier turns while a benchmark walks, in radians per second: it walks a circle */
  walkTurnRate: 0.6,
  /** where the sun stands during a benchmark */
  timeOfDay: 0.1,
} as const;

/** capsule of a soldier and the height of the eyes above its centre */
export const SOLDIER = { radius: 0.35, halfHeight: 0.55, eye: 0.7 } as const;
/** from the feet to the middle of a soldier */
export const SOLDIER_FEET = SOLDIER.halfHeight + SOLDIER.radius;

export const JETPACK = {
  burnSeconds: 5,
  rechargeSeconds: 10,
  /** holding jump longer than this starts the thrust */
  delaySeconds: 0.22,
  acceleration: 30,
  riseSpeed: 6,
  /** fuel left, in seconds of burning, from which the engine sputters */
  sputterSeconds: 1.2,
  soundFadeSeconds: 0.12,
} as const;

/** shoe prints in the sand, lengths in meters */
export const FOOTPRINT = {
  width: 0.19,
  length: 0.38,
  /** how far a foot is off the middle of the soldier */
  spread: 0.14,
  landingSpread: 0.21,
  landingScale: 1.15,
  /** most prints drawn at once; all are remembered */
  drawn: 4000,
  /** prints this close are pressed into the ground */
  pressRange: 12,
  /** dents pressed per frame, so coming back to a trampled place does not stall */
  pressPerFrame: 1,
  /** farther prints are not drawn */
  markRange: 50,
  lift: 0.012,
  /** how deep a step presses into sand */
  depth: 0.09,
  color: 0x6a4a2c,
  opacity: 0.8,
  /** strength of the faked depth */
  relief: 3.5,
} as const;

/** share of the sky light left where no sky is seen */
export const CAVE_LIGHT = 0.12;

export const LAMP_INTENSITY = 60;
/** where the lamp sits, seen from the eyes: right, up, back */
export const LAMP_OFFSET = [0.14, 0.05, 0.04] as const;

/** length of a day and night on the planet */
export const DAY_SECONDS = 1200;

/** the same sun lights the world and the weapon in the hands */
export const SUN = { color: 0xffe3bd, direction: [0.5, 0.75, 0.35] } as const;

/** the sun in the planet's sky: its disc, the flickering rays around it and the god rays */
export const SUN_SHINE = { sunSize: 2.8, rayStrength: 0.5, brightness: 14, godRayStrength: 1.6 } as const;

/** voice of the own soldier: a gender or a character of speech-synthesis (see the kit's VoiceName) */
export const SOLDIER_VOICE: VoiceName = 'male';

export const LANDING = {
  /** impact speeds in m/s: below `soft` nothing happens, above `hard` the soldier falls over */
  soft: 3,
  hard: 14,
  dipSeconds: 0.45,
  downSeconds: 3,
} as const;

export interface WeaponSpec {
  roundsPerMagazine: number;
  /** carried on the body, the loaded one included */
  magazines: number;
  roundsPerSecond: number;
  /** false: one shot per press of the trigger */
  isAutomatic: boolean;
  reloadSeconds: number;
  /** length of the flight path after which a projectile is gone */
  range: number;
  /** of a projectile leaving the barrel, in m/s */
  muzzleSpeed: number;
  /** hits on one spot that make a hole, for weapons that fire bullets */
  shotsPerHole?: number;
  /** how hard a projectile is pulled down, in m/s² */
  gravity: number;
  /** random deviation of a shot in radians */
  spread: number;
}

/** in the order of the number keys */
export const WEAPONS = {
  pistol: { roundsPerMagazine: 24, magazines: 6, roundsPerSecond: 7, shotsPerHole: 6, isAutomatic: false, reloadSeconds: 1.3, range: 120, muzzleSpeed: 250, gravity: 9.81, spread: 0.01 },
  rifle: { roundsPerMagazine: 130, magazines: 4, roundsPerSecond: 11, shotsPerHole: 10, isAutomatic: true, reloadSeconds: 2.3, range: 300, muzzleSpeed: 450, gravity: 9.81, spread: 0.008 },
  launcher: { roundsPerMagazine: 5, magazines: 5, roundsPerSecond: 1.2, isAutomatic: false, reloadSeconds: 3, range: 300, muzzleSpeed: 45, gravity: 2.5, spread: 0 },
} as const satisfies Record<string, WeaponSpec>;
export type WeaponId = keyof typeof WEAPONS;

/** how far around the soldier things are solid for the physics, in meters */
export const SOLID_REACH = {
  /** as far as the rifle shoots, so shots and rockets hit the ground */
  ground: WEAPONS.rifle.range as number,
  boulder: 96,
  plant: 96,
};

/** a ground block is made solid in parts of this many triangles, one per tick */
export const GROUND_PART_TRIANGLES = 4000;

export const VIEW_FOV = 70;
/** `appearsAt` is the share of aiming at which the surroundings of the glass start to blur, `blur` is how far, in screen heights */
export const SCOPE = { magnification: 4, appearsAt: 0.7, blur: 0.012 } as const;
/** the view through the scope: what 60 degrees show, magnified */
const SCOPED_FOV = (Math.atan(Math.tan(Math.PI / 6) / SCOPE.magnification) * 360) / Math.PI;
/** aiming with the right mouse button; `sway` is how sluggish and loose the weapon is */
export const AIM = {
  pistol: { fov: 52, sway: 0.7 },
  rifle: { fov: SCOPED_FOV, sway: 1 },
  launcher: { fov: 55, sway: 1.5 },
} as const satisfies Record<WeaponId, { fov: number; sway: number }>;
/** how fast a guided rocket turns, in radians per second */
export const GUIDE_TURN_RATE = 2.2;

/** the start fails if its preparation does not move on for this long */
export const PREPARE_STALL_SECONDS = 60;
