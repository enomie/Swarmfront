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

export const RIFLE = {
  roundsPerMagazine: 130,
  magazines: 4,
  roundsPerSecond: 11,
  reloadSeconds: 2.3,
  range: 300,
  /** random deviation of a shot in radians */
  spread: 0.008,
} as const;

export const FLY_SPEED = 14;
export const FLY_BOOST = 3;
