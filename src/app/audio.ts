const STORAGE_KEY = 'isMuted';

let isMuted = globalThis.localStorage?.getItem(STORAGE_KEY) === 'true';

/** every sound has to respect this */
export const isAudioMuted = (): boolean => isMuted;

export const toggleMute = (): void => {
  isMuted = !isMuted;
  globalThis.localStorage?.setItem(STORAGE_KEY, String(isMuted));
};
