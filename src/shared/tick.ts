import { MAX_TICKS, TICK_SECONDS } from './config';

/**
 * Turns frames of any length into ticks of one length. `advance` runs the ticks that are due and
 * returns the blend: how far the picture is from the tick before (0) to the latest one (1).
 */
export function createTicker() {
  let owed = 0;
  return {
    advance(seconds: number, run: () => void): number {
      // a stalled page does not catch up: the match stood still for it
      owed = Math.min(owed + seconds, (MAX_TICKS + 0.999) * TICK_SECONDS);
      // the margin keeps rounding from putting off a tick that is due
      for (let due = 0; due < MAX_TICKS && owed >= TICK_SECONDS - 1e-9; due++) {
        owed = Math.max(0, owed - TICK_SECONDS);
        run();
      }
      return Math.min(owed / TICK_SECONDS, 0.999);
    },
  };
}
