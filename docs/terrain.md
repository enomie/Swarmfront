# Terrain, caves and rocks

## Ground

The ground comes from a density field: positive is rock, negative is air (`src/planet/density.ts`; the flat demo has its own, `src/flat/density.ts`). Before meshing, thin walls are smoothed and thin slabs thickened, craters are then cut out of that, and floating pieces removed. How it is cut into blocks: [planet.md](planet.md). Cave light is baked into the finer blocks (`src/terrain/sky-view.ts`). Colors, grain and wind lines of sand and rock are shared by game and demo (`src/world/ground-look.ts`); grain and ripples are shading only, laid on by `src/planet/material.ts` and `src/flat/sand.ts`. Boulder meshes: `src/world/boulder-geometry.ts`.

## Blasts

- Rockets blast craters into ground and rock; repeated hits make tunnels. Craters change the density.
- Pistol and rifle shots dig craters too, smaller than those of rockets. A rocket makes its hole at once; bullets have to hit one spot several times (per weapon: `src/shared/config.ts`), and further hits dig on. Every hole is hidden by a dust cloud until the ground is rebuilt. Shot craters break nothing around them: boulders and plants go only where their ground is gone.
- Footprints are dents pressed into the drawn surface only.
- All blasts are kept in the blast log (`src/terrain/blasts.ts`) and survive reloading of blocks; the bedrock cannot be destroyed.
- Sharing the log in coop is not built ([status.md](status.md)).

Sizes: `src/shared/config.ts`.

## Boulders

- Loose rocks of several shapes stand in groups on the open ground, more of them at the foot of walls (settings: `src/shared/config.ts`).
- The larger ones are solid and can be walked on; small rubble is only for looks and for hits.
- A rocket blast takes a boulder away; shots only leave marks on it.
- Code: `src/world/boulder-shapes.ts`, `src/planet/boulders.ts`, `src/planet/boulder-spots.ts`, `src/planet/cells.ts`.
