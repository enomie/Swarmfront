import { readStored, writeStored } from './storage';

const STORAGE_KEY = 'isMuted';

let isMuted = readStored(STORAGE_KEY) === 'true';

/** every sound has to respect this */
export const isAudioMuted = (): boolean => isMuted;

export const toggleMute = (): void => {
  isMuted = !isMuted;
  writeStored(STORAGE_KEY, String(isMuted));
};
