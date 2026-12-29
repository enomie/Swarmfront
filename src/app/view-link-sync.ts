import type { Vector3 } from 'three/webgpu';
import type { Input } from './input';
import { applyView, formatViewLink, parseViewLink } from './view-link';

const WRITE_EVERY_MS = 500;

interface Viewer {
  input: Input;
  walker: { position: Vector3; teleport: (x: number, y: number, z: number) => void; heading: (yaw: number) => number };
  /** where the world has day and night */
  clock?: { timeOfDay: number };
}

/** Keeps the URL and the view alike, in both directions. */
export function syncViewLink({ input, walker, clock }: Viewer): void {
  // the view the page was opened with is already where the match begins
  window.addEventListener('hashchange', () => {
    const view = parseViewLink(location.hash);
    if (view) applyView({ input, walker, clock }, view);
  });
  // replacing the entry neither fills the history nor fires hashchange
  setInterval(() => {
    const { x, y, z } = walker.position;
    const link = formatViewLink({ x, y, z, yaw: walker.heading(input.look.yaw), pitch: input.look.pitch, timeOfDay: clock?.timeOfDay });
    if (link !== location.hash) history.replaceState(null, '', link);
  }, WRITE_EVERY_MS);
}
