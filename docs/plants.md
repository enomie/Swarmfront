# Plants

Kinds, shapes, colors and how many shots a fruit takes: `src/world/plant-species.ts`. Numbers for placing, solidity and damage: `PLANT` in `src/shared/config.ts`. The plant system itself is a copy from `spider` ([spider.md](spider.md)).

## Kinds

- One kind of tree for each kind of hostile spider, the larger for the larger spider; its fruits belong to that spider.
- Between them scattered shrubs with red fruit pairs, which belong to no spider.
- What the fruits do in the game is open ([status.md](status.md)).

## Destruction

- Shots and rockets take out the hit part; what was above falls. A blast breaks or fells the plants it reaches and blows away low growth whose ground it takes.
- Fruits burst into juice that lands on the terrain.
- Thick wood is solid, thin wood is walked through; the fruits of the great tree carry a soldier.
- Damage is kept for the match and survives the reloading of chunks.

## Distance

Near plants stand in full; farther ones are flat pictures (`PLANT_FAR` in `src/shared/config.ts`).

## Files

- `src/world/plants.ts`: grown plants, hits, falling; `plant-damage.ts`: what is left of a damaged plant; `plant-colliders.ts`: what is solid
- `src/world/plant-rules.ts`: what grows, in the game and the demo
- `src/planet/plant-spots.ts`, `plant-worker.ts`: where plants grow; `plant-cells.ts`: which stand in full; `far-plants.ts`: the pictures
