# Planet demo

A look at the landscape wrapped into a round planet, independent of the game. Start the dev server and open `planet.html`.

Click to look around, WASD to walk, Shift to run, Space to jump and hold for the jetpack, M for the view from above.

- `src/planet/density.ts`, `lattice.ts`, `density-slope.ts`: landscape and caves around a centre; what changes slowly is computed on a grid
- `src/planet/blocks.ts`, `streaming.ts`, `planet-worker.ts`: which blocks are needed, built in workers
- `src/planet/sample-block.ts`, `smooth-density.ts`, `thicken.ts`, `remove-floating.ts`, `block-mesh.ts`, `skirt.ts`: from the density to a mesh
- `src/planet/material.ts`, `sky.ts`, `boulders.ts`, `ground-query.ts`: the game's look, with up pointing away from the centre
- `src/planet/main.ts`, `controls.ts`, `start-place.ts`, `walker.ts`: scene, input, where one starts, walking

The game is not touched; the demo only reads parts of it (noise, math, config, sand grain, boulder shapes). It is not part of the production build.

Missing compared with the game: plants, footprints, weapons and sound.
