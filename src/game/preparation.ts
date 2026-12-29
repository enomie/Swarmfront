import { PREPARE_STALL_SECONDS } from '../shared/config';

/**
 * The coordinated start: each part says how much of it is ready, in 0..1, or throws what went wrong. Once all are,
 * everything is drawn once (`warmUp`), and from the frame after that the match runs. Throws once if nothing moves on.
 */
export function createPreparation(parts: readonly (() => number)[], warmUp: () => void) {
  let share = 0;
  let stalled = 0;
  let isWarm = false;
  let hasFailed = false;
  return {
    /** share of all parts that is ready, in 0..1 */
    get share(): number {
      return share;
    },
    /** call at the end of a frame; true once the match may run */
    step(seconds: number): boolean {
      if (isWarm) return true;
      if (hasFailed) return false;
      try {
        const next = parts.reduce((sum, part) => sum + part(), 0) / parts.length;
        stalled = next > share ? 0 : stalled + seconds;
        share = next;
        if (stalled > PREPARE_STALL_SECONDS) {
          throw new Error(`preparation stuck at ${parts.map((part) => part().toFixed(2)).join(', ')}`);
        }
        if (share < 1) return false;
        warmUp();
      } catch (error) {
        hasFailed = true;
        throw error;
      }
      isWarm = true;
      return false;
    },
  };
}
