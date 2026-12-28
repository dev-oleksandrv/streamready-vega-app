import {I18nManager} from '@amazon-devices/react-native-kepler';

import {
  connectUsageCounts,
  createAppUsageCounts,
} from '~/app/providers/usageCounts';
import {
  COUNTS_STORAGE_KEY,
  createReportStore,
  type CountedStep,
} from '~/modules/report';
import {createSessionStore} from '~/modules/speedtest';
import {createMemoryStorage} from '~/shared/lib/storage';
import {createTestConsentStore} from '../../support/consent';
import {createFakeEngine} from '../../support/fakeEngine';

// The bundled counters as they ship; only the time zone and fetch are fakes.
const settle = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise<void>((resolve) => setImmediate(() => resolve()));
  }
};

const realFetch = globalThis.fetch;
const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue({status: 204});
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

async function setup(zone: unknown) {
  (I18nManager as {getSystemTimezone: () => unknown}).getSystemTimezone = () =>
    zone;
  const storage = createMemoryStorage();
  const consent = await createTestConsentStore('accepted');
  const fake = createFakeEngine();
  const session = createSessionStore({createEngine: fake.createEngine});
  const counts = createAppUsageCounts(createReportStore(storage), storage);
  connectUsageCounts({counts, consent, session});
  counts.switchShown();
  await settle();
  const sent = () =>
    fetchMock.mock.calls.map(
      ([, init]) => JSON.parse((init as {body: string}).body) as object,
    );
  return {counts, storage, consent, session, sent};
}

it('sends the three steps, each once, with nothing about the TV', async () => {
  const {counts, sent} = await setup('America/Chicago');
  expect(counts.isUsTv()).toBe(true);
  expect(sent()).toEqual([]);
  const steps: CountedStep[] = [
    'report_seen',
    'report_seen',
    'report_example',
    'report_interested',
  ];
  for (const step of steps) {
    counts.count(step);
    await settle();
  }
  const day = expect.stringMatching(/^\d{4}-\d\d-\d\d$/) as unknown;
  const version = expect.stringMatching(/^\d+\.\d+\.\d+$/) as unknown;
  expect(sent()).toEqual(
    ['report_seen', 'report_example', 'report_interested'].map((event) => ({
      app: 'streamready',
      version,
      event,
      day,
      week: day,
      start: version,
      early: true,
      // Every build but the store's.
      test: true,
    })),
  );
});

it.each(['Europe/Warsaw', 'America/Toronto', '', undefined])(
  'time zone %p: nothing is kept or sent',
  async (zone) => {
    const {counts, storage, sent} = await setup(zone);
    counts.count('report_seen');
    await settle();
    expect(counts.isUsTv()).toBe(false);
    expect(sent()).toEqual([]);
    expect(await storage.getItem(COUNTS_STORAGE_KEY)).toBeNull();
  },
);

it('a starting test stops the request; the step waits for the next launch', async () => {
  fetchMock.mockReturnValue(new Promise(() => {}));
  const {counts, storage, session} = await setup('America/New_York');
  counts.count('report_seen');
  await settle();
  const {signal} = fetchMock.mock.calls[0][1] as {signal: AbortSignal};
  expect(signal.aborted).toBe(false);
  session.getState().start();
  expect(signal.aborted).toBe(true);
  session.getState().stop();
  await settle();
  expect(await storage.getItem(COUNTS_STORAGE_KEY)).toContain(
    '"event":"report_seen"',
  );
});

it('withdrawing consent erases what waits and sends nothing more', async () => {
  fetchMock.mockResolvedValue({status: 503});
  const {counts, storage, consent} = await setup('America/New_York');
  counts.count('report_seen');
  await settle();
  consent.getState().withdraw();
  counts.count('report_example');
  await settle();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(await storage.getItem(COUNTS_STORAGE_KEY)).toBeNull();
});
