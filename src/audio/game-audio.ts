import type { PerspectiveCamera } from 'three/webgpu';
import { Vector3 } from 'three/webgpu';
import { isAudioMuted } from '../app/audio';
import { SOUNDS } from './sounds';
import { createGameAudio } from './vendor/kit/engine.js';

/** The shared audio base, tied to this game: mute switch, sound list and the camera as ears. */
export function createAudio() {
  const audio = createGameAudio({ isMuted: isAudioMuted });
  audio.prepare(SOUNDS).catch((error: unknown) => console.warn('[audio]', error));

  // browsers allow audio only after a user gesture
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => audio.unlock());

  const forward = new Vector3(), up = new Vector3();
  return {
    ...audio,
    follow(camera: PerspectiveCamera): void {
      camera.getWorldDirection(forward);
      up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      audio.setListener(camera.position.toArray(), forward.toArray(), up.toArray());
    },
  };
}
