# Planet

The world of the game: the landscape with its caves wrapped into a round planet. `index.html` opens it. Ground and rocks: [terrain.md](terrain.md), plants: [plants.md](plants.md).

## Levels of detail

The planet is built from cubic blocks around the viewer. A block has the same number of cells whatever its size, so far ground has larger cells.

- Which distance gets which cell size is a grading; gradings, sight distance and radius are set in `src/shared/config.ts` and `src/planet/density.ts`. While developing, the K key switches between the gradings. The coarsest cell size in `src/planet/blocks.ts` has to grow with the radius: its blocks must reach round the whole planet.
- The coarsest cells show only the plain ground, without rock layers and caves. Far blocks have no cave light.
- Craters appear in the finer blocks, pressed footprints only in the finest.
- Skirts hide the gaps between cell sizes.
- Blocks away from the viewer are drawn joined; physics and searches still use the single blocks.
- The ground is solid as far as the rifle shoots. Boulders reach less far than the ground is seen.

## Sky

The sun circles the planet, so there is day and night; at night and from space the stars show. The sun disc with its rays is in `src/sun/`; god rays are drawn in the view of the soldier only. The clouds and the one air of sky, ground and clouds are a copy of the shared cloud kit (`src/clouds/vendor/`, `npm run sync:clouds`, never edited here). To keep them cheap, nothing behind the solid core is marched and the picture is built up over several frames. This game's cloud layer and sun: `src/shared/config.ts`. Dawn and dusk are part of that kit; this game's warm colours are `DUSK` in the config, and `daytime.ts` says where it is morning. The address of the page keeps the time of day with the view.

## Tick

Rates, the frame loop, budgets and measuring: [performance.md](performance.md).

## Files

- `src/planet/density.ts`, `lattice.ts`: landscape and caves around a centre; what changes slowly is computed on a grid
- `src/planet/blocks.ts`, `streaming.ts`, `planet-worker.ts`: which blocks are needed, built in workers
- `src/planet/sample-block.ts`, `smooth-density.ts`, `thicken.ts`, `remove-floating.ts`, `block-mesh.ts`, `skirt.ts`: from the density to a mesh
- `src/planet/block-regions.ts`, `ground-shadow.ts`: joined drawing, one shadow mesh for the near blocks
- `src/planet/blasted-density.ts`, `block-dents.ts`: craters in the density, holes and prints in the drawn blocks
- `src/planet/material.ts`, `sky.ts`, `sky-light.ts`, `daytime.ts`: look, sky, how much sky a place sees, where the sun stands
- `src/planet/ground-colliders.ts`, `boulder-colliders.ts`: ground and near boulders, solid for the physics
- `src/planet/start-place.ts`: where one starts
- `src/map/`: the map view on M, a coarse globe of its own that leaves the built ground alone
- `src/game/`, `src/main.ts`: the parts of the page; the soldier there is split into the rules of a tick and what a frame shows
- `src/shared/up.ts`: tells weapons, effects, hud and sound which way is up
