import { clamp } from '../shared/math';

/** Pose of the view model during a reload; all values are 0 at rest. */
interface ReloadPose {
  /** rifle turned towards the free hand */
  tilt: number;
  /** left hand on its way from the handguard to the magazine */
  grab: number;
  /** hand and magazine on their way out of sight */
  away: number;
  /** short kick when the magazine locks in */
  jolt: number;
  /** false while the hand still carries the empty magazine */
  isFresh: boolean;
}

/** share of the reload between `from` and `to`, shaped by `ease` */
const span = (at: number, from: number, to: number, ease: (k: number) => number): number =>
  ease(clamp((at - from) / (to - from), 0, 1));

const snap = (k: number): number => 1 - (1 - k) ** 3;
const pull = (k: number): number => k ** 3;
const soft = (k: number): number => k * k * (3 - 2 * k);

interface ReloadCue {
  at: number;
  sound: 'reloadRustle' | 'reloadScrape' | 'reloadClick' | 'reloadClack';
  volume: number;
  speed: number;
}

/** what the movements of `reloadPose` make heard, at their place in the reload */
const CUES: ReloadCue[] = [
  { at: 0, sound: 'reloadRustle', volume: 0.45, speed: 1 },
  { at: 0.22, sound: 'reloadScrape', volume: 0.5, speed: 0.9 },
  { at: 0.6, sound: 'reloadScrape', volume: 0.4, speed: 1.15 },
  { at: 0.74, sound: 'reloadClick', volume: 0.5, speed: 1 },
  { at: 0.77, sound: 'reloadClack', volume: 0.7, speed: 1 },
  { at: 0.86, sound: 'reloadRustle', volume: 0.35, speed: 1.15 },
];

/** The sounds passed after `from` up to `to`; start with a negative `from` to hear the first. */
export const reloadCues = (from: number, to: number): ReloadCue[] => CUES.filter((cue) => cue.at > from && cue.at <= to);

/** `at` runs from 0 to 1. Uneven on purpose: quick moves with short stops between them. */
export function reloadPose(at: number): ReloadPose {
  // nearly at the magazine well, a short aim, then slammed home
  const approach = span(at, 0.52, 0.66, snap) * 0.82;
  const slam = span(at, 0.73, 0.77, pull) * 0.18;
  const hit = span(at, 0.77, 0.79, snap) - span(at, 0.79, 0.88, soft);
  return {
    tilt: span(at, 0, 0.1, snap) - span(at, 0.86, 1, soft),
    grab: span(at, 0.07, 0.17, soft) - span(at, 0.82, 0.95, soft),
    away: span(at, 0.22, 0.36, pull) - approach - slam,
    jolt: hit,
    isFresh: at === 0 || at >= 0.45,
  };
}
