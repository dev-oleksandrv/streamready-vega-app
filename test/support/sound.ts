/* eslint-env jest */
import {
  createSoundStore,
  hydrateSoundStore,
  SOUND_STORAGE_KEY,
  type SoundName,
  type SoundPlayer,
} from '~/modules/sound';
import {createMemoryStorage} from '~/shared/lib/storage';

/** Hydrated, like the store production passes to the tree. */
export async function createTestSoundStore(enabled = true) {
  const store = createSoundStore(
    createMemoryStorage({
      [SOUND_STORAGE_KEY]: JSON.stringify({state: {enabled}, version: 1}),
    }),
  );
  await hydrateSoundStore(store);
  return store;
}

/**
 * Writes every sound's name, 'load', 'play loaded' and 'close' to `log`.
 * `ready: false`: a loaded sound never gets ready, so its play() is silent.
 */
export function createFakeSoundPlayer(log: string[] = [], {ready = true} = {}) {
  let loaded: symbol | null = null;
  const close = () => {
    loaded = null;
    log.push('close');
  };
  const player: SoundPlayer = {
    play: (name: SoundName) => {
      loaded = null;
      log.push(name);
    },
    load: (name: SoundName) => {
      const id = Symbol(name);
      loaded = id;
      log.push(`load ${name}`);
      return {
        play: () => {
          if (loaded === id && ready) {
            loaded = null;
            log.push(`play loaded ${name}`);
          }
        },
        close: () => {
          if (loaded === id) {
            close();
          }
        },
      };
    },
    close,
  };
  return {player, log};
}
