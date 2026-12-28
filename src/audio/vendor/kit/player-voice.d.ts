import type { GameAudio, VoiceEffect, VoiceName } from './engine.js';

export type VoiceEvent = 'jump' | 'land' | 'landHard';

export interface PlayerVoice {
  prepare(): Promise<void>;
  setVoice(voice: VoiceName): Promise<void>;
  say(event: VoiceEvent): boolean;
}

export function createPlayerVoice(
  audio: Pick<GameAudio, 'prepare' | 'play' | 'info'>,
  options: { grunts: Record<VoiceEvent, readonly string[]>; voice?: VoiceName; effect?: VoiceEffect; volume?: number },
): PlayerVoice;
