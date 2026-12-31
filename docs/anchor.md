# Anchor

The graphics card and the physics have numbers too coarse far from zero, so both work relative to the anchor, a point near the soldier. This game is the base planet2027 is copied from.

## How it works

- The simulation keeps planet coordinates; its numbers are precise enough at any size.
- `src/shared/anchor.ts` holds the anchor. It jumps to the soldier once they are far from it.
- The scene as a whole is moved against it, so what stands in it keeps planet coordinates.
- Buffers that hold many places count from the anchor or from a corner of their own: terrain blocks, boulders, batches of particles and puffs, footprints, marks, sand.
- Colliders and rays are placed relative to it; a jump shifts what already exists (`src/game/planet-world.ts`).
- The ground patterns add the anchor back (`src/world/planet-position.ts`).
- Sky and clouds move their centre with it (cloud kit).

New things follow the same rules: what is placed in the scene needs nothing, a buffer of places or a physics call converts.

## Not yet done

- Not tried with a planet of Earth size.
- The ground patterns are still computed from planet coordinates on the graphics card: far from the centre they will turn coarse.
- Other limits of a much larger planet (depth of the block tree, far plants, map pictures, height of mountains) are unknown.
