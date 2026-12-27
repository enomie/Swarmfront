export type Point = [x: number, y: number, z: number];

export type SoundEntry =
  | { preset: string; note?: number; velocity?: number; seconds?: number; loop?: boolean }
  | { battle: `explosion-${'small' | 'medium' | 'big' | 'huge'}` }
  | { grunt: string; gender?: 'male' | 'female'; intensity?: number; pitch?: number };

export interface Voice {
  setPosition(position: Point): void;
  /** with seconds: fades out first */
  stop(seconds?: number): void;
}

export interface GameAudio {
  prepare(sounds: Record<string, SoundEntry>, onProgress?: (share: number) => void): Promise<void>;
  unlock(): void;
  setListener(position: Point, forward: Point, up?: Point): void;
  play(name: string, options?: { position?: Point; volume?: number; speed?: number; loop?: boolean; fade?: number }): Voice | null;
}

export function createGameAudio(options?: { isMuted?: () => boolean; near?: number; far?: number }): GameAudio;
