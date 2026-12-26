import {act, fireEvent, screen} from '@testing-library/react-native';
import React from 'react';

import {RootNavigator} from '~/app/navigation/RootNavigator';
import {createConsentStore, type ConsentStatus} from '~/modules/privacy';
import {createMemoryStorage, type KeyValueStorage} from '~/shared/lib/storage';
import {createTestConsentStore} from '../../support/consent';
import {pressBack as firePlatformBack} from '../../support/fakeBackHandler';
import {createSessionStore} from '~/modules/speedtest';
import {
  createTestInsightsStore,
  fakeDeviceSource,
  fakeGeo,
  FakeNetworkMonitor,
  TEST_CONNECTION,
} from '../../support/insights';
import {
  renderWithProviders,
  type ProviderOptions,
} from '../../support/renderWithProviders';
import type {ConnectionInfo} from '~/modules/insights';
import {createFakeEngine, TEST_RESULT} from '../../support/fakeEngine';
import {emitAppState} from '../../support/fakeAppState';
import {hideNativeSplash} from '../../support/fakeSplashScreen';
import {fakeBackHandler} from '../../support/fakeBackHandler';
import type {HistoryStore} from '~/modules/history';
import {
  applyInitialFocus,
  framed,
  isFocusable,
  moveFocus,
} from '../../support/tvFocus';
import {createTestDailyTestsStore} from '../../support/dailyTests';
import {createTestHistoryStore, historyEntry} from '../../support/history';

const EXIT_TITLE = 'Leave StreamReady?';

/** Fires the hardware Back key; true when the app handled it. */
function pressBack(): boolean {
  let handled = false;
  act(() => {
    handled = firePlatformBack();
  });
  return handled;
}

async function start(
  status: ConsentStatus,
  onConsentAccepted?: () => Promise<void>,
  insightsStore = createTestInsightsStore(),
  extra: Partial<ProviderOptions> = {},
) {
  const consentStore = await createTestConsentStore(status);
  renderWithProviders(<RootNavigator />, {
    consentStore,
    onConsentAccepted,
    insightsStore,
    ...extra,
  });
  return {consentStore, onConsentAccepted, insightsStore};
}

