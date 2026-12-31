# Status

The only place that says what is built, missing, proposed or open. Wishes: [REQUIREMENTS.md](../REQUIREMENTS.md).

## Built

- The planet with caves, levels of detail, day and night, sun with god rays, dawn and dusk, stars, clouds and one atmosphere
- Destructible terrain (rockets and shots) and boulders
- Alien trees and shrubs that break, fall and burst
- The soldier in first person: walking, jetpack, landing, three weapons, reloading, aiming, guided rockets, lamp, helmet display
- Effects, footprints, sounds and grunts
- Storm: gusts, sand ribbons over the ground, haze, wind sound ([effects.md](effects.md#storm))
- The rules of the match on a fixed tick
- Measurements against budgets and a repeatable benchmark ([performance.md](performance.md))
- Toolbar, menu, two languages, view link

## Roadmap

What is still open for us; not built yet. The order is not decided.

### Planet
- Anchor: compute the world relative to a point that moves with the player, with nothing visibly changed; before enemies and player are built, so they use it from the start
- Later, once enemies and player are fun: a larger planet with a coarse world map of landscapes (seas and water, high mountains, deserts, canyon land, caves only in places)
- Lake idea for that planet, not tried: on each water shell near the ground, spread from a hollow through air; closed by rock within a maximum size means a lake, otherwise none, and after holes it is checked again further down. Search on the same coarse grid near and far, so distant lakes do not change when approached. Open: shells this far apart miss most shallow hollows, closer ones give more lakes

### Player
- Build the player anew

### Enemies
- Integrate enemies into the game
- The three sci-fi spiders: fighter, tank, harvestman
- Animals, some of them hostile
- Spawning, never visible
- Bleeding and round footprints

### Combat
- The whole combat and enemy mechanics: how enemies notice, move and attack, how hits count
- Health, damage (also from explosions), death and revival

### Ground stations and territory
- Ground stations
- Territory conquest
- Supply points and restocking ammunition (changing magazines is built)
- The goal of a match

### Coop
- Networking, sharing the blast log
- NPC comrades

## Differs from the requirements

- The limit of draw calls is shown by the measurements; no test enforces it.
- Against [performance.md](performance.md), the match depends in places on frames: falling plant pieces are moved by the frame's length and become solid when they land; footsteps, and so footprints, follow frames; a shot takes its direction and barrel from the last frame.

## Proposals, not decided

- Order of what to reduce under load, first to last: cloud resolution and steps, pixel ratio, god rays, reach of shadows, far plants, level of detail grading, sight distance. Never the tick rate. Nothing of this is built.
- Goal of a match: hold and supply a base, survive growing waves.
- Damage and death: comrades revive the wounded, otherwise they return at the base.
- Supply points: one at the base, a few outposts further out.
- Friendly fire: off.
- Helmet display also shows health, a compass to supply points and the comrades.

## Speed in play

A recorded trace of a developing build shows no long frames. The largest parts of its slower frames, none needing work now: joining distant ground into regions (`src/planet/block-regions.ts`), handing joined buffers to the GPU, and asking the worker for plant places (`src/planet/far-plants.ts`).

## Open questions for the owner

The questions about the game itself are listed in [REQUIREMENTS.md](../REQUIREMENTS.md#open-questions). About the requirements:

- What the fruits do in the game, beyond bursting and carrying.
- Reasons marked as unknown in [decisions.md](decisions.md).
