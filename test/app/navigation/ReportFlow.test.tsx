import {act, fireEvent, screen} from '@testing-library/react-native';
import React from 'react';

import {RootNavigator} from '~/app/navigation/RootNavigator';
import {CONSENT_STORAGE_KEY, createConsentStore} from '~/modules/privacy';
import {createSessionStore, DAILY_TESTS_STORAGE_KEY} from '~/modules/speedtest';
import {createMemoryStorage} from '~/shared/lib/storage';
import {pressBack as firePlatformBack} from '../../support/fakeBackHandler';
import {createFakeEngine} from '../../support/fakeEngine';
import {renderWithProviders} from '../../support/renderWithProviders';
import {framed, moveFocus} from '../../support/tvFocus';
import {
  createTestUsageCounts,
  type TestCountsOptions,
} from '../../support/usageCounts';

declare const performance: {now: () => number};

const LINE = 'When does your internet slow down?';
const QUESTION = "This report doesn't exist yet. Would you want it?";
const COUNTS = 'Anonymous usage counts';
/** What 1.5.0 leaves on a TV. */
const SAVED_BY_1_5 = {
  [CONSENT_STORAGE_KEY]: '{"state":{"status":"accepted"},"version":1}',
  [DAILY_TESTS_STORAGE_KEY]:
    '{"state":{"day":"2026-12-26","count":3},"version":1}',
  'streamready.sound': '{"state":{"enabled":false},"version":1}',
  'streamready.history': '{"state":{"enabled":true,"entries":[]},"version":1}',
};

const pressBack = () =>
  act(() => {
    firePlatformBack();
  });
const press = (name: string) =>
  fireEvent.press(screen.getByRole('button', {name}));

/** The app on a TV updated from 1.5.0, on Home. */
async function launch(options: TestCountsOptions = {}) {
  const storage = createMemoryStorage({
    ...SAVED_BY_1_5,
    ...(options.saved && {
      'streamready.report': JSON.stringify({state: options.saved, version: 1}),
    }),
  });
  const all = await createTestUsageCounts({storage, ...options});
  const fake = createFakeEngine();
  const sessionStore = createSessionStore({
    createEngine: fake.createEngine,
    cooldownMs: 0,
  });
  const consentStore = createConsentStore(storage);
  const view = renderWithProviders(<RootNavigator />, {
    consentStore,
    sessionStore,
    reportStore: all.store,
    usageCounts: all.counts,
  });
  await screen.findByText('Will your TV stream in 4K?');
  return {...all, fake, consentStore, view};
}

type App = Awaited<ReturnType<typeof launch>>;

async function runTest({fake}: App, button = 'Start') {
  press(button);
  await screen.findByText('Finding nearest server…');
  await act(async () => fake.last().resolve());
  await screen.findByText('Ready for 4K.');
}

let openedAt = 0;

async function openExample(app: App) {
  await runTest(app);
  act(() => moveFocus('Test again'));
  act(() => moveFocus('See an example'));
  // A slow machine must not use up the delay before an answer counts.
  const real = performance.now;
  openedAt = real();
  performance.now = () => openedAt;
  press('See an example');
  performance.now = real;
  await screen.findByText(QUESTION);
}

/** OK on the example, `after` ms since it opened, for `held` ms. */
function pressAnswer(name: string, after: number, held = 100) {
  // Result has its own "Not interested" and stays mounted under the example.
  const button = screen.getAllByRole('button', {name}).pop()!;
  const real = performance.now;
  const start = openedAt + after;
  performance.now = () => start;
  fireEvent(button, 'pressIn');
  performance.now = () => start + held;
  // Releasing OK is what fires onPress on the TV.
  fireEvent(button, 'pressOut');
  performance.now = real;
}

