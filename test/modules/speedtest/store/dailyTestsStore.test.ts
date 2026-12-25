import {
  createDailyTestsStore,
  DAILY_TESTS_STORAGE_KEY,
  hydrateDailyTestsStore,
} from '~/modules/speedtest';
import {createMemoryStorage, createMmkvStorage} from '~/shared/lib/storage';

const NOW = new Date(2026, 11, 25, 20).getTime();

async function hydrated(storage = createMemoryStorage()) {
  const store = createDailyTestsStore(storage);
  await hydrateDailyTestsStore(store);
  return store;
}

const saved = ({day, count}: {day: string; count: number}) => ({day, count});

describe('dailyTestsStore', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('saves only the day and the count', async () => {
    const storage = createMemoryStorage();
    const store = await hydrated(storage);
    store.getState().record(NOW);
    await Promise.resolve();
    expect(
      JSON.parse((await storage.getItem(DAILY_TESTS_STORAGE_KEY)) ?? '{}'),
    ).toEqual({state: {day: '2026-12-25', count: 1}, version: 1});
  });

  it('survives a relaunch on the same MMKV backend', async () => {
    const data = new Map<string, string>();
    const backend = () => ({
      getString: (key: string) => data.get(key),
      set: (key: string, value: string) => {
        data.set(key, value);
      },
      delete: (key: string) => {
        data.delete(key);
      },
    });
    const first = await hydrated(createMmkvStorage(backend));
    first.getState().record(NOW);
    first.getState().record(NOW);
    const relaunched = await hydrated(createMmkvStorage(backend));
    expect(saved(relaunched.getState())).toEqual({
      day: '2026-12-25',
      count: 2,
    });
  });

  test.each([
    ['invalid json', '{oops'],
    ['wrong shape', JSON.stringify({state: {day: 1, count: 'x'}, version: 1})],
  ])('starts from zero on %s and keeps counting', async (_name, raw) => {
    const store = await hydrated(
      createMemoryStorage({[DAILY_TESTS_STORAGE_KEY]: raw}),
    );
    expect(store.getState().count).toBe(0);
    store.getState().record(NOW);
    expect(store.getState().count).toBe(1);
  });
});
