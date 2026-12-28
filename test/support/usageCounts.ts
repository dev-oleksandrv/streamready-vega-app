import {
  createReportStore,
  createUsageCounts,
  hydrateReportStore,
  REPORT_STORAGE_KEY,
  type CountedStep,
  type UsageCounts,
  type UsageCountsDeps,
} from '~/modules/report';
import {createMemoryStorage} from '~/shared/lib/storage';

/** A TV outside the US. */
export const noUsageCounts: UsageCounts = {
  isUsTv: () => false,
  switchShown: () => {},
  count: () => {},
  setOn: () => {},
  setConsent: () => {},
  setMeasuring: () => {},
};

type Options = Parameters<UsageCountsDeps['createCounters']>[0];

/**
 * A stand-in for the counters: what is marked waits until `flush` saves and
 * sends it. Like the real ones, it does nothing while not allowed.
 */
export function createFakeCounters() {
  const marked: CountedStep[] = [];
  let options!: Options;
  let on = true;
  let queue: CountedStep[] = [];
  let flushing = Promise.resolve();
  const sendAll = async () => {
    await options.storage.setItem('queue', JSON.stringify(queue));
    for (const step of [...queue]) {
      const status = await options.send(step, new AbortController().signal);
      if (status !== 204) {
        return;
      }
      queue = queue.filter((other) => other !== step);
      await options.storage.setItem('queue', JSON.stringify(queue));
    }
  };
  const createCounters: UsageCountsDeps['createCounters'] = (given) => {
    options = given;
    return {
      mark: (step) => {
        if (options.allowed()) {
          marked.push(step);
          queue.push(step);
        }
      },
      setEnabled: (next) => {
        if (options.allowed()) {
          on = next;
          queue = on ? queue : [];
        }
      },
      // One after another: a second call must not send what is under way.
      flush: () => (flushing = flushing.then(sendAll)),
    };
  };
  return {
    createCounters,
    marked,
    isOn: () => on,
    waiting: () => queue,
    options: () => options,
  };
}

export interface TestCountsOptions extends Partial<UsageCountsDeps> {
  /** What the TV already has under `streamready.report`. */
  saved?: object;
}

/** The app's own layer over the fake counters, on a US TV unless told otherwise. */
export async function createTestUsageCounts({
  saved,
  ...over
}: TestCountsOptions = {}) {
  const storage =
    over.storage ??
    createMemoryStorage(
      saved
        ? {[REPORT_STORAGE_KEY]: JSON.stringify({state: saved, version: 1})}
        : {},
    );
  const store = over.store ?? createReportStore(storage);
  await hydrateReportStore(store);
  const counters = createFakeCounters();
  const sent: string[] = [];
  const counts = createUsageCounts({
    createCounters: counters.createCounters,
    store,
    storage,
    post: async (body) => {
      sent.push(body);
      return 204;
    },
    isUsTv: () => true,
    version: '1.5.0',
    test: true,
    now: Date.now,
    ...over,
  });
  return {counts, store, storage, counters, sent};
}
