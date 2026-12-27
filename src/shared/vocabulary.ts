// Project vocabulary: ONE canonical name per concept.
// Rule: check here before naming anything new; add the term here BEFORE using it in code.

/** Domain terms. Key = canonical code name, value = meaning. */
export const TERMS = {
  chunk: 'A square column of terrain, meshed and loaded as one unit. Not: tile, block, sector.',
  density: 'Signed field of the terrain: positive is rock, negative is air. Not: sdf, voxelValue.',
  cave: 'Hollow space inside rock. Not: cavern, hole.',
  tunnel: 'Elongated cave that can be walked through.',
  blast: 'A hit that permanently changes the terrain: a crater or a dent. All blasts are kept in the blast log. Not: damage, destruction.',
  crater: 'Hollow blasted by a rocket, carved out of the density.',
  dent: 'Small hole of a shot, pressed into the mesh only. Not: bulletHole (that is the dark decal).',
  bedrock: 'Indestructible bottom layer of the terrain.',
  canyon: 'Deep cut with steep walls. Not: gorge, ravine.',
  mesa: 'Flat topped rock mountain with layered walls.',
  strata: 'Horizontal rock layers. Not: stripes, bands.',
  prop: 'Scattered object standing on the terrain: boulder, shrub or coral tree. Not: decoration.',
  flyCamera: 'Free flying viewer camera.',
  soldier: 'The human character a player or NPC controls. Not: trooper, marine.',
  walker: 'Movement of a soldier on foot, including collision.',
  viewModel: 'Weapon and hands as seen in first person. Not: fpsArms, gunMesh.',
  round: 'A single shot of ammunition. Not: bullet, ammo count.',
  magazine: 'Holds rounds; the loaded one plus the spares on the body. Not: clip.',
  reload: 'Swapping the loaded magazine. Restocking at a supply point is something else.',
  tracer: 'Short visible streak of a shot.',
  impact: 'Where a shot hits, with its dust.',
  hud: 'The interface in the helmet visor. Not: ui, overlay.',
  jetpack: 'Back-mounted thruster of a soldier, started by holding jump.',
  fuel: 'What the jetpack burns. Not: energy, charge.',
  landing: 'Touching the ground after being airborne; a hard one knocks the soldier down. Not: impact (that is a shot).',
  dust: 'Raised sand: clouds in the world and, for the own landing, across the visor.',
  launcher: 'The rocket launcher.',
  rocket: 'Projectile of the launcher.',
  arsenal: 'All weapons of a soldier with their ammunition. Not: inventory.',
  toolbar: 'The row of buttons in the top right corner: language, audio, fullscreen, menu.',
  menu: 'Panel opened from the toolbar, with sections for controls and tips. Not: modal, dialog.',
  locale: 'The language of the interface.',
  decal: 'Mark left on the terrain: bullet hole or scorch.',
  particle: 'Small flying thing: spark, chip or grain.',
  flame: 'Burning gas of an explosion: billow (fireball), tongue (jet) lick (small flame left burning) or core (solid ball in the middle).',
  weapon: 'What a soldier shoots with: rifle, pistol or rocket launcher. Not: gun.',
} as const;

export type Term = keyof typeof TERMS;
