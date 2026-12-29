import { Quaternion, Vector3 } from 'three/webgpu';
import { parseViewLink } from '../app/view-link';
import { createPlanetMaterial } from '../planet/material';
import { openYaw, startPlace } from '../planet/start-place';
import { createStreaming } from '../planet/streaming';
import { createBlastLog } from '../terrain/blasts';
import { Y_AXIS } from '../shared/up';

/** Where the match begins, and its ground: the workers build it while the renderer starts up. */
export function createGround() {
  const material = createPlanetMaterial();
  const blasts = createBlastLog();
  const streaming = createStreaming(material, blasts);
  // the address holds the view, as in the game, so the same sight can be opened again
  const link = parseViewLink(location.hash);
  const start = link ? new Vector3(link.x, link.y, link.z) : startPlace();
  const yaw = link ? link.yaw : openYaw(start);
  const frame = new Quaternion().setFromUnitVectors(Y_AXIS, start.clone().normalize());
  streaming.update(start.toArray(), new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).applyQuaternion(frame).toArray());
  return { material, blasts, streaming, link, start, yaw };
}

export type Ground = ReturnType<typeof createGround>;
