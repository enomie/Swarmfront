# Plan: creatures and plants from `spider`

Status: proposal, nothing built yet. Wishes are recorded in [REQUIREMENTS.md](../REQUIREMENTS.md).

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

## Steps

Each step ends runnable, tested, committed, and is shown to the owner before the next one starts.

| Step | Project | Content | Visible afterwards |
|---|---|---|---|
| 1 | spider | Review the creature, animal and plant code; report the findings, the owner decides what gets fixed | A list of findings |
| 2 | spider | Common building blocks in one module; split the large creature files into clear parts, behavior unchanged | Nothing new: spider behaves as before |
| 3 | spider | Separate creature drawing from the demo scenery; move the generic part of plant breaking into `src/plants/` | Nothing new |
| 4 | Swarmfront | Sync script and first copy; one spider walks the canyon, its walls and caves | A spider |
| 5 | Swarmfront | Shoot the spider; several kinds and animals; measure how many the frame rate allows | Creatures to fight |
| 6 | Swarmfront | A few existing plant kinds on the terrain, destructible | Plants |
| 7 | spider | New alien plant shapes on the demo page | Alien forms |
| 8 | Swarmfront | Alien species tuned, earthly ones removed | Final vegetation |
| 9 | both | Behaviors and attacks as planned in `spider`: motion there, decisions here | Spiders that act and attack |

## Order while animals are being built

Merging and splitting (step 2) waits until the gecko work is in `main` of `spider`; a second animal shows what is really common. Until then: the spider path (ground filter, cost of resting creatures, separating the creature drawing, sync, one spider in the canyon).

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

- Alien plant species? Proposal: bulb stalk (open sand), tendril bush (foot of walls), rare spine column, glow cluster (caves).
- Do soldiers collide with thick stems? Proposal: yes, thin parts are walked through.
- Do broken plant pieces stay? Proposal: while the place is loaded.
