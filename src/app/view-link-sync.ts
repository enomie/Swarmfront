import type { Vector3 } from 'three/webgpu';
import type { Input } from './input';
import { applyView, formatViewLink, parseViewLink, type Viewer } from './view-link';

const WRITE_EVERY_MS = 500;

/** a viewer whose own place and look can be read back */
interface SeenViewer extends Viewer {
  input: Input;
  walker: Viewer['walker'] & { position: Vector3; heading: (yaw: number) => number };
}

/** Keeps the URL and the view alike, in both directions. */
export function syncViewLink({ input, walker, clock }: SeenViewer): void {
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
