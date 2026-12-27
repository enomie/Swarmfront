export type SurfaceKind = 'sand' | 'rock';

/** flat ground is covered by sand, walls and ceilings are bare rock (matches the terrain material) */
export const surfaceKind = (normalY: number, isBoulder = false): SurfaceKind => (!isBoulder && normalY > 0.8 ? 'sand' : 'rock');
