# Planet

The world of the game: the landscape with its caves wrapped into a round planet. The start page `index.html` opens it; `flat.html` is the demo of the old flat landscape, for walking, flying and looking only.

Controls are listed in the menu at the top right.

## Levels of detail

The planet is built from cubic blocks around the viewer. A block has the same number of cells whatever its size, so far ground has larger cells.

- Which distance gets which cell size is a grading; the gradings, the sight distance and the radius are set in `src/shared/config.ts` and `src/planet/density.ts`. While developing, the K key switches between the gradings.
- The coarsest cells show only the plain ground, without rock layers and caves. Far blocks have no cave light.
- Craters appear in the finer blocks, shot holes and pressed footprints only in the finest.
- Skirts hide the gaps between cell sizes.
- Blocks away from the viewer are drawn joined; physics and searches still use the single blocks.
- The ground is solid as far as the rifle shoots. Boulders reach less far than the ground is seen; beyond the full plants, flat pictures stand in for them.

## Sky

The sun circles the planet, so there is day and night; at night and from space the stars show. The sun disc with its rays comes from `spider`; god rays are drawn in the view of the soldier only. Its settings: `src/shared/config.ts`.

## Tick

The rules of the match (walking, weapons, rounds and rockets, what a crater does) run in ticks of one length (`src/shared/tick.ts`, `src/shared/config.ts`). What is seen and heard runs every frame and is interpolated between the last two ticks. The tick stands still while the page is hidden; a coop host will need its own clock for that.

## Files

- `src/planet/density.ts`, `lattice.ts`: landscape and caves around a centre; what changes slowly is computed on a grid
- `src/planet/blocks.ts`, `streaming.ts`, `planet-worker.ts`: which blocks are needed, built in workers
- `src/planet/block-regions.ts`: the joined drawing of blocks
- `src/planet/ground-shadow.ts`: the shadow of the near blocks, cast by one mesh
- `src/planet/sample-block.ts`, `smooth-density.ts`, `thicken.ts`, `remove-floating.ts`, `block-mesh.ts`, `skirt.ts`: from the density to a mesh
- `src/planet/blasted-density.ts`, `block-dents.ts`: craters in the density, shot holes and prints pressed into the drawn blocks
- `src/planet/material.ts`, `sky.ts`, `boulders.ts`: the look, with up pointing away from the centre
- `src/planet/sky-light.ts`, `daytime.ts`: how much sky a place sees, and where the sun stands
- `src/planet/cells.ts`, `surface-place.ts`, `boulder-spots.ts`: where things stand, from seed and density alone, the same for everyone
- `src/planet/plant-spots.ts`, `plant-worker.ts`, `far-plants.ts`: the places of plants, and the pictures of the far ones
- `src/planet/plant-cells.ts`: which plants stand in full; the plants themselves are those of `src/world/plants.ts`
- `src/planet/ground-colliders.ts`: the drawn ground, and the boulders near by, solid for the physics
- `src/main.ts`, `src/planet/start-place.ts`, `controls.ts`: scene, where one starts and which way is down, the view from above
- `src/spider-vendor/sky/`: sun disc, sun rays and god rays, a copy from `spider` (`npm run sync:spider`), never edited here
- `src/clouds/vendor/`: the clouds and the one air of sky, ground and clouds, a copy of the shared kit (`npm run sync:clouds`), never edited here; how this game sets its flat, soft cloud layer: `src/shared/config.ts`
- the soldier is the one of the flat demo, `src/player/walker.ts`, told where up is
- weapons, effects, footprints, hud and sound are those of the game; `src/shared/up.ts` tells them which way is up
- `src/game/`: the parts of the start page, joined in `src/main.ts`; the soldier there is split into the rules of a tick and what a frame shows
- `src/flat/`: the flat demo and its ground

Cave light is baked into the finer blocks. The address of the page keeps the time of day with the view.
