# Performance: rates, budgets, measurements

The one home for this topic. Values are in `src/shared/config.ts` (rates, `BUDGET`, `SLICE_MS`, `MEASURE`). The meter, budgets, display and benchmark are a copy of the shared measuring kit (`src/measure/vendor/`, `npm run sync:measure`, never edited here); how it measures is set in its `config.ts`.

## Rates

- One base tick (`TICK_SECONDS`). The simulation runs in it.
- Every other simulation rate is an integer multiple or divisor of the base tick (every n-th tick, or n times within one). No unrelated second rate.
- Only frames run free. What is seen is interpolated between the last two ticks by the blend.
- No system has its own clock: no timer, no interval, no time read to decide what happens in the match. Time arrives as an argument.
- Workers are a place, not a rate. They answer when done; nothing waits for them.
- Network and AI, for later: their rates are divisors of the base tick (for example, thinking every n-th tick, spread over the ticks so they do not all think at once). Constants are added with the code that uses them.
- The tick stands still while the page is hidden; a coop host will need its own clock for that.

## The loop

One loop, in `src/main.ts`, in this order every frame:

1. Frame time since the last frame, capped to what the ticks can follow (`MAX_TICKS`).
2. The ticks that are due (`src/shared/tick.ts`). Each tick: first the world (boulders that new craters take, colliders of ground, boulders and plants around the soldier, physics step, what the craters do), then the soldier (walking, weapons, rounds and rockets).
3. The soldier's frame: camera, footsteps, sounds, aiming, helmet, weapon in the hands.
4. World effects and marks.
5. World view: boulders, plants, time of day, sky, streaming of the ground, clouds.
6. Drawing: the world, then the weapon and what lies over it.
7. Measuring reads the frame.

## Start

The match runs only once it is prepared (`src/game/preparation.ts`): the surroundings of the start are built, all sounds and voices are rendered, and everything is drawn once behind a cover, hidden and empty things included (`src/game/reveal.ts`), so no shader is built in play. What is added later has to be part of the scene from the start, or be drawn by that warm up, or share a shader that was. In a developing build the console names every shader built in the match (`src/game/late-builds.ts`). Two things make three build one per object: an instanced mesh whose geometry has many named attributes (the plant stems are therefore an instanced geometry, `src/plants/render/plant-field.ts`), and a sprite of a single puff beside one of several (`src/world/sprite-batch.ts`). A failed part or a preparation that stops moving throws.

## Long work

Work too long for one frame is sliced by a time budget or goes to a worker.

- Time budget per frame: placing boulders (`src/planet/boulders.ts`), placing plants (`src/planet/plant-cells.ts`)
- Time budget per frame: joining the ground shadow anew (`src/planet/ground-shadow.ts`)
- Time budget per frame: settling marks on blasted ground (`src/world/decals.ts`)
- Count per frame: pressing footprints (`src/planet/block-dents.ts`)
- Count per tick: making ground solid, block part by block part (`src/planet/ground-colliders.ts`)
- Workers: ground blocks (`src/planet/streaming.ts`), far plants (`src/planet/far-plants.ts`)

## Safety net

- A share of every frame stays free (`BUDGET.spareShare`); the CPU and GPU budgets are what is left.
- After a stall, only a few ticks catch up; the rest of the time is given up and counted.
- Sliced work has a budget, and a failed worker is replaced a limited number of times.
- The picture is drawn into one target and put on screen once a frame (`src/game/stage.ts`).
- Plants are drawn in groups: those that can cast a seen shadow, and the others by quarters round the viewer, so what is behind is left out (`src/world/plants/plant-field-groups.ts`).
- The noise of the ground is baked once into a repeating texture (`src/world/tile-noise.ts`) instead of being worked out for every pixel.
- What the drawing needs no look for, it does not compute: the dissolving of plants is switched off.
- The display marks what exceeds its budget (the limits: `src/shared/budgets.ts`).

## How to measure

Measuring is on while developing and, in a built page, with `?perf` before the `#` of the address. Otherwise it is off and costs a check per call. Figures of a developing build are not representative.

1. `npm run build`, then `npm run preview` (it uses the port of the developing server, so stop that one first), and open the address it prints with `?perf`.
2. Keep the page visible and in front, the window at a fixed size. Let the world build.
3. Watch the display (key F8 hides it, and then nothing is measured; drag it to move it, a double click puts it back). Red rows exceed their budget.
4. In the console run `await debug.benchmark()`. Options: `seconds`, `view` (a view link), `load` (`walk`, `fire`, `walkFire`), `clouds: false`. See `src/game/benchmark.ts` for what this game does in a run.
5. Use the report only if `isTrustworthy` is true. Compare like with like: same view, load, window size and machine. Repeat once; if two runs differ much, find out why first.

A standing soldier starts no worker jobs, so `job.*` in a report are those since the page was opened (or since the last benchmark) and those of the run. A long `frame` with a short `cpu` is a stall outside the game's own code (the browser, the GPU, another program).

The benchmark moves the soldier to its view and back. Ammunition it fires stays spent and holes it shoots stay; reload the page for a fresh match.

### What the rows are

Times are in milliseconds, with average, 95th percentile and worst.

| Row | Meaning |
|---|---|
| `frame` | from one frame to the next; the screen's refresh is its lower end |
| `cpu` | the whole frame on the main thread, without the measuring display |
| `gpu` | first to last drawing pass of the frame on the GPU, or not available |
| `tick`, `tick.*` | one tick and its parts |
| `view.*` | what a frame shows, before drawing |
| `tick.crater.*`, `shot.mark` | what a new crater does in a tick; laying one mark of a shot. `view.shadow` shows the joining of the ground shadow |
| `render`, `render.*` | handing the drawing to the GPU, per pass; `render.clouds` lies within `view.world` |
| `gpu.*` | a pass by itself on the GPU |
| `givenUp` | time dropped after stalls |
| `job.*` | a worker job as seen from the main thread, waiting included |

GPU times need the WebGPU renderer and the timestamp feature of the GPU. Passes may overlap on the GPU, so their sum need not equal `gpu`. `gpu.clouds` is the marching of the clouds (spread over several frames) and putting the picture together; laying them over the scene is part of `gpu.world`. For their whole cost compare a run with `clouds: false`. The sky, shadows and god rays are not passes of their own here and count in `world`.

## A new system

1. Simulation or view? Simulation goes in the tick and takes its time as an argument; view goes in the frame.
2. A slower rate is every n-th tick; no timer.
3. Long work is sliced or sent to a worker.
4. Measure it under its own name (`meter.start`/`stop` or `meter.pass`, `src/measure/vendor/meter.ts`); its row shows up by itself. Add a budget in `src/shared/budgets.ts` if it has one.
5. Run the benchmark before and after.
