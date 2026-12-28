# Planet demo

A look at the landscape wrapped into a round planet, independent of the game. Start the dev server and open `planet.html`.

- `src/planet/field.ts`: landscape and caves around a centre
- `src/planet/blocks.ts`, `block-mesh.ts`, `planet-worker.ts`: meshing in workers
- `src/planet/material.ts`: sand, rock, grain and cave shade
- `src/planet/main.ts`: scene, turning and zooming

The game is not touched; the demo only reads its noise, math helpers and seed. It is not part of the production build.

Missing compared with the game: the smoothing and settling of thin walls, so hole rims are jagged and there may be floating pieces.
