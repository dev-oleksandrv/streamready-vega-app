import type {AudioPlayer} from '@amazon-devices/react-native-w3cmedia';

import {createLogger} from '~/shared/lib/logger';

import type {SoundName, SoundPlayer} from '../domain/sound';

/** The slice of the media library the player uses. */
export interface MediaLibrary {
  createPlayer: () => MediaPlayerLike;
}

export type MediaPlayerLike = Pick<
  AudioPlayer,
  'addEventListener' | 'deinitializeSync' | 'initialize' | 'play' | 'src'
>;

/** Longer than any sound with its loading: a lost `ended` must not leave a player open. */
export const MAX_OPEN_MS = 3_000;
/**
 * close() blocks the JS thread for at most this long. Usually it takes tens of
 * milliseconds; giving up earlier could leave the player open in a measurement.
 */
const CLOSE_TIMEOUT_MS = 1_000;

const log = createLogger('sound');

/**
 * `require` on demand, not an import: a device whose media library fails to
 * load then only loses the sounds.
 */
function loadMediaLibrary(): MediaLibrary {
  const {
    AudioPlayer: Player,
    AudioContentType,
    AudioUsageType,
  } = require('@amazon-devices/react-native-w3cmedia') as typeof import('@amazon-devices/react-native-w3cmedia');
  const {MediaPlayer} =
    require('@amazon-devices/react-native-w3cmedia/dist/MediaPlayer') as typeof import('@amazon-devices/react-native-w3cmedia/dist/MediaPlayer');
  // Otherwise the first player connects to the media keys and Alexa. The app
  // doesn't declare that service, and waiting for it freezes the app for a second.
  MediaPlayer.isPlayerSessionEnabled = false;
  return {
    createPlayer: () =>
      new Player(
        AudioContentType.CONTENT_TYPE_SONIFICATION,
        // Not USAGE_MEDIA: the system fades that in over 150 ms.
        AudioUsageType.USAGE_NOTIFICATION,
      ),
  };
}

interface OpenPlayer {
  player: MediaPlayerLike;
  state: 'loading' | 'ready' | 'playing';
  timer?: ReturnType<typeof setTimeout>;
}

/** A new player for every sound, and never more than one open (ADR 0017). */
export function createVegaSoundPlayer(
  load: () => MediaLibrary = loadMediaLibrary,
): SoundPlayer {
  let library: MediaLibrary | null = null;
  let current: OpenPlayer | null = null;

  const close = () => {
    if (!current) {
      return;
    }
    const {player, timer} = current;
    current = null;
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    try {
      player.deinitializeSync(CLOSE_TIMEOUT_MS);
    } catch (error) {
      log.warn('close failed', error);
    }
  };

  const closeIfCurrent = (opened: OpenPlayer) => {
    if (current === opened) {
      close();
    }
  };

  const fail = (opened: OpenPlayer, error: unknown) => {
    // Closing early also rejects initialize(); that is not a failure.
    if (current === opened) {
      log.warn('playback failed', error);
      close();
    }
  };

  const closeInTime = (opened: OpenPlayer) => {
    opened.timer = setTimeout(() => closeIfCurrent(opened), MAX_OPEN_MS);
  };

  const start = async (opened: OpenPlayer) => {
    opened.state = 'playing';
    try {
      await opened.player.play();
    } catch (error) {
      fail(opened, error);
    }
  };

  const open = (
    name: SoundName,
    onReady?: (opened: OpenPlayer) => void,
  ): OpenPlayer | null => {
    close();
    try {
      library ??= load();
      const player = library.createPlayer();
      const opened: OpenPlayer = {player, state: 'loading'};
      current = opened;
      player.addEventListener('canplay', () => {
        if (current === opened && opened.state === 'loading') {
          opened.state = 'ready';
          onReady?.(opened);
        }
      });
      player.addEventListener('ended', () => closeIfCurrent(opened));
      player.addEventListener('error', () => fail(opened, 'error event'));
      player
        .initialize()
        .then(() => {
          if (current === opened) {
            player.src = `/pkg/assets/sounds/${name}.flac`;
          }
        })
        .catch((error: unknown) => fail(opened, error));
      return opened;
    } catch (error) {
      log.warn('player unavailable', error);
      close();
      return null;
    }
  };

  return {
    play: (name) => {
      const opened = open(name, start);
      if (opened) {
        closeInTime(opened);
      }
    },
    load: (name) => {
      const opened = open(name);
      return {
        play: () => {
          if (opened && current === opened && opened.state === 'ready') {
            closeInTime(opened);
            start(opened);
          }
        },
        close: () => {
          if (opened && opened.state !== 'playing') {
            closeIfCurrent(opened);
          }
        },
      };
    },
    close,
  };
}
