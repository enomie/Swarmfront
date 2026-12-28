import type { PerspectiveCamera, Vector3 } from 'three/webgpu';
import type { Input } from './input';
import { formatViewLink, parseViewLink } from './view-link';

const WRITE_EVERY_MS = 500;

interface Viewer {
  input: Input;
  camera: PerspectiveCamera;
  walker: { position: Vector3; teleport: (x: number, y: number, z: number) => void; heading: (yaw: number) => number };
  isFlying: () => boolean;
  setFlying: (isFlying: boolean) => void;
  /** where the world has day and night */
  clock?: { timeOfDay: number };
}

/** Keeps the URL and the view alike, in both directions. */
export function syncViewLink({ input, camera, walker, isFlying, setFlying, clock }: Viewer): void {
  const open = (): void => {
    const view = parseViewLink(location.hash);
    if (!view) return;
    setFlying(view.isFlying);
    input.look.yaw = view.yaw;
    input.look.pitch = view.pitch;
    if (clock && view.timeOfDay !== undefined) clock.timeOfDay = view.timeOfDay;
    if (view.isFlying) camera.position.set(view.x, view.y, view.z);
    else walker.teleport(view.x, view.y, view.z);
  };
  open();
  window.addEventListener('hashchange', open);
  // replacing the entry neither fills the history nor fires hashchange
  setInterval(() => {
    const { x, y, z } = isFlying() ? camera.position : walker.position;
    const link = formatViewLink({ x, y, z, yaw: isFlying() ? input.look.yaw : walker.heading(input.look.yaw), pitch: input.look.pitch, isFlying: isFlying(), timeOfDay: clock?.timeOfDay });
    if (link !== location.hash) history.replaceState(null, '', link);
  }, WRITE_EVERY_MS);
}
