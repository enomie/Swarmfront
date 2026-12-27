// Project vocabulary: ONE canonical name per concept.
// Rule: check here before naming anything new; add the term here BEFORE using it in code.

/** Domain terms. Key = canonical code name, value = meaning. */
export const TERMS = {
  chunk: 'A square column of terrain, meshed and loaded as one unit. Not: tile, block, sector.',
  density: 'Signed field of the terrain: positive is rock, negative is air. Not: sdf, voxelValue.',
  cave: 'Hollow space inside rock. Not: cavern, hole.',
  tunnel: 'Elongated cave that can be walked through.',
  canyon: 'Deep cut with steep walls. Not: gorge, ravine.',
  mesa: 'Flat topped rock mountain with layered walls.',
  strata: 'Horizontal rock layers. Not: stripes, bands.',
  prop: 'Scattered object standing on the terrain: boulder, shrub or coral tree. Not: decoration.',
  flyCamera: 'Free flying viewer camera.',
} as const;

export type Term = keyof typeof TERMS;