describe('cold start', () => {
  beforeEach(() => hideNativeSplash.mockClear());

  it('keeps the native splash until consent is loaded', async () => {
    let release!: (v: string | null) => void;
    const storage: KeyValueStorage = {
      ...createMemoryStorage(),
      getItem: () => new Promise((resolve) => (release = resolve)),
    };
    renderWithProviders(<RootNavigator />, {
      consentStore: createConsentStore(storage),
    });
    expect(hideNativeSplash).not.toHaveBeenCalled();
    await act(async () => release(null));
    await screen.findByText('Before you start.');
    expect(hideNativeSplash).toHaveBeenCalledTimes(1);
  });

  it('accepted: keeps the native splash until insights settle', async () => {
    let resolveGeo!: (c: ConnectionInfo) => void;
    const geo = fakeGeo();
    geo.lookup.mockImplementation(
      () => new Promise((resolve) => (resolveGeo = resolve)),
    );
    await start('accepted', undefined, createTestInsightsStore({geo}));
    await act(async () => {});
    expect(hideNativeSplash).not.toHaveBeenCalled();
    await act(async () => resolveGeo(TEST_CONNECTION));
    await screen.findByText('Will your TV stream in 4K?');
    expect(hideNativeSplash).toHaveBeenCalledTimes(1);
  });

  it('shows the splash until consent is loaded', async () => {
    let release!: (v: string | null) => void;
    const storage: KeyValueStorage = {
      ...createMemoryStorage(),
      getItem: () => new Promise((resolve) => (release = resolve)),
    };
    renderWithProviders(<RootNavigator />, {
      consentStore: createConsentStore(storage),
    });
    expect(screen.getByTestId('splash')).toBeTruthy();
    await act(async () => release(null));
    expect(await screen.findByText('Before you start.')).toBeTruthy();
    expect(screen.queryByTestId('splash')).toBeNull();
  });

  it('pending → privacy gate', async () => {
    await start('pending');
    expect(await screen.findByText('Before you start.')).toBeTruthy();
  });

  it('withdrawn → privacy gate', async () => {
    await start('withdrawn');
    expect(
      await screen.findByRole('button', {name: 'Accept & continue'}),
    ).toBeTruthy();
  });

  it('accepted → home', async () => {
    await start('accepted');
    expect(await screen.findByText('Will your TV stream in 4K?')).toBeTruthy();
  });

  it('accepted: keeps the splash until insights settle, then shows home', async () => {
    let resolveGeo!: (c: ConnectionInfo) => void;
    const geo = fakeGeo();
    geo.lookup.mockImplementation(
      () => new Promise((resolve) => (resolveGeo = resolve)),
    );
    await start('accepted', undefined, createTestInsightsStore({geo}));
    await act(async () => {});
    expect(screen.getByTestId('splash')).toBeTruthy();
    await act(async () => resolveGeo(TEST_CONNECTION));
    expect(await screen.findByText('Will your TV stream in 4K?')).toBeTruthy();
    expect(geo.lookup).toHaveBeenCalledTimes(1);
  });

  it('accepted: a failed lookup still shows home', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    await start(
      'accepted',
      undefined,
      createTestInsightsStore({geo: fakeGeo(new Error('down'))}),
    );
    expect(await screen.findByText('Will your TV stream in 4K?')).toBeTruthy();
    jest.restoreAllMocks();
  });

  it('pending: no lookup at cold start', async () => {
    const geo = fakeGeo();
    await start('pending', undefined, createTestInsightsStore({geo}));
    await screen.findByText('Before you start.');
    expect(geo.lookup).not.toHaveBeenCalled();
  });

  it('shows the global header', async () => {
    await start('accepted');
    expect(await screen.findByText('Internet Speed Test')).toBeTruthy();
  });
});

describe('consent flow', () => {
  it('accept runs the task, then lands on home', async () => {
    const onConsentAccepted = jest.fn().mockResolvedValue(undefined);
    const {consentStore} = await start('pending', onConsentAccepted);
    fireEvent.press(
      await screen.findByRole('button', {name: 'Accept & continue'}),
    );
    expect(await screen.findByText('Will your TV stream in 4K?')).toBeTruthy();
    expect(onConsentAccepted).toHaveBeenCalledTimes(1);
    expect(consentStore.getState().status).toBe('accepted');
  });

  it('accept refreshes insights by default', async () => {
    const geo = fakeGeo();
    const {insightsStore} = await start(
      'pending',
      undefined,
      createTestInsightsStore({geo}),
    );
    fireEvent.press(
      await screen.findByRole('button', {name: 'Accept & continue'}),
    );
    await screen.findByText('Will your TV stream in 4K?');
    expect(geo.lookup).toHaveBeenCalledTimes(1);
    expect(insightsStore.getState().connection).toEqual(TEST_CONNECTION);
  });

  it('accept lands on home even when the task rejects', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    await start('pending', jest.fn().mockRejectedValue(new Error('geo down')));
    fireEvent.press(
      await screen.findByRole('button', {name: 'Accept & continue'}),
    );
    expect(await screen.findByText('Will your TV stream in 4K?')).toBeTruthy();
    jest.restoreAllMocks();
  });

  it('home → privacy view → withdraw → back to home', async () => {
    const {consentStore} = await start('accepted');
    fireEvent.press(
      await screen.findByRole('button', {name: 'Privacy Policy'}),
    );
    expect(await screen.findByText('Your data, in plain words.')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', {name: 'Withdraw consent'}));
    expect(consentStore.getState().status).toBe('withdrawn');
    fireEvent.press(screen.getByRole('button', {name: 'Back'}));
    expect(await screen.findByText('Will your TV stream in 4K?')).toBeTruthy();
  });
});