describe('the line', () => {
  it('shows after a finished test, with focus where it always was', async () => {
    const app = await launch();
    await runTest(app);
    expect(screen.getByText(LINE)).toBeTruthy();
    const initial = (name: string) =>
      screen.getByRole('button', {name}).props.hasTVPreferredFocus as unknown;
    expect(initial('Test again')).toBe(true);
    expect(initial('See an example')).toBeUndefined();
    expect(app.counters.marked).toEqual(['report_seen']);
  });

  it.each<[string, TestCountsOptions]>([
    ['outside the US', {isUsTv: () => false}],
    ['with the counts off', {saved: {countsOn: false}}],
    ['once answered', {saved: {countsOn: true, answer: 'notInterested'}}],
  ])('stays away %s', async (_name, options) => {
    const app = await launch(options);
    await runTest(app);
    expect(screen.queryByText(LINE)).toBeNull();
    expect(app.counters.marked).toEqual([]);
  });

  it('stays away after a failed test and comes with the next good one', async () => {
    const app = await launch();
    press('Start');
    await screen.findByText('Finding nearest server…');
    await act(async () => app.fake.last().reject('protocol'));
    await screen.findByText("The test didn't finish.");
    expect(screen.queryByText(LINE)).toBeNull();
    expect(app.counters.marked).toEqual([]);
    press('Try again');
    await act(async () => app.fake.last().resolve());
    expect(await screen.findByText(LINE)).toBeTruthy();
  });

  it('leads the D-pad there and back', async () => {
    const app = await launch();
    await runTest(app);
    act(() => moveFocus('Test again'));
    // The host view gets a native handle, which tests don't have.
    const target = (name: string, prop: string) =>
      screen.root
        .findAll((n) => n.props.accessibilityLabel === name)
        .map((n) => n.props[prop] as unknown)
        .find((view) => view !== undefined);
    act(() => moveFocus('Why it lags'));
    for (const name of ['Test again', 'Quality levels', 'Why it lags']) {
      expect(target(name, 'nextFocusDown')).toBeDefined();
      expect(target(name, 'nextFocusRight')).toBeUndefined();
    }
    expect(target('History', 'nextFocusRight')).toBeDefined();
    expect(target('See an example', 'nextFocusUp')).toBeDefined();
    expect(target('See an example', 'nextFocusLeft')).toBeDefined();
  });

  it('"Not interested" says so once and gives the focus back', async () => {
    const app = await launch();
    await runTest(app);
    act(() => moveFocus('Test again'));
    act(() => moveFocus('Not interested'));
    press('Not interested');
    expect(screen.getByText("Okay, this won't show again.")).toBeTruthy();
    expect(framed()).toEqual(['Test again']);
    await runTest(app, 'Test again');
    expect(screen.queryByText(LINE)).toBeNull();
    expect(screen.queryByText("Okay, this won't show again.")).toBeNull();
    expect(app.counters.marked).toEqual(['report_seen']);
  });
});

describe('the example', () => {
  it('Back is no answer: the line stays and has the focus', async () => {
    const app = await launch();
    await openExample(app);
    pressBack();
    expect(await screen.findByText(LINE)).toBeTruthy();
    expect(framed()).toEqual(['See an example']);
    expect(app.store.getState().answer).toBeUndefined();
    expect(app.counters.marked).toEqual(['report_seen', 'report_example']);
  });

  it.each([
    ['too early', 500, 100],
    ['held', 1500, 2000],
  ])('an OK %s is no answer', async (_name, after, held) => {
    const app = await launch();
    await openExample(app);
    pressAnswer("I'm interested", after, held);
    pressAnswer('Not interested', after, held);
    expect(screen.getByText(QUESTION)).toBeTruthy();
    expect(app.store.getState().answer).toBeUndefined();
  });

  it('"I\'m interested" thanks, counts once and never asks again', async () => {
    const app = await launch();
    await openExample(app);
    pressAnswer("I'm interested", 1500);
    expect(
      await screen.findByText("Thanks. That's one more yes."),
    ).toBeTruthy();
    press('Back to result');
    await screen.findByText('Ready for 4K.');
    expect(screen.queryByText(LINE)).toBeNull();
    expect(framed()).toEqual(['Test again']);
    expect(app.sent).toEqual([
      'report_seen',
      'report_example',
      'report_interested',
    ]);
    app.view.unmount();

    const saved = JSON.parse(
      (await app.storage.getItem('streamready.report')) ?? '',
    ).state as object;
    const next = await launch({saved});
    await runTest(next);
    expect(screen.queryByText(LINE)).toBeNull();
    expect(next.sent).toEqual([]);
  });

  it('"Not interested" there returns to the result and says so', async () => {
    const app = await launch();
    await openExample(app);
    pressAnswer('Not interested', 1500);
    expect(
      await screen.findByText("Okay, this won't show again."),
    ).toBeTruthy();
    expect(framed()).toEqual(['Test again']);
    expect(app.counters.marked).toEqual(['report_seen', 'report_example']);
  });
});

describe('the switch', () => {
  it('is on Home, turns the line off and stays off', async () => {
    const app = await launch();
    fireEvent.press(screen.getByRole('switch', {name: COUNTS, checked: true}));
    expect(
      screen.getByRole('switch', {name: COUNTS, checked: false}),
    ).toBeTruthy();
    expect(screen.getByText(/Sends us nothing/)).toBeTruthy();
    await runTest(app);
    expect(screen.queryByText(LINE)).toBeNull();
    expect(app.sent).toEqual([]);
    expect(await app.storage.getItem('streamready.report')).toContain(
      '"countsOn":false',
    );
  });

  it('is not there outside the US', async () => {
    await launch({isUsTv: () => false});
    expect(screen.queryByRole('switch', {name: COUNTS})).toBeNull();
    expect(screen.getByRole('switch', {name: 'Sound'})).toBeTruthy();
  });

  it('goes away when the consent is taken back', async () => {
    const app = await launch();
    act(() => app.consentStore.getState().withdraw());
    expect(screen.queryByRole('switch', {name: COUNTS})).toBeNull();
    expect(app.counters.isOn()).toBe(false);
  });
});

it('works the same when the counters are broken', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const app = await launch({
    createCounters: () => {
      throw new Error('broken');
    },
  });
  await openExample(app);
  pressAnswer("I'm interested", 1500);
  expect(await screen.findByText("Thanks. That's one more yes.")).toBeTruthy();
  expect(app.store.getState().answer).toBe('interested');
  jest.restoreAllMocks();
});
