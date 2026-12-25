import {act, render} from '@testing-library/react-native';
import React from 'react';

import {AppProviders} from '~/app/providers/AppProviders';
import {useSessionStore, type SessionStore} from '~/modules/speedtest';
import {createTestDailyTestsStore} from '../../support/dailyTests';
import {createFakeEngine, TEST_RESULT} from '../../support/fakeEngine';
import {
  createTestInsightsStore,
  FakeNetworkMonitor,
} from '../../support/insights';

const mockFake = createFakeEngine();
jest.mock('~/app/providers/speedTestEngine', () => ({
  createSpeedTestEngine: () => mockFake.createEngine(),
}));

it('the production session counts a test once it reaches a server', async () => {
  const dailyTestsStore = await createTestDailyTestsStore(3);
  let session!: SessionStore;
  const Probe = () => {
    session = useSessionStore();
    return null;
  };
  render(
    <AppProviders
      insightsStore={createTestInsightsStore()}
      networkMonitor={new FakeNetworkMonitor()}
      dailyTestsStore={dailyTestsStore}>
      <Probe />
    </AppProviders>,
  );
  act(() => session.getState().start());
  expect(dailyTestsStore.getState().count).toBe(3);
  act(() => mockFake.last().emit({type: 'server', server: TEST_RESULT.server}));
  expect(dailyTestsStore.getState().count).toBe(4);
  act(() => session.getState().stop());
  expect(dailyTestsStore.getState().count).toBe(4);
});
