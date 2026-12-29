import { GPUTimer } from 'three/webgpu';
import { createMeterDisplay } from '../app/meter-display';
import type { Input } from '../app/input';
import { meter } from '../shared/measure';
import { createBenchmark, type BenchmarkHost } from './benchmark';
import type { Stage } from './stage';

/** measuring is on while developing, and in a built page whose address has `?perf` */
export const isMeasuringWanted = (): boolean => import.meta.env.DEV || new URLSearchParams(location.search).has('perf');

/** The measurements of the running page: what is read per frame, the display and the benchmark. */
export function createMeasuring(
  { renderer }: Stage, input: Input, host: Pick<BenchmarkHost, 'walker' | 'clock' | 'isBuilt' | 'isAbove' | 'setClouds'>,
) {
  meter.isOn = true;
  const hasGpuTime = 'isWebGPUBackend' in renderer.backend && renderer.hasFeature('timestamp-query');
  const gpu = hasGpuTime ? new GPUTimer(renderer) : null;
  /** one timer for each pass, as they run inside the one of the whole frame */
  const timers = new Map<string, GPUTimer>();
  if (hasGpuTime) {
    meter.gpuTimer = (name) => {
      let timer = timers.get(name);
      if (!timer) timers.set(name, (timer = new GPUTimer(renderer)));
      timer.begin();
      return () => timer.end().then((result) => result?.delta ?? null);
    };
  }
  const display = createMeterDisplay(meter, hasGpuTime);
  const benchmark = createBenchmark({
    ...host, meter, input, hasGpuTime,
    isHidden: () => document.visibilityState !== 'visible',
    environment: () => ({
      build: import.meta.env.MODE,
      backend: 'isWebGPUBackend' in renderer.backend ? 'webgpu' : 'webgl',
      width: window.innerWidth,
      height: window.innerHeight,
      devicePixelRatio: window.devicePixelRatio,
      renderPixelRatio: renderer.getPixelRatio(),
      visibility: document.visibilityState,
      cores: navigator.hardwareConcurrency,
      userAgent: navigator.userAgent,
    }),
  });
  let isShown = true;
  input.onPress((code) => {
    if (code !== 'KeyP') return;
    isShown = !isShown;
    // hidden it measures nothing
    meter.isOn = isShown;
    meter.reset();
  });
  let timing = false;

  return {
    benchmark: benchmark.run,
    meter,
    display: (): HTMLElement | null => (isShown ? display.root : null),
    /** before the first pass of a frame */
    begin(): void {
      timing = meter.isOn && gpu !== null;
      if (timing) gpu!.begin();
    },
    /** after the last pass; `seconds` is the whole time since the frame before */
    end(seconds: number): void {
      // read back some frames later
      if (timing) void gpu!.end().then((result) => result && meter.add('gpu', result.delta));
      meter.add('drawCalls', renderer.info.render.drawCalls);
      meter.add('triangles', renderer.info.render.triangles);
      benchmark.step(seconds);
      if (isShown) display.update(seconds);
    },
  };
}
