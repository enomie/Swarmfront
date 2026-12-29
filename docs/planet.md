# Planet

The world of the game: the landscape with its caves wrapped into a round planet. `index.html` opens it; `flat.html` is the demo of the old flat landscape. Ground and rocks: [terrain.md](terrain.md), plants: [plants.md](plants.md).

## Levels of detail

The planet is built from cubic blocks around the viewer. A block has the same number of cells whatever its size, so far ground has larger cells.

- Which distance gets which cell size is a grading; gradings, sight distance and radius are set in `src/shared/config.ts` and `src/planet/density.ts`. While developing, the K key switches between the gradings.
- The coarsest cells show only the plain ground, without rock layers and caves. Far blocks have no cave light.
- Craters appear in the finer blocks, shot holes and pressed footprints only in the finest.
- Skirts hide the gaps between cell sizes.
- Blocks away from the viewer are drawn joined; physics and searches still use the single blocks.
- The ground is solid as far as the rifle shoots. Boulders reach less far than the ground is seen.

## Sky

The sun circles the planet, so there is day and night; at night and from space the stars show. The sun disc with its rays comes from `spider` ([spider.md](spider.md)); god rays are drawn in the view of the soldier only. The clouds and the one air of sky, ground and clouds are a copy of the shared cloud kit (`src/clouds/vendor/`, `npm run sync:clouds`, never edited here). This game's cloud layer and sun: `src/shared/config.ts`. The address of the page keeps the time of day with the view.

## Tick

The rules of the match (walking, weapons, rounds and rockets, what a crater does) run in ticks of one length (`src/shared/tick.ts`, `src/shared/config.ts`). What is seen and heard runs every frame and is interpolated between the last two ticks. The tick stands still while the page is hidden; a coop host will need its own clock for that.

## Files

- `src/planet/density.ts`, `lattice.ts`: landscape and caves around a centre; what changes slowly is computed on a grid
- `src/planet/blocks.ts`, `streaming.ts`, `planet-worker.ts`: which blocks are needed, built in workers
- `src/planet/sample-block.ts`, `smooth-density.ts`, `thicken.ts`, `remove-floating.ts`, `block-mesh.ts`, `skirt.ts`: from the density to a mesh
- `src/planet/block-regions.ts`, `ground-shadow.ts`: joined drawing, one shadow mesh for the near blocks
- `src/planet/blasted-density.ts`, `block-dents.ts`: craters in the density, holes and prints in the drawn blocks
- `src/planet/material.ts`, `sky.ts`, `sky-light.ts`, `daytime.ts`: look, sky, how much sky a place sees, where the sun stands
- `src/planet/ground-colliders.ts`: ground and near boulders, solid for the physics
- `src/planet/start-place.ts`, `controls.ts`: where one starts and which way is down, the view from above
- `src/game/`, `src/main.ts`: the parts of the page; the soldier there is split into the rules of a tick and what a frame shows
- `src/shared/up.ts`: tells weapons, effects, hud and sound which way is up
