/** One file each in assets/sounds/, made by scripts/sounds.mjs. */
export type SoundName = 'start' | 'done' | 'error';

/**
 * Plays one short sound at a time. No call throws or waits for sound: a
 * device that can't play leaves the app silent.
 */
export interface SoundPlayer {
  /**
   * Opens and closes the audio system once, without a sound: the first opening
   * is slow, and the first `start` would come too late to be heard.
   */
  prepare(): void;
  /** Replaces the sound that is still playing, if any. */
  play(name: SoundName): void;
  /** Silence, with nothing left open in the audio system when it returns. */
  close(): void;
}

export interface SoundSettings {
  enabled: boolean;
}

export const DEFAULT_SOUND: SoundSettings = {enabled: true};

/** Reads saved data; anything but a clear choice means the default. */
export function parseSoundSettings(data: unknown): SoundSettings {
  if (typeof data === 'object' && data !== null && 'enabled' in data) {
    const {enabled} = data;
    if (typeof enabled === 'boolean') {
      return {enabled};
    }
  }
  return DEFAULT_SOUND;
}
