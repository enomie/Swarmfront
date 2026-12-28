# Planet

The world of the game: the landscape with its caves wrapped into a round planet. The start page `index.html` opens it; `flat.html` is the demo of the old flat landscape, for walking and looking only.

Controls are listed in the menu at the top right.

- `src/planet/density.ts`, `lattice.ts`: landscape and caves around a centre; what changes slowly is computed on a grid
- `src/planet/blocks.ts`, `streaming.ts`, `planet-worker.ts`: which blocks are needed, built in workers
- `src/planet/block-regions.ts`: blocks away from the viewer drawn joined, for few draw calls
- `src/planet/sample-block.ts`, `smooth-density.ts`, `thicken.ts`, `remove-floating.ts`, `block-mesh.ts`, `skirt.ts`: from the density to a mesh
- `src/planet/blasted-density.ts`, `block-dents.ts`: craters in the density, shot holes and prints pressed into the drawn blocks
- `src/planet/material.ts`, `sky.ts`, `boulders.ts`, `ground-query.ts`: the look, with up pointing away from the centre
- `src/planet/sky-light.ts`, `daytime.ts`: how much sky a place sees, and where the sun stands
- `src/planet/plant-cells.ts`: where plants stand; the plants themselves are those of `src/world/plants.ts`
- `src/clouds/vendor/`: the clouds and the one air of sky, ground and clouds, a copy of the shared kit (`npm run sync:clouds`), never edited here
- `src/planet/ground-colliders.ts`: the drawn ground, and the boulders near by, solid for the physics
- `src/main.ts`, `src/planet/start-place.ts`, `controls.ts`: scene, where one starts and which way is down, the view from above
- the soldier is the one of the flat demo, `src/player/walker.ts`, told where up is
- weapons, effects, footprints, hud and sound are those of the game; `src/shared/up.ts` tells them which way is up
- `src/flat/main.ts`: the flat demo

Cave light is baked into the finer blocks. The sun circles the planet; the address of the page keeps the time of day with the view.
