# Decisions

Why it is this way. "Wish" means the owner asked for it ([REQUIREMENTS.md](../REQUIREMENTS.md)). Do not invent reasons: an unrecorded one stays "unknown" until the owner gives it. Commits are where the decision was made.

| Decision | Reason | Rejected or replaced | Source |
|---|---|---|---|
| The game is on a round planet; one code, the flat landscape demo is archived in the tag `archive/flat-demo` | wish | flat landscape as the game | `b62260a`, `c4167a3` |
| The rules of the match run on a fixed tick, what is seen is interpolated | the same at any screen speed; runs without screen, as a host or comrade needs | rules per frame | `c262eb0`, `src/shared/tick.ts`, `src/architecture.test.ts` |
| One base tick, other simulation rates derived from it; budgets with a spare share; measurements built in, without a library | wish: one guideline with a safety margin and quick, trustworthy figures | free rates per system; measuring by hand | [performance.md](performance.md), `src/measure/vendor/meter.ts` |
| Coop is hosted by one player, the others connect directly (WebRTC); PHP only brokers. Not built | wish; why no dedicated server from the start: unknown (deployment allows only Apache and PHP, see CLAUDE.md). Accepted limits: a match ends with its host, some networks need a relay | dedicated server, kept possible by an exchangeable network layer | `301d679` |
| Where plants and boulders stand follows from seed and density alone | the same for everyone, stable plant ids | placement from the built mesh | `6a38bbf`, `src/planet/surface-place.ts` |
| Far blocks are drawn joined, boulders and effects as instances | the draw call limit (wish) | one mesh each | `669f523`, `8a064f5`, `src/planet/block-regions.ts` |
| Every hole takes one way: enough force on a spot, crater, dust cloud, rebuilt ground | wish: a clean and very simple flow, more shots for a hole | a hole per hit with a rule against ordering twice | `src/world/impacts.ts` |
| The ground is smoothed first, craters are cut out of the result | a rebuild is much faster and small holes are not filled up again; wish: adopt the experiment | smoothing after blasting | `src/planet/sample-block.ts` |
| Small rubble can be shot but not bumped into | a soldier would stumble over every piece | solid rubble | `f8addad`, `src/world/boulder-shapes.ts`, `src/planet/boulders.ts` |
| A far plant is one flat picture | wish: flat pictures only far away, one per plant | several pictures per plant | `6db0248`, `bbe664b` |
| Plants and sun are own code | wish: Swarmfront takes nothing from `spider` | a synced copy | |
| Plants grow with +y as up and are laid against the ground around the viewer | the plant system needs no knowledge of the planet | changing it for a round world | `c4f66f9` |
| Alien trees and shrubs only | wish | earthly plants | `5e84b6d` |
| Joint balls flush with the stems | wish; they close the breaks | stems without balls, which saved triangles | `bc6e835`, `d7bb478`, `1fad7d7` |
| Plants came before creatures | the owner decided; reason unknown | creatures first | `8c41259` |
| Clouds are a shared module, not own code | wish; the clouds of Swarmfront are the reference for all later projects, no longer those of Reclaim 2073, which is published | own sky effects | `00734ba`, `7fee094` |
| The rifle is true to size, one model for first and third person | wish; the model was about as long as the soldier is tall | a separate third-person model; carrying the oversized one at the hip | `6188ff7`, `src/player/view-model.ts` |
| Aiming the rifle zooms the whole view | wish; the world is drawn only once | drawing the world a second time for the glass | `53f0708` |
| The lamp is switched off by its intensity | hiding a light compiles all shaders anew | hiding the light | `src/game/soldier.ts` |
| Many lamps are lit with the clustered lighting of three.js. Not built | wish: 20 to 30 lamps, static ones too. Accepted limit: these lights cast no shadows and shine through rock | every lamp reckoned for every pixel | `three/addons/lighting/ClusteredLighting.js` |
| Blowing sand is ribbons that ask for the ground as they go | wish: it follows the terrain and bends | straight streaks in a box around the eye; streaks across the visor, which cannot follow the ground | `04618f3`, `src/world/sand-ribbons.ts` |
| Long work on the main thread is cut into pieces: the ground shadow is joined over several frames into reused buffers, a ground block is made solid part by part | wish: shooting and moving stay fluid; long frames in a recorded trace | all at once | `src/planet/ground-shadow.ts`, `src/planet/ground-colliders.ts` |
