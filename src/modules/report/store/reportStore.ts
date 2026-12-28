import {createJSONStorage, persist} from 'zustand/middleware';
import {createStore} from 'zustand/vanilla';

import {createLogger} from '~/shared/lib/logger';
import type {KeyValueStorage} from '~/shared/lib/storage';

import {
  DEFAULT_REPORT,
  parseReportSettings,
  type CountedStep,
  type ReportAnswer,
  type ReportSettings,
} from '../domain/report';

export const REPORT_STORAGE_KEY = 'streamready.report';

export interface ReportState extends ReportSettings {
  /** The first answer stays. */
  setAnswer: (answer: ReportAnswer) => void;
  /** Only the choice; UsageCounts.setOn also stops or resumes the counting. */
  setCountsOn: (countsOn: boolean) => void;
  addCounted: (step: CountedStep) => void;
}

const log = createLogger('report');

export function createReportStore(storage: KeyValueStorage) {
  return createStore<ReportState>()(
    persist(
      (set, get) => ({
        ...DEFAULT_REPORT,
        // Block bodies on purpose: persist's set returns the storage write promise.
        setAnswer: (answer) => {
          if (get().answer === undefined) {
            set({answer});
          }
        },
        setCountsOn: (countsOn) => {
          set({countsOn});
        },
        addCounted: (step) => {
          set({counted: [...get().counted, step]});
        },
      }),
      {
        name: REPORT_STORAGE_KEY,
        version: 1,
        storage: createJSONStorage(() => storage),
        partialize: ({answer, countsOn, counted}) => ({
          answer,
          countsOn,
          counted,
        }),
        merge: (persistedState, current) => ({
          ...current,
          ...parseReportSettings(persistedState),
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

export type ReportStore = ReturnType<typeof createReportStore>;

/** Resolves even on bad data. */
export async function hydrateReportStore(store: ReportStore): Promise<void> {
  await store.persist.rehydrate();
}
