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

export const FLY_SPEED = 14;
export const FLY_BOOST = 3;
