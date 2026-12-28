# Planet demo

A look at the landscape wrapped into a round planet, independent of the game. Start the dev server and open `planet.html`.

Click to look around, WASD to walk, Shift to run, Space to jump and hold for the jetpack, M for the view from above.

- `src/planet/field.ts`: landscape and caves around a centre
- `src/planet/blocks.ts`, `streaming.ts`, `block-mesh.ts`, `planet-worker.ts`: meshing in workers, detail by distance
- `src/planet/material.ts`, `sky.ts`, `rocks.ts`: the game's look, with up pointing away from the centre
- `src/planet/walker.ts`: walking with gravity towards the centre

The game is not touched; the demo only reads parts of it (noise, math, config, sand grain, boulder shapes). It is not part of the production build.

Missing compared with the game: settling of thin walls (there may be floating pieces), plants, footprints, weapons and sound.
