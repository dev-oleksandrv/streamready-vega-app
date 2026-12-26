import {act, fireEvent, screen} from '@testing-library/react-native';
import React from 'react';

import {RootNavigator} from '~/app/navigation/RootNavigator';
import {withSilentMeasurement} from '~/app/providers/soundCues';
import {createSessionStore, type SpeedTestEngine} from '~/modules/speedtest';

import {createTestConsentStore} from '../../support/consent';
import {createTestDailyTestsStore} from '../../support/dailyTests';
import {emitAppState} from '../../support/fakeAppState';
import {pressBack} from '../../support/fakeBackHandler';
import {createFakeEngine} from '../../support/fakeEngine';
import {FakeNetworkMonitor} from '../../support/insights';
import {renderWithProviders} from '../../support/renderWithProviders';
import {createFakeSoundPlayer, createTestSoundStore} from '../../support/sound';

interface Options {
  enabled?: boolean;
  ready?: boolean;
  cooldownMs?: number;
  testsToday?: number;
}

/** The app on Home, with every sound and every engine run written to `log`. */
async function openHome({
  enabled = true,
  ready = true,
  cooldownMs = 30_000,
  testsToday = 0,
}: Options = {}) {
  const log: string[] = [];
  const fake = createFakeEngine();
  const {player} = createFakeSoundPlayer(log, {ready});
  const engine: SpeedTestEngine = {
    id: 'logged',
    run: (opts) => {
      log.push('run');
      return fake.createEngine().run(opts);
    },
  };
  const networkMonitor = new FakeNetworkMonitor();
  const sessionStore = createSessionStore({
    createEngine: () => withSilentMeasurement(engine, player),
    cooldownMs,
    // Looked up on each call, so it follows the fake clock.
    now: () => Date.now(),
  });
  const soundStore = await createTestSoundStore(enabled);
  renderWithProviders(<RootNavigator />, {
    consentStore: await createTestConsentStore('accepted'),
    networkMonitor,
    dailyTestsStore: await createTestDailyTestsStore(testsToday),
    sessionStore,
    soundStore,
    soundPlayer: player,
  });
  await screen.findByText('Will your TV stream in 4K?');
  return {log, fake, networkMonitor, sessionStore, soundStore};
}

const press = (name: string) =>
  fireEvent.press(screen.getByRole('button', {name}));

const measure = (fake: ReturnType<typeof createFakeEngine>) =>
  act(() => fake.last().emit({type: 'phase', phase: 'latency'}));

describe('useStartSound', () => {
  beforeEach(() => {
    jest.useFakeTimers({doNotFake: ['nextTick', 'setImmediate']});
  });
  afterEach(() => {
    jest.useRealTimers();
    act(() => emitAppState('active'));
  });

  it('is loaded on Home, plays in the press, and is closed before measuring', async () => {
    const {log, fake} = await openHome();
    expect(log).toEqual(['load start']);
    press('Start');
    // Leaving Home doesn't cut it.
    expect(log).toEqual(['load start', 'play loaded start', 'run']);
    measure(fake);
    expect(log.slice(3)).toEqual(['close']);
    await act(async () => fake.last().resolve());
    await screen.findByText('Ready for 4K.');
    // Result has a cooldown: nothing is loaded.
    expect(log.slice(3)).toEqual(['close', 'done']);
  });

  test.each<[string, Options]>([
    ['the sound is ready', {}],
    ['the sound is not ready', {ready: false}],
    ['Sound is off', {enabled: false}],
  ])('the engine runs within the press when %s', async (_name, options) => {
    const {log} = await openHome(options);
    expect(log).not.toContain('run');
    press('Start');
    // Nothing awaited: the same call that pressed the button ran the engine.
    expect(log).toContain('run');
    expect(log.includes('play loaded start')).toBe(
      options.ready !== false && options.enabled !== false,
    );
  });

  it('is loaded on Result once a new test is allowed', async () => {
    const {log, fake} = await openHome({cooldownMs: 0});
    press('Start');
    measure(fake);
    await act(async () => fake.last().resolve());
    await screen.findByText('Ready for 4K.');
    log.length = 0;
    press('Test again');
    expect(log).toEqual(['play loaded start', 'run']);
  });

  it('waits for the end of the cooldown', async () => {
    const {log, sessionStore} = await openHome();
    act(() => sessionStore.getState().startCooldown(Date.now(), 30_000));
    expect(log).toEqual(['load start', 'close']);
    log.length = 0;
    act(() => {
      jest.advanceTimersByTime(29_000);
    });
    expect(log).toEqual([]);
    act(() => {
      jest.advanceTimersByTime(1_000);
    });
    expect(log).toEqual(['load start']);
  });

  it('is closed on other screens and loaded again on return', async () => {
    const {log} = await openHome();
    press('Device & connection');
    expect(log).toEqual(['load start', 'close']);
    act(() => {
      pressBack();
    });
    expect(log).toEqual(['load start', 'close', 'load start']);
  });

  it('is closed in the background and loaded again on return', async () => {
    const {log} = await openHome();
    act(() => emitAppState('background'));
    expect(log).toEqual(['load start', 'close']);
    act(() => emitAppState('active'));
    expect(log).toEqual(['load start', 'close', 'load start']);
  });

  it('follows the Sound switch', async () => {
    const {log, soundStore} = await openHome();
    act(() => soundStore.getState().setEnabled(false));
    expect(log).toEqual(['load start', 'close']);
    act(() => soundStore.getState().setEnabled(true));
    expect(log).toEqual(['load start', 'close', 'load start']);
  });

  it('is closed while the TV is offline', async () => {
    const {log, networkMonitor} = await openHome();
    act(() => networkMonitor.emit({online: false, transport: 'none'}));
    expect(log).toEqual(['load start', 'close']);
  });

  it('is not loaded once the daily limit is reached', async () => {
    const {log} = await openHome({testsToday: 20});
    expect(log).toEqual([]);
  });
});
