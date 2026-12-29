import type { PerspectiveCamera } from 'three/webgpu';
import { Vector3 } from 'three/webgpu';
import { isAudioMuted } from '../app/audio';
import { SOUNDS } from './sounds';
import { createGameAudio, type Voice } from './vendor/kit/engine.js';

/** The shared audio base, tied to this game: mute switch, sound list and the camera as ears. */
export function createAudio() {
  const audio = createGameAudio({ isMuted: isAudioMuted });
  /** the share of each list that is rendered */
  const shares: number[] = [];
  let failure: unknown;
  const prepare: typeof audio.prepare = (sounds) => {
    const at = shares.push(0) - 1;
    return audio.prepare(sounds, (share) => (shares[at] = share)).catch((error: unknown) => {
      failure = error;
      throw error;
    });
  };
  prepare(SOUNDS).catch((error: unknown) => console.warn('[audio]', error));

  // browsers allow audio only after a user gesture
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => audio.unlock());

  const forward = new Vector3(), up = new Vector3();
  return {
    ...audio,
    prepare,
    /** share of all sounds and voices asked for that is ready, in 0..1; throws if rendering them failed */
    prepared(): number {
      if (failure) throw failure;
      return shares.reduce((sum, share) => sum + share, 0) / shares.length;
    },
    /** a sound where it arises in the world; speed varies it, so that repeats do not sound alike */
    playAt(name: string, at: Vector3, options: { volume?: number; loop?: boolean; speed?: number } = {}): Voice | null {
      const speed = options.loop ? 1 : (options.speed ?? 1) * (0.92 + Math.random() * 0.16);
      return audio.play(name, { ...options, speed, position: at.toArray() });
    },
    follow(camera: PerspectiveCamera): void {
      camera.getWorldDirection(forward);
      up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      audio.setListener(camera.position.toArray(), forward.toArray(), up.toArray());
    },
  };
}

export type Audio = ReturnType<typeof createAudio>;
