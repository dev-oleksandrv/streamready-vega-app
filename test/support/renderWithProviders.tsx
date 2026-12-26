import {render} from '@testing-library/react-native';
import React, {type ReactElement} from 'react';

import {AppProviders} from '~/app/providers/AppProviders';
import {createHistoryStore, type HistoryStore} from '~/modules/history';
import type {InsightsStore, NetworkMonitor} from '~/modules/insights';
import type {ConsentStore} from '~/modules/privacy';
import {
  createDailyTestsStore,
  type DailyTestsStore,
  type SessionStore,
} from '~/modules/speedtest';
import {
  createSoundStore,
  type SoundPlayer,
  type SoundStore,
} from '~/modules/sound';
import {createMemoryStorage} from '~/shared/lib/storage';

import {createTestInsightsStore, FakeNetworkMonitor} from './insights';
import {createFakeSoundPlayer} from './sound';

export interface ProviderOptions {
  consentStore?: ConsentStore;
  /** Defaults to a store over fakeGeo(): never real network. */
  insightsStore?: InsightsStore;
  /** Defaults to a FakeNetworkMonitor at INITIAL_NETWORK. */
  networkMonitor?: NetworkMonitor;
  sessionStore?: SessionStore;
  /** Defaults to an empty, enabled history in memory. */
  historyStore?: HistoryStore;
  /** Defaults to no tests today, in memory. */
  dailyTestsStore?: DailyTestsStore;
  /** Defaults to on, in memory. */
  soundStore?: SoundStore;
  /** Defaults to a fake: never the real media library. */
  soundPlayer?: SoundPlayer;
  onConsentAccepted?: () => Promise<void>;
}

export function renderWithProviders(
  ui: ReactElement,
  opts: ProviderOptions = {},
) {
  return render(
    <AppProviders
      consentStore={opts.consentStore}
      insightsStore={opts.insightsStore ?? createTestInsightsStore()}
      networkMonitor={opts.networkMonitor ?? new FakeNetworkMonitor()}
      sessionStore={opts.sessionStore}
      historyStore={
        opts.historyStore ?? createHistoryStore(createMemoryStorage())
      }
      dailyTestsStore={
        opts.dailyTestsStore ?? createDailyTestsStore(createMemoryStorage())
      }
      soundStore={opts.soundStore ?? createSoundStore(createMemoryStorage())}
      soundPlayer={opts.soundPlayer ?? createFakeSoundPlayer().player}
      onConsentAccepted={opts.onConsentAccepted}>
      {ui}
    </AppProviders>,
  );
}
