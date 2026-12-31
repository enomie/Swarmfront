# Guideline: the moving anchor

For worlds too large for the coarse numbers of the graphics card and the physics. Both work relative to the anchor, a point near the player; everything else keeps world coordinates.

## Rules

1. **The simulation stays in world coordinates.** Movement, hits, saved and shared places never know the anchor.
2. **One module owns the anchor.** It converts, moves it and tells listeners how far it went.
3. **Move the scene as a whole** against the anchor. An object with a position of its own then needs nothing.
4. **No absolute places in buffers.** Vertices, instances and particles count from the anchor or from a corner of their own, and that origin is the position of their mesh.
5. **What is kept long is written anew** when the anchor moves; what is written every frame is not.
6. **Physics:** convert every collider, body and ray; a jump shifts all that exists, before anything new is placed.
7. **Shaders:** what the graphics card sees as the world counts from the anchor. Patterns that stay with the ground add it back.
8. **Whatever has a centre or a place in the world** (sky, clouds, lights that shine from where they stand, `lookAt`) follows the anchor.
9. **Move rarely**, only once the player is far from it, and by whole units.

## Checking

Build with the anchor at zero first: nothing may change. Then let it move, travel past a jump and back, and look for flicker, misplaced marks, falling through and wrong light.
