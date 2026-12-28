import {act, fireEvent, render, screen} from '@testing-library/react-native';
import React from 'react';

import {
  ResultScreen,
  type ResultScreenProps,
  type SpeedTestResult,
} from '~/modules/speedtest';
import {evaluate} from '~/modules/verdict';
import {colors} from '~/shared/ui';
import {
  applyInitialFocus,
  framed,
  isFocusable,
  moveFocus,
} from '../../../../support/tvFocus';
import {flatStyle} from '../../../../support/style';

const finishedAt = new Date(2026, 9, 11, 20, 41).getTime();

function resultFor(dlMbps: number, idle = 14, loaded = 52): SpeedTestResult {
  return {
    downloadBps: dlMbps * 1e6,
    uploadBps: 23_800_000,
    idleLatencyMs: idle,
    loadedLatencyMs: loaded,
    latencySource: 'server',
    server: {machine: 'mlab1-tst01.example', city: 'Frankfurt', country: 'DE'},
    finishedAt,
  };
}

function setup(
  overrides: Partial<ResultScreenProps> = {},
  result = resultFor(186.4),
) {
  const props: ResultScreenProps = {
    result,
    verdict: evaluate({...result, deviceLimitMbps: 300, onWifi: true}),
    deviceLimitMbps: 300,
    now: finishedAt,
    startCheck: {ok: true},
    cooldownSeconds: 0,
    onTestAgain: jest.fn(),
    onOpenQuality: jest.fn(),
    onOpenLatency: jest.fn(),
    onOpenHistory: jest.fn(),
    ...overrides,
  };
  render(<ResultScreen {...props} />);
  return props;
}

