# Planet

The world of the game: the landscape with its caves wrapped into a round planet. The start page `index.html` opens it; `flat.html` is the demo of the old flat landscape, for walking and looking only.

Controls are listed in the menu at the top right.

- `src/planet/density.ts`, `lattice.ts`, `density-slope.ts`: landscape and caves around a centre; what changes slowly is computed on a grid
- `src/planet/blocks.ts`, `streaming.ts`, `planet-worker.ts`: which blocks are needed, built in workers
- `src/planet/sample-block.ts`, `smooth-density.ts`, `thicken.ts`, `remove-floating.ts`, `block-mesh.ts`, `skirt.ts`: from the density to a mesh
- `src/planet/material.ts`, `sky.ts`, `boulders.ts`, `ground-query.ts`: the look, with up pointing away from the centre
- `src/planet/ground-colliders.ts`: the drawn ground around the viewer, solid for the physics
- `src/main.ts`, `src/planet/controls.ts`, `start-place.ts`, `walker.ts`: scene, input, where one starts, walking
- `src/flat/main.ts`: the flat demo

Not yet on the planet, moving over in stages: the soldier with weapons and hud, effects and footprints, blasting, plants, cave light and sound.
