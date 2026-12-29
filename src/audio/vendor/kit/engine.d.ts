export type Point = [x: number, y: number, z: number];

export type SoundEntry =
  | { preset: string; note?: number; velocity?: number; seconds?: number; loop?: boolean }
  | { battle: `explosion-${'small' | 'medium' | 'big' | 'huge'}` }
  | { grunt: string; gender?: VoiceName; intensity?: number; pitch?: number; effect?: VoiceEffect };

/** A gender (the adult) or a character of speech-synthesis. */
export type VoiceName = `${'male' | 'female'}${'' | '-child' | '-young' | '-mature' | '-old'}`;

/** An effect of speech-synthesis; missing settings take their default. */
export type VoiceEffect = { name: 'radio' | 'helmet' | 'echo' | 'reverb'; [setting: string]: number | string };

export interface SoundInfo {
  seconds: number;
  /** start of each speech sound in seconds; only for voices */
  starts?: number[];
}

export interface Voice {
  setPosition(position: Point): void;
  /** changes a running sound, gliding; cheap enough for every frame */
  set(options: { volume?: number; speed?: number }): void;
  /** with seconds: fades out first */
  stop(seconds?: number): void;
}

export interface GameAudio {
  prepare(sounds: Record<string, SoundEntry>, onProgress?: (share: number) => void): Promise<void>;
  unlock(): void;
  /** Length and timing of a prepared sound, or null. */
  info(name: string): SoundInfo | null;
  setListener(position: Point, forward: Point, up?: Point): void;
  play(name: string, options?: { position?: Point; volume?: number; speed?: number; loop?: boolean; fade?: number }): Voice | null;
}

export function createGameAudio(options?: { isMuted?: () => boolean; near?: number; far?: number }): GameAudio;