describe('back key', () => {
  it('pops privacy view back to home', async () => {
    await start('accepted');
    fireEvent.press(
      await screen.findByRole('button', {name: 'Privacy Policy'}),
    );
    await screen.findByText('Your data, in plain words.');
    expect(pressBack()).toBe(true);
    expect(await screen.findByText('Will your TV stream in 4K?')).toBeTruthy();
  });

  it('asks before exiting on the gate', async () => {
    await start('pending');
    await screen.findByText('Before you start.');
    expect(pressBack()).toBe(true);
    expect(screen.getByText(EXIT_TITLE)).toBeTruthy();
  });

  it('asks before exiting on home', async () => {
    await start('accepted');
    await screen.findByText('Will your TV stream in 4K?');
    expect(pressBack()).toBe(true);
    expect(screen.getByText(EXIT_TITLE)).toBeTruthy();
  });

  it('asks on home reached from the gate (no gate left in history)', async () => {
    await start('pending');
    fireEvent.press(
      await screen.findByRole('button', {name: 'Accept & continue'}),
    );
    await screen.findByText('Will your TV stream in 4K?');
    expect(pressBack()).toBe(true);
    expect(screen.getByText(EXIT_TITLE)).toBeTruthy();
    expect(screen.getByText('Will your TV stream in 4K?')).toBeTruthy();
  });

  it('does not ask while a route can go back', async () => {
    await start('accepted');
    fireEvent.press(
      await screen.findByRole('button', {name: 'Device & connection'}),
    );
    await screen.findByText("You're on Vega OS.");
    expect(pressBack()).toBe(true);
    expect(await screen.findByText('Will your TV stream in 4K?')).toBeTruthy();
    expect(screen.queryByText(EXIT_TITLE)).toBeNull();
  });

  it('keeps the system default during the splash', () => {
    const storage: KeyValueStorage = {
      ...createMemoryStorage(),
      getItem: () => new Promise(() => {}),
    };
    renderWithProviders(<RootNavigator />, {
      consentStore: createConsentStore(storage),
    });
    expect(pressBack()).toBe(false);
  });
});

describe('exit dialog', () => {
  beforeEach(() => fakeBackHandler.exitApp.mockClear());

  async function openExit() {
    await start('accepted');
    await screen.findByText('Will your TV stream in 4K?');
    pressBack();
    expect(screen.getByText(EXIT_TITLE)).toBeTruthy();
  }

  it('back closes it', async () => {
    await openExit();
    expect(pressBack()).toBe(true);
    expect(screen.queryByText(EXIT_TITLE)).toBeNull();
    expect(fakeBackHandler.exitApp).not.toHaveBeenCalled();
  });

  it('stay closes it', async () => {
    await openExit();
    fireEvent.press(screen.getByRole('button', {name: 'Stay'}));
    expect(screen.queryByText(EXIT_TITLE)).toBeNull();
    expect(fakeBackHandler.exitApp).not.toHaveBeenCalled();
  });

  it('exit closes it and leaves the app', async () => {
    await openExit();
    fireEvent.press(screen.getByRole('button', {name: 'Exit'}));
    expect(fakeBackHandler.exitApp).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(EXIT_TITLE)).toBeNull();
  });
});

describe('start', () => {
  afterEach(() => jest.useRealTimers());

  it('withdrawn consent shows the consent hint', async () => {
    const {consentStore} = await start('accepted');
    await screen.findByText('Press OK');
    act(() => consentStore.getState().withdraw());
    expect(await screen.findByText('Privacy consent withdrawn')).toBeTruthy();
  });

  it('offline shows the offline hint', async () => {
    const networkMonitor = new FakeNetworkMonitor();
    await start('accepted', undefined, undefined, {networkMonitor});
    await screen.findByText('Press OK');
    act(() => networkMonitor.emit({online: false, transport: 'none'}));
    expect(await screen.findByText('You are offline')).toBeTruthy();
  });

  it('cooldown counts down to ready', async () => {
    jest.useFakeTimers({doNotFake: ['nextTick', 'setImmediate']});
    const sessionStore = createSessionStore();
    sessionStore.getState().startCooldown(Date.now(), 3000);
    await start('accepted', undefined, undefined, {sessionStore});
    expect(await screen.findByText('0:03')).toBeTruthy();
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByText('0:02')).toBeTruthy();
    act(() => jest.advanceTimersByTime(2000));
    expect(screen.getByText('Press OK')).toBeTruthy();
  });

  it('a cooldown far in the future (clock went back) does not block Start', async () => {
    const sessionStore = createSessionStore();
    sessionStore.getState().startCooldown(Date.now(), 3_600_000);
    await start('accepted', undefined, undefined, {sessionStore});
    expect(await screen.findByText('Press OK')).toBeTruthy();
  });
});

