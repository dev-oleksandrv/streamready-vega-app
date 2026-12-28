import {createLogger} from '~/shared/lib/logger';
import type {KeyValueStorage} from '~/shared/lib/storage';

import type {CountedStep} from '../domain/report';
import type {ReportStore} from '../store/reportStore';
import type {Counters, Options} from './streamready';

export interface UsageCountsDeps {
  /** The bundled counters (./streamready); this app never reads their `enabled`. */
  createCounters: (options: Options) => Omit<Counters, 'enabled'>;
  store: ReportStore;
  storage: KeyValueStorage;
  post: Options['send'];
  /** Compared on the TV, never saved or sent. */
  isUsTv: () => boolean;
  version: string;
  test: boolean;
  now: () => number;
}

/** No call throws or waits: the app works the same without the counts. */
export interface UsageCounts {
  isUsTv(): boolean;
  /** Home is on screen with the switch. Nothing is counted before that. */
  switchShown(): void;
  /** Counts a step the first time it happens. */
  count(step: CountedStep): void;
  /** The switch. Off deletes what still waits. */
  setOn(on: boolean): void;
  /** Taking the consent back deletes what still waits. */
  setConsent(given: boolean): void;
  /** While a speed test runs, nothing is saved, sent or left on its way. */
  setMeasuring(measuring: boolean): void;
}

export const COUNTS_STORAGE_KEY = 'streamready.counts';

const log = createLogger('counts');

function safely<T>(call: () => T, otherwise: T): T {
  try {
    return call();
  } catch (error) {
    log.warn('failed', error);
    return otherwise;
  }
}

export function createUsageCounts({
  createCounters,
  store,
  storage,
  post,
  isUsTv,
  version,
  test,
  now,
}: UsageCountsDeps): UsageCounts {
  let consented = false;
  let switchSeen = false;
  let measuring = false;
  let stopped = false;
  let abortRequest: (() => void) | undefined;
  let waiting: (() => void)[] = [];

  const inUs = () => safely(isUsTv, false);
  const allowed = () =>
    consented && switchSeen && store.getState().countsOn && inUs();
  const testOver = () =>
    new Promise<void>((resolve) => {
      if (measuring) {
        waiting.push(resolve);
      } else {
        resolve();
      }
    });

  const send: Options['send'] = (body, signal) => {
    if (measuring || !allowed()) {
      return Promise.resolve(0);
    }
    const request = new AbortController();
    const abort = () => request.abort();
    signal.addEventListener('abort', abort);
    // Answers at once, even if `post` ignores the signal.
    const aborted = new Promise<number>((resolve) => {
      abortRequest = () => {
        abort();
        resolve(0);
      };
    });
    return Promise.race([post(body, request.signal), aborted]).finally(() => {
      signal.removeEventListener('abort', abort);
      abortRequest = undefined;
    });
  };

  const counters = safely<Omit<Counters, 'enabled'> | undefined>(
    () =>
      createCounters({
        version,
        test,
        storage: {
          getItem: () => storage.getItem(COUNTS_STORAGE_KEY),
          setItem: async (_key, value) => {
            await testOver();
            // Stopped meanwhile: the record is deleted and must stay so.
            if (!allowed()) {
              throw new Error('counting has stopped');
            }
            await storage.setItem(COUNTS_STORAGE_KEY, value);
          },
        },
        send,
        now,
        allowed,
        // Installations from before the counts are counted as well.
        isFresh: () => true,
      }),
    undefined,
  );

  const flush = () => {
    if (!measuring && allowed()) {
      safely(() => counters?.flush(), undefined)?.catch((error) =>
        log.warn('flush failed', error),
      );
    }
  };

  /** Call it while counting is still allowed: only then do the counters react. */
  const stop = () => {
    stopped = true;
    safely(() => counters?.setEnabled(false), undefined);
    abortRequest?.();
  };
  // By hand: the counters save later, when they are no longer allowed to.
  const erase = () => {
    storage.removeItem(COUNTS_STORAGE_KEY);
  };
  const resume = () => {
    if (stopped && allowed()) {
      stopped = false;
      safely(() => counters?.setEnabled(true), undefined);
    }
  };

  return {
    isUsTv: inUs,
    switchShown: () => {
      switchSeen = true;
      resume();
      flush();
    },
    count: (step) => {
      if (measuring || !allowed()) {
        return;
      }
      const {counted, addCounted} = store.getState();
      if (!counted.includes(step)) {
        addCounted(step);
        safely(() => counters?.mark(step), undefined);
      }
      flush();
    },
    setOn: (on) => {
      if (!on) {
        stop();
      }
      store.getState().setCountsOn(on);
      if (on) {
        resume();
      } else {
        erase();
      }
    },
    setConsent: (given) => {
      if (given === consented) {
        return;
      }
      if (!given) {
        stop();
      }
      consented = given;
      if (given) {
        resume();
      } else {
        erase();
      }
    },
    setMeasuring: (next) => {
      measuring = next;
      if (next) {
        abortRequest?.();
        return;
      }
      waiting.forEach((resolve) => resolve());
      waiting = [];
    },
  };
}
