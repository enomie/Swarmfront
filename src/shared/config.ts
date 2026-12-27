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

export const FLY_SPEED = 14;
export const FLY_BOOST = 3;
