# Plan: creatures and plants from `spider`

Status: plants are in the game, creatures are not started. Wishes are recorded in [REQUIREMENTS.md](../REQUIREMENTS.md).

## Goal

Spiders, animals and destructible plants in Swarmfront. All of it comes from the `spider` project and keeps being developed there, so an improvement benefits every project. The code is clean before it is shared.

## Who owns what

| Part | Lives in |
|---|---|
| Creature motion and data | `spider`, `src/core/`, `src/shared/` |
| Creature drawing | `spider`, `src/render/`, separated from the demo scenery |
| Animals (being built on `feat/tiger`) | `spider`, `src/animals/` |
| Plant system, new plant shapes | `spider`, `src/plants/` |
| Common building blocks of both | `spider`, one new module |
| Alien plant species, where things spawn and grow, AI, damage, sounds | Swarmfront |
| Copy of the shared parts | Swarmfront, `src/spider-vendor/`, generated, never edited |

One sync script copies all shared parts from the committed state of `spider` and notes the commit, like the audio copy. Each project gets an improvement at its next sync, after its tests passed.

## Nodes

Plants and creatures follow the same idea (nodes, tapered segments, joint balls) but keep their own data: a plant is a static tree, a creature is a body chain with limbs solved every tick. Shared are only the blocks underneath: segment geometry, hit test, collision capsule and, if the comparison supports it, drawing.

## Steps: plants first

Decided by the owner: plants come into Swarmfront first, creatures and animals later. The draw call limit of [REQUIREMENTS.md](../REQUIREMENTS.md) holds in every step.

Each step ends runnable, tested, committed, and is shown to the owner before the next one starts.

| Step | Project | Content | State |
|---|---|---|---|
| 1 | Swarmfront | Sync script, copy of `src/plants/`, plants on the terrain | done |
| 2 | spider | Move the generic part of breaking (falling, colliders, splinters) into `src/plants/` | open |
| 3 | Swarmfront | Shots and rockets destroy plants; a plant whose ground is blasted away falls; soldiers collide with thick stems | open |
| 4 | spider | Alien forms of the plant system: glowing fruits, smooth stems without joint balls, stouter stems, own stem looks | done |
| 5 | Swarmfront | One tree kind per spider kind; earthly plants removed | done |

So far a plant only disappears when a rocket takes its ground.

Creatures and animals follow afterwards: sync of the creature kit, instanced drawing, one spider in the canyon, then more kinds, behaviors and attacks. Merging of common building blocks happens in `spider` along the way.

## Rules for clean code

- Changes to shared parts are made in `spider` only, then synced.
- Shared parts import nothing from the host; a test enforces this, as it already does for plants.
- Splitting and merging keeps behavior: existing tests stay green, missing ones are written first.
- No second system beside the old one: replaced code is removed.

## Risks

- No splitting of files in `spider` while another feature branch there changes them.
- The frame rate with many creatures is unknown until step 5.
- Creatures need solid ground around them, also far from the player; checked in step 4.

## Open questions

- Do soldiers collide with thick stems? Proposal: yes, thin parts are walked through.
- Do broken plant pieces stay? Proposal: while the place is loaded.
