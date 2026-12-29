# Effects

What a hit leaves behind: `src/world/impacts.ts`. Flames and flashes: `src/world/fire.ts`.

- Every shot bursts in a little explosion (flash, glowing core, small flames), larger for the rifle than for the pistol.
- Shots on sand: grains and a few chips, a spurt of sand, the sound of sand.
- Shots on rock: sparks towards where the bullet would bounce, chips, a small beige cloud, sometimes a ricochet.
- Shots dig a hole ([terrain.md](terrain.md)) and leave a dark mark that fades. Boulders and plant wood take only the mark.
- Shots into wood: little explosion and a cloud in the splinter color; the splinters come from the plant. A fruit is hit the same way with a cloud in its color.
- Shots into a body raise a cloud of blood; nothing can be shot like that yet.
- Rockets: flash, flickering light, boiling fireball with jets and a short afterburn, flying rocks and embers, on sand also grains, a scorch mark that fades; the view shakes if the blast is close.
- A dust cloud covers a new crater until its ground is rebuilt (`src/world/crater-cover.ts`).
- Rockets that hit wood or burst in the air leave no scorch mark; a burst in the air leaves no crater either.
- Landings and falls raise dust, in the world and across the own visor (`src/player/landing-dust.ts`, `src/hud/screen-dust.ts`).

## Footprints

Prints are dents in sand near the viewer and flat marks elsewhere; all of a match are kept (`src/world/footprints.ts`, `footprint-log.ts`, `src/terrain/shoe.ts`; numbers: `src/shared/config.ts`).

## Storm

One gust (`src/world/wind.ts`) drives everything, in `src/game/storm.ts`: sand ribbons that follow the ground (`src/world/sand-ribbons.ts`), small motes and soft puffs around the player that thicken at the ground (`src/world/sand-drift.ts`), thicker haze and the wind sound. Under rock it all dies down. Values: `WIND` in `src/shared/config.ts`.
