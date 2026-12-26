import {
  addTest,
  DAILY_TEST_LIMIT,
  limitReached,
  localDay,
  NO_TESTS,
  parseDailyTests,
  testsOn,
} from '~/modules/speedtest/domain/dailyLimit';

const at = (day: number, hour = 12, minute = 0) =>
  new Date(2026, 11, day, hour, minute).getTime();

const after = (tests: number, now: number) => {
  let state = NO_TESTS;
  for (let i = 0; i < tests; i++) {
    state = addTest(state, now);
  }
  return state;
};

describe('daily limit', () => {
  it('uses the local date', () => {
    expect(localDay(new Date(2026, 0, 5, 0, 0).getTime())).toBe('2026-01-05');
    expect(localDay(new Date(2026, 0, 5, 23, 59).getTime())).toBe('2026-01-05');
  });

  it('allows the 20th test and not the 21st', () => {
    expect(DAILY_TEST_LIMIT).toBe(20);
    expect(limitReached(after(19, at(25)), at(25))).toBe(false);
    expect(limitReached(after(20, at(25)), at(25))).toBe(true);
  });

  it('a new local day lifts the limit and starts from zero', () => {
    const full = after(20, at(25, 23, 59));
    expect(limitReached(full, at(25, 23, 59))).toBe(true);
    expect(limitReached(full, at(26, 0, 0))).toBe(false);
    expect(addTest(full, at(26, 0, 0))).toEqual({day: '2026-12-26', count: 1});
  });

  it('a clock moved back never blocks', () => {
    const full = after(20, new Date(2030, 0, 1).getTime());
    expect(limitReached(full, at(25))).toBe(false);
    expect(testsOn(addTest(full, at(25)), at(25))).toBe(1);
  });

  it('a clock that is wrong only until it syncs keeps the count', () => {
    const full = after(20, at(25));
    expect(limitReached(full, 0)).toBe(false);
    expect(limitReached(full, at(25))).toBe(true);
  });

  test.each([
    undefined,
    null,
    'x',
    [],
    {},
    {day: 5, count: 3},
    {day: '2026-12-25'},
    {day: '2026-12-25', count: '20'},
    {day: '2026-12-25', count: -1},
    {day: '2026-12-25', count: 1.5},
    {day: '2026-12-25', count: null},
  ])('a damaged record %j counts as no tests', (raw) => {
    expect(parseDailyTests(raw)).toEqual(NO_TESTS);
  });
});
