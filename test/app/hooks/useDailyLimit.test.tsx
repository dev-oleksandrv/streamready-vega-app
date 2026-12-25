import {act, render, screen} from '@testing-library/react-native';
import React from 'react';
import {Text} from 'react-native';

import {useDailyLimit} from '~/app/hooks/useDailyLimit';
import {DailyTestsProvider} from '~/modules/speedtest';
import {createTestDailyTestsStore} from '../../support/dailyTests';

const Probe = ({active}: {active?: boolean}) => (
  <Text>{useDailyLimit(active) ? 'limit' : 'open'}</Text>
);

async function setup(count: number, active = true) {
  const store = await createTestDailyTestsStore(count);
  render(
    <DailyTestsProvider store={store}>
      <Probe active={active} />
    </DailyTestsProvider>,
  );
  return store;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 11, 25, 23, 59, 50));
});
afterEach(() => jest.useRealTimers());

describe('useDailyLimit', () => {
  it('turns on with the 20th test', async () => {
    const store = await setup(19);
    expect(screen.getByText('open')).toBeTruthy();
    expect(jest.getTimerCount()).toBe(0);
    act(() => store.getState().record(Date.now()));
    expect(screen.getByText('limit')).toBeTruthy();
  });

  it('lifts by itself after midnight', async () => {
    await setup(20);
    expect(screen.getByText('limit')).toBeTruthy();
    act(() => jest.advanceTimersByTime(15_000));
    expect(screen.getByText('open')).toBeTruthy();
  });

  it('runs no timer on a hidden screen', async () => {
    await setup(20, false);
    expect(jest.getTimerCount()).toBe(0);
  });
});
