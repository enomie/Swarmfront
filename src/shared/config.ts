/** app-wide settings */
export const SEED = 1337;

/** edge length of a chunk in meters (one density cell is one meter) */
export const CHUNK_SIZE = 32;
export const MIN_Y = -32;
export const MAX_Y = 64;

/** chunks visible in every direction */
export const VIEW_RADIUS = 7;
/** chunks around the viewer that get a physics collider */
export const COLLIDER_RADIUS = 2;

/** bottom layer that no blast removes, in meters above MIN_Y */
export const BEDROCK_HEIGHT = 2;

/** holes in the terrain, in meters */
export const BLAST = {
  craterRadius: 2.93,
  /** how far the wall of a crater deviates from a sphere */
  craterRoughness: 0.35,
  dentRadius: 0.25,
  dentDepth: 0.15,
} as const;

export const FOG_COLOR = 0xd9b48a;
export const SKY_COLOR = 0x8fa7c4;

export const LOOK_SPEED = 0.0025;

export const WALK_SPEED = 4.5;
export const RUN_SPEED = 8.5;
export const JUMP_SPEED = 6;
export const FALL_GRAVITY = 16;
/** capsule of a soldier and the height of the eyes above its centre */
export const SOLDIER = { radius: 0.35, halfHeight: 0.55, eye: 0.7 } as const;

export const JETPACK = {
  burnSeconds: 5,
  rechargeSeconds: 10,
  /** holding jump longer than this starts the thrust */
  delaySeconds: 0.22,
  acceleration: 30,
  riseSpeed: 6,
} as const;

export const LAMP_INTENSITY = 60;

export const LANDING = {
  /** impact speeds in m/s: below `soft` nothing happens, above `hard` the soldier falls over */
  soft: 3,
  hard: 13,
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
  range: number;
  /** random deviation of a shot in radians */
  spread: number;
}

/** in the order of the number keys */
export const WEAPONS = {
  pistol: { roundsPerMagazine: 24, magazines: 6, roundsPerSecond: 7, isAutomatic: false, reloadSeconds: 1.3, range: 120, spread: 0.01 },
  rifle: { roundsPerMagazine: 130, magazines: 4, roundsPerSecond: 11, isAutomatic: true, reloadSeconds: 2.3, range: 300, spread: 0.008 },
  launcher: { roundsPerMagazine: 5, magazines: 5, roundsPerSecond: 1.2, isAutomatic: false, reloadSeconds: 3, range: 300, spread: 0 },
} as const satisfies Record<string, WeaponSpec>;

export type WeaponId = keyof typeof WEAPONS;

export const ROCKET_SPEED = 45;

export const FLY_SPEED = 14;
export const FLY_BOOST = 3;