describe('test screen', () => {
  function sessionWithFake() {
    const fake = createFakeEngine();
    const sessionStore = createSessionStore({
      createEngine: fake.createEngine,
      cooldownMs: 30_000,
    });
    return {fake, sessionStore};
  }

  async function openTest() {
    const {fake, sessionStore} = sessionWithFake();
    const networkMonitor = new FakeNetworkMonitor();
    await start('accepted', undefined, undefined, {
      sessionStore,
      networkMonitor,
    });
    fireEvent.press(await screen.findByRole('button', {name: 'Start'}));
    expect(await screen.findByText('Finding nearest server…')).toBeTruthy();
    return {fake, sessionStore, networkMonitor};
  }

  afterEach(() => act(() => emitAppState('active')));

  it('Start opens the test and runs the engine', async () => {
    const {fake} = await openTest();
    expect(fake.createEngine).toHaveBeenCalledTimes(1);
  });

  it('Back → Stop test returns home with the cooldown', async () => {
    await openTest();
    expect(pressBack()).toBe(true);
    fireEvent.press(screen.getByRole('button', {name: 'Stop test'}));
    expect(await screen.findByText('0:30')).toBeTruthy();
  });

  it('a finished test opens the result; Back shows the home cooldown', async () => {
    const {fake} = await openTest();
    await act(async () => fake.last().resolve());
    expect(await screen.findByText('Ready for 4K.')).toBeTruthy();
    expect(
      screen.getByRole('button', {name: 'Test again in 30s'}),
    ).toBeTruthy();
    expect(pressBack()).toBe(true);
    expect(await screen.findByText('0:30')).toBeTruthy();
  });

  it('going to the background aborts and returns home with the cooldown', async () => {
    const {fake} = await openTest();
    act(() => emitAppState('background'));
    expect(fake.last().signal.aborted).toBe(true);
    expect(await screen.findByText('0:30')).toBeTruthy();
  });

  it('going offline shows connection lost; Back to home returns home', async () => {
    const {networkMonitor} = await openTest();
    act(() => networkMonitor.emit({online: false, transport: 'none'}));
    expect(await screen.findByText('Connection lost.')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', {name: 'Back to home'}));
    expect(await screen.findByText('You are offline')).toBeTruthy();
  });
});

describe('result and latency', () => {
  async function finishTest(
    cooldownMs = 30_000,
    insightsStore = createTestInsightsStore(),
    networkMonitor = new FakeNetworkMonitor(),
    historyStore?: HistoryStore,
  ) {
    const fake = createFakeEngine();
    const sessionStore = createSessionStore({
      createEngine: fake.createEngine,
      cooldownMs,
    });
    await start('accepted', undefined, insightsStore, {
      sessionStore,
      networkMonitor,
      historyStore,
    });
    fireEvent.press(await screen.findByRole('button', {name: 'Start'}));
    await screen.findByText('Finding nearest server…');
    await act(async () => fake.last().resolve());
    await screen.findByText('Ready for 4K.');
    return {fake, sessionStore};
  }

  afterEach(() => act(() => emitAppState('active')));

  it('a known stick on Wi‑Fi near its limit shows the limit note', async () => {
    await finishTest(
      30_000,
      createTestInsightsStore({device: fakeDeviceSource({model: 'AFTCA002'})}),
      new FakeNetworkMonitor({online: true, transport: 'wifi', band: '5'}),
    );
    expect(
      await screen.findByText("Near your stick's Wi‑Fi limit (~300 Mbps)"),
    ).toBeTruthy();
  });

  it('an unknown device shows no limit note', async () => {
    await finishTest();
    expect(screen.queryByText(/Near your stick/)).toBeNull();
  });

  it('Why it lags opens latency; Back returns to the result', async () => {
    await finishTest();
    fireEvent.press(screen.getByRole('button', {name: 'Why it lags'}));
    expect(
      await screen.findByText('Grade B. Smooth, even when busy.'),
    ).toBeTruthy();
    expect(pressBack()).toBe(true);
    expect(await screen.findByText('Ready for 4K.')).toBeTruthy();
  });

  it('Back to result returns to the result', async () => {
    await finishTest();
    fireEvent.press(screen.getByRole('button', {name: 'Why it lags'}));
    fireEvent.press(
      await screen.findByRole('button', {name: 'Back to result'}),
    );
    expect(await screen.findByText('Ready for 4K.')).toBeTruthy();
  });

  it('Quality levels opens from the result; the Back key returns to it', async () => {
    await finishTest();
    fireEvent.press(screen.getByRole('button', {name: 'Quality levels'}));
    expect(
      await screen.findByText('Your speed at each quality level.'),
    ).toBeTruthy();
    expect(screen.getByText('161 Mbps to spare')).toBeTruthy();
    expect(pressBack()).toBe(true);
    expect(await screen.findByText('Ready for 4K.')).toBeTruthy();
  });

  it('Back to result on Quality levels returns to the result', async () => {
    await finishTest();
    fireEvent.press(screen.getByRole('button', {name: 'Quality levels'}));
    fireEvent.press(
      await screen.findByRole('button', {name: 'Back to result'}),
    );
    expect(await screen.findByText('Ready for 4K.')).toBeTruthy();
  });

  it('the Back key on the result goes home with the cooldown', async () => {
    await finishTest();
    expect(pressBack()).toBe(true);
    expect(await screen.findByText('0:30')).toBeTruthy();
  });

  it('saves the result; History opens it and Back returns to the result', async () => {
    await finishTest();
    fireEvent.press(screen.getByRole('button', {name: 'History'}));
    expect(await screen.findByText('Your past tests.')).toBeTruthy();
    expect(screen.getByText('1 of 50 saved')).toBeTruthy();
    // The header shows the IP too; the row adds the second.
    expect(screen.getAllByText('203.0.113.7')).toHaveLength(2);
    expect(pressBack()).toBe(true);
    expect(await screen.findByText('Ready for 4K.')).toBeTruthy();
  });

  it('saves nothing while history is off', async () => {
    const historyStore = await createTestHistoryStore([], false);
    await finishTest(30_000, undefined, undefined, historyStore);
    expect(historyStore.getState().entries).toEqual([]);
    fireEvent.press(screen.getByRole('button', {name: 'History'}));
    expect(await screen.findByText('No results yet.')).toBeTruthy();
  });

  it('Test again runs a new test once the cooldown is over', async () => {
    const {fake} = await finishTest(0);
    fireEvent.press(screen.getByRole('button', {name: 'Test again'}));
    expect(await screen.findByText('Finding nearest server…')).toBeTruthy();
    expect(fake.createEngine).toHaveBeenCalledTimes(2);
  });

  it('Home → Start after a result runs a new test', async () => {
    const {fake} = await finishTest(0);
    expect(pressBack()).toBe(true);
    fireEvent.press(await screen.findByRole('button', {name: 'Start'}));
    expect(await screen.findByText('Finding nearest server…')).toBeTruthy();
    expect(fake.createEngine).toHaveBeenCalledTimes(2);
    // Still on Test: Back opens the Stop dialog instead of leaving.
    expect(pressBack()).toBe(true);
    expect(screen.getByText('Stop the test?')).toBeTruthy();
  });

  it('a missing result leaves for home', async () => {
    const {sessionStore} = await finishTest(0);
    // Lost state: a new run clears the result while Result is shown.
    act(() => sessionStore.getState().start());
    expect(await screen.findByText('Will your TV stream in 4K?')).toBeTruthy();
    // Home stays mounted under the stack; the exit prompt proves it is on top.
    expect(pressBack()).toBe(true);
    expect(screen.getByText(EXIT_TITLE)).toBeTruthy();
    // No Test screen owns that run; end it so its flush timer stops.
    act(() => sessionStore.getState().stop());
  });

  it('a missing result on quality levels leaves for home', async () => {
    const {sessionStore} = await finishTest(0);
    fireEvent.press(screen.getByRole('button', {name: 'Quality levels'}));
    await screen.findByText('Your speed at each quality level.');
    act(() => sessionStore.getState().start());
    expect(await screen.findByText('Will your TV stream in 4K?')).toBeTruthy();
    expect(pressBack()).toBe(true);
    expect(screen.getByText(EXIT_TITLE)).toBeTruthy();
    act(() => sessionStore.getState().stop());
  });

  it('a missing result on latency leaves for home', async () => {
    const {sessionStore} = await finishTest(0);
    fireEvent.press(screen.getByRole('button', {name: 'Why it lags'}));
    await screen.findByText('Grade B. Smooth, even when busy.');
    act(() => sessionStore.getState().start());
    expect(await screen.findByText('Will your TV stream in 4K?')).toBeTruthy();
    // Home stays mounted under the stack; the exit prompt proves it is on top.
    expect(pressBack()).toBe(true);
    expect(screen.getByText(EXIT_TITLE)).toBeTruthy();
    act(() => sessionStore.getState().stop());
  });
});

describe('daily limit', () => {
  async function startWith(count: number) {
    const fake = createFakeEngine();
    const dailyTestsStore = await createTestDailyTestsStore(count);
    const sessionStore = createSessionStore({
      createEngine: fake.createEngine,
      onServerConnected: () => dailyTestsStore.getState().record(Date.now()),
    });
    await start('accepted', undefined, undefined, {
      sessionStore,
      dailyTestsStore,
    });
    return {fake, dailyTestsStore};
  }

  const connect = (fake: ReturnType<typeof createFakeEngine>) =>
    act(() => fake.last().emit({type: 'server', server: TEST_RESULT.server}));

  it('the 20th test runs; its result and home then block the 21st', async () => {
    const {fake} = await startWith(19);
    fireEvent.press(await screen.findByRole('button', {name: 'Start'}));
    await screen.findByText('Finding nearest server…');
    connect(fake);
    await act(async () => fake.last().resolve());
    fireEvent.press(await screen.findByText('Test again tomorrow'));
    expect(pressBack()).toBe(true);
    fireEvent.press(await screen.findByText('Tomorrow'));
    expect(fake.createEngine).toHaveBeenCalledTimes(1);
  });

  it('the limit reached under Result: Home gives focus to Device', async () => {
    const {fake} = await startWith(19);
    await screen.findByRole('button', {name: 'Start'});
    applyInitialFocus();
    expect(framed()).toEqual(['Start']);
    fireEvent.press(screen.getByRole('button', {name: 'Start'}));
    await screen.findByText('Finding nearest server…');
    connect(fake);
    await act(async () => fake.last().resolve());
    await screen.findByText('Test again tomorrow');
    act(() => moveFocus('Quality levels'));
    expect(pressBack()).toBe(true);
    await screen.findByText('Tomorrow');
    expect(framed()).toEqual(['Device & connection']);
    expect(isFocusable('Start')).toBe(false);
  });

  it('a stopped test counts', async () => {
    const {fake, dailyTestsStore} = await startWith(19);
    fireEvent.press(await screen.findByRole('button', {name: 'Start'}));
    await screen.findByText('Finding nearest server…');
    connect(fake);
    pressBack();
    fireEvent.press(screen.getByRole('button', {name: 'Stop test'}));
    expect(await screen.findByText('Tomorrow')).toBeTruthy();
    expect(dailyTestsStore.getState().count).toBe(20);
  });

  it('a failed 20th test cannot be retried; Back goes home', async () => {
    const {fake} = await startWith(19);
    fireEvent.press(await screen.findByRole('button', {name: 'Start'}));
    await screen.findByText('Finding nearest server…');
    connect(fake);
    await act(async () => fake.last().reject('protocol'));
    fireEvent.press(await screen.findByText('Try again'));
    expect(screen.getByText(/20 tests today, the daily limit/)).toBeTruthy();
    expect(fake.createEngine).toHaveBeenCalledTimes(1);
    expect(pressBack()).toBe(true);
    expect(await screen.findByText('Tomorrow')).toBeTruthy();
  });

  it('clearing and turning off history keeps the count', async () => {
    const historyStore = await createTestHistoryStore([
      historyEntry(Date.now()),
    ]);
    await start('accepted', undefined, undefined, {
      historyStore,
      dailyTestsStore: await createTestDailyTestsStore(20),
    });
    await screen.findByText('Tomorrow');
    act(() => {
      historyStore.getState().clear();
      historyStore.getState().setEnabled(false);
    });
    expect(screen.getByText('Tomorrow')).toBeTruthy();
  });
});

describe('device screen', () => {
  it('opens from home, shows geo, and Back returns home', async () => {
    await start('accepted');
    fireEvent.press(
      await screen.findByRole('button', {name: 'Device & connection'}),
    );
    expect(await screen.findByText("You're on Vega OS.")).toBeTruthy();
    expect(screen.getByText('Public IP')).toBeTruthy();
    expect(pressBack()).toBe(true);
    expect(await screen.findByText('Will your TV stream in 4K?')).toBeTruthy();
  });

  it('withdraw hides geo on Device', async () => {
    const {consentStore} = await start('accepted');
    await screen.findByText('Will your TV stream in 4K?');
    act(() => consentStore.getState().withdraw());
    fireEvent.press(screen.getByRole('button', {name: 'Device & connection'}));
    await screen.findByText("You're on Vega OS.");
    expect(screen.queryByText('Public IP')).toBeNull();
    expect(screen.queryByText('203.0.113.7')).toBeNull();
  });

  it('Back button returns home', async () => {
    await start('accepted');
    fireEvent.press(
      await screen.findByRole('button', {name: 'Device & connection'}),
    );
    fireEvent.press(await screen.findByRole('button', {name: 'Back'}));
    expect(await screen.findByText('Will your TV stream in 4K?')).toBeTruthy();
  });
});

describe('history screen', () => {
  it('opens from home with its summary, and Back returns home', async () => {
    const historyStore = await createTestHistoryStore([
      historyEntry(Date.now()),
    ]);
    await start('accepted', undefined, undefined, {historyStore});
    expect(await screen.findByText('1 saved result')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', {name: 'History'}));
    expect(await screen.findByText('Your past tests.')).toBeTruthy();
    expect(pressBack()).toBe(true);
    expect(await screen.findByText('Will your TV stream in 4K?')).toBeTruthy();
  });

  it('home shows Off while history is off', async () => {
    const historyStore = await createTestHistoryStore([], false);
    await start('accepted', undefined, undefined, {historyStore});
    expect(await screen.findByText('Off')).toBeTruthy();
  });

  it('stays open with consent withdrawn', async () => {
    const historyStore = await createTestHistoryStore([
      historyEntry(Date.now()),
    ]);
    const {consentStore} = await start('accepted', undefined, undefined, {
      historyStore,
    });
    await screen.findByText('Will your TV stream in 4K?');
    act(() => consentStore.getState().withdraw());
    fireEvent.press(screen.getByRole('button', {name: 'History'}));
    expect(await screen.findByText('Your past tests.')).toBeTruthy();
    expect(screen.getByText('1 of 50 saved')).toBeTruthy();
  });
});
