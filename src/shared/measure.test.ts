import { describe, expect, it } from 'vitest';
import { createMeter } from './measure';

function setUp(window = 100) {
  const clock = { time: 0 };
  const meter = createMeter(() => clock.time, window);
  meter.isOn = true;
  const take = (name: string, milliseconds: number): void => {
    const since = meter.start();
    clock.time += milliseconds;
    meter.stop(name, since);
  };
  return { meter, take };
}

describe('meter', () => {
  it('gives average, 95th percentile and worst of a part', () => {
    const { meter, take } = setUp();
    for (let i = 1; i <= 100; i++) take('part', i);
    expect(meter.stats('part')).toEqual({ count: 100, average: 50.5, p95: 95, worst: 100 });
  });

  it('keeps only the latest samples', () => {
    const { meter, take } = setUp(3);
    for (const value of [90, 1, 2, 3]) take('part', value);
    expect(meter.stats('part')).toEqual({ count: 3, average: 2, p95: 3, worst: 3 });
  });

  it('records nothing while off, also not a part that began while off', () => {
    const { meter, take } = setUp();
    meter.isOn = false;
    take('part', 5);
    const since = meter.start();
    meter.isOn = true;
    meter.stop('part', since);
    expect(meter.stats('part')).toBeNull();
  });

  it('times a pass on the CPU and, where it can, on the GPU', async () => {
    const { meter } = setUp();
    let runs = 0;
    meter.gpuTimer = () => () => Promise.resolve(7);
    meter.pass('clouds', () => runs++);
    await Promise.resolve();
    expect(meter.names()).toEqual(['render.clouds', 'gpu.clouds']);
    meter.isOn = false;
    meter.pass('clouds', () => runs++);
    expect(runs).toBe(2);
  });

  it('forgets samples but for those it is told to keep', () => {
    const { meter, take } = setUp(2);
    for (const value of [1, 2, 3]) take('job.terrain', value);
    take('tick', 1);
    meter.reset(10, 'job.');
    take('job.terrain', 4);
    expect(meter.names()).toEqual(['job.terrain']);
    expect(meter.stats('job.terrain')).toMatchObject({ count: 3, worst: 4 });
  });
});
