# Anchor (partly built)

Goal: the graphics card and the physics work near zero whatever the size of the planet; nothing visibly changes. Afterwards this game is the base that planet2027 is copied from.

## Idea

- The simulation (walker, shots, craters, spots) keeps planet coordinates: its numbers are precise enough at any size.
- Only two places hold coarse numbers and work relative to the anchor: drawing and physics.
- The anchor is a point near the soldier. When the soldier has gone far enough from it, it jumps, and drawing and physics are shifted together.

## Steps

The anchor stays at zero until the last step, so after each one the game is as before. Built: steps 1 to 3. Physics follows the anchor where colliders and rays are made; shifting those that already exist belongs to step 7.

1. One module holds the anchor and converts between planet and anchor coordinates; tested.
2. Physics: all calls go through it; a jump moves every collider and body (`src/player/walker.ts`, `src/weapon/flight.ts`, `src/world/`, the collider files in `src/planet/`).
3. Terrain: the points of a block are relative to its corner; joined regions and the ground shadow likewise.
4. Things on the ground and effects: boulders, plants, footprints, marks, particles, sand.
5. Shaders: patterns that read the world position get the anchor added without losing precision (ground, rock, plants).
6. Sky and clouds: their centre follows the anchor. The cloud kit cannot move it yet, so it is extended at its source and synced.
7. The anchor moves. Check: with a planet of Earth size nothing trembles, on foot, shooting and in the map.

## Not covered

Other limits of a much larger planet (depth of the block tree, far plants, map pictures, height of mountains) may show in step 7; they are noted then, not fixed here.
