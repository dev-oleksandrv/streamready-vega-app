import {COUNTS_STORAGE_KEY} from '~/modules/report';
import {createTestUsageCounts} from '../../../support/usageCounts';

const settle = () =>
  new Promise<void>((resolve) => setImmediate(() => resolve()));

/** Consent given and Home seen, as before any result. */
async function ready(options?: Parameters<typeof createTestUsageCounts>[0]) {
  const all = await createTestUsageCounts(options);
  all.counts.setConsent(true);
  all.counts.switchShown();
  await settle();
  return all;
}

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it('counts each step once, also after a restart', async () => {
  const first = await ready();
  first.counts.count('report_seen');
  first.counts.count('report_seen');
  await settle();
  expect(first.sent).toEqual(['report_seen']);

  const second = await ready({storage: first.storage});
  second.counts.count('report_seen');
  second.counts.count('report_example');
  await settle();
  expect(second.sent).toEqual(['report_example']);
});

it('tells the counters what they need', async () => {
  const {counters} = await ready();
  expect(counters.options()).toMatchObject({
    version: '1.5.0',
    test: true,
  });
  // Updates from a version without counts are counted too.
  expect(counters.options().isFresh()).toBe(true);
});

it.each([
  ['without consent', {}, false, true],
  ['before Home was seen', {}, true, false],
  ['outside the US', {isUsTv: () => false}, true, true],
  ['with the switch off', {saved: {countsOn: false}}, true, true],
])('nothing is kept or sent %s', async (_name, options, consent, seen) => {
  const {counts, counters, sent, storage, store} = await createTestUsageCounts(
    options,
  );
  if (consent) {
    counts.setConsent(true);
  }
  if (seen) {
    counts.switchShown();
  }
  counts.count('report_seen');
  await settle();
  expect(counters.marked).toEqual([]);
  expect(sent).toEqual([]);
  expect(store.getState().counted).toEqual([]);
  expect(await storage.getItem(COUNTS_STORAGE_KEY)).toBeNull();
});

describe('stopping', () => {
  const stop = {
    'the switch goes off': (c: Awaited<ReturnType<typeof ready>>) =>
      c.counts.setOn(false),
    'the consent is taken back': (c: Awaited<ReturnType<typeof ready>>) =>
      c.counts.setConsent(false),
  };

  it.each(Object.entries(stop))(
    'when %s, what waits is erased and the request is stopped',
    async (_name, act) => {
      let signal!: AbortSignal;
      const all = await ready({
        post: (_body, given) => {
          signal = given;
          return new Promise(() => {});
        },
      });
      all.counts.count('report_seen');
      await settle();
      expect(await all.storage.getItem(COUNTS_STORAGE_KEY)).toContain(
        'report_seen',
      );
      act(all);
      await settle();
      expect(signal.aborted).toBe(true);
      expect(all.counters.isOn()).toBe(false);
      expect(all.counters.waiting()).toEqual([]);
      expect(await all.storage.getItem(COUNTS_STORAGE_KEY)).toBeNull();
    },
  );

  it('counts again once it is back on, but no step twice', async () => {
    const {counts, counters, sent} = await ready();
    counts.count('report_seen');
    counts.setOn(false);
    counts.count('report_example');
    counts.setOn(true);
    expect(counters.isOn()).toBe(true);
    counts.count('report_seen');
    counts.count('report_interested');
    await settle();
    expect(counters.marked).toEqual(['report_seen', 'report_interested']);
    expect(sent).toContain('report_interested');
  });
});

describe('a speed test', () => {
  it('stops the request under way and lets nothing start or be saved', async () => {
    const post = jest.fn(
      (_body: string, _signal: AbortSignal) => new Promise<number>(() => {}),
    );
    const {counts, storage} = await ready({post});
    counts.count('report_seen');
    await settle();
    const write = jest.spyOn(storage, 'setItem');
    counts.setMeasuring(true);
    expect(post.mock.calls[0][1].aborted).toBe(true);
    counts.switchShown();
    counts.count('report_example');
    await settle();
    expect(post).toHaveBeenCalledTimes(1);
    expect(write).not.toHaveBeenCalled();
  });

  it('makes a save wait for its end', async () => {
    let answer!: (status: number) => void;
    const {counts, counters, storage} = await ready({
      post: () => new Promise((resolve) => (answer = resolve)),
    });
    counts.count('report_seen');
    await settle();
    // The answer and the start of the test in the same moment.
    answer(204);
    counts.setMeasuring(true);
    const write = jest.spyOn(storage, 'setItem');
    await settle();
    expect(write).not.toHaveBeenCalled();
    counts.setMeasuring(false);
    await settle();
    expect(write).toHaveBeenCalledTimes(1);
    expect(counters.waiting()).toEqual([]);
  });
});

it.each([
  [
    'cannot be created',
    () => {
      throw new Error('broken');
    },
  ],
  [
    'fail at every call',
    () => {
      const fail = () => {
        throw new Error('broken');
      };
      return {mark: fail, setEnabled: fail, flush: fail};
    },
  ],
  [
    'cannot save',
    () => ({
      mark: () => {},
      setEnabled: () => {},
      flush: () => Promise.reject(new Error('disk')),
    }),
  ],
])('does not throw when the counters %s', async (_name, createCounters) => {
  const {counts} = await ready({createCounters});
  counts.count('report_seen');
  counts.setOn(false);
  counts.setOn(true);
  counts.setConsent(false);
  await settle();
});

it('a TV that cannot tell its time zone is not in the US', async () => {
  const {counts} = await ready({
    isUsTv: () => {
      throw new Error('no module');
    },
  });
  expect(counts.isUsTv()).toBe(false);
});
