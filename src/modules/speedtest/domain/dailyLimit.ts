/** Tests per device and local day; M-Lab allows 40 manual ones (ADR 0016). */
export const DAILY_TEST_LIMIT = 20;

/** All that is saved: a day and how many tests it had. */
export interface DailyTests {
  /** Local date, YYYY-MM-DD; empty before the first test. */
  day: string;
  count: number;
}

export const NO_TESTS: DailyTests = {day: '', count: 0};

/** The TV's local date. Manual: Intl support on Vega's Hermes is unverified. */
export function localDay(ms: number): string {
  const date = new Date(ms);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join('-');
}

/**
 * Any other day counts as a new one, earlier days too: a clock moved back
 * must never leave the app waiting for a date far in the future.
 */
export function testsOn(tests: DailyTests, now: number): number {
  return tests.day === localDay(now) ? tests.count : 0;
}

export function addTest(tests: DailyTests, now: number): DailyTests {
  return {day: localDay(now), count: testsOn(tests, now) + 1};
}

export function limitReached(tests: DailyTests, now: number): boolean {
  return testsOn(tests, now) >= DAILY_TEST_LIMIT;
}

/** Never trust disk: anything malformed counts as no tests. */
export function parseDailyTests(raw: unknown): DailyTests {
  if (typeof raw !== 'object' || raw === null) {
    return NO_TESTS;
  }
  const {day, count} = raw as Record<string, unknown>;
  if (
    typeof day !== 'string' ||
    typeof count !== 'number' ||
    !Number.isInteger(count) ||
    count < 0
  ) {
    return NO_TESTS;
  }
  return {day, count};
}