describe('ResultScreen', () => {
  it('shows the verdict, checks and numbers', () => {
    setup();
    expect(
      screen.getByText('RESULT · TODAY, 8:41 PM · FRANKFURT SERVER'),
    ).toBeTruthy();
    expect(flatStyle(screen.getByText('Ready for 4K.')).color).toBe(
      colors.lime,
    );
    expect(
      screen.getByText(
        'Two 4K streams at once, no buffering expected. Your connection is in great shape.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Two 4K TVs at once')).toBeTruthy();
    expect(screen.getByText('Needs 50 Mbps')).toBeTruthy();
    expect(screen.getAllByTestId('check-passed')).toHaveLength(4);
    expect(screen.getByText('186')).toBeTruthy();
    expect(screen.getByText('23.8')).toBeTruthy();
    expect(screen.getByText('14')).toBeTruthy();
    expect(screen.getByText('ms idle')).toBeTruthy();
    expect(flatStyle(screen.getByText('B')).color).toBe(colors.lime);
    expect(screen.getByText('52 ms loaded')).toBeTruthy();
  });

  it('shows the device-limit note when near the limit', () => {
    setup();
    expect(
      screen.getByText("Near your stick's Wi‑Fi limit (~300 Mbps)"),
    ).toBeTruthy();
  });

  it('gives wired advice when not on Wi‑Fi', () => {
    const result = resultFor(12.4, 18, 61);
    setup({verdict: evaluate({...result, onWifi: false})}, result);
    expect(
      screen.getByText(
        'Speed is enough for 1080p. For 4K, pause other downloads on your network or check your internet plan.',
      ),
    ).toBeTruthy();
  });

  it('hides the note below the limit', () => {
    setup({}, resultFor(38.2, 18, 61));
    expect(screen.queryByText(/Near your stick/)).toBeNull();
    expect(screen.getAllByTestId('check-failed')).toHaveLength(1);
  });

  it('laggy: amber headline, coral grade', () => {
    setup({}, resultFor(142, 16, 420));
    expect(flatStyle(screen.getByText('Fast, but laggy.')).color).toBe(
      colors.amber,
    );
    expect(flatStyle(screen.getByText('F')).color).toBe(colors.coral);
  });

  it('buttons call their handlers', () => {
    const props = setup();
    fireEvent.press(screen.getByRole('button', {name: 'Test again'}));
    fireEvent.press(screen.getByRole('button', {name: 'Quality levels'}));
    fireEvent.press(screen.getByRole('button', {name: 'Why it lags'}));
    fireEvent.press(screen.getByRole('button', {name: 'History'}));
    expect(props.onTestAgain).toHaveBeenCalledTimes(1);
    expect(props.onOpenQuality).toHaveBeenCalledTimes(1);
    expect(props.onOpenLatency).toHaveBeenCalledTimes(1);
    expect(props.onOpenHistory).toHaveBeenCalledTimes(1);
  });

  it('has the buttons in order and no Back button', () => {
    setup();
    expect(
      screen.getAllByRole('button').map((b) => b.props.accessibilityLabel),
    ).toEqual(['Test again', 'Quality levels', 'Why it lags', 'History']);
    expect(screen.queryByRole('button', {name: 'Back'})).toBeNull();
  });

  it('cooldown shows the countdown and ignores presses', () => {
    const props = setup({
      startCheck: {ok: false, reason: 'cooldown'},
      cooldownSeconds: 27,
    });
    fireEvent.press(screen.getByRole('button', {name: 'Test again in 27s'}));
    expect(props.onTestAgain).not.toHaveBeenCalled();
  });

  it('daily limit wins over the cooldown and says when to come back', () => {
    const props = setup({
      startCheck: {ok: false, reason: 'dailyLimit'},
      cooldownSeconds: 27,
    });
    fireEvent.press(screen.getByText('Test again tomorrow'));
    expect(props.onTestAgain).not.toHaveBeenCalled();
    expect(
      screen.getByText(
        "You've run 20 tests today, the daily limit. You can test again after midnight.",
      ),
    ).toBeTruthy();
  });

  it('daily limit: Quality levels has the focus, also after midnight', () => {
    const props = setup({startCheck: {ok: false, reason: 'dailyLimit'}});
    applyInitialFocus();
    expect(framed()).toEqual(['Quality levels']);
    expect(isFocusable('Test again tomorrow')).toBe(false);
    screen.rerender(<ResultScreen {...props} startCheck={{ok: true}} />);
    expect(framed()).toEqual(['Quality levels']);
    expect(isFocusable('Test again')).toBe(true);
  });

  test.each(['offline', 'consent'] as const)(
    'blocked Test again (%s) ignores presses',
    (reason) => {
      const props = setup({startCheck: {ok: false, reason}});
      const button = screen.getByRole('button', {name: 'Test again'});
      expect(button).toBeDisabled();
      fireEvent.press(button);
      expect(props.onTestAgain).not.toHaveBeenCalled();
    },
  );
});

describe('the line under the numbers', () => {
  const line = {
    title: 'A question?',
    text: 'What it is about.',
    actions: [
      {label: 'Look', onPress: jest.fn()},
      {label: 'No', onPress: jest.fn()},
    ],
  };
  const view = (over: Partial<ResultScreenProps>) => {
    const result = resultFor(12.4);
    return (
      <ResultScreen
        result={result}
        verdict={evaluate({...result, onWifi: true})}
        now={finishedAt}
        startCheck={{ok: false, reason: 'dailyLimit'}}
        cooldownSeconds={0}
        onTestAgain={jest.fn()}
        onOpenQuality={jest.fn()}
        onOpenLatency={jest.fn()}
        onOpenHistory={jest.fn()}
        {...over}
      />
    );
  };

  it('at the daily limit, gives the focus to Quality levels when it goes', () => {
    const {rerender} = render(view({line}));
    applyInitialFocus();
    expect(framed()).toEqual(['Quality levels']);
    act(() => moveFocus('No'));
    fireEvent.press(screen.getByRole('button', {name: 'No'}));
    expect(line.actions[1].onPress).toHaveBeenCalledTimes(1);
    rerender(view({line: {text: 'Okay.'}}));
    expect(screen.getByText('Okay.')).toBeTruthy();
    expect(framed()).toEqual(['Quality levels']);
  });

  it('leaves the focus alone when it goes while the focus is elsewhere', () => {
    const {rerender} = render(view({line}));
    act(() => moveFocus('History'));
    rerender(view({}));
    expect(framed()).toEqual(['History']);
  });
});
