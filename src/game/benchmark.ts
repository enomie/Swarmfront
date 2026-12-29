import { applyView, formatViewLink, parseViewLink } from '../app/view-link';
import type { Input } from '../app/input';
import type { BenchmarkOptions as KitOptions, Scene } from '../measure/vendor/benchmark';
import { MEASURE } from '../shared/config';
import { openYaw, startPlace } from '../planet/start-place';

export interface BenchmarkOptions extends KitOptions {
  /** a view link (`#view=...`); without one the start of the match */
  view?: string;
  /** the soldier walks a circle, fires, or both; without it stands still */
  load?: 'walk' | 'fire' | 'walkFire';
  /** false records without clouds, to compare with a run that has them */
  clouds?: boolean;
}

/** what the benchmark asks the page */
export interface BenchmarkHost {
  input: Input;
  walker: { position: { x: number; y: number; z: number }; teleport: (x: number, y: number, z: number) => void; heading: (yaw: number) => number };
  clock: { timeOfDay: number };
  isAbove: () => boolean;
  setClouds: (isOn: boolean) => void;
}

/** A run of the benchmark in this game: the view, the load of the soldier and putting everything back. */
export function createBenchmarkScene({ input, walker, clock, isAbove, setClouds }: BenchmarkHost) {
  return ({ view, load, clouds = true }: BenchmarkOptions): Scene => {
    const before = { ...walker.position };
    const look = { yaw: walker.heading(input.look.yaw), pitch: input.look.pitch };
    const time = clock.timeOfDay;
    const start = view ? null : startPlace();
    const link = view ?? formatViewLink({
      x: start!.x, y: start!.y, z: start!.z, yaw: openYaw(start!), pitch: -0.08, timeOfDay: MEASURE.timeOfDay,
    });
    const shown = parseViewLink(link);
    if (shown) applyView({ input, walker, clock }, shown);
    setClouds(clouds);
    let wasAbove = false;

    return {
      info: { view: link, load: load ?? 'none', clouds },
      begin: () => input.script(load === 'walk' || load === 'walkFire' ? ['KeyW'] : [], load === 'fire' || load === 'walkFire'),
      step(seconds) {
        wasAbove ||= isAbove();
        if (load === 'walk' || load === 'walkFire') input.look.yaw += MEASURE.walkTurnRate * seconds;
      },
      problems: () => (wasAbove ? ['the view from above was on'] : []),
      end() {
        input.script();
        setClouds(true);
        // back to where one was; ammunition spent and holes shot stay
        walker.teleport(before.x, before.y, before.z);
        input.look.yaw = look.yaw;
        input.look.pitch = look.pitch;
        clock.timeOfDay = time;
      },
    };
  };
}
