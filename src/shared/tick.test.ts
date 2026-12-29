import { describe, expect, it } from 'vitest';
import { MAX_TICKS, TICK_SECONDS } from './config';
import { createTicker } from './tick';

/** runs frames of the given length, counts the ticks */
function run(frame: number, frames: number) {
  const ticker = createTicker();
  let ticks = 0, blend = 0;
  for (let i = 0; i < frames; i++) blend = ticker.advance(frame, () => ticks++);
  return { ticks, blend };
}

describe('ticker', () => {
  it('runs the same number of ticks at any frame rate', () => {
    for (const rate of [24, 60, 144]) expect(run(1 / rate, rate * 10).ticks).toBeCloseTo(10 / TICK_SECONDS, -0.5);
  });

  it('says how far the picture is between the last two ticks', () => {
    expect(run(TICK_SECONDS * 1.25, 1).blend).toBeCloseTo(0.25);
    expect(run(TICK_SECONDS / 2, 1)).toEqual({ ticks: 0, blend: 0.5 });
  });

  it('gives up time after a stall instead of racing to catch up', () => {
    const { ticks, blend } = run(5, 1);
    expect(ticks).toBe(MAX_TICKS);
    expect(blend).toBeLessThan(1);
  });

  it('says how much time it has given up', () => {
    const ticker = createTicker();
    ticker.advance(TICK_SECONDS, () => {});
    expect(ticker.givenUp).toBe(0);
    ticker.advance(5, () => {});
    expect(ticker.givenUp).toBeCloseTo(5 - (MAX_TICKS + 0.999) * TICK_SECONDS);
  });
});
