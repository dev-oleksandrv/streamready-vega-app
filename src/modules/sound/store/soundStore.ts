import {createJSONStorage, persist} from 'zustand/middleware';
import {createStore} from 'zustand/vanilla';

import {createLogger} from '~/shared/lib/logger';
import type {KeyValueStorage} from '~/shared/lib/storage';

import {
  DEFAULT_SOUND,
  parseSoundSettings,
  type SoundSettings,
} from '../domain/sound';

export const SOUND_STORAGE_KEY = 'streamready.sound';

export interface SoundState extends SoundSettings {
  setEnabled: (enabled: boolean) => void;
}

const log = createLogger('sound');

export function createSoundStore(storage: KeyValueStorage) {
  return createStore<SoundState>()(
    persist(
      (set) => ({
        ...DEFAULT_SOUND,
        // Block body on purpose: persist's set returns the storage write promise.
        setEnabled: (enabled) => {
          set({enabled});
        },
      }),
      {
        name: SOUND_STORAGE_KEY,
        version: 1,
        storage: createJSONStorage(() => storage),
        partialize: ({enabled}) => ({enabled}),
        merge: (persistedState, current) => ({
          ...current,
          ...parseSoundSettings(persistedState),
        }),
        // zustand never rejects rehydrate(); read and parse errors arrive here.
        onRehydrateStorage: () => (_state, error) => {
          if (error) {
            log.warn('hydration failed', error);
          }
        },
        // Hydration runs explicitly from AppProviders, at launch.
        skipHydration: true,
      },
    ),
  );
}

export type SoundStore = ReturnType<typeof createSoundStore>;

/** Resolves even on bad data: sound then stays on. */
export async function hydrateSoundStore(store: SoundStore): Promise<void> {
  await store.persist.rehydrate();
}
