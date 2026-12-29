# Plan: creatures and plants from `spider`

Status: plants and the sun are in the game, creatures are not started. Wishes are recorded in [REQUIREMENTS.md](../REQUIREMENTS.md).

## Goal

Spiders, animals and destructible plants in Swarmfront. All of it comes from the `spider` project and keeps being developed there, so an improvement benefits every project. The code is clean before it is shared.

## Who owns what

| Part | Lives in |
|---|---|
| Creature motion and data | `spider`, `src/core/`, `src/shared/` |
| Creature drawing | `spider`, `src/render/`, separated from the demo scenery |
| Animals | `spider`, `src/animals/` |
| Plant system, new plant shapes | `spider`, `src/plants/` |
| Sun disc, sun rays, god rays | `spider`, `src/sky/` |
| Common building blocks of both | `spider`, one new module |
| Alien plant species, where things spawn and grow, AI, damage, sounds | Swarmfront |
| Copy of the shared parts | Swarmfront, `src/spider-vendor/`, generated, never edited |

One sync script copies all shared parts from the committed state of `spider` and notes the commit, like the audio copy. Each project gets an improvement at its next sync, after its tests passed.

## Nodes

Plants and creatures follow the same idea (nodes, tapered segments, joint balls) but keep their own data: a plant is a static tree, a creature is a body chain with limbs solved every tick. Shared are only the blocks underneath: segment geometry, hit test, collision capsule and, if the comparison supports it, drawing.

## First creature: the sci-fi warrior on display

Status: planned, on hold until the owner says the work on getting up in `spider` is finished. No code before that.

The warrior is the sci-fi spider preset of that name (`src/shared/scifi-bugs.ts` in `spider`), not a human soldier. It is shown near the spawn point, ahead of the creature steps below.

To do:

1. **Copy.** `scripts/sync-spider.mjs` also copies what the warrior needs: the creature motion, its ragdoll and getting up, its drawing and the shared data they import. Follow the imports, do not copy the demo actors in `src/app/`; `src/app/creature-actor.ts` shows how the parts are used together. The drawing also imports from `src/plants/render/`.
2. **Own folder.** `src/spider-demo/` places, moves and draws the warrior. The game includes it in one place.
3. **Round planet.** The creature code takes +y as up. It runs in its own small flat physics world, with the ground sampled around the spawn point, and its drawing is placed onto the planet. `spider` needs no change for this.
4. **Check.** Look, light (sun direction, environment), feet on the ground, draw calls against the limit, camera distance level.

Open: a key that throws the warrior over, so getting up can be seen in the game (proposed, not decided).

Remove: delete `src/spider-demo/`, the line that includes it and the added part of the sync script, then sync again.

Update: `npm run sync:spider`. It copies the committed state of `main`, so work on a branch of `spider` arrives after its merge, and it updates plants and sun along the way. If the way to call the creature code changed there, `src/spider-demo/` follows.

Notes for the start:

- Check how the warrior gets up in `spider` then: when this was written, only the wolf spider did it by its own strength, the others were blended into standing.
- Check `git worktree list` in `spider` and the imports again; both change quickly.

## Steps: plants first

Decided by the owner: plants come into Swarmfront first, creatures and animals later. The draw call limit of [REQUIREMENTS.md](../REQUIREMENTS.md) holds in every step.

Each step ends runnable, tested, committed, and is shown to the owner before the next one starts.

| Step | Project | Content | State |
|---|---|---|---|
| 1 | Swarmfront | Sync script, copy of `src/plants/`, plants on the terrain | done |
| 2 | spider | Move the generic part of breaking (falling, colliders, splinters) into `src/plants/` | done |
| 3 | Swarmfront | Shots and rockets destroy plants; a plant whose ground is blasted away falls; soldiers collide with thick stems | done |
| 4 | spider | Alien forms of the plant system: glowing fruits, stems with or without joint balls, stouter stems, own stem looks | done |
| 5 | Swarmfront | One tree kind per spider kind; earthly plants removed | done |

Damage is kept for the match and survives the reloading of chunks, see `src/world/plants.ts`.

Creatures and animals follow afterwards: sync of the creature kit, instanced drawing, one spider in the canyon, then more kinds, behaviors and attacks. Merging of common building blocks happens in `spider` along the way.

## Rules for clean code

- Changes to shared parts are made in `spider` only, then synced.
- Shared parts import nothing from the host; a test enforces this, as it already does for plants.
- Splitting and merging keeps behavior: existing tests stay green, missing ones are written first.
- No second system beside the old one: replaced code is removed.

## Risks

- No splitting of files in `spider` while another feature branch there changes them.
- The frame rate with many creatures is unknown.
- Creatures need solid ground around them, also far from the player.
- The draw call limit leaves little room for creatures.
