/** One file each in assets/sounds/, made by scripts/sounds.mjs. */
export type SoundName = 'start' | 'done' | 'error';

/** A sound loaded ahead of its moment. Once replaced or closed, it does nothing. */
export interface LoadedSound {
  /** Once. Silent if loading hasn't finished: a late sound would be cut short. */
  play(): void;
  /** Drops a sound that wasn't needed; one that is already playing goes on. */
  close(): void;
}

/**
 * Plays one short sound at a time. No call throws or waits for sound: a
 * device that can't play leaves the app silent.
 */
export interface SoundPlayer {
  /** Opens and plays. Replaces the sound that is loaded or still playing, if any. */
  play(name: SoundName): void;
  /** Opens without a sound and stays open, ready to play in an instant. */
  load(name: SoundName): LoadedSound;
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
