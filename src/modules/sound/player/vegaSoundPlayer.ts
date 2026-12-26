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

/** A new player for every sound, open only while that sound loads and plays (ADR 0017). */
export function createVegaSoundPlayer(
  load: () => MediaLibrary = loadMediaLibrary,
): SoundPlayer {
  let library: MediaLibrary | null = null;
  let current: {
    player: MediaPlayerLike;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;

  const close = () => {
    if (!current) {
      return;
    }
    const {player, timer} = current;
    current = null;
    clearTimeout(timer);
    try {
      player.deinitializeSync(CLOSE_TIMEOUT_MS);
    } catch (error) {
      log.warn('close failed', error);
    }
  };

  const open = (
    name: SoundName,
    onReady: (player: MediaPlayerLike) => Promise<void> | undefined,
  ) => {
    close();
    try {
      library ??= load();
      const player = library.createPlayer();
      const isCurrent = () => current?.player === player;
      const end = () => {
        if (isCurrent()) {
          close();
        }
      };
      const fail = (error: unknown) => {
        // Closing early also rejects initialize(); that is not a failure.
        if (isCurrent()) {
          log.warn('playback failed', name, error);
          close();
        }
      };
      current = {player, timer: setTimeout(end, MAX_OPEN_MS)};
      player.addEventListener('canplay', () => {
        if (isCurrent()) {
          onReady(player)?.catch(fail);
        }
      });
      player.addEventListener('ended', end);
      player.addEventListener('error', () => fail('error event'));
      player
        .initialize()
        .then(() => {
          if (isCurrent()) {
            player.src = `/pkg/assets/sounds/${name}.flac`;
          }
        })
        .catch(fail);
    } catch (error) {
      log.warn('player unavailable', error);
      close();
    }
  };

  return {
    prepare: () => {
      if (!library) {
        open('start', () => {
          close();
          return undefined;
        });
      }
    },
    play: (name) => open(name, (player) => player.play()),
    close,
  };
}
