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

/** Writes every call to `log`: a sound's name, or 'close'. */
export function createFakeSoundPlayer(log: string[] = []) {
  const player: SoundPlayer = {
    play: jest.fn((name: SoundName) => {
      log.push(name);
    }),
    close: jest.fn(() => {
      log.push('close');
    }),
  };
  return {player, log};
}
