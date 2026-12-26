import {
  createDailyTestsStore,
  DAILY_TESTS_STORAGE_KEY,
  hydrateDailyTestsStore,
  type DailyTestsStore,
} from '~/modules/speedtest';
import {localDay} from '~/modules/speedtest/domain/dailyLimit';
import {createMemoryStorage} from '~/shared/lib/storage';

/** A memory-backed counter, already hydrated with `count` tests today. */
export async function createTestDailyTestsStore(
  count: number,
): Promise<DailyTestsStore> {
  const store = createDailyTestsStore(
    createMemoryStorage({
      [DAILY_TESTS_STORAGE_KEY]: JSON.stringify({
        state: {day: localDay(Date.now()), count},
        version: 1,
      }),
    }),
  );
  await hydrateDailyTestsStore(store);
  return store;
}
