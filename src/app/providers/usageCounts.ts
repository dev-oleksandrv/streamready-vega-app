import type {ConsentStore} from '~/modules/privacy';
import {
  createCounters,
  createUsageCounts,
  isTestBuild,
  isUsTimeZone,
  post,
  timeZone,
  type ReportStore,
  type UsageCounts,
} from '~/modules/report';
import type {SessionStore} from '~/modules/speedtest';
import type {KeyValueStorage} from '~/shared/lib/storage';

import {APP_VERSION} from '../config/app';

export function createAppUsageCounts(
  store: ReportStore,
  storage: KeyValueStorage,
): UsageCounts {
  return createUsageCounts({
    createCounters,
    store,
    storage,
    post,
    isUsTv: () => isUsTimeZone(timeZone()),
    version: APP_VERSION,
    test: __DEV__ || isTestBuild,
    now: Date.now,
  });
}

export interface UsageCountsDeps {
  counts: UsageCounts;
  consent: ConsentStore;
  session: SessionStore;
}

/**
 * Tells the counts about the consent and about a running test. The session
 * says `running` before the engine starts, so nothing of ours is on its way
 * when the first connection opens. Returns the unsubscribe.
 */
export function connectUsageCounts({
  counts,
  consent,
  session,
}: UsageCountsDeps): () => void {
  const tellConsent = () =>
    counts.setConsent(consent.getState().status === 'accepted');
  tellConsent();
  const unsubscribe = [
    consent.subscribe(tellConsent),
    session.subscribe(({status}, prev) => {
      if (status !== prev.status) {
        counts.setMeasuring(status === 'running');
      }
    }),
  ];
  return () => unsubscribe.forEach((off) => off());
}
