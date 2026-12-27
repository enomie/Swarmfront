# Plan: plants in Swarmfront

Status: proposal, nothing built yet. Wishes are recorded in [REQUIREMENTS.md](../REQUIREMENTS.md).

## Goal

Few, strange, alien plants that fit the sandy canyons and can be shot apart. The plant system comes from the `spider` project and keeps being developed there; Swarmfront only uses it.

## Who owns what

| Part | Lives in |
|---|---|
| Growth, drawing, hitting, breaking, falling | `spider`, `src/plants/` |
| New shapes for alien plants | `spider`, `src/plants/` |
| Alien species (data only) | Swarmfront |
| Where plants grow, how many, sounds, effects | Swarmfront |
| Copy of the system | Swarmfront, `src/plants-vendor/`, generated, never edited |

The copy is made by `npm run sync:plants`, like the audio copy: it takes the committed state of `spider` and notes the commit. Each project gets an improvement at its next sync, after its tests passed.

## Steps

Each step ends runnable, tested, committed, and is shown to the owner before the next one starts.

| Step | Project | Content | Visible afterwards |
|---|---|---|---|
| 1 | spider | Move the generic part of breaking (falling, colliders, splinters) from `src/world/` into `src/plants/`. Ground height, gravity and splinter color come from the host. | Nothing new: spider behaves as before |
| 2 | Swarmfront | Sync script and first copy; a few plants of existing kinds stand on the terrain, placed like the boulders (same place on every visit) | Plants in the canyons |
| 3 | Swarmfront | Rounds hit plants, branches and stems break and fall; rockets tear plants apart; a plant whose ground is blasted away falls; sounds and marks | Plants can be destroyed |
| 4 | spider | New shapes, tried out on the plant demo page | Alien forms in spider |
| 5 | Swarmfront | Alien species from these shapes, tuned by eye; the earthly kinds are removed | The final vegetation |
| 6 | Swarmfront | Frame rate: distance levels, measured in the first person view | Same look, smooth |

Damaged plants stay damaged when a place is visited again (from step 3). The damage is kept in a list, like the blasts, so it can later be shared in coop.

## Proposed alien species (decide before step 4)

| Working name | Look | Where |
|---|---|---|
| bulb stalk | bare crooked stem with swollen bulbs | open sand |
| tendril bush | thin curling arms without leaves | foot of walls |
| spine column | thick segmented column with spines | open ground, rare, large |
| glow cluster | small stalks with glowing tips | caves |

## Risks

- `spider` has a second working folder for another feature; step 1 moves files and is best done while nothing else changes the breaking code.
- Every damaged plant costs extra draw calls; step 6 measures this.
- Plants on walls and ceilings are not covered: the system always lets blossoms and fruits hang downward.

## Open questions

- Which of the proposed species, and are any missing? Proposal: all four.
- Do soldiers collide with thick stems? Proposal: yes, thin parts are walked through.
- Do broken pieces stay? Proposal: they stay while the place is loaded.
- Do plants have effects on players (poison, bursting bulbs)? Proposal: not now.
