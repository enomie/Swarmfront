import { formatViewLink } from '../app/view-link';
import type { Input } from '../app/input';
import { LIMITS, isOverBudget } from '../shared/budgets';
import { MEASURE } from '../shared/config';
import type { Meter, Stats } from '../shared/measure';
import { openYaw, startPlace } from '../planet/start-place';

export interface BenchmarkOptions {
  /** how long is recorded */
  seconds?: number;
  /** a view link (`#view=...`); without one the start of the match */
  view?: string;
  /** the soldier walks a circle, fires, or both; without it stands still */
  load?: 'walk' | 'fire' | 'walkFire';
  /** false records without clouds, to compare with a run that has them */
  clouds?: boolean;
}

/** what the benchmark asks the page */
export interface BenchmarkHost {
  meter: Meter;
  input: Input;
  walker: { position: { x: number; y: number; z: number }; teleport: (x: number, y: number, z: number) => void; heading: (yaw: number) => number };
  clock: { timeOfDay: number };
  isBuilt: () => boolean;
  isAbove: () => boolean;
  isHidden: () => boolean;
  setClouds: (isOn: boolean) => void;
  environment: () => Record<string, unknown>;
  hasGpuTime: boolean;
}

/** why a run cannot be trusted; empty means it can */
export function findProblems(run: { wasHidden: boolean; wasLoading: boolean; wasAbove: boolean; frames: number; longestStall: number }): string[] {
  return [
    run.wasHidden && 'the page was hidden',
    run.wasLoading && 'the world was still being built when recording began',
    run.wasAbove && 'the view from above was on',
    run.frames < 30 && 'too few frames',
    run.longestStall >= MEASURE.stall && 'the page stalled while recording',
  ].filter((problem): problem is string => problem !== false);
}

const round = ({ count, average, p95, worst }: Stats): Stats =>
  ({ count, average: Number(average.toFixed(3)), p95: Number(p95.toFixed(3)), worst: Number(worst.toFixed(3)) });

/**
 * A repeatable recording of the meter at a fixed view. It is driven by the frame loop and has no clock of its own:
 * `step` is called once per frame with its length.
 */
export function createBenchmark(host: BenchmarkHost) {
  const { meter, input, walker, clock } = host;
  let step: ((seconds: number) => void) | null = null;

  const run = ({ seconds = MEASURE.benchmarkSeconds, view, load, clouds = true }: BenchmarkOptions = {}): Promise<Record<string, unknown>> => {
    if (step) return Promise.reject(new Error('a benchmark is already running'));
    const before = { ...walker.position };
    const look = { yaw: walker.heading(input.look.yaw), pitch: input.look.pitch };
    const time = clock.timeOfDay;
    const wasOn = meter.isOn;
    meter.isOn = true;
    const start = view ? null : startPlace();
    const link = view ?? formatViewLink({
      x: start!.x, y: start!.y, z: start!.z, yaw: openYaw(start!), pitch: -0.08, isFlying: false, timeOfDay: MEASURE.timeOfDay,
    });
    // the page follows its address, as for any view link
    location.hash = link;
    host.setClouds(clouds);

    let waited = 0, ready = 0, recorded = 0, frames = 0;
    let isRecording = false, wasHidden = false, wasLoading = false, wasAbove = false;
    const hide = (): void => void (wasHidden ||= host.isHidden());
    document.addEventListener('visibilitychange', hide);

    return new Promise((resolve) => {
      step = (frame) => {
        hide();
        if (!isRecording) {
          waited += frame;
          ready = host.isBuilt() ? ready + frame : 0;
          wasLoading = waited >= MEASURE.loadingSeconds;
          if (ready < MEASURE.settleSeconds && !wasLoading) return;
          isRecording = true;
          // only what happens while recording counts; hidden before does not
          wasHidden = host.isHidden();
          // jobs are kept: a standing soldier starts none, those of building the world tell their cost
          meter.reset(MEASURE.benchmarkWindow, 'job.');
          input.script(load === 'walk' ? ['KeyW'] : load === 'walkFire' ? ['KeyW'] : [], load === 'fire' || load === 'walkFire');
          return;
        }
        frames++;
        recorded += frame;
        wasAbove ||= host.isAbove();
        if (load === 'walk' || load === 'walkFire') input.look.yaw += MEASURE.walkTurnRate * frame;
        if (recorded < seconds) return;

        const names = meter.names().sort();
        const measurements = Object.fromEntries(names.map((name) => [name, round(meter.stats(name)!)]));
        const overBudget = names.filter((name) => isOverBudget(name, meter.stats(name)!));
        const problems = findProblems({ wasHidden, wasLoading, wasAbove, frames, longestStall: meter.stats('givenUp')?.worst ?? 0 });
        const report = {
          isTrustworthy: problems.length === 0,
          problems,
          environment: host.environment(),
          view: link,
          load: load ?? 'none',
          clouds,
          seconds: Number(recorded.toFixed(2)),
          frames,
          framesPerSecond: Number((frames / recorded).toFixed(1)),
          gpuTime: host.hasGpuTime ? 'measured' : 'not available',
          overBudget,
          limits: LIMITS,
          measurements,
        };

        step = null;
        input.script();
        host.setClouds(true);
        document.removeEventListener('visibilitychange', hide);
        // back to where one was; ammunition spent and holes shot stay
        walker.teleport(before.x, before.y, before.z);
        input.look.yaw = look.yaw;
        input.look.pitch = look.pitch;
        clock.timeOfDay = time;
        meter.reset();
        meter.isOn = wasOn;
        resolve(report);
      };
    });
  };

  return {
    run,
    step: (seconds: number): void => step?.(seconds),
  };
}
