import {createJSONStorage, persist} from 'zustand/middleware';
import {createStore} from 'zustand/vanilla';

import {createLogger} from '~/shared/lib/logger';
import type {KeyValueStorage} from '~/shared/lib/storage';

import {
  addTest,
  NO_TESTS,
  parseDailyTests,
  type DailyTests,
} from '../domain/dailyLimit';

export const DAILY_TESTS_STORAGE_KEY = 'streamready.daily-tests';

export interface DailyTestsState extends DailyTests {
  /** Counts one test that reached a test server. */
  record: (now: number) => void;
}

const log = createLogger('daily-tests');

export function createDailyTestsStore(storage: KeyValueStorage) {
  return createStore<DailyTestsState>()(
    persist(
      (set, get) => ({
        ...NO_TESTS,
        // Block body on purpose: persist's set returns the storage write promise.
        record: (now) => {
          set(addTest(get(), now));
        },
      }),
      {
        name: DAILY_TESTS_STORAGE_KEY,
        version: 1,
        storage: createJSONStorage(() => storage),
        partialize: ({day, count}) => ({day, count}),
        merge: (persistedState, current) => ({
          ...current,
          ...parseDailyTests(persistedState),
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

export type DailyTestsStore = ReturnType<typeof createDailyTestsStore>;

/** Resolves even on bad data: the count then starts from zero. */
export async function hydrateDailyTestsStore(
  store: DailyTestsStore,
): Promise<void> {
  await store.persist.rehydrate();
}
