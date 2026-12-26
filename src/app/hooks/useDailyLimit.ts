import {useEffect, useState} from 'react';

import {
  DAILY_TEST_LIMIT,
  limitReached,
  useDailyTests,
} from '~/modules/speedtest';

/** How soon Start comes back after midnight or a clock change. */
const RECHECK_MS = 15_000;

/**
 * True while today's tests are used up. Polls the clock only with a full count
 * on an active screen: a single timer to midnight would miss clock changes
 * and time spent asleep.
 */
export function useDailyLimit(active = true): boolean {
  const day = useDailyTests((s) => s.day);
  const count = useDailyTests((s) => s.count);
  const [, recheck] = useState(0);
  const full = count >= DAILY_TEST_LIMIT;

  useEffect(() => {
    if (!full || !active) {
      return;
    }
    const timer = setInterval(() => recheck((n) => n + 1), RECHECK_MS);
    return () => clearInterval(timer);
  }, [full, active]);

  return limitReached({day, count}, Date.now());
}
