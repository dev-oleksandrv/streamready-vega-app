import React, {useCallback, useEffect, useState, type ReactNode} from 'react';

import {
  createHistoryStore,
  HistoryProvider,
  hydrateHistoryStore,
  type HistoryStore,
} from '~/modules/history';
import {
  createInsightsStore,
  createNetInfoMonitor,
  createVegaDeviceSource,
  createVegaVpnSource,
  InsightsProvider,
  type InsightsStore,
  type NetworkMonitor,
} from '~/modules/insights';
import {
  ConsentProvider,
  createConsentStore,
  type ConsentStore,
} from '~/modules/privacy';
import {
  createReportStore,
  hydrateReportStore,
  ReportProvider,
  type ReportStore,
  type UsageCounts,
} from '~/modules/report';
import {
  createSoundStore,
  createVegaSoundPlayer,
  hydrateSoundStore,
  SoundProvider,
  type SoundPlayer,
  type SoundStore,
} from '~/modules/sound';
import {
  createDailyTestsStore,
  createSessionStore,
  DailyTestsProvider,
  hydrateDailyTestsStore,
  SessionProvider,
  type DailyTestsStore,
  type SessionStore,
} from '~/modules/speedtest';
import {createMmkvStorage} from '~/shared/lib/storage';

import {COOLDOWN_MS} from '../config/app';
import {createGeoProvider} from './geoProvider';
import {connectHistoryRecorder} from './historyRecorder';
import {
  connectSoundCues,
  whileSoundIsOn,
  withSilentMeasurement,
} from './soundCues';
import {createSpeedTestEngine} from './speedTestEngine';
import {connectUsageCounts, createAppUsageCounts} from './usageCounts';

export interface AppProvidersProps {
  children: ReactNode;
  /** Test seams; production builds the real instances. */
  consentStore?: ConsentStore;
  insightsStore?: InsightsStore;
  networkMonitor?: NetworkMonitor;
  sessionStore?: SessionStore;
  /** Expected hydrated; production builds and hydrates its own. */
  historyStore?: HistoryStore;
  /** Expected hydrated, like historyStore. */
  dailyTestsStore?: DailyTestsStore;
  /** Expected hydrated, like historyStore. */
  soundStore?: SoundStore;
  soundPlayer?: SoundPlayer;
  /** Expected hydrated, like historyStore. */
  reportStore?: ReportStore;
  usageCounts?: UsageCounts;
  /** Defaults to refreshing insights. */
  onConsentAccepted?: () => Promise<void>;
}

export const AppProviders = ({
  children,
  consentStore,
  insightsStore,
  networkMonitor,
  sessionStore,
  historyStore,
  dailyTestsStore,
  soundStore,
  soundPlayer,
  reportStore,
  usageCounts,
  onConsentAccepted,
}: AppProvidersProps) => {
  // One MMKV instance for every persisted store (ADR 0008, 0012, 0016, 0017, 0018).
  const [storage] = useState(() => createMmkvStorage());
  const [consent] = useState(() => consentStore ?? createConsentStore(storage));
  const [history] = useState(() => {
    if (historyStore) {
      return historyStore;
    }
    const store = createHistoryStore(storage);
    // MMKV reads synchronously under the async API, so this settles long
    // before the first test can finish; it never rejects.
    hydrateHistoryStore(store);
    return store;
  });
  const [dailyTests] = useState(() => {
    if (dailyTestsStore) {
      return dailyTestsStore;
    }
    const store = createDailyTestsStore(storage);
    hydrateDailyTestsStore(store);
    return store;
  });
  const [sound] = useState(() => {
    if (soundStore) {
      return soundStore;
    }
    const store = createSoundStore(storage);
    hydrateSoundStore(store);
    return store;
  });
  const [report] = useState(() => {
    if (reportStore) {
      return reportStore;
    }
    const store = createReportStore(storage);
    hydrateReportStore(store);
    return store;
  });
  const [counts] = useState(
    () => usageCounts ?? createAppUsageCounts(report, storage),
  );
  const [player] = useState(() =>
    whileSoundIsOn(soundPlayer ?? createVegaSoundPlayer(), sound),
  );
  const [insights] = useState(
    () =>
      insightsStore ??
      createInsightsStore({
        geo: createGeoProvider(),
        device: createVegaDeviceSource(),
        vpn: createVegaVpnSource(),
      }),
  );
  const [monitor] = useState(() => networkMonitor ?? createNetInfoMonitor());
  const [session] = useState(
    () =>
      sessionStore ??
      createSessionStore({
        createEngine: () =>
          withSilentMeasurement(
            createSpeedTestEngine(
              undefined,
              undefined,
              () => insights.getState().refreshVpn() === 'on',
            ),
            player,
          ),
        now: Date.now,
        cooldownMs: COOLDOWN_MS,
        onServerConnected: () => dailyTests.getState().record(Date.now()),
      }),
  );
  const refreshInsights = useCallback(
    () => insights.getState().refreshConnection(),
    [insights],
  );

  useEffect(
    () => connectHistoryRecorder({session, insights, consent, history}),
    [session, insights, consent, history],
  );
  useEffect(
    () => connectSoundCues({session, sound, player}),
    [session, sound, player],
  );
  useEffect(
    () => connectUsageCounts({counts, consent, session}),
    [counts, consent, session],
  );

  return (
    <ConsentProvider
      store={consent}
      onConsentAccepted={onConsentAccepted ?? refreshInsights}>
      <InsightsProvider store={insights} monitor={monitor}>
        <SessionProvider store={session}>
          <DailyTestsProvider store={dailyTests}>
            <HistoryProvider store={history}>
              <SoundProvider store={sound} player={player}>
                <ReportProvider store={report} counts={counts}>
                  {children}
                </ReportProvider>
              </SoundProvider>
            </HistoryProvider>
          </DailyTestsProvider>
        </SessionProvider>
      </InsightsProvider>
    </ConsentProvider>
  );
};
