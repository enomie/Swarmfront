# Project goal

Swarmfront.

An endless ("infinite") landscape with mountains and canyons, mostly in sandy colors.

- The terrain has real caves.
- A spider can crawl on the terrain, including cave walls and ceilings.
- Tech: Three.js for rendering, Rapier for physics.

The landscape is the world of a first person shooter, see [game-concept.md](game-concept.md).

Project rules: https://github.com/enomie/General-Project-Guidelines (private repository)

## Decisions

- Built so far: the terrain with caves, explored on foot in first person or with a free flying camera.
- The spider already exists in the separate `spider` project and is not integrated yet.
- Look: sand colors, layered rock, boulders, bare alien trees with glowing fruits; own designs.
- Plants come from the plant system of the `spider` project, see [spider-integration-plan.md](spider-integration-plan.md).
- The terrain becomes destructible: rockets blast holes and tunnels (see [game-concept.md](game-concept.md)).
- Target: desktop browser.
